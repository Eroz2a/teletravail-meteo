import { CONFIG } from './config.js';

const HOURLY_VARS = ['precipitation', 'temperature_2m', 'wind_gusts_10m'];

export function buildUrl(point) {
  return 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${point.lat}&longitude=${point.lon}`
    + `&hourly=${HOURLY_VARS.join(',')}`
    + `&models=${CONFIG.models.join(',')}`
    + '&timezone=Europe%2FParis&forecast_days=8';
}

function pick(series, byDate, date, hours, reduce) {
  const values = hours.map(h => byDate[date][h]).map(i => (i === undefined ? null : series[i]));
  if (values.some(v => v === null || v === undefined)) return null;
  return reduce(values);
}

const sum = a => a.reduce((x, y) => x + y, 0);
const max = a => Math.max(...a);
const min = a => Math.min(...a);

export function parseResponse(json) {
  const { time } = json.hourly;
  // date -> { hour -> index }
  const byDate = {};
  time.forEach((t, i) => {
    const [date, hhmm] = t.split('T');
    (byDate[date] ??= {})[parseInt(hhmm.slice(0, 2), 10)] = i;
  });
  const { morning, evening } = CONFIG.windows;
  const out = {};
  for (const model of CONFIG.models) {
    const precip = json.hourly[`precipitation_${model}`];
    const temp = json.hourly[`temperature_2m_${model}`];
    const gust = json.hourly[`wind_gusts_10m_${model}`];
    if (!precip || !temp || !gust) continue;
    out[model] = {};
    for (const date of Object.keys(byDate)) {
      out[model][date] = {
        morningRain: pick(precip, byDate, date, morning.precipHours, sum),
        eveningRain: pick(precip, byDate, date, evening.precipHours, sum),
        morningGust: pick(gust, byDate, date, morning.precipHours, max),
        eveningGust: pick(gust, byDate, date, evening.precipHours, max),
        morningTmin: pick(temp, byDate, date, morning.instantHours, min)
      };
    }
  }
  return out;
}

const REDUCERS = {
  morningRain: Math.max, eveningRain: Math.max,
  morningGust: Math.max, eveningGust: Math.max,
  morningTmin: Math.min
};

export function mergeWorst(perPoint) {
  const out = {};
  for (const parsed of perPoint) {
    for (const [model, days] of Object.entries(parsed)) {
      out[model] ??= {};
      for (const [date, metrics] of Object.entries(days)) {
        const acc = out[model][date];
        if (!acc) { out[model][date] = { ...metrics }; continue; }
        for (const [k, reduce] of Object.entries(REDUCERS)) {
          acc[k] = (acc[k] === null || metrics[k] === null) ? null : reduce(acc[k], metrics[k]);
        }
      }
    }
  }
  return out;
}

export async function fetchForecast() {
  const responses = await Promise.all(CONFIG.points.map(async p => {
    const res = await fetch(buildUrl(p));
    if (!res.ok) throw new Error(`Open-Meteo ${res.status} pour ${p.name}`);
    return parseResponse(await res.json());
  }));
  return mergeWorst(responses);
}
