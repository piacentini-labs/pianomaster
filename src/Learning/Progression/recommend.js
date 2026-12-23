// PianoMaster — Recommandations du programme (apprentissage adaptatif, fonctions pures, testées)
//
// Règles simples, ordonnées et explicables ; chaque proposition porte sa raison. Elles s'appuient sur la carte des
// compétences (competencies.js), donc uniquement sur des résultats d'étapes réellement enregistrés :
//   R0  Données insuffisantes (moins de MIN_RESULTS réponses) : aucune conclusion ; on suit l'ordre du programme.
//   R1  Réviser : compétence « à réviser » (deux erreurs de suite après des réussites, ou intervalle dépassé).
//   R2  Difficulté persistante (au moins STRUGGLE.attempts essais, dont STRUGGLE.failures non réussis, résultat
//       récent < STRUGGLE.rate) : prérequis pas encore assuré → leçon préparatoire ; sinon → la leçon la plus simple
//       qui exerce la compétence. Une erreur isolée ne déclenche jamais cette règle.
//   R3  Confirmer : compétence « pratiquée » un seul jour → la refaire un autre jour (répétition espacée).
//   R4  Nouvelle compétence : la plus facile dont les prérequis sont assurés, en variant les domaines.
//   R5  Répertoire : un morceau du catalogue qui met en pratique une compétence récemment réussie.
//   R6  (1.5) Confusions répétées entre deux notes dans les jeux de notes (au moins 2 fois parmi les 40 dernières
//       réponses) : révision ciblée de ces deux notes dans le jeu concerné.
// Depuis la 1.5, chaque proposition liée à une compétence indique aussi le jeu qui l'entraîne (`game`), s'il existe.

import { tx, PERCENT, quoted } from '../../Core/I18n/i18n.js';
import { COMPETENCIES, competencyLessons, SECURE } from './competencies.js';
import { repertoireFor } from '../Course/repertoire.js';
import { gamesFor, noteConfusions } from './evidence.js';

const FR_NOTES = [tx('Do'), tx('Do♯'), tx('Ré'), tx('Mi♭'), tx('Mi'), tx('Fa'), tx('Fa♯'), tx('Sol'), tx('La♭'), tx('La'), tx('Si♭'), tx('Si')];
const GAME_TITLES = { detective: tx('Le détective des notes'), puzzle: tx('Le puzzle du clavier'), course: tx('La course aux notes'), fugitives: tx('Les notes fugitives') };

export const RECOMMEND_RULES = Object.freeze({
  minResults: 6, // réponses enregistrées avant toute personnalisation
  struggle: { attempts: 4, failures: 2, rate: 0.5 },
  maxReview: 2,
  maxNew: 2,
});

const pct = (x) => `${Math.round(x * 100)}${PERCENT}`;
const target = (found) => (found ? { course: found.course, lesson: found.lesson.id, title: found.lesson.title, level: found.lesson.level } : null);

/** Leçon à proposer pour une compétence : la plus facile pas encore validée, sinon la plus facile. */
function lessonFor(c, lessonProgress = {}) {
  const list = competencyLessons(c);
  return target(list.find((x) => !lessonProgress[x.lesson.id]?.completed) || list[0]);
}

/**
 * Propositions pour un profil. `map` : competencyMap(...) ; `lessonProgress` : avancement des leçons ;
 * `catalog` : catalogue (facultatif, pour R5) ; `firstLesson` : { course, lesson, title } de départ du programme.
 * Retourne { enoughData, total, items: [{ rule, kind, title, reason, competency, lesson?, piece? }] }.
 */
