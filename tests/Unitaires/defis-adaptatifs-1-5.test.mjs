// 1.5 — Défis adaptés à l'élève : profils fictifs (Découverte, Débutant, main droite, coordination naissante,
// Intermédiaire, Avancé, Virtuose, sans historique, peu de données, résultats contradictoires, souris seule).
// On vérifie le CONTENU des défis (prérequis, mains, notes simultanées, niveau des morceaux, objectifs, variété), pas
// seulement qu'un défi apparaît.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLearnerProfile } from '../../src/Learning/Progression/learner-profile.js';
import {
  ACTIVITIES, adaptiveChallenge, adaptiveWeekly, accessibility, candidatesFor, challengeSuitable, gameChallengeResult, goalFor, pieceSuitability, activityById, ENGINE_VERSION,
} from '../../src/Learning/Progression/daily-adaptive.js';
import { challengeFor, challengeResult, challengeRemediation, weeklyStepResult } from '../../src/Learning/Progression/challenges.js';
import { competencyMap, competencyOf } from '../../src/Learning/Progression/competencies.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { allLessons } from '../../src/Learning/Progression/path.js';
import { findLesson, MODULES, prerequisitesOf } from '../../src/Learning/Course/registry.js';
import { gameById } from '../../src/Learning/Games/games.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';
import { LEVELS } from '../../src/Learning/Progression/levels.js';

// 2.0 — Mises à jour justifiées de ce fichier (règles pédagogiques modifiées volontairement, voir
// docs/moteur-pedagogique.md) :
//   - un élève sans aucune leçon ne reçoit plus d'exercices « d'entraînement » sur des notions jamais enseignées, mais
//     un défi de DÉCOUVERTE (leçon) annoncé comme tel ; les profils fictifs reçoivent donc les leçons qui enseignent les
//     notions supposées acquises ;
//   - le jeu à deux mains exige une leçon de coordination (et chaque main travaillée) ;
//   - un jeu réussi un seul jour ne suffit plus à « enseigner » une autre notion (le détective n'apprend pas les noms).
/** Programme réel (ordre des modules, prérequis conseillés), comme dans l'application. */
const PROGRAM = MODULES.flatMap((m) => m.items).map(([course, id]) => ({ id, course, title: findLesson(id).lesson.title, minutes: findLesson(id).lesson.minutes, prereqs: prerequisitesOf(id) }));
/** Débutant ayant suivi les premières leçons (clavier, noms des notes, grave / aigu, doigts, position de Do). */
const BEGINNER = { rank: 1, lessons: ['ba-01', 'cours-01', 'cours-04', 'or-01', 'doig-01', 'doig-02'] };

const TODAY = '2026-10-20';
const DAYS = Array.from({ length: 28 }, (_, i) => new Date(Date.UTC(2026, 9, 5 + i)).toISOString().slice(0, 10));
const ago = (d, base = TODAY) => new Date(new Date(`${base}T10:00:00Z`).getTime() - d * 86400000).toISOString().slice(0, 19);

// ——— Fabrique de données fictives ———
const ex = (spec, accuracy, daysAgo = 2, extra = {}) => ({ exercise: spec, mode: spec.type === 'rhythm' || spec.type === 'hanon' ? 'play' : 'wait', accuracy, coverage: 1, expected: 20, started_at: ago(daysAgo), completed: true, ...extra });
const pieceSession = (pieceId, accuracy, coverage, daysAgo = 2, hands = 'both') => ({ piece_id: pieceId, mode: 'wait', accuracy, coverage, expected: 60, started_at: ago(daysAgo), hands });
const lessonResults = (lesson, capacity, n, outcome = 'immediate', days = [1, 3, 9]) => Array.from({ length: n }, (_, i) => ({ skill: `${lesson}:x`, activity: `lecon:${lesson}`, outcome, at: ago(days[i % days.length]), detail: { capacity } }));
const gameRounds = (game, level, n, okRate, competency, daysAgo = 2) => Array.from({ length: n }, (_, i) => ({ skill: competency, activity: `jeu:${game}`, outcome: i < Math.round(n * okRate) ? 'immediate' : 'failed', at: ago(daysAgo), detail: { competency, level, game } }));
const LIBRARY = [
  { id: 1, title: 'Au clair de la lune', level: 1, max_polyphony: 2, hands_info: 'deux mains' },
  { id: 2, title: 'Frère Jacques', level: 2, max_polyphony: 2, hands_info: 'deux mains' },
  { id: 4, title: 'Ode à la joie', level: 1, max_polyphony: 2, hands_info: 'deux mains' },
  { id: 9, title: 'Premiers pas (Do, Ré, Mi)', level: 0, max_polyphony: 1, hands_info: 'main droite' },
  { id: 5, title: 'Lettre à Élise (début)', level: 3, max_polyphony: 4, hands_info: 'deux mains' },
  { id: 17, title: 'Prélude op. 28 n° 20', level: 4, max_polyphony: 7 },
  { id: 20, title: 'Clair de lune', level: 5, max_polyphony: 9 },
  { id: 22, title: 'Für Elise (complète)', level: 5, max_polyphony: 6 },
];

