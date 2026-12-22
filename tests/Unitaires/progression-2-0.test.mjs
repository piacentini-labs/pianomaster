// 2.0 — Moteur pédagogique : notions enseignées, défis, variantes, progression (XP ≠ niveau), examens épreuve par
// épreuve, difficultés actuelles. Chaque test correspond à un défaut corrigé ou à
// une exigence de la version 2.0. Les tests vérifient des CONTENUS (notes, mains, états, raisons), pas
// la seule présence d'un élément.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLearnerProfile } from '../../src/Learning/Progression/learner-profile.js';
import { ACTIVITIES, activityById, accessibility, candidatesFor, adaptiveChallenge, adaptiveWeekly, reviseWeekly, ENGINE_VERSION } from '../../src/Learning/Progression/daily-adaptive.js';
import { challengeVariant, challengeRemediation, weeklyStepResult } from '../../src/Learning/Progression/challenges.js';
import { competencyMap } from '../../src/Learning/Progression/competencies.js';
import { notionsProfile, activityGate, sessionSufficient, PHASES, HAND_TEACHING } from '../../src/Learning/Progression/pedagogy.js';
import { exerciseCompetency } from '../../src/Learning/Progression/evidence.js';
import { LEVELS, levelStatus, examPartStates, examStartPlan, announcedLevel, partSpecForAttempt } from '../../src/Learning/Progression/levels.js';
import { experienceV2, experienceLegacy, legacySnapshot, displayedExperience, awardedUnion, ENGAGEMENT_TIERS } from '../../src/Learning/Progression/experience.js';
import { chooseVariant, variantBank, familyOf, recentVariantKeys, variantKeyOf } from '../../src/Learning/Exercises/variants.js';
import { generateExercise, FIVE_PATTERNS } from '../../src/Learning/Exercises/generator.js';
import { measureDifficulties, currentHardMeasures } from '../../src/Learning/Statistics/mastery.js';
import { findLesson, MODULES, prerequisitesOf } from '../../src/Learning/Course/registry.js';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';

const TODAY = '2026-10-20';
const ago = (d, base = TODAY) => new Date(new Date(`${base}T10:00:00Z`).getTime() - d * 86400000).toISOString().slice(0, 19);
const PROGRAM = MODULES.flatMap((m) => m.items).map(([course, id]) => ({ id, course, title: findLesson(id).lesson.title, minutes: findLesson(id).lesson.minutes, prereqs: prerequisitesOf(id) }));
const ex = (spec, accuracy, daysAgo = 2, extra = {}) => ({ exercise: spec, mode: 'wait', accuracy, coverage: 1, expected: 20, hits: 19, wrong: 1, hands: spec.hands, started_at: ago(daysAgo), completed: true, ...extra });
function profile({ rank = 1, lessons = [], sessions = [], activities = [], examParts = [], challenges = [] } = {}) {
  const lessonProgress = Object.fromEntries(lessons.map((id) => [id, { completed: 1 }]));
  return buildLearnerProfile({ rank, lessonProgress, competencyMap: competencyMap(activities, TODAY), sessions, pieces: [], activities, challenges, hardware: { midi: true }, today: TODAY, examParts });
}
/** Leçons validées (scénario d'essai). */
const SAMPLE_LESSONS = ['cours-01', 'cours-02', 'cours-03', 'cours-04', 'cours-05', 'cours-06', 'cours-07', 'doig-01', 'doig-02'];
/** Gamme de Do jouée une fois depuis la page Exercices (94 %), sans la leçon qui l'enseigne. */
const FREE_SCALE = ex({ type: 'scale', key: 0, scale: 'major', hands: 'R' }, 94, 9);

// ——— Défis ———

test('défis : une notion jamais enseignée n\'est jamais proposée en consolidation (gamme de Do)', () => {
  const p = profile({ rank: 2, lessons: SAMPLE_LESSONS, sessions: [FREE_SCALE] });
  const acc = accessibility(activityById('gamme-do-md'), p);
  assert.equal(acc.ok, false);
  assert.match(acc.reason, /pas encore enseignée/);
  assert.ok(!candidatesFor(p).some((c) => c.activity?.competencies?.includes('gamme-majeure-jouer')));
  for (let d = 0; d < 21; d++) {
    const day = new Date(Date.UTC(2026, 9, 14 + d)).toISOString().slice(0, 10);
    const c = adaptiveChallenge({ profile: p, profileId: 1, day, program: PROGRAM });
    assert.ok(!(c.competencies || []).includes('gamme-majeure-jouer'), `${day} : ${c.title}`);
    if (c.learn && c.kind !== 'lesson') assert.equal(c.learnDone, true, `${day} : leçon de référence déjà suivie (${c.learn})`);
  }
  // une fois la leçon des doigtés des gammes validée, la gamme devient une activité d'entraînement légitime
  const q = profile({ rank: 2, lessons: [...SAMPLE_LESSONS, 'ga-01', 'ga-02', 'doig-03', 'doig-04', 'doig-05'], sessions: [FREE_SCALE] });
  assert.equal(accessibility(activityById('gamme-do-md'), q).ok, true);
});

