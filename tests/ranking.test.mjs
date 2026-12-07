import assert from 'node:assert/strict';
import { test } from 'node:test';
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