function profile({ rank = 1, lessons = [], sessions = [], activities = [], pieces = LIBRARY, challenges = [], hardware = { midi: true }, today = TODAY, examParts = [] } = {}) {
  const lessonProgress = Object.fromEntries(lessons.map((id) => [id, { completed: 1 }]));
  return buildLearnerProfile({ rank, lessonProgress, competencyMap: competencyMap(activities, today), sessions, pieces, activities, challenges, hardware, today, examParts });
}
/** Épreuves d'examen réussies des niveaux 1 à n (profil fictif ayant réellement validé ses niveaux). */
const passedExams = (n) => LEVELS.slice(0, n).flatMap((l) => l.exam.map((p) => ({ part_id: p.id, passed: true, accuracy: 95, taken_at: ago(20) })));

/** Défis de 28 jours consécutifs, chacun tenant compte des défis précédents (variété). */
function month(opts, pid = 7) {
  const out = [];
  for (const day of DAYS) {
    const p = profile({ ...opts, today: day, challenges: out.map((c) => ({ day: c.day, kind: c.kind, activityId: c.activityId, category: c.category })) });
    out.push(adaptiveChallenge({ profile: p, profileId: pid, day, lessonTitle: (id) => id, program: PROGRAM }));
  }
  return out;
}

/** Règles communes : le défi est jouable, son objectif et sa mesure sont annoncés, sa raison aussi. */
function assertWellFormed(c, ctx = '') {
  assert.equal(c.engine, ENGINE_VERSION, ctx);
  assert.ok(c.why && c.why.length > 20, `${ctx} raison`);
  // 2.0 : défi de découverte = une leçon à valider (objectif de la leçon), annoncée comme une découverte
  if (c.kind === 'lesson') { assert.ok(c.lesson?.id && c.category === 'discover' && /découverte/i.test(c.description), `${ctx} découverte`); return; }
  assert.ok(c.measure && c.goal > 0 && c.goal <= 100, `${ctx} mesure et objectif`);
  if (c.spec) assert.ok(generateExercise(c.spec).notes.length >= 4, `${ctx} exercice jouable`);
  if (c.game) assert.ok(gameById(c.game.id) && c.game.goalCount <= c.game.rounds, `${ctx} jeu`);
}

const pieceOf = (c) => LIBRARY.find((x) => x.id === c.pieceId);
const rankOf = (c) => activityById(c.activityId)?.rank ?? null;

test('catalogue : prérequis et leçons existants, compétences de la carte, jeux existants', () => {
  const pathIds = new Set(allLessons().map((l) => l.id));
  for (const a of ACTIVITIES) {
    assert.ok(pathIds.has(a.learn) || findLesson(a.learn), `${a.id} → leçon ${a.learn}`);
    for (const id of a.competencies) assert.ok(competencyOf(id), `${a.id} → ${id}`);
    if (a.rank > 1) assert.ok(a.requires.length > 0, `${a.id} : une activité au-delà de Découverte doit déclarer ses prérequis`);
    for (const group of a.requires) for (const t of group) {
      const [k, v] = t.split(':');
      if (k === 'l') assert.ok(pathIds.has(v) || findLesson(v), `${a.id} : leçon ${v}`);
      if (k === 'c') assert.ok(competencyOf(v), `${a.id} : compétence ${v}`);
      if (k === 'g') assert.ok(gameById(v.split('@')[0]), `${a.id} : jeu ${v}`);
    }
    if (a.game) assert.ok(gameById(a.game.id), a.id);
    else assert.ok(generateExercise(a.make(0, 1, null).spec).notes.length >= 4, a.id);
  }
});

