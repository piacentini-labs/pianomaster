// PianoMaster — Moteur pédagogique › Niveaux, examens de fin de niveau et test de positionnement
//
// Les niveaux regroupent les étapes existantes du parcours (path.js). Chaque niveau se termine par un examen dont les
// épreuves et les seuils sont FIXÉS PAR LE PROGRAMME : ils ne dépendent d'aucun réglage personnel (tolérance, vitesse,
// mode, boucle…). Un niveau n'est validé qu'après réussite de toutes les épreuves d'un même passage de l'examen.
// Nomenclature affinée selon le contenu réellement disponible : six niveaux. « Intermédiaire avancé », « Expert » et
// « Professionnel » sont réservés pour la suite : aucun niveau vide n'est créé.

import { tx, lower } from '../../Core/I18n/i18n.js';
import { PATH } from './path.js';

/** Épreuve : exercice généré (graine fixe), mode imposé, précision minimale, vitesse minimale, mains imposées. */
const part = (id, title, spec, { mode = 'wait', accuracy = 90, speed = 1, skill }) => ({ id, title, spec: { ...spec, title }, mode, accuracy, speed, skill });

export const LEVELS = [
  {
    id: 'decouverte', rank: 1, title: tx('Découverte'), stages: ['decouverte', 'notes'],
    goal: tx('Se repérer sur le clavier, lire les notes de la position de Do aux deux mains.'),
    exam: [
      part('dec-e1', tx('Examen Découverte — lecture main droite'), { type: 'reading', key: 0, hands: 'R', level: 1, length: 12, bpm: 60, seed: 101 }, { accuracy: 85, skill: tx('Reconnaissance des notes') }),
      part('dec-e2', tx('Examen Découverte — lecture main gauche'), { type: 'reading', key: 0, hands: 'L', level: 1, length: 10, bpm: 60, seed: 102 }, { accuracy: 85, skill: tx('Lecture à la main gauche') }),
      part('dec-e3', tx('Examen Découverte — cinq doigts en mesure'), { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 0 }, { mode: 'play', accuracy: 80, speed: 0.8, skill: tx('Régularité des cinq doigts') }),
    ],
  },
  {
    id: 'debutant', rank: 2, title: tx('Débutant'), stages: ['rythme', 'accords'],
    goal: tx('Jouer en mesure (noires, blanches, croches) et plaquer les accords principaux.'),
    exam: [
      part('deb-e1', tx('Examen Débutant — rythme en mesure'), { type: 'rhythm', key: 0, hands: 'R', level: 2, bpm: 72, seed: 201 }, { mode: 'play', accuracy: 80, skill: tx('Rythme et pulsation') }),
      part('deb-e2', tx('Examen Débutant — cadence en Do majeur'), { type: 'chords', key: 0, hands: 'R', bpm: 60 }, { accuracy: 90, skill: tx('Accords plaqués') }),
      part('deb-e3', tx('Examen Débutant — lecture sur l\'octave'), { type: 'reading', key: 0, hands: 'R', level: 2, length: 16, bpm: 66, seed: 202 }, { accuracy: 90, skill: tx('Lecture de notes') }),
    ],
  },
  {
    id: 'elementaire', rank: 3, title: tx('Élémentaire'), stages: ['deux-mains', 'premiers-morceaux'],
    goal: tx('Coordonner les deux mains et jouer de courtes mélodies accompagnées.'),
    exam: [
      part('ele-e1', tx('Examen Élémentaire — cinq doigts à deux mains'), { type: 'fiveFinger', key: 0, hands: 'both', bpm: 60, level: 0 }, { mode: 'play', accuracy: 80, speed: 0.8, skill: tx('Coordination des deux mains') }),
      part('ele-e2', tx('Examen Élémentaire — gamme de Do à deux mains'), { type: 'scale', key: 0, scale: 'major', hands: 'both', bpm: 60 }, { accuracy: 90, skill: tx('Gamme et passage du pouce') }),
      part('ele-e3', tx('Examen Élémentaire — mouvements contraires'), { type: 'contrary', key: 0, hands: 'both', bpm: 60 }, { accuracy: 90, skill: tx('Indépendance des mains') }),
    ],
  },
  {
    id: 'intermediaire', rank: 4, title: tx('Intermédiaire'), stages: ['intermediaire'],
    goal: tx('Nouvelles tonalités, arpèges et lecture à vue.'),
    exam: [
      part('int-e1', tx('Examen Intermédiaire — gamme de Sol majeur en mesure'), { type: 'scale', key: 7, scale: 'major', hands: 'both', bpm: 72 }, { mode: 'play', accuracy: 85, skill: tx('Gammes en mesure') }),
      part('int-e2', tx('Examen Intermédiaire — arpège de Do majeur'), { type: 'arpeggio', key: 0, hands: 'both', bpm: 72 }, { accuracy: 90, skill: tx('Arpèges') }),
      part('int-e3', tx('Examen Intermédiaire — lecture à vue'), { type: 'sight', key: 0, hands: 'R', level: 2, bpm: 60, seed: 401 }, { mode: 'play', accuracy: 80, skill: tx('Lecture à vue') }),
    ],
  },
  {
    id: 'avance', rank: 5, title: tx('Avancé'), stages: ['avance'],
    goal: tx('Deux octaves, agilité à deux mains, harmonie de la gamme.'),
    exam: [
      part('ava-e1', tx('Examen Avancé — gamme de Ré majeur, 2 octaves'), { type: 'scale', key: 2, scale: 'major', hands: 'both', octaves: 2, bpm: 84, level: 3 }, { mode: 'play', accuracy: 85, skill: tx('Gammes rapides') }),
      part('ava-e2', tx('Examen Avancé — agilité à deux mains'), { type: 'hanon', key: 0, hands: 'both', bpm: 80 }, { mode: 'play', accuracy: 85, skill: tx('Agilité et égalité des doigts') }),
      part('ava-e3', tx('Examen Avancé — accords de la gamme de Sol'), { type: 'diatonic', key: 7, hands: 'R', bpm: 72 }, { accuracy: 90, skill: tx('Harmonie') }),
    ],
  },
  {
    id: 'virtuose', rank: 6, title: tx('Virtuose'), stages: ['virtuose'],
    goal: tx('Vélocité, régularité et maîtrise des tonalités difficiles.'),
    exam: [
      part('vir-e1', tx('Examen Virtuose — gamme chromatique, 2 octaves'), { type: 'scale', key: 0, scale: 'chromatic', hands: 'R', octaves: 2, bpm: 96, level: 3 }, { mode: 'play', accuracy: 90, skill: tx('Vélocité chromatique') }),
      part('vir-e2', tx('Examen Virtuose — agilité rapide à deux mains'), { type: 'hanon', key: 0, hands: 'both', bpm: 108 }, { mode: 'play', accuracy: 90, skill: tx('Vélocité à deux mains') }),
      part('vir-e3', tx('Examen Virtuose — gamme de Si majeur, 2 octaves'), { type: 'scale', key: 11, scale: 'major', hands: 'both', octaves: 2, bpm: 96, level: 3 }, { mode: 'play', accuracy: 90, skill: tx('Tonalités difficiles') }),
    ],
  },
];

