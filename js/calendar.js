import { CONFIG } from './config.js';

const DAY_MS = 86400000;
const LABELS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

function toUtc(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function fromUtc(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}
function dow(date) {
  return new Date(toUtc(date)).getUTCDay(); // 0 = dimanche
}

export function addDays(date, n) {
  return fromUtc(toUtc(date) + n * DAY_MS);
}

export function isWorkday(date) {
  const d = dow(date);
  return d >= 1 && d <= 5;
}

export function weekKey(date) {
  return addDays(date, -((dow(date) + 6) % 7));
}

export function lastDecisionDay(target) {
  let d = addDays(target, -CONFIG.noticeDays);
  while (!isWorkday(d)) d = addDays(d, -1);
  return d;
}

export function horizonDays(today) {
  const out = [];
  let d = addDays(today, CONFIG.noticeDays);
  while (out.length < CONFIG.horizonWorkdays) {
    if (isWorkday(d)) out.push(d);
    d = addDays(d, 1);
  }
  return out;
}

export function urgentDays(today) {
  return horizonDays(today).filter((d) => lastDecisionDay(d) === today);
}

export function formatDay(date) {
  return `${LABELS[dow(date)]} ${Number(date.slice(8, 10))}`;
}