test('un élève Découverte ne reçoit jamais Clair de lune ni un morceau trop difficile', () => {
  // scénario d'essai : deux morceaux difficiles joués en partie seulement
  const sessions = [pieceSession(20, 80, 0.2, 1), pieceSession(22, 78, 0.1, 1), pieceSession(2, 94, 1, 3), pieceSession(1, 98, 1, 1), pieceSession(17, 67, 0.9, 6),
    ex({ type: 'reading', key: 0, hands: 'R', level: 1, seed: 3 }, 100, 1), ex({ type: 'scale', key: 0, hands: 'R', scale: 'major' }, 94, 5)];
  const list = month({ rank: 1, lessons: ['dec-1', 'cours-07-p1'], sessions });
  for (const c of list) {
    assertWellFormed(c, c.day);
    if (c.pieceId) {
      const p = pieceOf(c);
      // un niveau au-dessus seulement en « un peu plus exigeant », justifié (Au clair de la lune réussi en entier à 98 %)
      assert.ok(p.level <= 0 || (c.category === 'stretch' && p.level === 1), `${c.day} : ${p.title} (niveau ${p.level}) proposé à un Découverte`);
      assert.ok(p.max_polyphony <= 2, `${c.day} : trop de notes simultanées`);
    }
    if (c.spec) assert.notEqual(c.spec.hands, 'both', `${c.day} : deux mains sans coordination démontrée`);
    assert.ok(![20, 22, 17, 5].includes(c.pieceId), c.day);
  }
  // l'ancien moteur, corrigé, n'accepte plus non plus de morceau au-dessus du niveau
  for (const day of DAYS) assert.notEqual(challengeFor({ profileId: 1, day, rank: 1, improvable: [{ id: 20, title: 'Clair de lune', best: 80, level: 5 }, { id: 2, title: 'Frère Jacques', best: 90, level: 2 }] }).kind, 'improve');
});

test('pieceSuitability : niveau, notes simultanées, mains, matériel', () => {
  // 2.0 : jouer un morceau suppose d'avoir appris à trouver les notes (leçon « Do, Ré, Mi… »)
  assert.equal(pieceSuitability({ level: 0, polyphony: 1, hands: 1 }, profile({ rank: 1 })).ok, false, 'aucune leçon : pas de morceau en défi');
  const dec = profile({ rank: 1, lessons: ['cours-04'] });
  assert.equal(pieceSuitability({ level: 5, polyphony: 9, hands: null }, dec).ok, false);
  assert.match(pieceSuitability({ level: 5, polyphony: 9, hands: null }, dec).reason, /au-dessus/);
  assert.equal(pieceSuitability({ level: 0, polyphony: 1, hands: 1 }, dec).ok, true);
  assert.deepEqual(pieceSuitability({ level: 0, polyphony: 2, hands: 2 }, dec).hands, 'R', 'deux mains sans coordination : main droite seule');
  assert.equal(pieceSuitability({ level: null, polyphony: 1 }, dec).ok, false, 'niveau inconnu : prudence');
  // main droite, main gauche et coordination enseignées (doig-02 : deux mains séparément ; co-01 : alterner les mains)
  const taught = ['cours-04', 'doig-02', 'co-01'];
  const inter = profile({ rank: 4, lessons: taught });
  assert.equal(pieceSuitability({ level: 3, polyphony: 4, hands: 2 }, inter).ok, true);
  assert.equal(pieceSuitability({ level: 3, polyphony: 4, hands: 2 }, inter).hands, 'both');
  assert.equal(pieceSuitability({ level: 3, polyphony: 6, hands: 2 }, inter).ok, false, 'trop de notes simultanées pour le niveau');
  const mouse = profile({ rank: 4, lessons: taught, hardware: { midi: false, computerKeyboard: false } });
  assert.equal(pieceSuitability({ level: 2, polyphony: 3, hands: 2 }, mouse).ok, false, 'souris seule : pas d\'accords');
  // défaut évité : sans coordination apprise, la vérification « souris seule » s'applique aussi (main droite seule)
  const mouseDec = profile({ rank: 2, lessons: ['cours-04'], hardware: { midi: false, computerKeyboard: false } });
  assert.equal(pieceSuitability({ level: 1, polyphony: 2, hands: 2 }, mouseDec).ok, false);
});

/** Morceau élémentaire : niveau Découverte, une main, une note à la fois (accessible sans prérequis). */
const elementaryPiece = (c) => c.pieceId && pieceOf(c).level === 0 && pieceOf(c).max_polyphony <= 1 && c.hands === 'R';

