// PianoMaster — Statistiques › Maîtrise actuelle (fonctions pures, testées)
//
// Distinction entre :
//   - l'historique complet (toutes les tentatives, jamais effacé) ;
//   - la performance récente (dernières séances, les plus récentes pesant davantage) ;
//   - la maîtrise actuelle (statut pédagogique) : une compétence est « acquise » seulement après plusieurs réussites
//     confirmées sur des séances différentes, jamais sur une seule réussite accidentelle ; une erreur ancienne reste
//     dans l'historique mais ne pénalise plus la maîtrise une fois la difficulté surmontée.
// Les séances antérieures à la version 1.2 ne contiennent pas les réussites par note : elles comptent dans
// l'historique des erreurs, mais pas dans le calcul de maîtrise (aucune valeur n'est inventée).

import { tx, PERCENT } from '../../Core/I18n/i18n.js';

export const MASTERY_RULES = Object.freeze({
  window: 4, // tentatives (séances) récentes prises en compte
  decay: 0.6, // poids d'une tentative par rapport à la suivante, plus récente
  acquired: 0.9, // précision d'une tentative pour qu'elle compte comme réussite confirmée
  recentMin: 0.85, // précision récente pondérée minimale pour « acquis »
  confirmations: 2, // séances distinctes réussies (≥ acquired) exigées dans la fenêtre
  lastMin: 0.8, // la dernière tentative ne doit pas être un échec
  progress: 0.7, // seuil de « en progrès »
  struggle: 0.6, // en dessous : difficulté réelle (sert aussi à repérer une difficulté surmontée)
  minVolume: 3, // notes jouées minimales pour qu'un échec isolé compte comme difficulté réelle
  windowVolume: 6, // notes jouées minimales sur la fenêtre récente pour déclarer « acquis » (pas de conclusion sur 2 notes)
});

export const MASTERY_STATUS = {
  none: { label: tx('Pas encore évalué'), order: 4 },
  new: { label: tx('En découverte'), order: 3 },
  struggling: { label: tx('À travailler'), order: 0 },
  progress: { label: tx('En progrès'), order: 1 },
  mastered: { label: tx('Acquis'), order: 2 },
};

const acc = (a) => (a.hits + a.errors ? a.hits / (a.hits + a.errors) : 0);

/**
 * Maîtrise d'un élément (note, mesure, exercice…) à partir de ses tentatives chronologiques
 * [{ at, hits, errors }] (une tentative = une séance). Retourne le statut et les indicateurs.
 */
export function itemMastery(attempts, rules = MASTERY_RULES) {
  const all = attempts.filter((a) => a.hits + a.errors > 0);
  const lifetime = all.reduce((s, a) => ({ hits: s.hits + a.hits, errors: s.errors + a.errors }), { hits: 0, errors: 0 });
  const out = {
    status: 'none', label: MASTERY_STATUS.none.label, recent: null, last: null, confirmations: 0, attempts: all.length,
    lifetime: { ...lifetime, accuracy: lifetime.hits + lifetime.errors ? lifetime.hits / (lifetime.hits + lifetime.errors) : null },
    overcame: false, trend: 0, lastAt: all.length ? all[all.length - 1].at ?? null : null,
  };
  if (!all.length) return out;
  const win = all.slice(-rules.window);
  let wSum = 0;
  let aSum = 0;
  win.forEach((a, i) => {
    const w = rules.decay ** (win.length - 1 - i);
    wSum += w;
    aSum += w * acc(a);
  });
  out.recent = aSum / wSum;
  out.last = acc(win[win.length - 1]);
  // réussites confirmées : séances distinctes réussies ; le volume total de notes de la fenêtre doit être suffisant
  out.confirmations = win.filter((a) => acc(a) >= rules.acquired).length;
  const winVolume = win.reduce((s, a) => s + a.hits + a.errors, 0);
  const older = win.slice(0, -1);
  out.trend = older.length ? out.last - older.reduce((s, a) => s + acc(a), 0) / older.length : 0;
  const volume = lifetime.hits + lifetime.errors;
  if (out.recent >= rules.recentMin && out.confirmations >= rules.confirmations && out.last >= rules.lastMin && winVolume >= rules.windowVolume) out.status = 'mastered';
  else if (volume < rules.minVolume || win.length < 2) out.status = out.recent < rules.struggle ? 'struggling' : 'new';
  else if (out.recent >= rules.progress) out.status = 'progress';
  else out.status = 'struggling';
  // difficulté surmontée : acquis aujourd'hui alors qu'une tentative antérieure significative était un échec net
  out.overcame = out.status === 'mastered' && all.slice(0, -rules.confirmations).some((a) => a.hits + a.errors >= rules.minVolume && acc(a) < rules.struggle);
  out.label = MASTERY_STATUS[out.status].label;
  return out;
}

