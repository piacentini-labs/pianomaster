// PianoMaster — Moteur de révision personnalisée (fonctions pures, testées)
// Compose une séance à partir des résultats réels de l'élève : un exercice facile pour commencer, une compétence
// fragile, une notion récemment apprise, une ancienne notion à consolider (répétition espacée), un exercice plus
// exigeant, une synthèse. Seules des leçons déjà abordées et des exercices de niveau adapté sont proposés (jamais une
// notion jamais enseignée). La séance varie d'une fois à l'autre (graine) et selon les choix : durée, thème, main,
// difficulté.

import { tx } from '../../Core/I18n/i18n.js';
import { TEMPLATES, seedOf } from './challenges.js';

export const DURATIONS = {
  short: { label: tx('Courte (≈ 10 min)'), items: 3 },
  medium: { label: tx('Moyenne (≈ 20 min)'), items: 5 },
  deep: { label: tx('Approfondie (≈ 35 min)'), items: 7 },
};
/** Intervalles de répétition espacée (jours), selon le nombre de révisions réussies successives. */
export const INTERVALS = [1, 2, 4, 7, 14, 30];
const DAY = 86400000;
const days = (a, b) => Math.floor((new Date(b) - new Date(a)) / DAY);
const KEYS = [[0], [0, 7, 5], [0, 7, 5, 9], [7, 5, 2, 9, 4], [2, 4, 10, 3, 9], [11, 1, 6, 3, 8]];

/**
 * État de révision d'une leçon déjà abordée : jours écoulés, intervalle, échéance, fragilité.
 * `reviews` : dates (AAAA-MM-JJ) des séances de la leçon réussies avec ≥ 80 % de réussites autonomes.
 */
export function reviewState({ lastAt, reviews = [], fragile = false }, today) {
  const streak = reviews.length;
  const interval = INTERVALS[Math.min(streak, INTERVALS.length - 1)];
  const elapsed = lastAt ? days(String(lastAt).slice(0, 10), today) : 999;
  return { elapsed, interval, due: fragile || elapsed >= interval, fragile };
}