test('profil sans historique : uniquement des défis de DÉCOUVERTE (leçons), jamais un faux entraînement', () => {
  // 2.0 : avant, un débutant absolu recevait des exercices « nouveauté » sur des notions jamais enseignées
  const list = month({ rank: 1 });
  for (const c of list) {
    assertWellFormed(c, c.day);
    assert.equal(c.kind, 'lesson', `${c.day} : ${c.title}`);
    assert.equal(c.category, 'discover');
    assert.equal(c.pieceId, undefined, `${c.day} : pas de morceau sans leçon`);
    assert.ok((prerequisitesOf(c.lesson.id) || []).length === 0, `${c.day} : ${c.lesson.id} a des prérequis non validés`);
  }
  // variété : jamais la même leçon deux jours de suite quand une autre leçon accessible existe
  for (let i = 1; i < list.length; i++) assert.notEqual(list[i].activityId, list[i - 1].activityId, list[i].day);
  // une fois les premières leçons validées, des activités d'entraînement sur ces notions apparaissent
  const after = month({ rank: 1, lessons: ['ba-01', 'cours-01', 'cours-02', 'cours-03', 'cours-04', 'doig-01'] });
  assert.ok(after.some((c) => c.kind !== 'lesson'), 'entraînement sur des notions enseignées');
  for (const c of after.filter((x) => x.kind !== 'lesson')) assert.notEqual(c.spec?.hands, 'both', c.day);
  const sunday = after.find((c) => new Date(`${c.day}T12:00:00`).getDay() === 0 && c.kind !== 'lesson');
  if (sunday) assert.notEqual(sunday.spec?.octaves, 2, 'pas de gamme sur deux octaves pour un débutant');
});

test('Débutant jouant principalement de la main droite : pas de deux mains, progression de la main droite', () => {
  const sessions = [
    ex({ type: 'fiveFinger', key: 0, hands: 'R', level: 0 }, 96, 1), ex({ type: 'fiveFinger', key: 0, hands: 'R', level: 0 }, 94, 4),
    ex({ type: 'reading', key: 0, hands: 'R', level: 1, seed: 2 }, 92, 2), ex({ type: 'reading', key: 0, hands: 'R', level: 0, seed: 4 }, 98, 6),
    pieceSession(9, 95, 1, 3, 'R'),
  ];
  const list = month({ rank: 2, lessons: ['dec-1', 'dec-2', 'not-1', 'not-2'], sessions });
  for (const c of list) {
    assertWellFormed(c, c.day);
    if (c.spec) assert.notEqual(c.spec.hands, 'both', `${c.day} : ${c.title}`);
    if (c.pieceId) assert.equal(c.hands, 'R', `${c.day} : morceau à deux mains sans coordination`);
    if (c.pieceId) assert.ok(pieceOf(c).level <= 1);
  }
  const ids = new Set(list.map((c) => c.activityId));
  assert.ok(['lecture-octave', 'cinq-doigts-sol', 'intervalles-tonique'].some((id) => ids.has(id)), `nouveautés de la main droite : ${[...ids]}`);
});

test('Débutant commençant la coordination : deux mains seulement après une leçon de coordination', () => {
  const sessions = [ex({ type: 'fiveFinger', key: 0, hands: 'R', level: 0 }, 92, 2), ex({ type: 'fiveFinger', key: 0, hands: 'L', level: 0 }, 86, 1), ex({ type: 'reading', key: 0, hands: 'R', level: 1, seed: 2 }, 90, 3)];
  // 2.0 : chaque main travaillée séparément ne suffit pas : la coordination doit avoir été enseignée
  const p = profile({ rank: 2, lessons: ['dec-2', 'dec-3', 'not-2'], sessions });
  assert.equal(accessibility(activityById('deux-mains-cinq'), p).ok, false);
  assert.match(accessibility(activityById('deux-mains-cinq'), p).reason, /deux mains/);
  for (const c of month({ rank: 2, lessons: ['dec-2', 'dec-3', 'not-2'], sessions })) assert.notEqual(c.spec?.hands, 'both', c.day);
  // après la leçon « Alterner les mains » : les premiers pas à deux mains deviennent accessibles
  const coord = ['dec-2', 'dec-3', 'not-2', 'co-01'];
  const q = profile({ rank: 2, lessons: coord, sessions });
  assert.equal(accessibility(activityById('deux-mains-cinq'), q).ok, true);
  assert.equal(accessibility(activityById('mains-contraire'), q).ok, false, 'mouvement contraire : rang trop élevé / prérequis non démontré');
  const list = month({ rank: 2, lessons: coord, sessions });
  assert.ok(list.some((c) => c.activityId === 'deux-mains-cinq'), 'coordination proposée au moins une fois sur le mois');
  // sans clavier MIDI ni clavier d'ordinateur : impossible de jouer deux notes ensemble à la souris
  const mouse = profile({ rank: 2, lessons: coord, sessions, hardware: { midi: false, computerKeyboard: false } });
  assert.equal(accessibility(activityById('deux-mains-cinq'), mouse).ok, false);
  assert.ok(candidatesFor(mouse).every((c) => !c.activity?.simultaneous));
});

