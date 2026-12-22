// PianoMaster — Profil pédagogique d'un élève (fonction pure, testée)
//
// Construit, à partir des SEULES données enregistrées, ce que l'élève a réellement démontré : niveau validé, leçons
// suivies, état de chaque compétence (competencies.js, leçons + jeux + exercices + examens), exercices joués jusqu'au
// bout et leurs résultats récents, morceaux travaillés (meilleur résultat sur un passage COMPLET, et non sur quelques
// mesures), résultats des jeux, aides utilisées, défis récents et possibilités du matériel.
// Sert au choix des défis (daily-adaptive.js) et au mode « réviser mes acquis » des jeux.

import { SECURE } from './competencies.js';
import { notionsProfile } from './pedagogy.js';
import { handsOf } from '../../MIDI/Library/sorting.js';

/** Une séance compte comme passage complet : jouée (pas écoutée), sur au moins 90 % de l'exercice ou du morceau. */
export const FULL_COVERAGE = 0.9;
const DAY = 86400000;
const dayOf = (at) => String(at || '').slice(0, 10);
const daysBetween = (a, b) => (a && b ? Math.round((new Date(`${dayOf(b)}T12:00:00Z`) - new Date(`${dayOf(a)}T12:00:00Z`)) / DAY) : null);
const parse = (v) => { if (v == null || typeof v === 'object') return v; try { return JSON.parse(v); } catch { return null; } };

/**
 * `rank` : niveau validé (1 = Découverte … 6 = Virtuose) ; `lessonProgress` : { id: { completed } } ;
 * `competencyMap` : competencyMap(...) ; `sessions` : séances (récentes d'abord ou non) ; `pieces` : bibliothèque ;
 * `activities` : activity_results ; `challenges` : défis du jour précédents ; `hardware` : { midi, computerKeyboard } ;
 * `today` : AAAA-MM-JJ.
 */
