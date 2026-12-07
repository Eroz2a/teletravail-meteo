import { CONFIG } from './config.js';
import { formatDay } from './calendar.js';

const ICONS = { 0: '🟢 roule', 1: '🟠 bof', 2: '🔴 pose' };

function formatTime(iso) {
  const parts = new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris', hour: 'numeric', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date(iso));
  const get = (t) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('hour')}h${get('minute')}`;
}

function dayRow(d) {
  const label = d.level === null ? '—' : ICONS[d.level];
  const why = d.level !== null && d.reasons.length ? ` <span class="why">(${d.reasons.join(', ')})</span>` : '';
  const cls = `day level-${d.level === null ? 'none' : d.level}${d.urgent ? ' urgent' : ''}`;
  return `<li class="${cls}"><span class="date">${formatDay(d.date)}</span>` +
    `<span class="verdict">${label}${why}</span>` +
    `<button type="button" class="posed${d.posed ? ' on' : ''}" data-date="${d.date}" aria-pressed="${d.posed}">` +
    `${d.posed ? 'posé ✓' : 'posé'}</button></li>`;
}

export function renderHTML({ today, days, reco, budget, fetchedAt, stale }) {
  const top = days.find((d) => d.date === reco.toPose[0]);
  const detail = top
    ? `<p class="reason">${top.reasons.join(', ')}</p>` +
      `<p class="confidence">${top.agree}/${top.total} sources d'accord</p>`
    : '';
  const icon = reco.toPose.length ? '👉 ' : '';
  const when = fetchedAt ? `Prévisions de ${formatTime(fetchedAt)}` : 'Prévisions';
  return `<section class="reco"><p class="message">${icon}${reco.message}</p>${detail}</section>` +
    `<ul class="days">${days.map(dayRow).join('')}</ul>` +
    `<p class="budget">Budget semaine : ${budget}/${CONFIG.maxPerWeek}</p>` +
    `<p class="fetched${stale ? ' stale' : ''}">${when}${stale ? ' (hors ligne)' : ''}</p>`;
}

export function renderError(message) {
  return `<section class="error"><p>${message}</p></section>`;
}

export function bindPosedButtons(root, onToggle) {
  root.querySelectorAll('button[data-date]').forEach((btn) => {
    btn.addEventListener('click', () => onToggle(btn.dataset.date));
  });
}