test('Intermédiaire et Avancé : activités de leur niveau, morceaux adaptés, objectifs différenciés', () => {
  const base = [
    ex({ type: 'scale', key: 0, hands: 'both', scale: 'major' }, 93, 2), ex({ type: 'scale', key: 0, hands: 'R', scale: 'major' }, 96, 5),
    ex({ type: 'chords', key: 0, hands: 'R' }, 90, 3), ex({ type: 'reading', key: 0, hands: 'R', level: 2, seed: 5 }, 95, 4),
    ex({ type: 'rhythm', key: 0, hands: 'R', level: 1, seed: 2 }, 88, 2), ex({ type: 'fiveFinger', key: 0, hands: 'both', level: 0 }, 90, 8),
    pieceSession(4, 91, 1, 6), pieceSession(2, 82, 1, 2), pieceSession(5, 76, 1, 1),
  ];
  const inter = month({ rank: 4, lessons: ['dm-1', 'acc-1', 'not-4', 'ryt-1'], sessions: base });
  for (const c of inter) {
    assertWellFormed(c, c.day);
    if (c.pieceId) assert.ok(pieceOf(c).level <= 3 || (c.category === 'stretch' && pieceOf(c).level === 4), `${c.day} : ${pieceOf(c).title}`);
    assert.notEqual(c.pieceId, 20);
  }
  const ranks = inter.map(rankOf).filter((r) => r != null);
  assert.ok(ranks.filter((r) => r >= 3).length >= ranks.length * 0.5, `Intermédiaire : activités trop faciles (${ranks})`);
  assert.ok(new Set(inter.map((c) => c.goal)).size >= 3, `objectifs différenciés : ${[...new Set(inter.map((c) => c.goal))]}`);
  const adv = month({ rank: 5, lessons: ['dm-1', 'acc-1', 'not-4', 'int-5'], sessions: [...base, ex({ type: 'hanon', key: 0, hands: 'R' }, 90, 3), ex({ type: 'sight', key: 0, hands: 'R', level: 1, seed: 1 }, 85, 2)] });
  for (const c of adv) assertWellFormed(c, c.day);
  assert.ok(adv.map(rankOf).filter((r) => r != null).every((r) => r >= 3 || adv.find((c) => rankOf(c) === r)?.category !== 'new'), 'Avancé : pas de nouveautés de Découverte');
});

test('Virtuose : jamais systématiquement des exercices de découverte', () => {
  const sessions = [
    ex({ type: 'scale', key: 2, hands: 'both', scale: 'major', octaves: 2 }, 97, 2), ex({ type: 'scale', key: 11, hands: 'both', scale: 'major', octaves: 2 }, 92, 9),
    ex({ type: 'hanon', key: 0, hands: 'both' }, 93, 3), ex({ type: 'hanon', key: 0, hands: 'R' }, 98, 12),
    ex({ type: 'inversions', key: 0, hands: 'R' }, 95, 4), ex({ type: 'sight', key: 0, hands: 'R', level: 2, seed: 4 }, 90, 1),
    pieceSession(17, 88, 1, 5), pieceSession(22, 84, 1, 2), pieceSession(20, 79, 1, 1),
  ];
  // 2.0 : un Virtuose a réellement réussi les épreuves des niveaux précédents (notions et mains démontrées)
  const list = month({ rank: 6, sessions, examParts: passedExams(5) });
  for (const c of list) assertWellFormed(c, c.day);
  const easy = list.filter((c) => rankOf(c) != null && rankOf(c) <= 2);
  assert.ok(easy.length <= 2, `Virtuose : ${easy.length} défis de niveau Découverte / Débutant (${easy.map((c) => c.activityId)})`);
  assert.ok(list.some((c) => c.pieceId === 20 || c.pieceId === 22 || c.pieceId === 17), 'le répertoire avancé est proposé à un Virtuose');
});