test('défis : une notion enseignée mais non maîtrisée peut être entraînée (main gauche enseignée dans doig-02)', () => {
  const p = profile({ rank: 1, lessons: SAMPLE_LESSONS });
  assert.equal(p.notions.handIntroduced('L'), true, 'main gauche enseignée (doig-02)');
  assert.equal(p.notions.handIntroduced('both'), false, 'deux mains ensemble : jamais enseignées');
  const c = candidatesFor(p).find((x) => x.activity?.id === 'cinq-doigts-mg');
  assert.ok(c, 'position de Do main gauche proposable');
  assert.equal(c.category, 'new');
  assert.match(adaptiveChallenge({ profile: p, profileId: 1, day: '2026-10-21', program: PROGRAM }).why, /enseignée|validée|démontrée/);
  // difficulté répétée à la main gauche : retravail plus lent, objectif accessible
  const struggling = profile({ rank: 1, lessons: SAMPLE_LESSONS, sessions: [ex({ type: 'fiveFinger', key: 0, hands: 'L', level: 0 }, 45, 1), ex({ type: 'fiveFinger', key: 0, hands: 'L', level: 0 }, 52, 3)] });
  assert.equal(candidatesFor(struggling).find((x) => x.activity?.id === 'cinq-doigts-mg')?.category, 'struggle');
});

test('défis : aucune étape à deux mains sans coordination apprise (jour, semaine, rattrapage)', () => {
  const p = profile({ rank: 2, lessons: SAMPLE_LESSONS, sessions: [ex({ type: 'reading', key: 0, hands: 'R', level: 0, seed: 3 }, 95, 2)] });
  for (const a of ACTIVITIES.filter((x) => x.hands === 'both')) assert.equal(accessibility(a, p).ok, false, a.id);
  for (let i = 0; i < 8; i++) {
    const w = adaptiveWeekly({ profile: p, profileId: 9, week: `2026-S${43 + i}`, program: PROGRAM });
    assert.ok(w.steps.every((s) => s.spec?.hands !== 'both' && s.hands !== 'both'), w.week);
  }
  // rattrapage d'un défi à deux mains (version antérieure) : l'entraînement plus facile revient à une main
  const ch = { kind: 'five', title: 'Deux mains', level: 'Débutant', learn: 'dm-1', mode: 'wait', goal: 80, tag: 'jour:x', spec: { type: 'fiveFinger', key: 0, hands: 'both', bpm: 52, title: 't', challengeTag: 'jour:x' } };
  const slow = challengeRemediation(ch, { attempt: 2 }).find((s) => s.id === 'slow');
  assert.equal(slow.target.params.exercise.hands, 'R');
});

test('défis : défi de la semaine d\'une version antérieure — étapes réussies conservées, étape à deux mains / non enseignée remplacée', () => {
  const p = profile({ rank: 2, lessons: SAMPLE_LESSONS, sessions: [FREE_SCALE] });
  // défi enregistré par le moteur 2 : trois étapes réussies, « Mémoire musicale » jamais enseignée restante
  const old = {
    engine: 2, week: '2026-S42', tag: 'semaine:2026-S42', kind: 'weekly', title: 'Défi de la semaine', description: 'Quatre étapes.',
    steps: [
      { id: 'e1', kind: 'notes', title: '1. Trouver Do, Ré et Mi', mode: 'wait', goal: 75, spec: { type: 'reading', key: 0, hands: 'R', level: 0, length: 12, seed: 887, challengeTag: 'semaine:2026-S42:e1' } },
      { id: 'e2', kind: 'game', title: '2. Le puzzle du clavier (touches blanches)', mode: 'game', goal: 70, game: { id: 'puzzle', level: 1, rounds: 10, goalCount: 7, challengeTag: 'semaine:2026-S42:e2' } },
      { id: 'e3', kind: 'game', title: '3. Mémoire musicale : rejouer trois notes', mode: 'game', goal: 67, game: { id: 'memoire', level: 1, rounds: 6, goalCount: 4, challengeTag: 'semaine:2026-S42:e3' } },
      { id: 'e4', kind: 'scale', title: '4. Gamme de Do majeur — main droite', mode: 'wait', goal: 90, spec: { type: 'scale', key: 0, hands: 'R', challengeTag: 'semaine:2026-S42:e4' } },
    ],
    done: { e1: { accuracy: 92.3 }, e2: { accuracy: 100 }, e4: { accuracy: 100 } }, completed: false,
  };
  const r = reviseWeekly(old, { profile: p, program: PROGRAM });
  assert.equal(r.changed, true);
  const ids = r.weekly.steps.map((s) => s.id);
  assert.deepEqual(ids.filter((id) => ['e1', 'e2', 'e4'].includes(id)), ['e1', 'e2', 'e4'], 'étapes réussies conservées telles quelles');
  const replaced = r.weekly.steps.find((s) => s.replaced);
  assert.match(replaced.replaced.title, /Mémoire musicale/);
  assert.match(replaced.replaced.reason, /pas encore enseignée/);
  assert.notEqual(replaced.spec?.hands, 'both');
  assert.equal(r.weekly.engine, ENGINE_VERSION);
});