/** Niveaux prévus mais pas encore rédigés (aucun contenu fictif). */
export const FUTURE_LEVELS = [tx('Intermédiaire avancé'), tx('Expert'), tx('Professionnel')];

/** Tolérance rythmique officielle des examens (indépendante des réglages personnels). */
export const EXAM_TOLERANCE = 'normal';

export function levelById(id) {
  return LEVELS.find((l) => l.id === id) || null;
}

/** Niveau auquel appartient une étape du parcours. */
export function levelOfStage(stageId) {
  return LEVELS.find((l) => l.stages.includes(stageId)) || null;
}

/** Leçons (exercices et morceaux du parcours) d'un niveau. */
export function levelLessons(level) {
  return PATH.filter((s) => level.stages.includes(s.id)).flatMap((s) => s.lessons.map((l) => ({ ...l, stageId: s.id, stageTitle: s.title })));
}

/**
 * Résultat d'une épreuve d'après la séance enregistrée. Réussite si : mode imposé respecté, mains imposées,
 * vitesse jamais inférieure à la vitesse exigée, au moins 95 % de l'exercice joué, précision suffisante.
 */
export function judgePart(p, session) {
  const hands = p.spec.hands === 'both' ? 'both' : p.spec.hands;
  const reasons = [];
  if (session.mode !== p.mode) reasons.push(tx`mode ${p.mode === 'play' ? tx('Jeu (en mesure)') : tx('Attente')} exigé`);
  if (session.hands !== hands) reasons.push(tx('mains imposées non respectées'));
  if ((session.min_speed ?? session.speed ?? 1) < p.speed - 1e-6) reasons.push(tx`vitesse minimale ${Math.round(p.speed * 100)} %`);
  if ((session.coverage ?? 0) < 0.95) reasons.push(tx('épreuve non terminée'));
  if ((session.accuracy ?? 0) < p.accuracy) reasons.push(tx`précision ${Math.round(session.accuracy ?? 0)} %, minimum exigé ${p.accuracy} %`);
  return { passed: reasons.length === 0, reasons };
}

// ——— États des épreuves (2.0) ———
// Avant la 2.0, un niveau n'était validé que si ses trois épreuves étaient réussies DANS UN MÊME PASSAGE : un élève
// qui échouait à l'épreuve 1 mais réussissait les épreuves 2 et 3 devait, au passage suivant, refaire les trois. Désormais
// chaque épreuve a son propre état, calculé sur tous les passages (examens et évaluation de départ) ; une épreuve
// réussie le reste (aucune régression artificielle) ; l'historique complet est conservé ; un nouveau passage reprend à
// la première épreuve qui reste à réussir.