test('peu de données et résultats contradictoires : prudence et retravail ciblé', () => {
  // une seule séance : aucune conclusion hâtive, rien au-delà de la découverte
  const few = month({ rank: 1, sessions: [ex({ type: 'fiveFinger', key: 0, hands: 'R', level: 0 }, 70, 1)] });
  // 2.0 : un exercice libre sans leçon ne fait pas d'une notion un acquis : découverte (leçon) uniquement
  for (const c of few) assert.ok(c.kind === 'lesson' || activityById(c.activityId)?.rank === 1 || elementaryPiece(c), `${c.day} : ${c.activityId}`);
  // validé Intermédiaire par l'évaluation de départ, la lecture enseignée (not-1), mais elle échoue régulièrement
  const sessions = [ex({ type: 'reading', key: 0, hands: 'R', level: 1, seed: 1 }, 52, 1), ex({ type: 'reading', key: 0, hands: 'R', level: 1, seed: 2 }, 58, 3), ex({ type: 'reading', key: 0, hands: 'R', level: 1, seed: 3 }, 61, 5)];
  const p = profile({ rank: 4, sessions, lessons: ['not-1'] });
  const c = candidatesFor(p).find((x) => x.activity?.id === 'lecture-cinq');
  assert.equal(c?.category, 'struggle', 'difficulté récurrente détectée malgré le niveau');
  const list = month({ rank: 4, sessions, lessons: ['not-1'] });
  const struggle = list.find((x) => x.category === 'struggle');
  assert.ok(struggle, 'la difficulté est retravaillée au moins une fois sur le mois');
  assert.ok(struggle.spec.bpm < 60 && struggle.goal < 80, `version plus lente, objectif accessible (${struggle.spec.bpm} bpm, ${struggle.goal} %)`);
  // une erreur isolée ne crée pas de « difficulté récurrente »
  const once = profile({ rank: 2, sessions: [ex({ type: 'reading', key: 0, hands: 'R', level: 1, seed: 1 }, 50, 1)], lessons: ['not-1'] });
  assert.notEqual(candidatesFor(once).find((x) => x.activity?.id === 'lecture-cinq')?.category, 'struggle');
});

test('objectifs : adaptés à l\'activité et aux résultats, jamais un seuil unique', () => {
  const a = activityById('lecture-do-re-mi');
  assert.equal(goalFor(a, { recent: null }, 'new'), 80);
  assert.equal(goalFor(a, { recent: 86, best: 90 }, 'consolidate'), 90);
  assert.equal(goalFor(activityById('accords-cadence'), { recent: null }, 'new'), 70, 'accords : objectif de découverte plus bas que la lecture');
  assert.equal(goalFor(a, { recent: 55, best: 60 }, 'struggle'), 70, 'difficulté : un peu au-dessus du résultat récent');
  const g = month(BEGINNER).find((c) => c.kind === 'game');
  assert.ok(g && g.game.goalCount < g.game.rounds && g.description.includes('du premier coup'));
  // 1.5.1 : l'objectif affiché reste proche de l'objectif voulu (6 manches à 70 % → 4 / 6, et non 5 / 6)
  for (const c of month(BEGINNER).filter((x) => x.kind === 'game')) {
    const wanted = goalFor(activityById(c.activityId), { recent: null }, 'new');
    assert.ok(Math.abs(c.goal - wanted) <= 100 / c.game.rounds / 2 + 0.01, `${c.activityId} : ${c.game.goalCount}/${c.game.rounds} pour ${wanted} %`);
  }
});

test('jeux et défis : partie de défi reconnue, réussite au premier coup seulement', () => {
  const ch = month(BEGINNER).find((c) => c.kind === 'game');
  const res = (firstCount, extra = {}) => ({ game: ch.game.id, level: ch.game.level, challengeTag: ch.tag, rounds: ch.game.rounds, firstCount, ...extra });
  assert.deepEqual(gameChallengeResult(ch, res(ch.game.goalCount)).passed, true);
  assert.equal(gameChallengeResult(ch, res(ch.game.goalCount - 1)).passed, false);
  assert.equal(gameChallengeResult(ch, res(ch.game.rounds, { challengeTag: undefined })).matches, false, 'partie ordinaire');
  assert.equal(gameChallengeResult(ch, res(ch.game.rounds, { level: ch.game.level + 1 })).matches, false);
  assert.equal(challengeResult(ch, { exercise: {}, mode: 'wait', coverage: 1, accuracy: 100 }).matches, false);
  const steps = challengeRemediation(ch);
  assert.equal(steps[steps.length - 1].target.params.challengeTag, ch.tag);
  assert.equal(steps.find((s) => s.id === 'slow').target.params.challengeTag, undefined, 'l\'entraînement ne compte pas');
});

