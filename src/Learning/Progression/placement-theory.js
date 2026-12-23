// PianoMaster — Évaluation de départ : partie « théorie » (sans jouer, sans clavier MIDI)
// Questions à choix multiple tirées des leçons du programme, deux par niveau inférieur au niveau visé, du plus simple
// au plus exigeant. Elles se répondent à la souris ; leurs résultats sont présentés À PART des épreuves jouées :
// connaître une notion et savoir la jouer sont deux compétences différentes. Elles ne changent pas le point de départ
// conseillé (fondé sur le jeu) mais indiquent les leçons à revoir.

import { tx } from '../../Core/I18n/i18n.js';
import { allCourseLessons, findLesson } from '../Course/registry.js';
import { lessonSteps, rng, shuffle } from '../Course/course.js';
import { isKnowledgeStep } from '../Course/correction.js';
import { LEVELS, levelById } from './levels.js';

/** Niveau des leçons (0 à 4) correspondant à chaque niveau d'examen (rang 1 à 6). */
export const LESSON_LEVEL_OF_RANK = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 4 };

/** Question lisible sans clavier affiché (ni son à écouter, ni touches montrées, ni note à jouer), ≥ 3 réponses. */
const usable = (st) => isKnowledgeStep(st) && st.type === 'choice' && !st.listen && !st.show && st.choices.length >= 3;

/**
 * Questions de théorie vers le niveau visé : `perLevel` questions pour chaque niveau inférieur, de leçons différentes.
 * Retourne [{ levelId, levelTitle, lessonId, lessonTitle, prompt, choices, answer, explain, staff?, show? }].
 */
export function theoryQuestions(targetId, seed = 1, perLevel = 2) {
  const target = levelById(targetId);
  if (!target) throw new Error(tx('Niveau inconnu.'));
  const r = rng(seed);
  const lessons = allCourseLessons().map((x) => x.lesson);
  const out = [];
  for (const level of LEVELS.filter((l) => l.rank < target.rank)) {
    const pool = lessons.filter((l) => l.level === LESSON_LEVEL_OF_RANK[level.rank]);
    const picked = [];
    for (const l of shuffle(r, pool)) {
      if (picked.length >= perLevel) break;
      const q = lessonSteps(l, Math.floor(r() * 1e6) + 1).filter(usable);
      if (!q.length) continue;
      const st = q[Math.floor(r() * q.length)];
      picked.push({ levelId: level.id, levelTitle: level.title, lessonId: l.id, lessonTitle: l.title, prompt: st.prompt, choices: st.choices, answer: st.answer, explain: st.explain || '', staff: st.staff || null });
    }
    out.push(...picked);
  }
  return out;
}

/**
 * Bilan de la théorie : par niveau (réponses justes / questions) et leçons à revoir (questions manquées).
 * `answers` : réponse choisie pour chaque question (null = passée).
 */
export function theorySummary(questions, answers = []) {
  const byLevel = [];
  const review = [];
  questions.forEach((q, i) => {
    let row = byLevel.find((x) => x.levelId === q.levelId);
    if (!row) { row = { levelId: q.levelId, levelTitle: q.levelTitle, correct: 0, total: 0, skipped: 0 }; byLevel.push(row); }
    row.total++;
    const a = answers[i] ?? null;
    if (a == null) row.skipped++;
    else if (a === q.answer) row.correct++;
    else if (!review.some((x) => x.lessonId === q.lessonId)) review.push({ lessonId: q.lessonId, lessonTitle: q.lessonTitle });
  });
  const answered = questions.length - byLevel.reduce((s, x) => s + x.skipped, 0);
  return { byLevel, review, correct: byLevel.reduce((s, x) => s + x.correct, 0), answered, total: questions.length };
}

