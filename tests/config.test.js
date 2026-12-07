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