test('défis : un échec donne une nouvelle variante — même compétence, même niveau, mêmes notes possibles, autre série', () => {
  const p = profile({ rank: 2, lessons: SAMPLE_LESSONS });
  const ch = adaptiveChallenge({ profile: p, profileId: 3, day: '2026-10-22', program: PROGRAM });
  const base = ch.spec ? ch : { ...ch, spec: { type: 'reading', key: 0, hands: 'R', level: 0, length: 12, seed: 887, title: 'Défi', challengeTag: 'jour:2026-10-22' }, tag: 'jour:2026-10-22' };
  const pitchesOf = (spec) => generateExercise(spec).notes.map((n) => n.pitch);
  const allowed = new Set(generateExercise({ ...base.spec, length: 300 }).notes.map((n) => n.pitch));
  let prev = pitchesOf(base.spec);
  for (let n = 1; n <= 4; n++) {
    const v = challengeVariant(base, n);
    assert.equal(v.spec.type, base.spec.type);
    assert.equal(v.spec.key, base.spec.key);
    assert.equal(v.spec.hands, base.spec.hands);
    assert.equal(v.spec.level ?? null, base.spec.level ?? null);
    assert.equal(v.spec.challengeTag, base.spec.challengeTag, 'la variante compte pour le défi');
    assert.equal(exerciseCompetency(v.spec).competency, exerciseCompetency(base.spec).competency);
    const notes = pitchesOf(v.spec);
    assert.ok(notes.every((x) => allowed.has(x)), 'aucune note nouvelle');
    assert.notDeepEqual(notes, prev, `variante ${n} différente de la précédente`);
    prev = notes;
  }
  // reproductible : la n-ième variante d'un défi est toujours la même
  assert.deepEqual(challengeVariant(base, 2).spec, challengeVariant(base, 2).spec);
});

test('défis : une tentative trop courte ne prouve rien (ni réussite ni échec), avec la raison', () => {
  assert.equal(sessionSufficient({ mode: 'wait', expected: 0, hits: 0, wrong: 0, coverage: 1 }).ok, false, 'exercice à une main joué « à deux mains » : 0 note');
  assert.match(sessionSufficient({ mode: 'wait', expected: 3, hits: 3, wrong: 0, coverage: 1 }).reason, /au moins 5/);
  assert.match(sessionSufficient({ mode: 'wait', expected: 20, hits: 6, wrong: 0, coverage: 0.3 }).reason, /30 %/);
  const ok = sessionSufficient({ mode: 'wait', expected: 20, hits: 19, wrong: 1, coverage: 1 });
  assert.equal(ok.ok, true);
  assert.equal(ok.complete, true);
});

test('défis : une étape validée reste validée après l\'échec d\'une étape suivante (base de données)', () => {
  const db = new PianoDatabase(':memory:');
  try {
    const pid = db.listProfiles()[0].id;
    const w = adaptiveWeekly({ profile: profile({ rank: 1, lessons: SAMPLE_LESSONS }), profileId: pid, week: '2026-S44', program: PROGRAM });
    db.ensureWeekly(pid, '2026-S44', w);
    const [s1, s2] = w.steps;
    assert.equal(db.completeWeeklyStep(pid, '2026-S44', s1.id, 91).step, true);
    // échec de l'étape suivante : rien n'est retiré
    if (s2.spec) assert.equal(weeklyStepResult(db.getWeekly(pid, '2026-S44'), { exercise: s2.spec, mode: s2.mode, coverage: 1, accuracy: 10 }).passed, false);
    assert.ok(db.getWeekly(pid, '2026-S44').done[s1.id], 'étape 1 toujours réussie');
    // révision d'un défi commencé : les étapes réussies restent dans la colonne des étapes faites
    db.reviseWeekly(pid, '2026-S44', { ...w, description: 'révisé' });
    assert.ok(db.getWeekly(pid, '2026-S44').done[s1.id]);
    assert.equal(db.getWeekly(pid, '2026-S44').previous.title, w.title, 'défi d\'origine conservé');
  } finally { db.close(); }
});

