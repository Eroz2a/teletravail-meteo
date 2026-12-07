import { aggregate, scoreDay } from './scoring.js';
import { fetchForecast } from './weather.js';
import { buildDays, budgetLeft, recommend } from './recommend.js';
import { loadPosed, togglePosed, prunePosed, saveForecastCache, loadForecastCache } from './storage.js';
import { weekKey, horizonDays, isWorkday } from './calendar.js';
import { CONFIG } from './config.js';
import { renderHTML, renderError, bindPosedButtons } from './ui.js';

const root = document.getElementById('app');
let state = null; // { data, fetchedAt, stale }

function parisToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
}

function safe(fn) {
  try { return fn(); } catch { return undefined; }
}

function scoresFrom(data) {
  const dates = new Set();
  for (const model of Object.values(data)) for (const d of Object.keys(model ?? {})) dates.add(d);
  const models = Object.keys(data);
  const out = {};
  for (const date of dates) {
    out[date] = aggregate(models.map((m) => scoreDay(data[m]?.[date])));
  }
  return out;
}

function render() {
  const today = parisToday();
  const posed = safe(() => loadPosed()) ?? new Set();
  const days = buildDays(today, scoresFrom(state.data), posed);
  const reco = recommend(today, days, posed);
  const week = weekKey(isWorkday(today) ? today : horizonDays(today)[0]);
  const budget = CONFIG.maxPerWeek - budgetLeft(week, posed);
  root.innerHTML = renderHTML({ today, days, reco, budget, fetchedAt: state.fetchedAt, stale: state.stale });
  bindPosedButtons(root, (date) => {
    safe(() => togglePosed(date));
    render();
  });
}

async function main() {
  safe(() => prunePosed(parisToday()));
  const cache = safe(() => loadForecastCache());
  if (cache?.data) {
    state = { data: cache.data, fetchedAt: cache.fetchedAt, stale: true };
    render();
  }
  try {
    const data = await fetchForecast();
    const fetchedAt = new Date().toISOString();
    safe(() => saveForecastCache(data, fetchedAt));
    state = { data, fetchedAt, stale: false };
    render();
  } catch {
    if (!state) root.innerHTML = renderError('Pas de connexion et aucune prévision en mémoire');
  }
}

main();
