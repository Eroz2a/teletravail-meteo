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

const STALE_AFTER_MS = 30 * 60 * 1000;
let notice = '';
let loading = false;
let renderedDay = null;

function render() {
  const today = parisToday();
  renderedDay = today;
  const posed = safe(() => loadPosed()) ?? new Set();
  const days = buildDays(today, scoresFrom(state.data), posed);
  const reco = recommend(today, days, posed);
  // Le budget affiché suit la semaine des jours visibles (semaine suivante le jeu/ven).
  const week = weekKey(days.length ? days[0].date : isWorkday(today) ? today : horizonDays(today)[0]);
  const budget = CONFIG.maxPerWeek - budgetLeft(week, posed);
  root.innerHTML = renderHTML({
    today, days, reco, budget, fetchedAt: state.fetchedAt,
    stale: state.stale, updating: state.updating, notice
  });
  bindPosedButtons(root, (date) => {
    try {
      togglePosed(date);
      notice = '';
    } catch {
      notice = "Impossible d'enregistrer, stockage indisponible";
    }
    render();
  });
}

async function main() {
  if (loading) return;
  loading = true;
  try {
    safe(() => prunePosed(parisToday()));
    if (!state) {
      const cache = safe(() => loadForecastCache());
      if (cache?.data) {
        state = { data: cache.data, fetchedAt: cache.fetchedAt, stale: false, updating: true };
        try {
          render();
        } catch {
          state = null; // cache inexploitable : on l'ignore et on récupère les prévisions
        }
      }
    } else {
      state.updating = true;
      safe(() => render());
    }
    try {
      const data = await fetchForecast();
      const fetchedAt = new Date().toISOString();
      safe(() => saveForecastCache(data, fetchedAt));
      state = { data, fetchedAt, stale: false, updating: false };
      render();
    } catch {
      if (state) {
        state.stale = true;
        state.updating = false;
        safe(() => render());
      } else {
        root.innerHTML = renderError('Pas de connexion et aucune prévision en mémoire');
      }
    }
  } finally {
    loading = false;
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || loading) return;
  const age = state ? Date.now() - Date.parse(state.fetchedAt) : Infinity;
  if (!state || parisToday() !== renderedDay || !(age < STALE_AFTER_MS)) main();
});

main();
