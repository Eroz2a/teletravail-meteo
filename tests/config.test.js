import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from '../js/config.js';

test('maxPerWeek vaut 2', () => {
  assert.equal(CONFIG.maxPerWeek, 2);
});

test('quatre modèles météo', () => {
  assert.equal(CONFIG.models.length, 4);
});

test('trois points géographiques', () => {
  assert.equal(CONFIG.points.length, 3);
});

test('pondération du soir strictement inférieure à 1', () => {
  assert.ok(CONFIG.rain.eveningWeight < 1);
});

test('cold.tieBreakWeight configuré et utilisé par le score', async () => {
  assert.equal(CONFIG.cold.tieBreakWeight, 0.1);
  const { scoreDay } = await import('../js/scoring.js');
  const m = { morningRain: 0, eveningRain: 0, morningGust: 0, eveningGust: 0, morningTmin: 2 };
  const before = scoreDay(m).severity;
  CONFIG.cold.tieBreakWeight = 1;
  try {
    assert.ok(Math.abs(scoreDay(m).severity - (CONFIG.cold.tieBreakBelowC - 2)) < 1e-9);
    assert.ok(scoreDay(m).severity > before);
  } finally {
    CONFIG.cold.tieBreakWeight = 0.1;
  }
});