export function buildLearnerProfile({ rank = 1, lessonProgress = {}, competencyMap = [], sessions = [], pieces = [], activities = [], challenges = [], hardware = {}, today = null, examParts = [] } = {}) {
  const r = Math.max(1, Math.min(6, Math.round(rank || 1)));
  const comp = new Map(competencyMap.map((c) => [c.id, c]));
  const taught = new Set(Object.entries(lessonProgress).filter(([, l]) => l?.completed).map(([id]) => id));

  // exercices générés joués : par type, par type + main, par type + niveau
  const exercises = new Map();
  const bump = (key, s, full) => {
    const e = exercises.get(key) || { attempts: 0, full: [], lastAt: null };
    e.attempts++;
    if (full) e.full.push({ at: s.started_at, accuracy: Number(s.accuracy) || 0 });
    if (!e.lastAt || String(s.started_at) > e.lastAt) e.lastAt = s.started_at;
    exercises.set(key, e);
  };
  const pieceStats = new Map();
  for (const s of sessions) {
    if (s.mode === 'listen') continue;
    const full = (s.coverage ?? 0) >= FULL_COVERAGE && (s.expected ?? 0) >= 5;
    const spec = parse(s.exercise);
    if (spec?.type) {
      bump(spec.type, s, full);
      bump(`${spec.type}:${spec.hands || 'R'}`, s, full);
      if (spec.level != null) bump(`${spec.type}@${spec.level}`, s, full);
    } else if (s.piece_id) {
      const p = pieceStats.get(s.piece_id) || { attempts: 0, full: [], lastAt: null, partialBest: 0 };
      p.attempts++;
      if (full) p.full.push({ at: s.started_at, accuracy: Number(s.accuracy) || 0, hands: s.hands, mode: s.mode });
      else p.partialBest = Math.max(p.partialBest, Number(s.accuracy) || 0);
      if (!p.lastAt || String(s.started_at) > p.lastAt) p.lastAt = s.started_at;
      pieceStats.set(s.piece_id, p);
    }
  }
  for (const e of exercises.values()) finalize(e, today);
  for (const p of pieceStats.values()) finalize(p, today);

  // résultats des jeux par jeu (manches enregistrées depuis la 1.5) et aides utilisées
  const games = new Map();
  let aided = 0;
  let answered = 0;
  for (const a of activities) {
    if (['hint', 'corrected', 'remediated'].includes(a.outcome)) aided++;
    if (a.outcome) answered++;
    const m = /^jeu:(.+)$/.exec(a.activity || '');
    if (!m) continue;
    const g = games.get(m[1]) || { rounds: 0, first: 0, levels: {}, lastAt: null, confusions: {} };
    g.rounds++;
    if (a.outcome === 'immediate' || a.outcome === 'hint') g.first++;
    const lv = a.detail?.level ?? 1;
    const L = (g.levels[lv] ||= { rounds: 0, first: 0 });
    L.rounds++;
    if (a.outcome === 'immediate' || a.outcome === 'hint') L.first++;
    if (!g.lastAt || String(a.at) > g.lastAt) g.lastAt = a.at;
    // confusions (réponse donnée ≠ attendue) : base des révisions ciblées
    if (a.detail?.first != null && a.detail?.expected != null && String(a.detail.first) !== String(a.detail.expected)) {
      const k = `${a.detail.expected}→${a.detail.first}`;
      g.confusions[k] = (g.confusions[k] || 0) + 1;
    }
    games.set(m[1], g);
  }
  for (const g of games.values()) g.rate = g.rounds ? g.first / g.rounds : null;

  const piecesOut = pieces.filter((p) => !p.missing && !p.deleted_at).map((p) => {
    const st = pieceStats.get(p.id) || null;
    return {
      id: p.id, title: p.title, level: Number.isFinite(Number(p.level)) ? Number(p.level) : null, polyphony: Number(p.max_polyphony) || null,
      hands: handsOf(p), source: p.source, // 1, 2 ou null (inconnu : traité prudemment comme deux mains)
      worked: Boolean(st?.full.length), fullBest: st?.best ?? null, recent: st?.recent ?? null, attempts: st?.attempts ?? 0, partialBest: st?.partialBest ?? 0, lastAt: st?.lastAt ?? null, elapsed: st?.elapsed ?? null,
      // meilleur passage complet joué à deux mains : preuve de coordination
      bothBest: st ? Math.max(0, ...st.full.filter((x) => x.hands === 'both').map((x) => x.accuracy)) || null : null,
    };
  });

  const recentChallenges = [...challenges].sort((a, b) => String(b.day).localeCompare(String(a.day))).filter((c) => !today || (daysBetween(c.day, today) ?? 99) >= 1).slice(0, 7)
    .map((c) => ({ day: c.day, kind: c.kind, activity: c.activityId || c.kind, category: c.category || null, completed: Boolean(c.completed) }));

  const secure = (id) => SECURE.has(comp.get(id)?.state);
  // 2.0 : notions enseignées et mains travaillées (modèle central, pedagogy.js)
  const notions = notionsProfile({ lessonProgress, competencyMap, examParts, sessions });
  return {
    rank: r, level: r - 1, taught, comp, secure, notions, exercises, games, pieces: piecesOut, recentChallenges,
    aids: { aided, answered, rate: answered ? aided / answered : null },
    hardware: { midi: Boolean(hardware.midi), simultaneous: hardware.simultaneous ?? (Boolean(hardware.midi) || hardware.computerKeyboard !== false) },
    dataPoints: answered + sessions.filter((s) => s.mode !== 'listen').length,
    today,
  };

  function finalize(e, t) {
    const full = e.full.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    e.best = full.length ? Math.max(...full.map((x) => x.accuracy)) : null;
    const last = full.slice(-3);
    e.recent = last.length ? last.reduce((s, x) => s + x.accuracy, 0) / last.length : null;
    e.fullAttempts = full.length;
    e.elapsed = t && e.lastAt ? daysBetween(e.lastAt, t) : null;
  }
}

/** Statistiques d'un exercice (type, `type:main` ou `type@niveau`) dans le profil, ou un objet vide. */
export function exerciseStats(profile, key) {
  return profile.exercises.get(key) || { attempts: 0, fullAttempts: 0, best: null, recent: null, lastAt: null, elapsed: null };
}
