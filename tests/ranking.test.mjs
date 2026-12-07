import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarizeActivities } from '../ranking/evolution.mjs';
import { distanceMeters, timeSeconds, timeLabel, readStrava, validDate, consistent } from '../ranking/metrics.mjs';

test('valida a correção manual e rejeita métricas incompatíveis', () => {
  assert.equal(distanceMeters('5,025'), 5025);
  assert.equal(distanceMeters('0'), null);
  assert.equal(distanceMeters('301'), null);
  assert.equal(timeSeconds('1:02:09'), 3729);
  assert.equal(timeSeconds('28:79'), null);
  assert.equal(timeLabel(3729), '1:02:09');
  assert.equal(consistent(10500, 3300, 313), true);
  assert.equal(consistent(10500, 3300, 500), false);
  assert.equal(consistent(null, 3300, 313), false);
});

test('lê prints em português e inglês e normaliza unidades', () => {
  assert.deepEqual(readStrava('16:35\n1 de dezembro de 2025 às 12:12\nDistância\n10,21 km\nRitmo\n5:18 /km\nTempo\n54min 7s'),
    { distance: '10,21', duration: '54:07', pace: '5:18', date: '2025-12-01' });
  assert.deepEqual(readStrava('Dec 12, 2025\nDistance 5.23 mi\nPace 8:03 /mi\nMoving Time 42:06'),
    { distance: '8,417', duration: '42:06', pace: '5:00', date: '2025-12-12' });
  assert.deepEqual(readStrava('12 km\n1h 6m\n5’30”/km\n2025-11-13'),
    { distance: '12', duration: '1:06:00', pace: '5:30', date: '2025-11-13' });
  assert.equal(readStrava('Distância\n07/12/2025').date, '2025-12-07');
  assert.equal(readStrava('Moving Time\n12/07/2025').date, '2025-12-07');
  assert.equal(readStrava('Tempo de movimentação\n32:44\n20:11').duration, '32:44');
});

test('deixa resultados ambíguos para correção manual', () => {
  assert.deepEqual(readStrava('11:05\n12:06\nHoje'), { distance: '', duration: '', pace: '', date: '' });
  assert.deepEqual(readStrava('5:08 /km'), { distance: '', duration: '', pace: '5:08', date: '' });
  assert.equal(readStrava('5 km e 10 km').distance, '');
  assert.equal(readStrava('07/12/2025').date, '');
  assert.equal(readStrava('2025-11-11; 2025-11-12').date, '');
  assert.equal(validDate('2025-02-29', '2025-12-01'), false);
  assert.equal(validDate('2025-12-02', '2025-12-01'), false);
});

test('prioriza tempo de movimentação e ignora elevação e tempo decorrido', () => {
  const date = '1 de dezembro de 2025\n';
  const expected = { distance: '2,09', duration: '13:34', pace: '6:29', date: '2025-12-01' };
  assert.deepEqual(readStrava(date + 'Distância 2 , 09 km\nTempo decorrido 45:00\nGanho de elevação 45 m\nRitmo médio 6:29/km\nTempo de movimentação 13:34'), expected);
  assert.deepEqual(readStrava(date + '2.09 km\n45 m\n45:00\n13:34\n6:29 /km'), expected);
  assert.equal(readStrava(date + 'Distância 2.09 km\nRitmo médio 6:29/km\nElevação 45 m\nTempo decorrido 45:00').duration, '13:33');
  assert.equal(readStrava(date + 'Distância 2.09 km\nTempo em movimento 13:34').pace, '6:29');
  assert.equal(readStrava(date + 'Tempo em movimento 13:34\nPace 6:29/km').distance, '2,093');
  assert.equal(consistent(2090, 814, 389), true);
  assert.equal(consistent(2090, 2700, 389), false);
  const conflict = readStrava(date + 'Distância 2,09 km\nRitmo 6:29/km\nTempo de movimentação 45:00');
  assert.equal(conflict.duration, '45:00');
  assert.equal(consistent(distanceMeters(conflict.distance), timeSeconds(conflict.duration), timeSeconds(conflict.pace)), false);
});

test('associa valores a títulos em colunas do print', () => {
  const rows = [
    [0, [['Distância', 0, 70], ['Pace', 160, 210], ['Tempo', 330, 385]]],
    [32, [['2,09', 0, 36], ['km', 42, 66], ['6:29/km', 160, 220], ['13:34', 330, 381]]],
    [115, [['Tempo', 0, 45], ['decorrido', 52, 120], ['Elevação', 160, 240]]],
    [148, [['45:00', 0, 53], ['45', 160, 185], ['m', 190, 207]]],
  ].map(([y, parts]) => ({
    bbox: { y0: y, y1: y + 20 }, words: parts.map(([text, x0, x1]) => ({ text, bbox: { x0, x1 } })),
  }));
  assert.deepEqual(readStrava('Distância Pace Tempo\n2,09 km 6:29/km 13:34\nTempo decorrido Elevação\n45:00 45 m\n1 de dezembro de 2025', [
    { paragraphs: [{ lines: rows }] },
  ]), { distance: '2,09', duration: '13:34', pace: '6:29', date: '2025-12-01' });
});

test('a evolução agrupa meses, preserva o acumulado anterior e pondera o pace pela distância', () => {
  const rows = [
    { activity_date: '2025-12-31', distance_m: 4000, duration_s: 1200 },
    { activity_date: '2026-01-01', distance_m: 2000, duration_s: 720 },
    { activity_date: '2026-01-24', distance_m: 6000, duration_s: 1800 },
    { activity_date: '2026-03-03', distance_m: 3000, duration_s: 960 },
    { activity_date: '2026-03-04', distance_m: 9000, duration_s: 3600 },
    { activity_date: null, distance_m: 2500, duration_s: 900 },
  ];
  assert.deepEqual(summarizeActivities(rows, 3, '2026-03-03'), {
    months: [
      { key: '2026-01', distance: 8000, accumulated: 12000, pace: 315 },
      { key: '2026-02', distance: 0, accumulated: 12000, pace: null },
      { key: '2026-03', distance: 3000, accumulated: 15000, pace: 320 },
    ],
    undated: 1, dated: 4,
  });
});
