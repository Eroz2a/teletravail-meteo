import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildUrl, parseResponse, mergeWorst } from '../js/weather.js';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/openmeteo-sample.json', import.meta.url)));

test('buildUrl contient modèles, fuseau, coordonnées', () => {
  const url = buildUrl({ lat: 44.806, lon: -0.631 });
  assert.ok(url.startsWith('https://api.open-meteo.com/v1/forecast?'));
  assert.ok(url.includes('models=meteofrance_seamless,ecmwf_ifs025,gfs_seamless,icon_seamless'));
  assert.ok(url.includes('timezone=Europe%2FParis'));
  assert.ok(url.includes('latitude=44.806'));
  assert.ok(url.includes('longitude=-0.631'));
  assert.ok(url.includes('hourly=precipitation,temperature_2m,wind_gusts_10m'));
  assert.ok(url.includes('forecast_days=8'));
});

test('parseResponse : métriques par modèle et date', () => {
  const r = parseResponse(fixture);
  assert.deepEqual(Object.keys(r).sort(), ['ecmwf_ifs025', 'gfs_seamless', 'icon_seamless', 'meteofrance_seamless']);
  assert.deepEqual(r.ecmwf_ifs025['2026-12-09'], {
    morningRain: 0.75, eveningRain: 1.5, morningGust: 45, eveningGust: 55, morningTmin: 5.25
  });
  assert.deepEqual(r.gfs_seamless['2026-12-10'], {
    morningRain: 3, eveningRain: 1, morningGust: 25, eveningGust: 25, morningTmin: 2.5
  });
});

test('parseResponse : valeur manquante -> null', () => {
  const r = parseResponse(fixture);
  assert.equal(r.meteofrance_seamless['2026-12-10'].morningRain, null);
  assert.equal(r.meteofrance_seamless['2026-12-10'].morningTmin, null);
  assert.equal(r.meteofrance_seamless['2026-12-09'].morningTmin, 4.5);
});

test('mergeWorst : max pluie/rafale, min température, null contagieux', () => {
  const a = { m: { d: { morningRain: 1, eveningRain: 2, morningGust: 30, eveningGust: 10, morningTmin: 5 } } };
  const b = { m: { d: { morningRain: 3, eveningRain: 1, morningGust: 20, eveningGust: 40, morningTmin: 2 } } };
  assert.deepEqual(mergeWorst([a, b]).m.d, {
    morningRain: 3, eveningRain: 2, morningGust: 30, eveningGust: 40, morningTmin: 2
  });
  const c = { m: { d: { morningRain: null, eveningRain: 0, morningGust: 0, eveningGust: 0, morningTmin: 9 } } };
  const merged = mergeWorst([a, c]).m.d;
  assert.equal(merged.morningRain, null);
  assert.equal(merged.morningTmin, 5);
});
