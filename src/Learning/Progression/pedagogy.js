// PianoMaster — Modèle pédagogique central (2.0, fonctions pures, testées)
//
// Pourquoi ce module : jusqu'à la 1.5, chaque écran appliquait ses propres règles. Un exercice libre réussi une fois
// (gamme de Do jouée depuis la page Exercices) suffisait à proposer un défi de « consolidation » sur une notion jamais
// enseignée ; un niveau « validé » par l'évaluation de départ (une seule épreuve, main droite) ouvrait d'office toutes
// ses activités ; une pièce jouée en mode Attente à deux mains valait « coordination démontrée ».
//
// Ce module fournit UNE définition, partagée par les défis, les révisions, les recommandations, le niveau et l'accueil :
//   - notion INTRODUITE : enseignée par une leçon validée, démontrée par une épreuve d'examen réussie, ou démontrée par
//     des réussites du premier coup sur au moins deux jours différents (compétence « récemment réussie » ou mieux) ;
//   - phase de chaque compétence : découverte → apprentissage guidé → entraînement → consolidation → validation →
//     réemploi (définitions dans PHASES) ;
//   - mains réellement travaillées : main droite, main gauche, coordination des deux mains (HAND_TEACHING) ;
//   - quantité minimale de données pour conclure (EVIDENCE_RULES) : une tentative trop courte ne prouve rien.
// Toutes les fonctions sont pures : elles ne lisent que les données qu'on leur passe.

import { tx } from '../../Core/I18n/i18n.js';
import { COMPETENCIES, competencyOf, SECURE } from './competencies.js';
import { exerciseCompetency } from './evidence.js';
import { LEVELS } from './levels.js';

/** Phases d'apprentissage d'une notion (affichées à l'élève avec leur définition). */
export const PHASES = {
  decouverte: { order: 0, label: tx('À découvrir'), text: tx('Notion jamais enseignée : elle n\'apparaît que dans une leçon ou une activité de découverte annoncée comme telle, jamais dans un défi d\'entraînement.') },
  apprentissage: { order: 1, label: tx('Apprentissage guidé'), text: tx('Notion enseignée (leçon validée ou épreuve réussie), pas encore pratiquée seul avec régularité.') },
  entrainement: { order: 2, label: tx('Entraînement'), text: tx('Premiers essais : réussites encore irrégulières ou sur un seul jour.') },
  consolidation: { order: 3, label: tx('Consolidation'), text: tx('Réussie du premier coup sur au moins deux jours ; à confirmer dans la durée.') },
  validation: { order: 4, label: tx('Validée'), text: tx('Consolidée sur une semaine ou plus, ou démontrée par une épreuve d\'examen.') },
  reemploi: { order: 5, label: tx('Réemployée'), text: tx('Validée et réussie dans au moins deux types d\'activités (leçon, jeu, exercice, morceau, examen).') },
};

/**
 * Leçons qui ENSEIGNENT le jeu de chaque main. La main droite est la main de départ de presque toutes les leçons
 * jouées ; la main gauche et la coordination ont des leçons dédiées. (Leçons du programme et du parcours.)
 */
export const HAND_TEACHING = Object.freeze({
  R: ['cours-01', 'cours-04', 'cours-05', 'cours-07', 'cours-10', 'doig-01', 'doig-02', 'dec-1', 'dec-2', 'not-1', 'not-2', 'not-4', 'ba-01'],
  L: ['doig-02', 'cours-11', 'dec-3', 'not-3'],
  both: ['co-01', 'cours-12', 'co-02', 'dm-1'],
});
export const HAND_LABELS = { R: tx('main droite'), L: tx('main gauche'), both: tx('deux mains ensemble') };