/**
 * Conseils de l'évaluation de départ, par règles explicites (aucun jugement global) :
 *  · points forts : épreuves jouées réussies, niveaux de théorie sans faute ;
 *  · à revoir : niveaux de théorie à moins de la moitié de bonnes réponses ;
 *  · raison du point de départ : la première épreuve JOUÉE non réussie (la théorie ne fait pas descendre ni monter) ;
 *  · écart théorie / jeu : théorie solide au-delà du niveau conseillé → priorité au clavier ; théorie fragile en
 *    dessous → revoir le solfège (jouer d'oreille est un atout, pas un défaut) ;
 *  · données insuffisantes (rien de joué, théorie passée) → départ prudent, révisable.
 * `outcome` : placementOutcome ; `theory` : theorySummary ou null ; `played` : nombre d'épreuves jouées.
 */
export function placementAdvice(targetId, outcome, theory, played = 1) {
  const rank = (id) => levelById(id)?.rank ?? 1;
  const title = (id) => levelById(id)?.title || id;
  const recommended = outcome?.recommended || 'decouverte';
  const strengths = (outcome?.validated || []).map((id) => tx`Épreuve jouée du niveau ${title(id)} réussie`);
  const review = [];
  const notes = [];
  for (const x of theory?.byLevel || []) {
    const answered = x.total - x.skipped;
    if (answered && x.correct === x.total) strengths.push(tx`Théorie du niveau ${x.levelTitle} : sans faute`);
    else if (answered && x.correct < x.total / 2) review.push(tx`Notions du niveau ${x.levelTitle}`);
  }
  const insufficient = !played && (!theory || !theory.answered);
  const reason = insufficient
    ? tx('Peu d\'éléments ont été observés : départ prudent au niveau Découverte, à réviser dès que vous voulez (l\'évaluation peut être reprise).')
    : outcome?.failedSkill
      ? tx`Point de départ conseillé : ${title(recommended)}, premier niveau dont l'épreuve jouée « ${outcome.failedSkill} » n'est pas encore réussie. Une seule épreuve manquée ne dit pas que vous « n'y arrivez pas » : elle indique où reprendre.`
      : tx`Toutes les épreuves jouées jusqu'au niveau visé sont réussies : vous pouvez commencer au niveau ${title(recommended)}.`;
  const strongAbove = (theory?.byLevel || []).some((x) => rank(x.levelId) >= rank(recommended) && x.total && x.correct === x.total);
  const weakBelow = (theory?.byLevel || []).some((x) => rank(x.levelId) < rank(recommended) && x.total - x.skipped > 0 && x.correct < x.total / 2);
  if (strongAbove && outcome?.failedSkill) notes.push(tx('Vos connaissances théoriques sont en avance sur votre jeu : privilégiez la pratique au clavier (régularité, technique) ; les leçons de théorie vous iront vite.'));
  if (weakBelow) notes.push(tx('Vous jouez plus loin que ce que la théorie montre : jouer d\'oreille est un atout ; revoyez les notions indiquées pour lire plus facilement.'));
  return { recommended: insufficient ? 'decouverte' : recommended, reason, strengths, review, notes, theoryLessons: (theory?.review || []).slice(0, 4) };
}

/**
 * Bilan reçu de l'interface, contrôlé avant enregistrement : niveaux et leçons connus, nombres entiers cohérents.
 * Retourne null si la forme est invalide (rien n'est enregistré).
 */
export function sanitizeTheory(t) {
  const int = (v) => (Number.isInteger(v) && v >= 0 && v <= 100 ? v : null);
  if (!t || !Array.isArray(t.byLevel) || !Array.isArray(t.review)) return null;
  const byLevel = [];
  for (const x of t.byLevel.slice(0, LEVELS.length)) {
    const level = levelById(x?.levelId);
    const [correct, total, skipped] = [int(x?.correct), int(x?.total), int(x?.skipped)];
    if (!level || correct == null || total == null || skipped == null || correct + skipped > total) return null;
    byLevel.push({ levelId: level.id, levelTitle: level.title, correct, total, skipped });
  }
  const review = t.review.slice(0, 40).map((x) => findLesson(x?.lessonId)?.lesson).filter(Boolean).map((l) => ({ lessonId: l.id, lessonTitle: l.title }));
  const total = byLevel.reduce((s, x) => s + x.total, 0);
  const skipped = byLevel.reduce((s, x) => s + x.skipped, 0);
  return { byLevel, review, correct: byLevel.reduce((s, x) => s + x.correct, 0), answered: total - skipped, total };
}