export const PART_STATES = {
  'not-started': { label: tx('Non commencée'), order: 0 },
  'in-progress': { label: tx('En cours'), order: 1 },
  failed: { label: tx('Non réussie'), order: 2 },
  passed: { label: tx('Réussie'), order: 3 },
  revalidate: { label: tx('À revalider'), order: 1 },
};

/**
 * État de chaque épreuve d'un niveau. `parts` : épreuves enregistrées de l'élève [{ part_id, passed, accuracy,
 * taken_at, run_id }] (tous passages) ; `runs` : passages [{ id, level_id, kind, finished_at, started_at }].
 * Une épreuve dont la définition a changé peut demander une nouvelle validation (`revalidateBefore` + raison affichée) :
 * aucune épreuve actuelle ne le demande (règle prête, jamais appliquée sans raison).
 */
export function examPartStates(level, parts = [], runs = []) {
  const open = runs.filter((r) => r.level_id === level.id && r.kind === 'exam' && !r.finished_at).sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0] || null;
  return level.exam.map((p, index) => {
    const mine = parts.filter((x) => x.part_id === p.id).sort((a, b) => String(a.taken_at).localeCompare(String(b.taken_at)));
    const valid = mine.filter((x) => x.passed && !(p.revalidateBefore && String(x.taken_at) < p.revalidateBefore));
    const outdated = mine.some((x) => x.passed) && !valid.length;
    const best = mine.length ? Math.max(...mine.map((x) => Number(x.accuracy) || 0)) : null;
    const last = mine[mine.length - 1] || null;
    // « en cours » : un passage de ce niveau est ouvert et cette épreuve, pas encore réussie, y reste à faire
    const pendingInOpenRun = Boolean(open) && !mine.some((x) => x.run_id === open.id);
    let state = 'not-started';
    if (valid.length) state = 'passed';
    else if (outdated) state = 'revalidate';
    else if (pendingInOpenRun) state = 'in-progress';
    else if (mine.length) state = 'failed';
    return {
      index, partId: p.id, title: p.title, skill: p.skill, state, label: PART_STATES[state].label, attempts: mine.length, best,
      passedAt: valid[0]?.taken_at || null, passedAccuracy: valid.length ? Math.max(...valid.map((x) => Number(x.accuracy) || 0)) : null,
      lastAt: last?.taken_at || null, lastPassed: last ? Boolean(last.passed) : null, reason: outdated ? p.revalidateReason || tx('le contenu de l\'épreuve a changé') : null,
    };
  });
}

/**
 * État des niveaux pour un profil. `runs` : passages [{ id, level_id, kind, passed, finished_at }] ; `lessonProgress` :
 * progression des leçons (une leçon validée d'un niveau le garde ouvert) ; `parts` : épreuves enregistrées (2.0).
 * Un niveau est VALIDÉ quand chacune de ses épreuves a été réussie (passages différents admis), ou par un examen
 * complet réussi enregistré avant la 2.0. Un niveau seulement « positionné » par l'évaluation de départ (qui ne teste
 * qu'une épreuve par niveau) reste ouvert mais n'est pas validé : ses épreuves restantes sont affichées.
 */
export function levelStatus(runs = [], lessonProgress = {}, parts = []) {
  const out = [];
  let previousOpen = true;
  for (const level of LEVELS) {
    const lessons = levelLessons(level);
    const done = lessons.filter((l) => lessonProgress[l.id]?.completed).length;
    const states = examPartStates(level, parts, runs);
    const allPassed = states.every((s) => s.state === 'passed');
    const fullExam = runs.find((r) => r.level_id === level.id && r.kind === 'exam' && r.passed) || null;
    const placement = runs.find((r) => r.level_id === level.id && r.kind === 'placement' && r.passed) || null;
    const validated = allPassed || Boolean(fullExam);
    const placed = !validated && Boolean(placement);
    const unlocked = previousOpen || validated || placed || done > 0;
    out.push({
      id: level.id, rank: level.rank, title: level.title, validated, placed, via: validated ? (fullExam && !allPassed ? 'exam' : 'parts') : placed ? 'placement' : null,
      unlocked, lessonsDone: done, lessonsTotal: lessons.length, parts: states,
      partsPassed: states.filter((s) => s.state === 'passed').length, partsTotal: states.length,
      nextPart: states.find((s) => s.state !== 'passed')?.index ?? null,
    });
    previousOpen = validated || placed;
  }
  const current = out.find((l) => !l.validated) || null;
  return { levels: out, current: current?.id || null, validatedCount: out.filter((l) => l.validated).length };
}

