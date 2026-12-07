import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreDay, aggregate } from '../js/scoring.js';

function pick({ level, agree, total }) { return { level, agree, total }; }

const dry = { morningRain: 0, eveningRain: 0, morningGust: 10, eveningGust: 10, morningTmin: 10 };
test('sec → vert', () => assert.equal(scoreDay(dry).level, 0));
test('3 mm le matin → rouge', () => assert.equal(scoreDay({ ...dry, morningRain: 3 }).level, 2));
test('3 mm le soir seulement → orange (pondération 0,6)', () =>
  assert.equal(scoreDay({ ...dry, eveningRain: 3 }).level, 1));
test('pluie moyenne + rafales → cran de plus', () =>
  assert.equal(scoreDay({ ...dry, morningRain: 1.2, morningGust: 55 }).level, 2));
test('vent seul ne compte pas', () => assert.equal(scoreDay({ ...dry, morningGust: 80 }).level, 0));
test('0,5 °C → rouge ; 2 °C → orange', () => {
  assert.equal(scoreDay({ ...dry, morningTmin: 0.5 }).level, 2);
  assert.equal(scoreDay({ ...dry, morningTmin: 2 }).level, 1);
});
test('métrique null → null', () => assert.equal(scoreDay({ ...dry, morningRain: null }), null));
test('aggregate : majorité, égalité pessimiste, null ignoré', () => {
  const r = s => ({ level: s, severity: s, reasons: [] });
  assert.deepEqual(pick(aggregate([r(2), r(2), r(0), null])), { level: 2, agree: 2, total: 3 });
  assert.equal(aggregate([r(1), r(2)]).level, 2);
  assert.equal(aggregate([null, null]), null);
});
