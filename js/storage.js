import { weekKey } from './calendar.js';

const POSED_KEY = 'tm.posed';
const FORECAST_KEY = 'tm.forecast';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function readJson(store, key) {
  try {
    const raw = store.getItem(key);
    return raw == null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function writePosed(set, store) {
  store.setItem(POSED_KEY, JSON.stringify([...set].sort()));
}

export function loadPosed(store = globalThis.localStorage) {
  const value = readJson(store, POSED_KEY);
  return new Set(Array.isArray(value) ? value.filter((d) => typeof d === 'string' && DATE_RE.test(d)) : []);
}

export function togglePosed(date, store = globalThis.localStorage) {
  const posed = loadPosed(store);
  if (posed.has(date)) posed.delete(date);
  else posed.add(date);
  writePosed(posed, store);
  return posed;
}

export function prunePosed(today, store = globalThis.localStorage) {
  const monday = weekKey(today);
  const posed = new Set([...loadPosed(store)].filter((d) => d >= monday));
  writePosed(posed, store);
  return posed;
}

export function saveForecastCache(data, fetchedAt, store = globalThis.localStorage) {
  store.setItem(FORECAST_KEY, JSON.stringify({ data, fetchedAt }));
}

export function loadForecastCache(store = globalThis.localStorage) {
  const value = readJson(store, FORECAST_KEY);
  if (!value || typeof value !== 'object' || !('fetchedAt' in value)) return null;
  const { data, fetchedAt } = value;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  if (typeof fetchedAt !== 'string' || Number.isNaN(Date.parse(fetchedAt))) return null;
  return { data, fetchedAt };
}