/** Niveau annoncé à l'élève : le dernier niveau validé de façon continue depuis Découverte, et le niveau en cours. */
export function announcedLevel(status) {
  let reached = null;
  for (const l of status.levels) { if (l.validated) reached = l; else break; }
  const current = status.levels.find((l) => !l.validated) || null;
  return {
    validated: reached ? { id: reached.id, title: reached.title, rank: reached.rank } : null,
    current: current ? { id: current.id, title: current.title, rank: current.rank, placed: current.placed, partsPassed: current.partsPassed, partsTotal: current.partsTotal } : null,
    rank: current ? current.rank : LEVELS.length, // rang du niveau en cours (1 = Découverte)
    text: current
      ? tx`${current.title}${current.placed ? tx(' (positionné par l\'évaluation de départ, à confirmer)') : tx(' (en cours)')} : ${current.partsPassed} épreuve${current.partsPassed > 1 ? 's' : ''} réussie${current.partsPassed > 1 ? 's' : ''} sur ${current.partsTotal}`
      : tx('Tous les niveaux disponibles sont validés'),
  };
}

/**
 * Plan d'un nouveau passage d'examen : toutes les épreuves, avec leur état, et l'épreuve de départ = la première qui
 * reste à réussir. `retake` : l'élève choisit explicitement de repasser des épreuves réussies (pour améliorer son
 * résultat) ; une réussite antérieure n'est jamais retirée.
 */
export function examStartPlan(levelId, parts = [], runs = [], { retake = false } = {}) {
  const level = levelById(levelId);
  if (!level) throw new Error(tx('Niveau inconnu.'));
  const states = examPartStates(level, parts, runs);
  const remaining = states.filter((s) => s.state !== 'passed').map((s) => s.index);
  const order = retake || !remaining.length ? states.map((s) => s.index) : remaining;
  return { levelId, states, order, startIndex: order[0], retake: retake || !remaining.length, skipped: retake ? [] : states.filter((s) => s.state === 'passed').map((s) => s.partId) };
}

/** Épreuve suivante d'un passage : la prochaine de l'ordre du passage qui n'a pas encore été tentée dans ce passage. */
export function nextPartIndex(order, attemptedInRun, current) {
  const after = order.filter((i) => i !== current && !attemptedInRun.has(i));
  return after.length ? after[0] : null;
}

/** Variante d'une épreuve pour un nouveau passage : mêmes critères, autres notes si l'exercice est tiré d'une graine. */
export function partSpecForAttempt(spec, attempt = 0) {
  if (spec.seed == null || !attempt) return { ...spec };
  return { ...spec, seed: spec.seed + 7919 * attempt };
}

/**
 * Test de positionnement vers le niveau visé : une épreuve clé (la première de l'examen) de chaque niveau inférieur,
 * du plus facile au plus difficile. L'élève qui les réussit toutes commence au niveau visé ; sinon au niveau de la
 * première épreuve échouée. Viser « Découverte » ne demande aucun test.
 */
export function placementPlan(targetId) {
  const target = levelById(targetId);
  if (!target) throw new Error(tx('Niveau inconnu.'));
  return LEVELS.filter((l) => l.rank < target.rank).map((l) => ({ levelId: l.id, ...l.exam[0], title: tx`Positionnement — ${l.title} : ${lower(l.exam[0].skill)}` }));
}

/** Niveau de départ recommandé après un test de positionnement (résultats dans l'ordre du plan). */
export function placementOutcome(targetId, results) {
  const plan = placementPlan(targetId);
  for (let i = 0; i < plan.length; i++) {
    if (!results[i]?.passed) return { recommended: plan[i].levelId, validated: plan.slice(0, i).map((p) => p.levelId), failedSkill: plan[i].skill };
  }
  return { recommended: targetId, validated: plan.map((p) => p.levelId), failedSkill: null };
}

/** Exercices de rattrapage proposés après une épreuve échouée : la même épreuve en mode Attente, ralentie, puis les leçons du niveau. */
export function remediationFor(levelId, failedParts) {
  const level = levelById(levelId);
  if (!level) return [];
  const out = [];
  for (const p of failedParts) {
    out.push({ title: tx`${p.skill} : entraînement lent (mode Attente)`, spec: { ...p.spec, title: tx`Rattrapage — ${p.skill}` }, mode: 'wait', speed: 0.7 });
    if (p.mode === 'play') out.push({ title: tx`${p.skill} : en mesure, à 80 % de la vitesse`, spec: { ...p.spec, title: tx`Rattrapage en mesure — ${p.skill}` }, mode: 'play', speed: 0.8 });
  }
  for (const l of levelLessons(level).filter((x) => x.kind === 'exercise').slice(0, 3)) out.push({ title: tx`Leçon du niveau : ${l.title}`, lesson: l });
  return out;
}