/** Compétences enseignées par les leçons du parcours (path.js), qui n'apparaissent pas dans la carte des compétences. */
export const PATH_LESSON_COMPETENCIES = Object.freeze({
  'dec-1': ['clavier-jouer'], 'dec-2': ['cinq-doigts-jouer'], 'dec-3': ['cinq-doigts-jouer'],
  'not-1': ['notes-clavier'], 'not-2': ['notes-clavier'], 'not-3': ['notes-clavier'], 'not-4': ['notes-clavier'],
  'ryt-1': ['pulsation-jouer', 'rythme-simple-jouer'], 'ryt-2': ['rythme-simple-jouer'], 'ryt-3': ['rythme-avance-jouer'],
  'acc-1': ['accords-jouer'], 'acc-2': ['enchainements-jouer'], 'acc-3': ['accords-jouer'], 'acc-4': ['accords-jouer'],
  'dm-1': ['mains-ensemble'], 'dm-2': ['gamme-majeure-jouer', 'mains-ensemble'], 'dm-3': ['mains-ensemble', 'accords-jouer'],
  'int-1': ['gamme-majeure-jouer'], 'int-2': ['gamme-majeure-jouer'], 'int-3': ['gammes-mineures-jouer'], 'int-4': ['arpeges-jouer'], 'int-5': ['vitesse-precision'],
  'ava-1': ['gamme-majeure-jouer'], 'ava-2': ['gamme-majeure-jouer'], 'ava-3': ['arpeges-jouer'], 'ava-4': ['vitesse-precision'],
  'vir-1': ['gammes-mineures-jouer'], 'vir-2': ['vitesse-precision'], 'vir-3': ['gamme-majeure-jouer'], 'vir-4': ['accords-avances-jouer'],
});

/** Quantité minimale de données avant toute conclusion (réussite, échec, difficulté, preuve). */
export const EVIDENCE_RULES = Object.freeze({
  minNotes: 5, // notes attendues (et jouées) dans une séance pour qu'elle compte comme tentative
  minCoverage: 0.95, // part de l'exercice jouée pour qu'une tentative soit « complète »
  partialCoverage: 0.5, // en dessous : tentative trop courte, ni réussite ni échec
  demonstratedDays: 2, // jours distincts de réussites du premier coup pour « démontrée » sans leçon
});

/** Épreuves d'examen et compétence / mains qu'elles démontrent (déduit des spécifications des épreuves). */
export function examPartEvidence() {
  const out = new Map();
  for (const level of LEVELS) {
    for (const p of level.exam) {
      const c = exerciseCompetency(p.spec);
      out.set(p.id, { partId: p.id, levelId: level.id, competency: c.competency, hands: p.spec.hands === 'both' ? 'both' : p.spec.hands || 'R', title: p.title, skill: p.skill });
    }
  }
  return out;
}
const PART_EVIDENCE = examPartEvidence();

/** Leçons qui enseignent une compétence : celles de sa carte (preuves) et celles du parcours. */
export function teachingLessons(competencyId) {
  const c = competencyOf(competencyId);
  const ids = new Set(c ? c.evidence.map(([id]) => id) : []);
  for (const [id, list] of Object.entries(PATH_LESSON_COMPETENCIES)) if (list.includes(competencyId)) ids.add(id);
  return [...ids];
}

const dayOf = (at) => String(at || '').slice(0, 10);

/**
 * Profil des notions d'un élève. Entrées : `lessonProgress` ({ id: { completed } }), `competencyMap` (competencyMap(...)),
 * `examParts` (épreuves enregistrées : [{ part_id, passed, taken_at }]), `sessions` (séances : exercices joués, pour les
 * mains). Retourne { taught, competencies: Map, hands, introduced(id), handIntroduced(h), phaseOf(id), explain(id) }.
 */
