export const CONFIG = {
  maxPerWeek: 2,
  noticeDays: 2,
  horizonWorkdays: 4,
  windows: {
    // précipitation Open-Meteo à HH:00 = cumul de l'heure précédente
    morning: { precipHours: [8, 9], instantHours: [7, 8] },   // 7h30–8h30
    evening: { precipHours: [17, 18], instantHours: [17, 18] } // 16h45–18h00
  },
  rain: { eveningWeight: 0.6, redMm: 3, orangeMm: 1 },
  wind: { minRainMm: 0.5, gustKmh: 50 },
  cold: { redBelowC: 1, orangeBelowC: 3, tieBreakBelowC: 6, tieBreakWeight: 0.1 },
  models: ['meteofrance_seamless', 'ecmwf_ifs025', 'gfs_seamless', 'icon_seamless'],
  points: [
    { name: 'Pessac', lat: 44.806, lon: -0.631 },
    { name: 'Marcheprime', lat: 44.69, lon: -0.86 },
    { name: 'La Teste-de-Buch', lat: 44.630, lon: -1.145 }
  ]
};