/** Séances triées de la plus ancienne à la plus récente (listSessions les renvoie de la plus récente à la plus ancienne). */
const chronological = (sessions) => [...sessions].sort((a, b) => String(a.started_at).localeCompare(String(b.started_at)));

/**
 * Maîtrise par note (hauteur MIDI). Seules les séances 1.2+ (réussites par note connues) entrent dans la maîtrise ;
 * l'historique des erreurs couvre toutes les séances.
 */
export function pitchMastery(sessions, rules = MASTERY_RULES) {
  const attempts = new Map();
  const history = new Map();
  for (const s of chronological(sessions)) {
    for (const [p, n] of Object.entries(s.error_pitches || {})) history.set(Number(p), (history.get(Number(p)) || 0) + n);
    if (!s.hit_pitches) continue;
    const pitches = new Set([...Object.keys(s.hit_pitches), ...Object.keys(s.error_pitches || {})].map(Number));
    for (const p of pitches) {
      if (!attempts.has(p)) attempts.set(p, []);
      attempts.get(p).push({ at: s.started_at, hits: s.hit_pitches[p] || 0, errors: (s.error_pitches || {})[p] || 0 });
    }
  }
  const out = [];
  for (const p of new Set([...attempts.keys(), ...history.keys()])) {
    out.push({ pitch: p, historyErrors: history.get(p) || 0, ...itemMastery(attempts.get(p) || [], rules) });
  }
  return out.sort(byPriority);
}

/**
 * Maîtrise par mesure d'un morceau. Séances 1.2+ : réussites / erreurs exactes par mesure ; séances antérieures :
 * une mesure jouée sans erreur compte comme une réussite, avec erreurs comme un échec (déduit des données enregistrées).
 */
export function measureMastery(sessions, rules = MASTERY_RULES) {
  const attempts = new Map();
  const push = (m, a) => { if (!attempts.has(m)) attempts.set(m, []); attempts.get(m).push(a); };
  for (const s of chronological(sessions)) {
    if (s.measure_stats) {
      for (const [m, c] of Object.entries(s.measure_stats)) push(Number(m), { at: s.started_at, hits: c.hits, errors: c.errors });
    } else if (Array.isArray(s.played_measures) && s.played_measures.length) {
      // séances 1.1 : les réussites par mesure ne sont pas connues ; estimation à partir des réussites de la séance
      // réparties sur les mesures jouées (une seule erreur dans une mesure bien jouée n'est pas un échec complet)
      const errs = s.errors_by_measure || {};
      const perMeasure = Math.max(1, Math.round((s.hits || 0) / s.played_measures.length));
      for (const m of s.played_measures) push(Number(m), { at: s.started_at, hits: perMeasure, errors: errs[m] || 0 });
    }
  }
  return [...attempts.entries()].map(([measure, list]) => ({ measure, ...itemMastery(list, rules) })).sort(byPriority);
}

