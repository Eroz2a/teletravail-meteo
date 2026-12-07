import { CONFIG } from './config.js';
import { horizonDays, urgentDays, weekKey, lastDecisionDay, formatDay } from './calendar.js';

export function buildDays(today, scoresByDate, posed) {
  const urgent = new Set(urgentDays(today));
  return horizonDays(today).map((date) => {
    const s = scoresByDate[date] ?? null;
    return {
      date,
      level: s ? s.level : null,
      agree: s ? s.agree : 0,
      total: s ? s.total : 0,
      severity: s ? s.severity : 0,
      reasons: s ? s.reasons : [],
      posed: posed.has(date),
      urgent: urgent.has(date)
    };
  });
}

export function budgetLeft(week, posed) {
  let used = 0;
  for (const d of posed) if (weekKey(d) === week) used++;
  return CONFIG.maxPerWeek - used;
}

export function recommend(today, days, posed) {
  const taken = new Set(posed);
  const toPose = [];
  const candidates = days
    .filter((d) => d.urgent && !taken.has(d.date) && d.level === 2)
    .sort((a, b) => b.severity - a.severity);

  for (const c of candidates) {
    const week = weekKey(c.date);
    const left = budgetLeft(week, taken);
    if (left <= 0) continue;
    if (left === 1) {
      const worseLater = days.some((o) =>
        o.date !== c.date && !taken.has(o.date) && weekKey(o.date) === week &&
        lastDecisionDay(o.date) > today && o.level === 2 && o.severity > c.severity);
      if (worseLater) continue;
    }
    taken.add(c.date);
    toPose.push(c.date);
  }
  toPose.sort();

  let message;
  if (urgentDays(today).length === 0) message = "Rien à décider aujourd'hui";
  else if (toPose.length === 0) message = "Rien à poser aujourd'hui";
  else message = 'Pose ' + toPose.map(formatDay).join(' et ');
  return { toPose, message };
}