test('défis : rien d\'enseigné → défi de DÉCOUVERTE annoncé, jamais un exercice présenté comme un entraînement', () => {
  const p = profile({ rank: 1 });
  const c = adaptiveChallenge({ profile: p, profileId: 5, day: '2026-10-23', program: PROGRAM });
  assert.equal(c.kind, 'lesson');
  assert.equal(c.categoryLabel, 'Découverte');
  assert.match(c.description, /découverte/i);
  assert.equal(c.spec, undefined);
});

// ——— Notions et mains (modèle central) ———

test('notions : phases explicites, mains travaillées, preuves', () => {
  assert.deepEqual(Object.keys(PHASES), ['decouverte', 'apprentissage', 'entrainement', 'consolidation', 'validation', 'reemploi']);
  const n = notionsProfile({ lessonProgress: Object.fromEntries(SAMPLE_LESSONS.map((id) => [id, { completed: 1 }])) });
  assert.equal(n.introduced('notes-clavier'), true);
  assert.equal(n.competencies.get('notes-clavier').by.kind, 'lecon');
  assert.equal(n.introduced('gamme-majeure-jouer'), false);
  assert.equal(n.phaseOf('gamme-majeure-jouer'), 'decouverte');
  assert.equal(n.phaseOf('notes-clavier'), 'apprentissage', 'enseignée, pas encore pratiquée seul');
  // une pièce à deux mains jouée en mode Attente ne prouve pas la coordination
  const piece = notionsProfile({ lessonProgress: { 'cours-04': { completed: 1 } }, sessions: [{ piece_id: 2, mode: 'wait', hands: 'both', accuracy: 94, coverage: 1, expected: 48, started_at: ago(3) }] });
  assert.equal(piece.handIntroduced('both'), false);
  // exercices main gauche réussis sur deux jours différents : main gauche démontrée sans leçon
  const left = notionsProfile({ sessions: [ex({ type: 'fiveFinger', key: 0, hands: 'L', level: 0 }, 92, 1), ex({ type: 'fiveFinger', key: 0, hands: 'L', level: 0 }, 90, 4)] });
  assert.equal(left.handIntroduced('L'), true);
  assert.equal(left.hands.L.by.kind, 'demontree');
  // une épreuve d'examen réussie démontre sa compétence et sa main (dec-e2 : lecture main gauche)
  const exam = notionsProfile({ examParts: [{ part_id: 'dec-e2', passed: true, taken_at: ago(1) }] });
  assert.equal(exam.handIntroduced('L'), true);
  assert.equal(exam.competencies.get('notes-clavier').by.kind, 'examen');
  assert.ok(HAND_TEACHING.both.includes('co-01'));
  assert.equal(activityGate({ competencies: ['notes-clavier'], hands: 'both' }, n).ok, false);
});

// ——— Exercices : variantes contrôlées ———

test('exercices : les variantes respectent les notes apprises, la main, la tonalité et le niveau', () => {
  const doReMi = { type: 'reading', key: 0, hands: 'R', level: 0, length: 12, seed: 11 };
  const bank = variantBank(doReMi);
  assert.ok(bank.length >= 30, `banque de variantes Do-Ré-Mi : ${bank.length}`);
  for (const v of bank) {
    const notes = generateExercise({ ...doReMi, ...v.fields }).notes;
    assert.ok(notes.every((n) => [60, 62, 64].includes(n.pitch) && n.hand === 'R'), v.key);
  }
  // motifs mélodiques : Do-Ré-Mi, Mi-Ré-Do, Do-Mi-Ré… (plusieurs ordres différents, aucune note répétée de suite)
  const cells = new Set();
  for (const v of bank.filter((x) => x.fields.motifs)) {
    const p = generateExercise({ ...doReMi, ...v.fields }).notes.map((n) => n.pitch);
    for (let i = 1; i < p.length; i++) assert.notEqual(p[i], p[i - 1]);
    cells.add(p.slice(0, 3).join('-'));
  }
  assert.ok(cells.size >= 4, `ordres différents : ${[...cells]}`);
  // positions de cinq doigts : les motifs restent dans les cinq notes, chaque note garde son doigt
  for (const id of Object.keys(FIVE_PATTERNS)) {
    for (const hands of ['R', 'L']) {
      const notes = generateExercise({ type: 'fiveFinger', key: 0, hands, level: 0, pattern: id }).notes;
      const allowed = hands === 'R' ? { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 } : { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1 };
      assert.ok(notes.every((n) => allowed[n.pitch] === n.finger), `${id} ${hands}`);
    }
  }
  // gammes : mêmes notes, mêmes doigts, autre forme
  const base = generateExercise({ type: 'scale', key: 0, scale: 'major', hands: 'R' }).notes;
  for (const v of variantBank({ type: 'scale', key: 0, scale: 'major', hands: 'R' })) {
    const notes = generateExercise({ type: 'scale', key: 0, scale: 'major', hands: 'R', ...v.fields }).notes;
    const fingerOf = Object.fromEntries(base.map((n) => [n.pitch, n.finger]));
    assert.ok(notes.every((n) => fingerOf[n.pitch] != null), v.key);
  }
});