// ——— Difficultés ACTUELLES d'un morceau (2.0) ———
// Avant la 2.0, une mesure restait « à retravailler » tant que la moyenne pondérée de ses quatre dernières tentatives
// était faible, TOUTES séances confondues : un passage à 96 % en mode Attente, main droite, était noyé par une séance
// antérieure en mode Jeu à 5 % ou à deux mains, et l'accueil continuait d'afficher « mesures 1, 2, 3 à retravailler ».
// Règle 2.0 : on compare ce qui est comparable (mêmes mains, même famille de mode : Attente ou en mesure) sur les
// passages récents de la mesure, et l'on distingue :
//   confirmed  difficulté confirmée par des données récentes (dernier passage raté, ou deux passages moyens dont un raté) ;
//   improving  réussie au dernier passage après des difficultés : à confirmer (une réussite unique ne l'efface pas) ;
//   resolved   réussie aux deux derniers passages (ou réussie sans difficulté antérieure) ;
//   unclear    données mitigées ou insuffisantes : rien n'est affirmé.
export const DIFFICULTY_RULES = Object.freeze({ window: 4, success: 0.85, failure: 0.7, minErrors: 2, minNotes: 3 });
export const DIFFICULTY_STATUS = {
  confirmed: { label: tx('À retravailler'), text: tx('difficulté confirmée par les passages récents') },
  improving: { label: tx('À confirmer'), text: tx('réussie au dernier passage après des difficultés') },
  resolved: { label: tx('Réussie'), text: tx('réussie aux derniers passages') },
  unclear: { label: tx('À observer'), text: tx('données encore insuffisantes ou mitigées') },
};

/** Contexte comparable d'une séance : mains et famille de mode (attente / en mesure). */
export const contextOf = (s) => `${s.hands || 'R'}|${s.mode === 'play' ? 'play' : 'wait'}`;

/** Passages de chaque mesure d'un morceau (séances chronologiques, écoute exclue). */
function measureAttempts(sessions) {
  const out = new Map();
  for (const s of chronological(sessions)) {
    if (s.mode === 'listen') continue;
    const push = (m, a) => { if (!out.has(m)) out.set(m, []); out.get(m).push({ ...a, context: contextOf(s), at: s.started_at, session: s.id }); };
    if (s.measure_stats) for (const [m, c] of Object.entries(s.measure_stats)) push(Number(m), { hits: c.hits, errors: c.errors });
    else if (Array.isArray(s.played_measures) && s.played_measures.length) {
      const errs = s.errors_by_measure || {};
      const per = Math.max(1, Math.round((s.hits || 0) / s.played_measures.length));
      for (const m of s.played_measures) push(Number(m), { hits: per, errors: errs[m] || 0, estimated: true });
    }
  }
  return out;
}

/**
 * Difficultés actuelles d'un morceau dans un contexte (par défaut celui de la dernière séance jouée).
 * Retourne { context, items: [{ measure, status, label, reason, last }] } (mesures dans l'ordre du morceau).
 */
export function measureDifficulties(sessions, { context = null, rules = DIFFICULTY_RULES } = {}) {
  const played = chronological(sessions).filter((s) => s.mode !== 'listen' && (s.measure_stats || (Array.isArray(s.played_measures) && s.played_measures.length) || ((s.hits || 0) + (s.wrong || 0)) > 0));
  const ctxKey = context || (played.length ? contextOf(played[played.length - 1]) : null);
  const items = [];
  if (!ctxKey) return { context: null, items };
  const pct = (x) => `${Math.round(x * 100)}${PERCENT}`;
  for (const [measure, all] of measureAttempts(played)) {
    const list = all.filter((a) => a.context === ctxKey && a.hits + a.errors >= rules.minNotes).slice(-rules.window);
    if (!list.length) continue;
    const accOf = (a) => a.hits / (a.hits + a.errors);
    const ok = (a) => accOf(a) >= rules.success;
    const bad = (a) => accOf(a) < rules.failure && a.errors >= rules.minErrors;
    const last = list[list.length - 1];
    const prev = list[list.length - 2] || null;
    let status = 'unclear';
    if (bad(last)) status = 'confirmed';
    else if (prev && !ok(last) && !ok(prev) && (bad(last) || bad(prev))) status = 'confirmed';
    else if (ok(last)) status = list.slice(0, -1).some(bad) && !(prev && ok(prev)) ? 'improving' : 'resolved';
    const reason = status === 'confirmed'
      ? tx`${last.errors} erreur${last.errors > 1 ? 's' : ''} sur ${last.hits + last.errors} notes au dernier passage (${pct(accOf(last))})`
      : status === 'improving' ? tx`réussie au dernier passage (${pct(accOf(last))}) après des difficultés : à confirmer`
        : status === 'resolved' ? tx`réussie aux derniers passages (${pct(accOf(last))})` : tx`dernier passage à ${pct(accOf(last))}`;
    items.push({ measure, status, label: DIFFICULTY_STATUS[status].label, reason, last: { hits: last.hits, errors: last.errors, at: last.at }, attempts: list.length });
  }
  return { context: ctxKey, items: items.sort((a, b) => a.measure - b.measure) };
}

