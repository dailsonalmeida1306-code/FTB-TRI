import assert from 'node:assert/strict';
import { test } from 'node:test';
import { distanceMeters, timeSeconds, timeLabel, readStrava } from '../ranking/metrics.mjs';

test('valida e normaliza a correção manual', () => {
  assert.equal(distanceMeters('5,025'), 5025);
  assert.equal(distanceMeters('0'), null);
  assert.equal(distanceMeters('301'), null);
  assert.equal(distanceMeters('5.2 km'), null);
  assert.equal(timeSeconds('1:02:09'), 3729);
  assert.equal(timeSeconds('28:79'), null);
  assert.equal(timeLabel(3729), '1:02:09');
});

test('lê métricas Strava em português e inglês', () => {
  assert.deepEqual(readStrava('Distância\n10,21 km\nRitmo\n5:18 /km\nTempo\n54min 7s'),
    { distance: '10,21', duration: '54:07', pace: '5:18' });
  assert.deepEqual(readStrava('Distance 5.23 mi\nPace 8:03 /mi\nMoving Time 42:06'),
    { distance: '8,417', duration: '42:06', pace: '5:00' });
  assert.deepEqual(readStrava('12 km\n1h 6m\n5’30”/km'),
    { distance: '12', duration: '1:06:00', pace: '5:30' });
});

test('deixa campos ambíguos para correção manual', () => {
  assert.deepEqual(readStrava('11:05\n12:06'), { distance: '', duration: '', pace: '' });
  assert.deepEqual(readStrava('5:08 /km'), { distance: '', duration: '', pace: '5:08' });
});