test('exercices : même série reproductible avec une graine, séries variées sinon, pas de répétition immédiate', () => {
  const spec = { type: 'reading', key: 0, hands: 'R', level: 1, length: 14 };
  const a = chooseVariant(spec, [], { seed: 42 });
  const b = chooseVariant(spec, [], { seed: 42 });
  assert.deepEqual(a.spec, b.spec);
  assert.deepEqual(generateExercise(a.spec).notes, generateExercise(b.spec).notes);
  const keys = new Set(Array.from({ length: 20 }, (_, i) => chooseVariant(spec, [], { seed: i + 1 }).key));
  assert.ok(keys.size >= 10, `variété entre séances : ${keys.size}`);
  // historique réel : jamais la variante précédente, jamais une des 6 dernières tant qu'il en reste d'autres
  const history = [];
  for (let i = 0; i < 40; i++) {
    const c = chooseVariant(spec, history, { seed: 1000 + i });
    assert.notEqual(c.key, history[0], `répétition immédiate (essai ${i})`);
    assert.ok(!history.slice(0, 6).includes(c.key) || c.renewal, `variante récente reprise sans renouvellement (essai ${i})`);
    history.unshift(c.key);
  }
  // banque limitée : renouvellement signalé, jamais la même deux fois de suite
  const arp = { type: 'arpeggio', key: 0, hands: 'R' };
  const first = chooseVariant(arp, [], { seed: 3 });
  const second = chooseVariant(arp, [first.key], { seed: 3 });
  assert.notEqual(second.key, first.key);
  const third = chooseVariant(arp, [second.key, first.key], { seed: 3 });
  assert.equal(third.renewal, true);
  assert.notEqual(third.key, second.key);
  // exercice sans variante : signalé comme tel
  assert.equal(chooseVariant({ type: 'chords', key: 0, hands: 'R' }, ['unique'], { seed: 1 }).limited, true);
});

test('exercices : l\'historique des séances alimente le choix (séances antérieures sans clé reconnues)', () => {
  const spec = { type: 'reading', key: 0, hands: 'R', level: 0, length: 12, seed: 11 };
  const sessions = [{ exercise: { ...spec, seed: 11 }, mode: 'wait' }, { exercise: { ...spec, seed: 887 }, mode: 'wait' }, { exercise: { type: 'scale', key: 0, hands: 'R' }, mode: 'wait' }];
  const recent = recentVariantKeys(sessions, spec);
  assert.deepEqual(recent, ['serie:11', 'serie:887']);
  assert.equal(familyOf({ ...spec, seed: 5, title: 'x' }), familyOf(spec), 'la graine et le titre ne changent pas la famille');
  assert.notEqual(familyOf({ ...spec, hands: 'L' }), familyOf(spec), 'une autre main est une autre famille');
  assert.equal(variantKeyOf({ type: 'fiveFinger', key: 0, hands: 'R' }), 'motif:monte-descend');
});

// ——— Résultats récents et difficultés (Ode à la joie) ———