/** Mesures encore difficiles (difficulté CONFIRMÉE par les passages récents, même contexte), dans l'ordre du morceau. */
export function currentHardMeasures(sessions, max = 6, rules = DIFFICULTY_RULES) {
  return measureDifficulties(sessions, { rules }).items.filter((m) => m.status === 'confirmed').map((m) => m.measure).slice(0, max);
}

/** Maîtrise par main (séances 1.2+). */
export function handMastery(sessions, rules = MASTERY_RULES) {
  const out = {};
  for (const hand of ['R', 'L']) {
    const list = chronological(sessions).filter((s) => s.hand_stats?.[hand]).map((s) => ({ at: s.started_at, ...s.hand_stats[hand] }));
    out[hand] = itemMastery(list, rules);
  }
  return out;
}

/** Maîtrise par exercice ou leçon (séances sans morceau), regroupés par titre. */
export function exerciseMastery(sessions, rules = MASTERY_RULES) {
  const groups = new Map();
  for (const s of chronological(sessions)) {
    if (s.piece_id || s.mode === 'listen' || !(s.exercise || s.lesson_id)) continue;
    const key = s.title || s.lesson_id;
    if (!groups.has(key)) groups.set(key, { title: key, exercise: s.exercise || null, lessonId: s.lesson_id || null, attempts: [] });
    const g = groups.get(key);
    g.exercise = s.exercise || g.exercise;
    g.attempts.push({ at: s.started_at, hits: s.hits || 0, errors: (s.wrong || 0) + (s.misses || 0) });
  }
  return [...groups.values()].map(({ attempts, ...g }) => ({ ...g, ...itemMastery(attempts, rules) })).sort(byPriority);
}

/** Nature des erreurs cumulée (fausses notes, notes manquées, avance, retard…) sur un ensemble de séances. */
export function errorTypeTotals(sessions) {
  const out = {};
  for (const s of sessions) for (const [k, v] of Object.entries(s.error_types || {})) out[k] = (out[k] || 0) + (v || 0);
  return out;
}

/** Performance récente (N dernières séances évaluées) comparée à l'historique complet. */
export function recentPerformance(sessions, n = 10) {
  const evaluated = sessions.filter((s) => s.mode !== 'listen' && (s.expected || 0) + (s.wrong || 0) >= 5);
  const mean = (list) => (list.length ? list.reduce((x, s) => x + (s.accuracy || 0), 0) / list.length : null);
  const recent = chronological(evaluated).slice(-n);
  return { recent: mean(recent), recentCount: recent.length, lifetime: mean(evaluated), lifetimeCount: evaluated.length };
}

function byPriority(a, b) {
  return MASTERY_STATUS[a.status].order - MASTERY_STATUS[b.status].order || (a.recent ?? 1) - (b.recent ?? 1) || (b.historyErrors || 0) - (a.historyErrors || 0);
}
