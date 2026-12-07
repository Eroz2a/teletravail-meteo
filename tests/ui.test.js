import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderHTML, renderError } from '../js/ui.js';

function day(date, level, extra = {}) {
  return { date, level, agree: 4, total: 4, severity: 0, reasons: [], posed: false, urgent: false, ...extra };
}
const base = {
  today: '2026-12-07',
  days: [
    day('2026-12-09', 2, { reasons: ['pluie'], agree: 3 }),
    day('2026-12-10', 1, { reasons: ['froid'] }),
    day('2026-12-11', 0),
    day('2026-12-14', null, { agree: 0, total: 0 })
  ],
  reco: { toPose: ['2026-12-09'], message: 'Pose Mer 9' },
  budget: 1,
  fetchedAt: '2026-12-07T05:12:00Z',
  stale: false
};

test('renderHTML : recommandation, raisons et accord des sources', () => {
  const html = renderHTML(base);
  assert.match(html, /Pose Mer 9/);
  assert.match(html, /pluie/);
  assert.match(html, /3\/4 sources d'accord/);
});

test('renderHTML : icônes de niveau et — sans donnée', () => {
  const html = renderHTML(base);
  assert.ok(html.includes('🔴'));
  assert.ok(html.includes('🟠'));
  assert.ok(html.includes('🟢'));
  assert.ok(html.includes('—'));
});

test('renderHTML : bouton posé avec data-date, ✓ quand posé', () => {
  const days = [day('2026-12-09', 2, { posed: true }), day('2026-12-10', 0)];
  const html = renderHTML({ ...base, days });
  assert.match(html, /data-date="2026-12-09"[^>]*>[^<]*✓/);
  assert.match(html, /data-date="2026-12-10"/);
  assert.doesNotMatch(html, /data-date="2026-12-10"[^>]*>[^<]*✓/);
});

test('renderHTML : budget et heure de prévision (Paris)', () => {
  const html = renderHTML(base);
  assert.match(html, /Budget semaine : 1\/2/);
  assert.match(html, /Prévisions de 6h12/);
  assert.doesNotMatch(html, /hors ligne/);
});

test('renderHTML : hors ligne quand stale', () => {
  assert.match(renderHTML({ ...base, stale: true }), /hors ligne/);
});

test('renderHTML : sans recommandation, affiche le message seul', () => {
  const html = renderHTML({ ...base, reco: { toPose: [], message: 'Rien à poser aujourd\'hui' } });
  assert.match(html, /Rien à poser aujourd&#39;hui|Rien à poser aujourd'hui/);
});

test('renderError contient le message', () => {
  assert.match(renderError('x'), /x/);
});