export function notionsProfile({ lessonProgress = {}, competencyMap = [], examParts = [], sessions = [] } = {}) {
  const taught = new Set(Object.entries(lessonProgress).filter(([, l]) => l?.completed).map(([id]) => id));
  const byComp = new Map(competencyMap.map((c) => [c.id, c]));
  const passedParts = new Map();
  for (const p of examParts) if (p.passed && !passedParts.has(p.part_id)) passedParts.set(p.part_id, p);

  const competencies = new Map();
  for (const c of COMPETENCIES) {
    const state = byComp.get(c.id) || null;
    const lesson = teachingLessons(c.id).find((id) => taught.has(id)) || null;
    const part = [...passedParts.keys()].map((id) => PART_EVIDENCE.get(id)).find((e) => e?.competency === c.id) || null;
    const demonstrated = Boolean(state && ['succeeded', 'consolidated'].includes(state.state)) || Boolean(state && state.state === 'review' && (state.days ?? 0) >= EVIDENCE_RULES.demonstratedDays);
    const by = lesson ? { kind: 'lecon', lesson } : part ? { kind: 'examen', part: part.partId } : demonstrated ? { kind: 'demontree' } : null;
    const sources = Object.keys(state?.sources || {}).length;
    let phase = 'decouverte';
    if (by) {
      const st = state?.state || 'undiscovered';
      if (st === 'consolidated' || part) phase = sources >= 2 ? 'reemploi' : 'validation';
      else if (st === 'succeeded' || (st === 'review' && (state.days ?? 0) >= EVIDENCE_RULES.demonstratedDays)) phase = 'consolidation';
      else if (st === 'practiced' || st === 'learning' || st === 'review') phase = 'entrainement';
      else phase = 'apprentissage';
    }
    competencies.set(c.id, { id: c.id, title: c.title, introduced: Boolean(by), by, state: state?.state || 'undiscovered', phase, phaseLabel: PHASES[phase].label });
  }

  // mains : leçon dédiée validée, épreuve réussie, ou exercices complets réussis sur deux jours différents
  const handSessions = { R: new Set(), L: new Set(), both: new Set() };
  for (const s of sessions) {
    const spec = typeof s.exercise === 'string' ? safeParse(s.exercise) : s.exercise;
    if (!spec?.type || s.mode === 'listen' || (s.expected ?? 0) < EVIDENCE_RULES.minNotes || (s.coverage ?? 0) < EVIDENCE_RULES.minCoverage || (s.accuracy ?? 0) < 80) continue;
    const h = spec.hands === 'both' ? 'both' : spec.hands === 'L' ? 'L' : 'R';
    if (s.hands === h) handSessions[h].add(dayOf(s.started_at));
  }
  const hands = {};
  // main droite : main par défaut de toutes les leçons jouées ; toute compétence « jouer » enseignée par une leçon
  // (ou une épreuve) suppose donc la main droite travaillée
  const playedLesson = [...competencies.values()].find((e) => e.by && e.by.kind !== 'demontree' && competencyOf(e.id)?.capacity === 'play')?.by || null;
  for (const h of ['R', 'L', 'both']) {
    const lesson = HAND_TEACHING[h].find((id) => taught.has(id)) || (h === 'R' && playedLesson?.kind === 'lecon' ? playedLesson.lesson : null);
    const part = [...passedParts.keys()].map((id) => PART_EVIDENCE.get(id)).find((e) => e?.hands === h) || null;
    const days = handSessions[h].size;
    // la coordination exige aussi la carte : « mains ensemble » réussie sur deux jours (une pièce en mode Attente ne suffit pas)
    const coordination = h === 'both' && ['succeeded', 'consolidated'].includes(byComp.get('mains-ensemble')?.state);
    const by = lesson ? { kind: 'lecon', lesson } : part ? { kind: 'examen', part: part.partId } : (h !== 'both' && days >= EVIDENCE_RULES.demonstratedDays) || coordination ? { kind: 'demontree', days } : null;
    hands[h] = { introduced: Boolean(by), by, practicedDays: days };
  }
  // deux mains : seulement si chaque main a elle-même été travaillée
  if (hands.both.introduced && !(hands.R.introduced && hands.L.introduced)) hands.both = { ...hands.both, introduced: false, by: null, missing: ['R', 'L'].filter((h) => !hands[h].introduced) };

  return {
    taught, competencies, hands, passedParts: new Set(passedParts.keys()),
    introduced: (id) => Boolean(competencies.get(id)?.introduced),
    handIntroduced: (h) => (h === 'both' ? hands.both.introduced : Boolean(hands[h === 'L' ? 'L' : 'R']?.introduced)),
    phaseOf: (id) => competencies.get(id)?.phase || 'decouverte',
  };
}

function safeParse(v) { try { return JSON.parse(v); } catch { return null; } }

