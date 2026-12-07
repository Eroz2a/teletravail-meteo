import { CONFIG } from './config.js';

const FIELDS = ['morningRain', 'eveningRain', 'morningGust', 'eveningGust', 'morningTmin'];

export function scoreDay(m) {
  if (!m || FIELDS.some(f => m[f] == null)) return null;
  const { rain, wind, cold } = CONFIG;
  const reasons = [];

  const eveningPart = m.eveningRain * rain.eveningWeight;
  const weighted = m.morningRain + eveningPart;
  let level = weighted >= rain.redMm ? 2 : weighted >= rain.orangeMm ? 1 : 0;
  if (level > 0) {
    const slot = m.morningRain >= eveningPart ? 'matin' : 'soir';
    reasons.push(level === 2 ? `pluie forte le ${slot}` : `pluie le ${slot}`);
  }

  const windy =
    (m.morningRain >= wind.minRainMm && m.morningGust >= wind.gustKmh) ||
    (m.eveningRain >= wind.minRainMm && m.eveningGust >= wind.gustKmh);
  if (windy) {
    level = Math.min(level + 1, 2);
    reasons.push('pluie + vent');
  }

  if (m.morningTmin < cold.redBelowC) {
    level = 2;
    reasons.push('verglas possible');
  } else if (m.morningTmin < cold.orangeBelowC) {
    level = Math.max(level, 1);
    reasons.push('froid');
  }

  const severity = weighted + Math.max(0, cold.tieBreakBelowC - m.morningTmin) * cold.tieBreakWeight;
  return { level, severity, reasons };
}

export function aggregate(scores) {
  const valid = scores.filter(s => s != null);
  if (valid.length === 0) return null;

  const counts = [0, 0, 0];
  for (const s of valid) counts[s.level]++;
  const max = Math.max(...counts);
  const level = counts.lastIndexOf(max); // égalité → niveau le plus haut

  const majority = valid.filter(s => s.level === level);
  const sev = valid.map(s => s.severity).sort((a, b) => a - b);
  const mid = sev.length >> 1;
  const severity = sev.length % 2 ? sev[mid] : (sev[mid - 1] + sev[mid]) / 2;
  const reasons = [...new Set(majority.flatMap(s => s.reasons))];

  return { level, agree: majority.length, total: valid.length, severity, reasons };
}
