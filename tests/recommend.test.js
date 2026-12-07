import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDays, budgetLeft, recommend } from '../js/recommend.js';
import { horizonDays, urgentDays } from '../js/calendar.js';

function day(date, level, severity = 0, extra = {}) {
  return { date, level, agree: 4, total: 4, severity, reasons: [], posed: false, urgent: false, ...extra };
}
function view(today, spec, posed = new Set()) {
  const scores = {};
  for (const [d, [level, severity]] of Object.entries(spec)) {
    scores[d] = { level, agree: 4, total: 4, severity, reasons: [] };
  }
  return buildDays(today, scores, posed);
}

test('buildDays : un élément par jour d\'horizon, level null sans score, urgent/posed', () => {
  const posed = new Set(['2026-12-10']);
  const days = buildDays('2026-12-07', { '2026-12-09': { level: 2, agree: 3, total: 4, severity: 5, reasons: ['pluie'] } }, posed);
  assert.deepEqual(days.map((d) => d.date), horizonDays('2026-12-07'));
  assert.equal(days[0].level, 2);
  assert.equal(days[0].urgent, true);
  assert.equal(days[1].level, null);
  assert.equal(days[1].posed, true);
  assert.equal(days[1].urgent, false);
});

test('budgetLeft compte les jours posés de la semaine', () => {
  assert.equal(budgetLeft('2026-12-07', new Set()), 2);
  assert.equal(budgetLeft('2026-12-07', new Set(['2026-12-08', '2026-12-14'])), 1);
});

test('mer 09 rouge, budget plein → pose', () => {
  const today = '2026-12-07';
  const days = view(today, { '2026-12-09': [2, 4] });
  const r = recommend(today, days, new Set());
  assert.deepEqual(r.toPose, ['2026-12-09']);
  assert.equal(r.message, 'Pose Mer 9');
});

test('mer 09 orange → rien (pas de fausse alerte)', () => {
  const today = '2026-12-07';
  const r = recommend(today, view(today, { '2026-12-09': [1, 2] }), new Set());
  assert.deepEqual(r.toPose, []);
  assert.equal(r.message, "Rien à poser aujourd'hui");
});

test('un jour posé, mer rouge (3) vs ven rouge (6) → on garde le budget pour le pire', () => {
  const today = '2026-12-07';
  const posed = new Set(['2026-12-08']);
  const days = view(today, { '2026-12-09': [2, 3], '2026-12-11': [2, 6] }, posed);
  assert.deepEqual(recommend(today, days, posed).toPose, []);
});

test('2 jours déjà posés → rien', () => {
  const today = '2026-12-07';
  const posed = new Set(['2026-12-07', '2026-12-08']);
  const days = view(today, { '2026-12-09': [2, 5] }, posed);
  assert.deepEqual(recommend(today, days, posed).toPose, []);
});

test('vendredi : lun 14 et mar 15 rouges, budget de la semaine suivante', () => {
  const today = '2026-12-11';
  const posed = new Set(['2026-12-07', '2026-12-08']);
  const days = view(today, { '2026-12-14': [2, 5], '2026-12-15': [2, 4] }, posed);
  const r = recommend(today, days, posed);
  assert.deepEqual(r.toPose, ['2026-12-14', '2026-12-15']);
  assert.equal(r.message, 'Pose Lun 14 et Mar 15');
});

test('samedi → aucun jour urgent', () => {
  const today = '2026-12-12';
  assert.deepEqual(urgentDays(today), []);
  const r = recommend(today, view(today, { '2026-12-14': [2, 5] }), new Set());
  assert.deepEqual(r.toPose, []);
  assert.equal(r.message, "Rien à décider aujourd'hui");
});

test('recommend ne mute pas posed', () => {
  const today = '2026-12-11';
  const posed = new Set();
  recommend(today, view(today, { '2026-12-14': [2, 5], '2026-12-15': [2, 4] }), posed);
  assert.equal(posed.size, 0);
});

test('budget 1, jour plus grave mais dernier jour de décision pas > aujourd\'hui → on pose quand même', () => {
  const today = '2026-12-11';
  const posed = new Set(['2026-12-16']);
  const days = [
    day('2026-12-14', 2, 4, { urgent: true }),
    day('2026-12-15', 2, 6, { urgent: false }) // lastDecisionDay = aujourd'hui, pas > today
  ];
  assert.deepEqual(recommend(today, days, posed).toPose, ['2026-12-14']);
});

test('budget 1, un jour orange plus sévère ne bloque pas un candidat rouge', () => {
  const today = '2026-12-11';
  const posed = new Set(['2026-12-16']);
  const days = view(today, { '2026-12-14': [2, 3], '2026-12-17': [1, 9] }, posed);
  assert.deepEqual(recommend(today, days, posed).toPose, ['2026-12-14']);
});