/** Séances de leçon par jour, à partir des résultats d'étapes (activity « lecon:<id> »). */
export function lessonHistory(activityResults) {
  const byLesson = new Map();
  for (const r of activityResults) {
    const m = /^lecon:(.+)$/.exec(r.activity || '');
    if (!m) continue;
    const id = m[1];
    const day = String(r.at).slice(0, 10);
    if (!byLesson.has(id)) byLesson.set(id, new Map());
    const d = byLesson.get(id);
    if (!d.has(day)) d.set(day, { immediate: 0, total: 0, failed: 0 });
    const x = d.get(day);
    x.total++;
    if (r.outcome === 'immediate') x.immediate++;
    if (r.outcome === 'failed' || r.outcome === 'corrected') x.failed++;
  }
  const out = {};
  for (const [id, d] of byLesson) {
    const list = [...d.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const good = list.filter(([, x]) => x.immediate / x.total >= 0.8).map(([day]) => day);
    // succès consécutifs depuis le dernier échec
    let streak = [];
    for (const [day, x] of list) streak = x.immediate / x.total >= 0.8 ? [...streak, day] : [];
    const last = list[list.length - 1];
    out[id] = { lastAt: last[0], reviews: streak, good, fragile: last[1].failed / last[1].total >= 0.3 };
  }
  return out;
}

/**
 * Plan de révision. `lessons` : [{ course, lesson }] ; `progress` : avancement des leçons (lesson_progress) ;
 * `activities` : résultats d'étapes ; `rank` : niveau (1–6) ; `taught` : leçons suivies ; `hardPieces` :
 * [{ id, title, hardMeasures }] ; `options` : { duration, course, hand, difficulty (-1, 0, 1) } ; `today`, `seed`.
 */
export function revisionPlan({ lessons, progress = {}, activities = [], rank = 1, taught = new Set(), hardPieces = [], options = {}, today, seed = 1 }) {
  const { duration = 'medium', course = null, hand = 'R', difficulty = 0 } = options;
  const n = DURATIONS[duration]?.items ?? 5;
  const s = seedOf(`${today}|${seed}|${duration}|${course}|${hand}|${difficulty}`);
  const r = (k) => seedOf(`${s}|${k}`);
  const history = lessonHistory(activities);
  const lvl = Math.max(1, Math.min(6, rank + difficulty));
  const keys = KEYS[lvl - 1];
  const known = lessons.filter(({ course: c, lesson }) => (!course || c === course) && (progress[lesson.id] || history[lesson.id]));
  const state = (l) => reviewState({ lastAt: history[l.id]?.lastAt || progress[l.id]?.updated_at, reviews: history[l.id]?.reviews || [], fragile: history[l.id]?.fragile || (progress[l.id] && !progress[l.id].completed) }, today);
  const lessonItem = (x, kind, why) => ({ kind, title: x.lesson.title, why, target: { route: 'lessons', params: { course: x.course, lesson: x.lesson.id } }, lessonId: x.lesson.id });
  const pick = (list, k) => list[r(k) % list.length];
  const used = new Set();
  const take = (list, k) => { const c = list.filter((x) => !used.has(x.lesson.id)); if (!c.length) return null; const x = pick(c, k); used.add(x.lesson.id); return x; };

  const items = [];
  const templates = TEMPLATES.filter((t) => t.minRank <= lvl && (t.minRank === 1 || taught.has(t.learn) || t.minRank < rank));
  const exercise = (t, k, kind, why, hard = false) => {
    const made = t.make(lvl, keys[r(k) % keys.length], r(k) % 1000);
    // main choisie (les exercices à deux mains restent à deux mains)
    const spec = { ...made.spec, hands: made.spec.hands === 'both' ? 'both' : hand === 'L' ? 'L' : 'R', title: tx`Révision — ${t.title}`, revision: true };
    if (spec.bpm) spec.bpm = Math.round(spec.bpm * (hard ? 1.1 : 0.85));
    return { kind, title: t.title, why, target: { route: 'player', params: { exercise: spec, mode: made.mode, returnTo: 'revision' } }, skills: t.skills };
  };
  // 1. échauffement : exercice facile
  const easy = templates.filter((t) => t.minRank <= Math.max(1, lvl - 1));
  items.push(exercise(pick(easy, 'echauffement'), 'echauffement', 'warmup', tx('Un exercice facile pour commencer en douceur.')));
  // 2. compétence fragile (dernière séance difficile ou leçon non validée)
  const fragile = known.filter((x) => state(x.lesson).fragile);
  const f = take(fragile, 'fragile');
  if (f) items.push(lessonItem(f, 'fragile', tx('Compétence fragile : vos derniers résultats montrent des erreurs.')));
  // 3. notion récemment apprise, arrivée à échéance (premiers intervalles)
  const recent = known.filter((x) => { const st = state(x.lesson); return st.due && st.elapsed <= 7; });
  const rc = take(recent, 'recente');
  if (rc) items.push(lessonItem(rc, 'recent', tx('Notion apprise récemment : la revoir maintenant la fixe durablement.')));
  // 4. ancienne notion à consolider (échéance de répétition espacée)
  const old = known.filter((x) => { const st = state(x.lesson); return st.due && st.elapsed > 7; }).sort((a, b) => state(b.lesson).elapsed - state(a.lesson).elapsed);
  const od = take(old.slice(0, 5), 'ancienne');
  if (od) items.push(lessonItem(od, 'old', tx`Notion à consolider : pas revue depuis ${state(od.lesson).elapsed} jours.`));
  // 5. exercice plus exigeant
  const hardT = templates.filter((t) => t.minRank >= Math.max(1, lvl - 1));
  items.push(exercise(pick(hardT.length ? hardT : templates, 'exigeant'), 'exigeant', 'challenge', tx('Un exercice plus exigeant, un peu plus rapide.'), true));
  // 6. synthèse : passage difficile d'un morceau, sinon mélodie / coordination
  const piece = hardPieces.length ? hardPieces[r('morceau') % hardPieces.length] : null;
  let synthesis;
  if (piece && !course) {
    const m = piece.hardMeasures[0];
    synthesis = { kind: 'synthesis', title: tx`${piece.title} — mesures ${Math.max(1, m - 1)} à ${m + 1}`, why: tx('Synthèse : un passage difficile de vos morceaux, au ralenti, en boucle.'), target: { route: 'player', params: { pieceId: piece.id, mode: 'wait', loopMeasures: [Math.max(1, m - 1), m + 1] } } };
  } else {
    const synth = templates.find((t) => t.kind === 'melody') || templates.find((t) => t.kind === 'hands') || pick(templates, 'synthese');
    synthesis = exercise(synth, 'synthese', 'synthesis', tx('Synthèse : plusieurs compétences réunies.'));
  }
  // assemblage : échauffement, puis les priorités (fragile, récente, ancienne, exigeante), complétées par des
  // révisions espacées ou une pratique variée, et la synthèse pour finir
  const [warmup, ...middle] = items;
  for (let k = 0; middle.length < n - 2 && k < 20; k++) {
    const extra = take(known.filter((x) => state(x.lesson).due), `extra${k}`) || take(known, `extra2${k}`);
    middle.push(extra ? lessonItem(extra, 'review', tx('Révision espacée.')) : exercise(pick(templates, `ex${k}`), `ex${k}`, 'practice', tx('Pratique variée.')));
  }
  return [warmup, ...middle.slice(0, Math.max(1, n - 2)), synthesis];
}