test('difficultés : une boucle réussie à 96 % efface les « mesures à retravailler » héritées d\'autres contextes', () => {
  // séances d'essai d'Ode à la joie : deux mains en mesure à 24 %, main droite en mesure à 5 %,
  // puis main droite en mode Attente avec les mesures 1-2 travaillées en boucle et tout le morceau à 96 %
  const s = (id, d, mode, hands, stats, extra = {}) => ({ id, started_at: ago(d), mode, hands, measure_stats: stats, hits: 10, wrong: 1, ...extra });
  const sessions = [
    s(21, 3, 'play', 'both', null, { measure_stats: null, played_measures: [1, 2, 3, 4, 5], errors_by_measure: { 1: 12, 2: 2, 3: 6, 5: 4 }, hits: 24 }),
    s(23, 2, 'wait', 'R', { 1: { hits: 2, errors: 0 } }),
    s(43, 1, 'play', 'R', { 1: { hits: 2, errors: 13 }, 2: { hits: 0, errors: 10 }, 3: { hits: 0, errors: 9 } }),
    s(49, 0, 'wait', 'R', { 1: { hits: 24, errors: 2 }, 2: { hits: 24, errors: 1 }, 3: { hits: 4, errors: 0 }, 11: { hits: 5, errors: 1 } }),
  ];
  assert.deepEqual(currentHardMeasures(sessions), [], 'plus aucune mesure présentée comme difficulté actuelle');
  const d = measureDifficulties(sessions);
  assert.equal(d.context, 'R|wait');
  assert.ok(d.items.every((m) => m.status !== 'confirmed'));
  // dans le contexte « en mesure », la difficulté reste justifiée par les données récentes de ce contexte
  assert.deepEqual(measureDifficulties(sessions, { context: 'R|play' }).items.filter((m) => m.status === 'confirmed').map((m) => m.measure), [1, 2, 3]);
  // une réussite unique après des échecs dans le MÊME contexte : « à confirmer », pas effacée
  const same = [s(1, 3, 'wait', 'R', { 4: { hits: 2, errors: 6 } }), s(2, 2, 'wait', 'R', { 4: { hits: 3, errors: 5 } }), s(3, 1, 'wait', 'R', { 4: { hits: 9, errors: 0 } })];
  assert.equal(measureDifficulties(same).items.find((m) => m.measure === 4).status, 'improving');
  same.push(s(4, 0, 'wait', 'R', { 4: { hits: 9, errors: 0 } }));
  assert.equal(measureDifficulties(same).items.find((m) => m.measure === 4).status, 'resolved');
});

// ——— Progression : XP ≠ niveau ———

test('progression : les XP ne donnent jamais un niveau ; les paliers sont des paliers d\'engagement', () => {
  assert.ok(!ENGAGEMENT_TIERS.some(([, t]) => /pianiste|confirmé|virtuose|maître|interprète|débutant|avancé/i.test(t)));
  const huge = experienceV2({ minutesByDay: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`2026-0${1 + (i % 9)}-${String(1 + (i % 28)).padStart(2, '0')}`, 60])) });
  assert.ok(huge.total > 8000);
  const st = levelStatus([], {}, []);
  assert.equal(announcedLevel(st).current.id, 'decouverte', 'aucune épreuve réussie : Découverte, quels que soient les XP');
  assert.equal(st.validatedCount, 0);
});

test('progression : les répétitions ne fabriquent ni XP illimités ni maîtrise', () => {
  const day = '2026-10-13T20:00:00';
  // 10 parties identiques (même graine) : une seule rapporte
  const same = Array.from({ length: 10 }, () => ({ game: 'puzzle', level: 5, score: 10, at: day, detail: { seed: 77 } }));
  assert.equal(experienceV2({ games: same }).parts.jeux, 10);
  // 10 parties différentes le même jour : 100 % puis 50 % puis 25 % puis rien
  const diff = Array.from({ length: 10 }, (_, i) => ({ game: 'puzzle', level: 5, score: 10, at: day, detail: { seed: i + 1 } }));
  assert.equal(experienceV2({ games: diff }).parts.jeux, 10 + 5 + 3);
  // « questions à revoir » : entraînement sans XP
  assert.equal(experienceV2({ games: [{ game: 'oreille', level: 1, score: 8, at: day, detail: { replay: true } }] }).parts.jeux, 0);
  // réponses d'étapes : au plus 12 récompensées par activité et par jour
  const acts = Array.from({ length: 50 }, () => ({ activity: 'lecon:cours-01', outcome: 'immediate', at: day }));
  assert.equal(experienceV2({ activities: acts }).parts.autonomie, 12 * 3);
  // ancien calcul (diagnostic) : les mêmes parties rapportaient sans limite
  assert.equal(experienceLegacy({ gamePoints: diff.length * 500 }).parts.jeux, 1000);
  // maîtrise : 50 réussites en un seul jour ne font pas une compétence « réussie » (deux jours exigés)
  const one = competencyMap(Array.from({ length: 50 }, () => ({ skill: 'notes-clavier', activity: 'jeu:detective', outcome: 'immediate', at: day, detail: { competency: 'notes-clavier' } })), '2026-10-14').find((c) => c.id === 'notes-clavier');
  assert.equal(one.state, 'practiced');
  assert.equal(notionsProfile({ competencyMap: competencyMap(Array.from({ length: 50 }, () => ({ skill: 'notes-clavier', activity: 'jeu:detective', outcome: 'immediate', at: day, detail: { competency: 'notes-clavier' } })), '2026-10-14') }).introduced('notes-clavier'), false);
});

