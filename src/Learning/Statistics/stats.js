// PianoMaster — Statistiques (fonctions pures, partagées)

/** Date locale « AAAA-MM-JJTHH:MM:SS » (les séances sont rangées par jour local). */
export function localIso(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

export function localDay(date = new Date()) {
  return localIso(date).slice(0, 10);
}

function addDays(day, n) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return localDay(d);
}

/** Séries de jours consécutifs : série en cours (aujourd'hui ou hier inclus) et meilleure série. */
export function streaks(days, today = localDay()) {
  const set = new Set(days);
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of [...set].sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, best };
}

/** Série de N jours (du plus ancien au plus récent) avec les secondes travaillées. */
export function lastDays(dayRows, n = 30, today = localDay()) {
  const map = new Map(dayRows.map((r) => [r.day, r]));
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const r = map.get(day);
    out.push({ day, seconds: r?.seconds || 0, sessions: r?.sessions || 0, accuracy: r?.accuracy ?? null });
  }
  return out;
}

export function weekSessions(dayRows, today = localDay()) {
  const start = addDays(today, -6);
  return dayRows.filter((r) => r.day >= start).reduce((s, r) => s + r.sessions, 0);
}

export function enrichSummary(summary, today = localDay()) {
  const { current, best } = streaks(summary.days.map((d) => d.day), today);
  const todayRow = summary.days.find((d) => d.day === today);
  return {
    ...summary,
    streak: current,
    bestStreak: best,
    todaySeconds: todayRow?.seconds || 0,
    weekSessions: weekSessions(summary.days, today),
    maxDayMinutes: Math.max(0, ...summary.days.map((d) => (d.seconds || 0) / 60)),
  };
}

/** Agrège les erreurs par note sur un ensemble de séances. */
export function errorPitchTotals(sessions) {
  const map = new Map();
  for (const s of sessions) for (const [p, n] of Object.entries(s.error_pitches || {})) map.set(Number(p), (map.get(Number(p)) || 0) + n);
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}