/** Phrase expliquant pourquoi une notion est considérée comme introduite (ou ce qui manque). */
export function introductionText(entry, lessonTitle = (id) => id) {
  if (!entry?.by) return tx('notion pas encore enseignée');
  if (entry.by.kind === 'lecon') return tx`enseignée dans la leçon « ${lessonTitle(entry.by.lesson)} » (validée)`;
  if (entry.by.kind === 'examen') return tx`démontrée par une épreuve d'examen réussie`;
  return tx('démontrée par des réussites du premier coup sur plusieurs jours');
}

/**
 * Une activité peut-elle entrer dans un défi (entraînement, consolidation, révision) ? Toutes ses notions doivent être
 * introduites, et les mains qu'elle demande travaillées. `activity` : { competencies, hands, learn, title }.
 * Retourne { ok, reason, proofs: [...] }.
 */
export function activityGate(activity, notions, lessonTitle = (id) => id) {
  const proofs = [];
  let lesson = null;
  const comps = activity.competencies || [];
  if (!comps.length) {
    // activité sans compétence de la carte : sa leçon de référence doit avoir été suivie
    if (activity.learn && !notions.taught.has(activity.learn)) return { ok: false, reason: tx`leçon « ${lessonTitle(activity.learn)} » pas encore suivie` };
    if (activity.learn) { proofs.push(tx`leçon « ${lessonTitle(activity.learn)} » validée`); lesson = activity.learn; }
  }
  for (const id of comps) {
    const e = notions.competencies.get(id);
    if (!e?.introduced) {
      const teach = teachingLessons(id)[0];
      return { ok: false, reason: tx`notion « ${competencyOf(id)?.title || id} » pas encore enseignée${teach ? ` ${tx`(leçon « ${lessonTitle(teach)} »)`}` : ''}`, missing: id, teach };
    }
    if (!lesson && e.by.kind === 'lecon') lesson = e.by.lesson;
    proofs.push(introductionText(e, lessonTitle));
  }
  const h = activity.hands || 'R';
  if (!notions.handIntroduced(h)) {
    const missing = h === 'both' ? (notions.hands.both.missing?.length ? notions.hands.both.missing.map((x) => HAND_LABELS[x]).join(tx(' et ')) : tx('la coordination des deux mains')) : HAND_LABELS[h];
    return { ok: false, reason: tx`${h === 'both' ? tx('jeu à deux mains') : HAND_LABELS[h]} pas encore travaillé${h === 'both' ? ` ${tx`(manque : ${missing})`}` : ''}`, hands: h };
  }
  return { ok: true, proofs: [...new Set(proofs)], lesson };
}

/** Une séance apporte-t-elle assez de données pour conclure (réussite ou échec) ? */
export function sessionSufficient(s, rules = EVIDENCE_RULES) {
  if (!s || s.mode === 'listen') return { ok: false, reason: tx('écoute seule') };
  const played = (s.hits ?? 0) + (s.wrong ?? 0);
  if ((s.expected ?? 0) < rules.minNotes) return { ok: false, reason: tx`${s.expected ?? 0} note${(s.expected ?? 0) > 1 ? 's' : ''} attendue${(s.expected ?? 0) > 1 ? 's' : ''} : il en faut au moins ${rules.minNotes} pour conclure` };
  if (played < rules.minNotes) return { ok: false, reason: tx`${played} note${played > 1 ? 's' : ''} jouée${played > 1 ? 's' : ''} : il en faut au moins ${rules.minNotes}` };
  if ((s.coverage ?? 0) < rules.partialCoverage) return { ok: false, reason: tx`${Math.round((s.coverage ?? 0) * 100)} % de l'exercice joué : il faut au moins ${Math.round(rules.partialCoverage * 100)} %` };
  return { ok: true, complete: (s.coverage ?? 0) >= rules.minCoverage };
}

/** Résumé par phase (tableau de bord, diagnostic). */
export function phaseCounts(notions) {
  const out = Object.fromEntries(Object.keys(PHASES).map((k) => [k, 0]));
  for (const c of notions.competencies.values()) out[c.phase]++;
  return out;
}

export { SECURE };