test('défi « morceau » : main imposée respectée et passage complet exigé', () => {
  const ch = { kind: 'piece', pieceId: 9, hands: 'R', mode: 'wait', goal: 80 };
  assert.equal(challengeResult(ch, { piece_id: 9, hands: 'R', mode: 'wait', coverage: 1, accuracy: 85 }).passed, true);
  assert.equal(challengeResult(ch, { piece_id: 9, hands: 'L', mode: 'wait', coverage: 1, accuracy: 85 }).matches, false);
  assert.equal(challengeResult(ch, { piece_id: 9, hands: 'R', mode: 'wait', coverage: 0.3, accuracy: 100 }).passed, false);
  assert.equal(challengeResult({ ...ch, hands: 'both' }, { piece_id: 9, hands: 'R', mode: 'wait', coverage: 1, accuracy: 100 }).matches, false);
});

test('défi enregistré par une version antérieure : jugé inadapté s\'il vise un morceau trop difficile', () => {
  const dec = profile({ rank: 1, lessons: ['cours-04'] });
  const old = { day: '2026-10-12', kind: 'improve', title: 'Améliorer un résultat', pieceId: 20, mode: 'wait', goal: 60 };
  assert.equal(challengeSuitable(old, dec).ok, false);
  assert.equal(challengeSuitable({ ...old, pieceId: 9 }, dec).ok, true);
  assert.equal(challengeSuitable({ engine: ENGINE_VERSION, kind: 'piece', pieceId: 20 }, dec).ok, true, 'un défi du moteur actuel n\'est pas recalculé');
  assert.equal(challengeSuitable({ kind: 'special', special: true, spec: { type: 'scale', octaves: 2, hands: 'R' } }, dec).ok, false);
});

test('défi de la semaine adapté : étapes accessibles et différentes, étapes de jeu reconnues', () => {
  // 2.0 : sans leçon, les étapes sont des découvertes (leçons) ; avec des leçons, des entraînements sur ces notions
  for (const [rank, opts] of [[1, {}], [1, { lessons: BEGINNER.lessons }], [2, { lessons: ['dec-2', 'dec-3', 'not-2'], sessions: [ex({ type: 'fiveFinger', key: 0, hands: 'R', level: 0 }, 92, 2)] }], [6, {}]]) {
    const w = adaptiveWeekly({ profile: profile({ rank, ...opts }), profileId: 3, week: '2026-S43', program: PROGRAM });
    if (!opts.lessons) assert.ok(w.steps.every((s) => s.kind === 'lesson' && s.category === 'discover'), `${rank} : découverte annoncée`);
    // sans leçon, seules deux leçons du programme n'ont aucun prérequis : deux étapes de découverte suffisent
    assert.ok(w.steps.length >= (opts.lessons ? 3 : 2) && w.steps.length <= 4, `${rank} : ${w.steps.length}`);
    assert.equal(new Set(w.steps.map((s) => s.title.replace(/^\d+\. /, ''))).size, w.steps.length, 'jamais deux fois la même étape');
    for (const s of w.steps) {
      if (s.spec) { assert.ok(generateExercise(s.spec).notes.length >= 4); assert.equal(weeklyStepResult(w, { exercise: s.spec, mode: s.mode, coverage: 1, accuracy: s.goal }).passed, true); }
      if (s.game) assert.equal(gameChallengeResult(s, { game: s.game.id, level: s.game.level, challengeTag: s.game.challengeTag, rounds: s.game.rounds, firstCount: s.game.goalCount }).passed, true);
      if (rank === 1) assert.notEqual(s.spec?.hands, 'both');
    }
  }
});

test('base : remplacement d\'un défi non réussi, tentative sans meilleur résultat', () => {
  const db = new PianoDatabase(':memory:');
  try {
    const pid = db.listProfiles()[0].id;
    db.ensureChallenge(pid, '2026-10-13', { title: 'Ancien', kind: 'improve', pieceId: 20, goal: 60 });
    db.recordChallengeAttempt(pid, '2026-10-13', null);
    assert.equal(db.getChallenge(pid, '2026-10-13').best, null, 'passage incomplet : pas de meilleur résultat');
    const r = db.replaceChallenge(pid, '2026-10-13', { title: 'Nouveau', engine: ENGINE_VERSION, replaced: { title: 'Ancien' } });
    assert.equal(r.title, 'Nouveau');
    assert.equal(r.attempts, 0);
    db.completeChallenge(pid, '2026-10-13', 90);
    assert.equal(db.replaceChallenge(pid, '2026-10-13', { title: 'Autre' }).title, 'Nouveau', 'un défi réussi n\'est jamais remplacé');
    const piece = db.listPieces(pid)[0];
    if (piece) assert.ok('max_polyphony' in piece);
  } finally { db.close(); }
});