test('progression : les XP déjà gagnés sont conservés (instantané), seules les nouvelles activités suivent les règles 2.0', () => {
  // exemple : 2 100 XP selon l'ancien calcul, dont 980 XP de jeux
  const legacy = { total: 2100, parts: { jeux: 980, leçons: 400 } };
  const v2Now = { total: 700, parts: {} };
  const snap = legacySnapshot({ legacy, v2: v2Now, at: '2026-10-14T00:00:00Z' });
  const shown = displayedExperience(v2Now, snap);
  assert.equal(shown.total, 2100, 'rien n\'est retiré');
  assert.equal(shown.before, 2100);
  assert.equal(displayedExperience({ total: 760, parts: {} }, snap).total, 2160, 'les nouvelles activités s\'ajoutent');
  assert.equal(displayedExperience({ total: 600, parts: {} }, snap).total, 2100, 'jamais de diminution');
  assert.equal(shown.rank.title, 'Persévérant', 'palier d\'engagement, pas un niveau de jeu');
  // régularité : les jours de pratique ne sont jamais retirés (avant : la série EN COURS, qui diminuait)
  assert.equal(experienceV2({ minutesByDay: { '2026-10-10': 5, '2026-10-11': 5, '2026-10-13': 5 } }).parts.régularité, 15);
});

// ——— Examens : épreuve par épreuve ———

/** Scénario d'essai : évaluation de départ (dec-e1 réussie), examen Débutant (e1 échouée, e2 et e3 réussies), puis e1 échouée à nouveau. */
const SAMPLE_RUNS = [
  { id: 1, level_id: 'debutant', kind: 'placement', target_level: 'debutant', started_at: '2026-10-12T10:41:11Z', finished_at: '2026-10-12T10:41:43Z', passed: false },
  { id: 2, level_id: 'decouverte', kind: 'placement', target_level: 'debutant', started_at: '2026-10-12T10:41:43Z', finished_at: '2026-10-12T10:41:43Z', passed: true },
  { id: 3, level_id: 'debutant', kind: 'exam', started_at: '2026-10-13T11:05:58Z', finished_at: '2026-10-13T11:08:37Z', passed: false },
  { id: 4, level_id: 'debutant', kind: 'exam', started_at: '2026-10-13T11:09:19Z', finished_at: null, passed: false },
  { id: 5, level_id: 'debutant', kind: 'exam', started_at: '2026-10-13T11:09:34Z', finished_at: null, passed: false },
];
const SAMPLE_PARTS = [
  { run_id: 1, part_id: 'dec-e1', passed: true, accuracy: 100, taken_at: '2026-10-12T10:41:43Z' },
  { run_id: 3, part_id: 'deb-e1', passed: false, accuracy: 44, taken_at: '2026-10-13T11:06:38Z' },
  { run_id: 3, part_id: 'deb-e2', passed: true, accuracy: 100, taken_at: '2026-10-13T11:07:45Z' },
  { run_id: 3, part_id: 'deb-e3', passed: true, accuracy: 94, taken_at: '2026-10-13T11:08:37Z' },
  { run_id: 5, part_id: 'deb-e1', passed: false, accuracy: 62, taken_at: '2026-10-13T11:10:02Z' },
];

test('examens : les épreuves réussies restent réussies ; seule l\'épreuve restante est reproposée', () => {
  const deb = LEVELS.find((l) => l.id === 'debutant');
  const states = examPartStates(deb, SAMPLE_PARTS, SAMPLE_RUNS);
  assert.deepEqual(states.map((s) => s.state), ['failed', 'passed', 'passed']);
  assert.equal(states[0].attempts, 2);
  assert.equal(states[0].best, 62, 'meilleur résultat conservé');
  const plan = examStartPlan('debutant', SAMPLE_PARTS, SAMPLE_RUNS);
  assert.deepEqual(plan.order, [0], 'reprise à la première épreuve réellement restante');
  assert.deepEqual(plan.skipped, ['deb-e2', 'deb-e3']);
  // choix explicite de tout repasser : autorisé, sans rien retirer
  assert.deepEqual(examStartPlan('debutant', SAMPLE_PARTS, SAMPLE_RUNS, { retake: true }).order, [0, 1, 2]);
  // nouvel échec de l'épreuve 2 : elle reste réussie
  const after = [...SAMPLE_PARTS, { run_id: 6, part_id: 'deb-e2', passed: false, accuracy: 40, taken_at: '2026-10-14T10:00:00Z' }];
  assert.equal(examPartStates(deb, after, SAMPLE_RUNS)[1].state, 'passed');
  assert.equal(examPartStates(deb, after, SAMPLE_RUNS)[1].passedAccuracy, 100, 'aucune régression du résultat validé');
  // l'épreuve 1 enfin réussie lors d'un autre passage : le niveau est validé
  const done = [...SAMPLE_PARTS, { run_id: 7, part_id: 'deb-e1', passed: true, accuracy: 85, taken_at: '2026-10-15T10:00:00Z' }];
  assert.equal(levelStatus(SAMPLE_RUNS, {}, done).levels.find((l) => l.id === 'debutant').validated, true);
});