export function recommend({ map, lessonProgress = {}, catalog = [], firstLesson = null, max = 5, rules = RECOMMEND_RULES, activities = [], noteName = (pc) => FR_NOTES[pc] }) {
  const byId = new Map(map.map((c) => [c.id, c]));
  const total = map.reduce((s, c) => s + c.attempts, 0);
  const items = [];
  const used = new Set();
  const push = (item) => {
    const key = item.lesson ? `${item.lesson.course}|${item.lesson.lesson}` : item.piece ? `piece|${item.piece.id}` : `game|${item.game?.id}|${(item.game?.focus || []).join(',')}`;
    if (used.has(key) || items.length >= max) return false;
    used.add(key);
    // jeu qui entraîne la même compétence (au niveau d'entrée), proposé en complément de la leçon
    if (!item.game && item.competency) {
      const g = gamesFor(item.competency)[0];
      if (g) item.game = { id: g.game, level: g.level, ...(g.focus ? { focus: g.focus } : {}), ...(g.clef ? { clef: g.clef } : {}) };
    }
    items.push(item);
    return true;
  };

  // R6 — confusions répétées entre deux notes (jeux) : révision ciblée, justifiée par les réponses enregistrées
  for (const c of noteConfusions(activities).slice(0, 1)) {
    const a = noteName(c.a);
    const b = noteName(c.b);
    push({ rule: 'R6', kind: 'game', title: tx`Réviser : ${a} et ${b}`, reason: tx`Réviser la reconnaissance des notes ${a} et ${b}, car les dernières tentatives montrent des confusions fréquentes (${c.count} fois sur les ${c.total} dernières réponses aux jeux de notes).`, competency: null, game: { id: c.game, level: [c.a, c.b].some((pc) => [1, 3, 6, 8, 10].includes(pc)) && c.game !== 'fugitives' ? 2 : 1, focus: [c.a, c.b], title: GAME_TITLES[c.game] || c.game } });
  }

  // R0 — pas assez de données : aucune conclusion sur les capacités de l'élève
  if (total < rules.minResults) {
    const start = map.filter((c) => c.state === 'undiscovered' && !c.requires.length).sort((a, b) => a.level - b.level);
    if (firstLesson) push({ rule: 'R0', kind: 'start', title: tx`Commencer : ${firstLesson.title}`, reason: tx`Moins de ${rules.minResults} réponses enregistrées : PianoMaster ne tire encore aucune conclusion sur vos capacités. Suivez l'ordre du programme (ou faites l'évaluation de départ si vous jouez déjà).`, competency: null, lesson: firstLesson });
    for (const c of start.slice(0, 2)) {
      const l = lessonFor(c, lessonProgress);
      if (l) push({ rule: 'R0', kind: 'start', title: l.title, reason: tx`Compétence de départ, sans prérequis : « ${c.title} ».`, competency: c.id, lesson: l });
    }
    return { enoughData: false, total, items };
  }

  // R1 — réviser (déclin d'abord, puis le plus grand dépassement d'échéance)
  const review = map.filter((c) => c.state === 'review').sort((a, b) => Number(Boolean(b.declining)) - Number(Boolean(a.declining)) || (a.dueIn ?? 0) - (b.dueIn ?? 0));
  let k = 0;
  for (const c of review) {
    if (k >= rules.maxReview) break;
    const l = lessonFor(c, {}); // réviser : la leçon la plus simple de la compétence
    if (l && push({ rule: 'R1', kind: 'review', title: tx`Réviser : ${c.title}`, reason: c.reason, competency: c.id, lesson: l })) k++;
  }

  // R2 — difficulté persistante : préparer (prérequis) ou simplifier
  const s = rules.struggle;
  const struggling = map.filter((c) => c.state === 'learning' && c.attempts >= s.attempts && c.failed + c.aided >= s.failures && (c.recent ?? 1) < s.rate)
    .sort((a, b) => (a.recent ?? 0) - (b.recent ?? 0));
  for (const c of struggling) {
    const weak = c.requires.map((r) => byId.get(r)).filter((p) => p && !SECURE.has(p.state));
    const facts = tx`« ${c.title} » reste difficile : ${c.attempts} essais, résultat récent ${pct(c.recent ?? 0)}.`;
    if (weak.length) {
      const p = weak.sort((a, b) => a.level - b.level)[0];
      const l = lessonFor(p, lessonProgress);
      if (l) push({ rule: 'R2', kind: 'prepare', title: tx`Préparer : ${l.title}`, reason: tx`${facts} Elle s'appuie sur « ${p.title} », pas encore assurée (${p.state === 'undiscovered' ? tx('jamais travaillée') : tx('en apprentissage')}) : commencez par là.`, competency: c.id, lesson: l });
    } else {
      const l = target(competencyLessons(c)[0]);
      if (l) push({ rule: 'R2', kind: 'easier', title: tx`Plus simple : ${l.title}`, reason: tx`${facts} Ses prérequis sont assurés : reprenez la leçon la plus simple qui l'exerce (niveau ${l.level}), avec de nouvelles questions.`, competency: c.id, lesson: l });
    }
  }

  // R3 — confirmer un autre jour ce qui n'a été réussi qu'une fois
  for (const c of map.filter((x) => x.state === 'practiced' && x.days < 2 && (x.elapsed ?? 0) >= 1).sort((a, b) => b.elapsed - a.elapsed).slice(0, 1)) {
    const l = lessonFor(c, {});
    if (l) push({ rule: 'R3', kind: 'confirm', title: tx`Confirmer : ${c.title}`, reason: c.reason, competency: c.id, lesson: l });
  }

  // R4 — nouvelles compétences dont les prérequis sont assurés, en variant les domaines
  const ready = map.filter((c) => c.state === 'undiscovered' && c.requires.every((r) => SECURE.has(byId.get(r)?.state)))
    .sort((a, b) => a.level - b.level || COMPETENCIES.indexOf(a) - COMPETENCIES.indexOf(b));
  const domains = new Set(items.map((x) => byId.get(x.competency)?.domain));
  let n = 0;
  for (const pass of [0, 1]) {
    for (const c of ready) {
      if (n >= rules.maxNew) break;
      if (pass === 0 && domains.has(c.domain)) continue;
      const l = lessonFor(c, lessonProgress);
      const why = c.requires.length ? tx`Prérequis assurés : ${c.requires.map((r) => quoted(byId.get(r).title)).join(', ')}.` : tx('Aucun prérequis.');
      if (l && push({ rule: 'R4', kind: 'new', title: tx`Découvrir : ${c.title}`, reason: tx`${why} C'est la suite logique de votre progression (niveau ${c.level}).`, competency: c.id, lesson: l })) { n++; domains.add(c.domain); }
    }
  }

  // R5 — mettre en pratique une compétence réussie dans un morceau du catalogue
  const succeeded = map.filter((c) => c.state === 'succeeded' || c.state === 'consolidated').sort((a, b) => String(b.lastAt).localeCompare(String(a.lastAt)));
  for (const c of succeeded) {
    if (items.length >= max) break;
    const found = competencyLessons(c).map((x) => ({ x, rep: repertoireFor(x.lesson, catalog, 1)[0] })).find((y) => y.rep);
    if (found && push({ rule: 'R5', kind: 'piece', title: tx`Mettre en pratique : ${found.rep.piece.title}`, reason: tx`Vous avez réussi « ${c.title} » : ce morceau (niveau ${found.rep.piece.level}) la met en pratique — ${found.rep.reason}.`, competency: c.id, piece: found.rep.piece })) break;
  }

  return { enoughData: true, total, items };
}

/** Résumé par état (tableau de bord). */
export function stateCounts(map) {
  const out = {};
  for (const c of map) out[c.state] = (out[c.state] || 0) + 1;
  return out;
}