test('profil : meilleur résultat d\'un morceau = passage complet uniquement', () => {
  const p = profile({ rank: 1, sessions: [pieceSession(20, 80, 0.2), pieceSession(1, 70, 1), pieceSession(1, 92, 0.95)] });
  const cdl = p.pieces.find((x) => x.id === 20);
  assert.equal(cdl.worked, false);
  assert.equal(cdl.fullBest, null);
  assert.equal(cdl.partialBest, 80);
  assert.equal(p.pieces.find((x) => x.id === 1).fullBest, 92);
});

test('jeux réussis comme prérequis : le détective prépare le puzzle, la leçon des noms l\'ouvre', () => {
  // 2.0 : un jeu réussi UN jour ne prouve pas une autre notion (le détective fait trouver des notes, le puzzle les fait
  // nommer) : sans la leçon des noms des notes, le puzzle n'entre pas dans un défi
  const acts = gameRounds('detective', 1, 10, 0.9, 'notes-clavier');
  const p = profile({ rank: 1, activities: acts });
  assert.equal(accessibility(activityById('jeu-puzzle-1'), p).ok, false);
  assert.match(accessibility(activityById('jeu-puzzle-1'), p).reason, /pas encore enseignée/);
  const taught = profile({ rank: 1, activities: acts, lessons: ['cours-04'] });
  assert.equal(accessibility(activityById('jeu-puzzle-1'), taught).ok, true);
  assert.match(accessibility(activityById('jeu-puzzle-1'), taught).why, /leçon « cours-04 » validée|enseignée dans la leçon/);
  const weak = profile({ rank: 1, activities: gameRounds('detective', 1, 10, 0.4, 'notes-clavier') });
  assert.equal(accessibility(activityById('jeu-puzzle-1'), weak).ok, false);
  // compétences : les manches de jeu comptent dans la carte (source « jeux »)
  const map = competencyMap([...gameRounds('detective', 1, 10, 1, 'notes-clavier', 2), ...gameRounds('detective', 1, 10, 0.9, 'notes-clavier', 6)], TODAY);
  const c = map.find((x) => x.id === 'notes-clavier');
  assert.equal(c.sources.jeu, 20);
  assert.equal(c.state, 'succeeded', 'réussite du premier coup sur deux jours distincts');
  void lessonResults;
});

test('pas d\'activité à deux niveaux au-dessus, un échec net donne une version allégée', () => {
  // gamme de Do main droite réussie à 94 % et une tentative d'agilité (Hanon, en mesure) à 5 %
  const sessions = [ex({ type: 'scale', key: 0, hands: 'R', scale: 'major' }, 94, 2), ex({ type: 'hanon', key: 0, hands: 'R' }, 5, 1)];
  const p = profile({ rank: 2, sessions });
  assert.equal(accessibility(activityById('agilite-md'), p).ok, false, 'Hanon (Intermédiaire) refusé à un Débutant');
  assert.match(accessibility(activityById('agilite-md'), p).reason, /trop éloignée/);
  // 2.0 : la gamme de Do réussie une fois en exercice libre, sans la leçon qui l'enseigne, n'ouvre pas de défi de gamme
  assert.equal(accessibility(activityById('gamme-do-md'), profile({ rank: 2, sessions, lessons: ['cours-04', 'doig-02'] })).ok, false);
  // agilité enseignée (leçon « Agilité en Do » du parcours) : l'échec net donne une version allégée
  const inter = profile({ rank: 3, sessions, lessons: ['int-5'] });
  const c = candidatesFor(inter).find((x) => x.activity?.id === 'agilite-md');
  assert.equal(c?.category, 'struggle', 'un passage complet à 5 % : version plus lente et plus courte');
});

test('défaut corrigé : quelques réussites suivies d\'erreurs ne rendent pas une compétence « à réviser » (assurée)', () => {
  const weak = competencyMap(gameRounds('detective', 1, 10, 0.4, 'notes-clavier'), TODAY).find((x) => x.id === 'notes-clavier');
  assert.equal(weak.state, 'learning', weak.reason);
  // une compétence réellement réussie sur deux jours, puis deux erreurs : à réviser (et toujours considérée comme acquise)
  const acts = [...gameRounds('detective', 1, 6, 1, 'notes-clavier', 9), ...gameRounds('detective', 1, 6, 1, 'notes-clavier', 5), ...gameRounds('detective', 1, 2, 0, 'notes-clavier', 1)];
  const c = competencyMap(acts, TODAY).find((x) => x.id === 'notes-clavier');
  assert.equal(c.state, 'review', c.reason);
});