test('examens : l\'évaluation de départ « positionne » un niveau sans le valider (une seule épreuve testée)', () => {
  const st = levelStatus(SAMPLE_RUNS, {}, SAMPLE_PARTS);
  const dec = st.levels.find((l) => l.id === 'decouverte');
  assert.equal(dec.validated, false);
  assert.equal(dec.placed, true);
  assert.equal(dec.partsPassed, 1);
  assert.deepEqual(dec.parts.map((p) => p.state), ['passed', 'not-started', 'not-started']);
  assert.equal(st.levels.find((l) => l.id === 'debutant').unlocked, true, 'le niveau suivant reste ouvert (non bloquant)');
  const a = announcedLevel(st);
  assert.equal(a.current.id, 'decouverte');
  assert.match(a.text, /positionné/);
  // un examen complet réussi avant la 2.0 (passage marqué réussi) reste une validation
  assert.equal(levelStatus([{ id: 9, level_id: 'decouverte', kind: 'exam', passed: true, finished_at: 'x' }], {}, []).levels[0].validated, true);
});

test('examens : nouvelle tentative = autres notes (mêmes critères) ; historique jamais effacé (base de données)', () => {
  const part = LEVELS[0].exam[0];
  assert.notEqual(partSpecForAttempt(part.spec, 1).seed, part.spec.seed);
  assert.deepEqual(partSpecForAttempt(part.spec, 0), part.spec);
  assert.notDeepEqual(generateExercise(partSpecForAttempt(part.spec, 1)).notes.map((n) => n.pitch), generateExercise(part.spec).notes.map((n) => n.pitch));
  const db = new PianoDatabase(':memory:');
  try {
    const pid = db.listProfiles()[0].id;
    const r1 = db.startExamRun(pid, 'decouverte', 'exam');
    db.recordExamPart(r1, { partIndex: 0, partId: 'dec-e1', passed: true, accuracy: 92 });
    db.recordExamPart(r1, { partIndex: 1, partId: 'dec-e2', passed: false, accuracy: 60 });
    db.finishExamRun(r1, false, {});
    const r2 = db.startExamRun(pid, 'decouverte', 'exam');
    db.recordExamPart(r2, { partIndex: 1, partId: 'dec-e2', passed: true, accuracy: 88 });
    db.recordExamPart(r2, { partIndex: 0, partId: 'dec-e1', passed: false, accuracy: 50 });
    const parts = db.listExamParts(pid);
    assert.equal(parts.length, 4, 'toutes les tentatives sont conservées');
    const states = examPartStates(LEVELS[0], parts, db.listExamRuns(pid));
    assert.equal(states[0].state, 'passed', 'réussite antérieure conservée malgré l\'échec suivant');
    assert.equal(states[1].state, 'passed');
    assert.equal(states[2].state, 'in-progress', 'épreuve 3 : à faire dans le passage ouvert');
  } finally { db.close(); }
});

test('XP jamais retirés : compétence consolidée et niveau validé comptés une fois, même si leur état redescend', () => {
  // jour 1 : deux compétences consolidées, un niveau validé ; jour 2 : l'une repasse « à réviser » (état réel affiché)
  let consolidated = awardedUnion([], ['lire-cle-sol', 'notes-clavier']);
  let levels = awardedUnion([], ['decouverte']);
  const day1 = experienceV2({ consolidated: consolidated.length, levels: levels.length });
  consolidated = awardedUnion(consolidated, ['notes-clavier']);
  levels = awardedUnion(levels, []);
  const day2 = experienceV2({ consolidated: consolidated.length, levels: levels.length });
  assert.deepEqual(consolidated, ['lire-cle-sol', 'notes-clavier']);
  assert.equal(day2.total, day1.total, 'aucun XP perdu');
  // une nouvelle compétence consolidée s'ajoute ; jamais de doublon
  consolidated = awardedUnion(consolidated, ['notes-clavier', 'pulsation-jouer']);
  assert.equal(consolidated.length, 3);
  assert.ok(experienceV2({ consolidated: consolidated.length, levels: levels.length }).total > day2.total);
  // affichage : instantané + progression 2.0, monotone quand les faits 2.0 le sont
  const snap = legacySnapshot({ legacy: { total: 2100, parts: {} }, v2: day1, at: '2026-10-14' });
  assert.equal(displayedExperience(day2, snap).total, 2100);
});
