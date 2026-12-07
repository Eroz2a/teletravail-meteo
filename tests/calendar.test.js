import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, isWorkday, weekKey, lastDecisionDay, horizonDays, urgentDays, formatDay } from '../js/calendar.js';

test('addDays traverse DST et année', () => {
  assert.equal(addDays('2027-03-27', 2), '2027-03-29');
  assert.equal(addDays('2026-10-24', 2), '2026-10-26');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
test('isWorkday', () => {
  assert.equal(isWorkday('2026-12-07'), true);
  assert.equal(isWorkday('2026-12-11'), true);
  assert.equal(isWorkday('2026-12-12'), false);
  assert.equal(isWorkday('2026-12-13'), false);
});
test('weekKey', () => {
  assert.equal(weekKey('2026-12-11'), '2026-12-07');
  assert.equal(weekKey('2027-01-01'), '2026-12-28');
});
test('lastDecisionDay', () => {
  assert.equal(lastDecisionDay('2026-12-09'), '2026-12-07'); // mer ← lun
  assert.equal(lastDecisionDay('2026-12-14'), '2026-12-11'); // lun ← ven
  assert.equal(lastDecisionDay('2026-12-15'), '2026-12-11'); // mar ← ven
});
test('urgentDays', () => {
  assert.deepEqual(urgentDays('2026-12-07'), ['2026-12-09']);               // lundi
  assert.deepEqual(urgentDays('2026-12-10'), []);                           // jeudi
  assert.deepEqual(urgentDays('2026-12-11'), ['2026-12-14', '2026-12-15']); // vendredi
  assert.deepEqual(urgentDays('2026-12-12'), []);                           // samedi
});
test('horizonDays', () => {
  assert.deepEqual(horizonDays('2026-12-10'), ['2026-12-14','2026-12-15','2026-12-16','2026-12-17']);
});
test('formatDay', () => {
  assert.equal(formatDay('2026-12-09'), 'Mer 9');
  assert.equal(formatDay('2026-12-14'), 'Lun 14');
  assert.equal(formatDay('2026-12-13'), 'Dim 13');
});
