// PianoMaster — Expérience (XP) : ce qu'elle mesure et ce qu'elle ne mesure pas (fonctions pures, testées)
//
// 2.0 — Séparation stricte de quatre notions qui étaient confondues :
//   1. l'EXPÉRIENCE (XP) récompense l'ENGAGEMENT : temps de pratique, leçons terminées, efforts, régularité ;
//   2. la PROGRESSION PÉDAGOGIQUE : leçons et épreuves validées (levels.js) ;
//   3. les COMPÉTENCES DÉMONTRÉES : carte des compétences (competencies.js, pedagogy.js) ;
//   4. le NIVEAU annoncé à l'élève : uniquement les épreuves réussies de chaque niveau (levels.js, announcedLevel).
// Les XP ne donnent JAMAIS un niveau : les paliers d'XP portent des noms d'engagement (« Assidu », « Persévérant »…),
// jamais de compétence (avant la 2.0 : « Pianiste confirmé » à 2 200 XP, atteignable sans savoir jouer d'une main).
//
// Pourquoi les XP avaient explosé avant la 2.0 :
//   - les points de jeu étaient convertis sans limite (×0,2) ; or ils valent 10 × niveau par manche, +50 % avec le
//     chronomètre : rejouer la même série rapportait autant que la première fois ;
//   - « notes maîtrisées » (25 XP chacune) et « difficultés surmontées » (30 XP chacune) se cumulaient sur les mêmes notes ;
//   - la part « régularité » dépendait de la série EN COURS : elle diminuait quand la série s'arrêtait.
// Règles 2.0 (XP_RULES) :
//   - rendements décroissants : par activité et par jour, seules les premières réponses rapportent ; une partie de jeu
//     rapporte 1 XP par manche réussie du premier coup, au plus 3 parties récompensées par jeu et par jour (100 %, 50 %,
//     25 %) ; une série rejouée à l'identique (même graine) ou des « questions à revoir » ne rapportent rien ;
//   - la régularité compte les JOURS de pratique (jamais retirés) ;
//   - les XP gagnés avant la 2.0 sont CONSERVÉS tels quels (instantané, voir legacySnapshot) : seules les nouvelles
//     activités suivent les nouvelles règles. Rien n'est jamais retiré.

import { tx } from '../../Core/I18n/i18n.js';

/** Règles 2.0 de l'expérience. */
export const XP_RULES = Object.freeze({
  minute: 2, // par minute de pratique, plafonnée par jour
  dayCap: 60, // minutes comptées au plus par jour
  practiceDay: 5, // par jour de pratique (régularité, jamais retiré)
  lessonValidated: 40, // une fois par leçon
  stepImmediate: 3, // étape réussie du premier coup, sans indice
  stepPersevered: 2, // étape réussie après correction ou avec indice
  stepsPerActivityDay: 12, // réponses récompensées au plus par activité (leçon, exercice) et par jour
  gameRound: 1, // par manche réussie du premier coup
  gameFactors: [1, 0.5, 0.25], // 1re, 2e, 3e partie récompensée d'un même jeu dans la journée ; ensuite 0
  challenge: 30,
  weekly: 80,
  examPart: 30, // par épreuve d'examen réussie (une fois par épreuve)
  levelValidated: 100, // par niveau validé
  consolidated: 15, // par compétence « consolidée » (réussie sur plusieurs jours, une semaine ou plus)
});

/** Paliers d'ENGAGEMENT (XP cumulés). Ils décrivent l'effort fourni, jamais un niveau de jeu. */
export const ENGAGEMENT_TIERS = [
  [0, tx('Premiers pas')], [200, tx('Curieux')], [600, tx('Assidu')], [1200, tx('Persévérant')], [2200, tx('Passionné')],
  [3600, tx('Infatigable')], [5500, tx('Pilier de la pratique')], [8000, tx('Légende de la pratique')],
];
/** Compatibilité : nom historique de la table des paliers. */
export const RANKS = ENGAGEMENT_TIERS;

const dayOf = (at) => String(at || '').slice(0, 10);

/**
 * Expérience selon les règles 2.0, à partir de faits vérifiables :
 * { minutesByDay: { jour: minutes }, lessonsValidated, activities: [{ activity, outcome, at, detail }],
 *   games: [{ game, at, detail: { seed, replay, mode }, rounds? }], gameRounds: [{ activity: 'jeu:x', outcome, at, detail }],
 *   challenges, weeklies, examParts, levels, consolidated }.
 * Retourne { total, parts }.
 */
export function experienceV2(f = {}, rules = XP_RULES) {
  const days = Object.entries(f.minutesByDay || {}).filter(([, m]) => m > 0);
  const practice = days.reduce((s, [, m]) => s + Math.min(rules.dayCap, m) * rules.minute, 0);
  // réponses d'étapes (leçons, exercices) : plafonnées par activité et par jour ; les manches de jeux sont comptées à part
  const perActDay = new Map();
  let immediate = 0;
  let persevered = 0;
  for (const a of f.activities || []) {
    if (/^jeu:/.test(a.activity || '')) continue;
    const k = `${a.activity}|${dayOf(a.at)}`;
    const n = (perActDay.get(k) || 0) + 1;
    perActDay.set(k, n);
    if (n > rules.stepsPerActivityDay) continue;
    if (a.outcome === 'immediate') immediate++;
    else if (['hint', 'corrected', 'remediated'].includes(a.outcome)) persevered++;
  }
  // parties de jeux : 1 XP par manche du premier coup, rendements décroissants par jeu et par jour, pas de série rejouée
  let games = 0;
  const seenSeries = new Set();
  const perGameDay = new Map();
  for (const g of [...(f.games || [])].sort((a, b) => String(a.at).localeCompare(String(b.at)))) {
    const d = g.detail || {};
    if (d.replay || d.mode === 'questions-a-revoir') continue;
    const series = d.seed != null ? `${g.game}|${g.level}|${d.seed}` : null;
    if (series && seenSeries.has(series)) continue;
    if (series) seenSeries.add(series);
    const k = `${g.game}|${dayOf(g.at)}`;
    const n = perGameDay.get(k) || 0;
    perGameDay.set(k, n + 1);
    const factor = rules.gameFactors[n] ?? 0;
    games += Math.round((Number(g.score) || 0) * rules.gameRound * factor);
  }
  const parts = {
    pratique: Math.round(practice),
    régularité: days.length * rules.practiceDay,
    leçons: (f.lessonsValidated || 0) * rules.lessonValidated,
    autonomie: immediate * rules.stepImmediate,
    persévérance: persevered * rules.stepPersevered,
    jeux: games,
    défis: (f.challenges || 0) * rules.challenge + (f.weeklies || 0) * rules.weekly,
    examens: (f.examParts || 0) * rules.examPart + (f.levels || 0) * rules.levelValidated,
    consolidation: (f.consolidated || 0) * rules.consolidated,
  };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}

/**
 * Récompenses acquises une fois pour toutes (2.0) : une compétence consolidée ou un niveau validé rapporte ses XP la
 * première fois, puis reste compté même si la compétence repasse ensuite « à réviser » (l'état, lui, est affiché tel
 * quel). Union triée des identifiants déjà récompensés et des identifiants actuels : jamais d'identifiant perdu, donc
 * jamais d'XP retirés. Le reste du barème 2.0 ne dépend que de faits qui ne disparaissent pas (séances, réponses,
 * parties, défis réussis, épreuves réussies). (Les XP de la 1.5.1, eux, pouvaient baisser : série de jours en cours,
 * maîtrise des notes ; ils sont figés par l'instantané.)
 */
export function awardedUnion(previous = [], current = []) {
  return [...new Set([...(previous || []), ...(current || [])])].sort();
}

/** Palier d'engagement correspondant à un total d'XP. */
export function engagementTier(total, tiers = ENGAGEMENT_TIERS) {
  let i = 0;
  while (i + 1 < tiers.length && total >= tiers[i + 1][0]) i++;
  const next = tiers[i + 1] || null;
  return { rank: { index: i + 1, title: tiers[i][1], from: tiers[i][0] }, next: next ? { title: next[1], at: next[0], remaining: next[0] - total } : null };
}

// ——— Règles 1.0 à 1.5 (conservées pour l'instantané des XP déjà gagnés et pour le diagnostic) ———
export const XP_RULES_LEGACY = Object.freeze({
  minute: 2, dayCap: 60, lessonValidated: 40, autonomousStep: 3, correctedStep: 2, masteredSkill: 25, overcome: 30,
  challenge: 30, weekly: 80, exam: 100, gamePoint: 0.2, streakDay: 5,
});

/** Calcul des versions 1.0 à 1.5 (inchangé), utilisé une seule fois pour l'instantané et pour le diagnostic. */
export function experienceLegacy(f = {}, rules = XP_RULES_LEGACY) {
  const practice = Object.values(f.minutesByDay || {}).reduce((s, m) => s + Math.min(rules.dayCap, m) * rules.minute, 0);
  const acts = f.activities || [];
  const parts = {
    pratique: Math.round(practice),
    leçons: (f.lessonsValidated || 0) * rules.lessonValidated,
    autonomie: acts.filter((a) => a.outcome === 'immediate').length * rules.autonomousStep,
    persévérance: acts.filter((a) => a.outcome === 'corrected' || a.outcome === 'remediated').length * rules.correctedStep,
    maîtrise: (f.masteredSkills || 0) * rules.masteredSkill + (f.overcame || 0) * rules.overcome,
    défis: (f.challenges || 0) * rules.challenge + (f.weeklies || 0) * rules.weekly,
    examens: (f.exams || 0) * rules.exam,
    jeux: Math.round((f.gamePoints || 0) * rules.gamePoint),
    régularité: (f.streak || 0) * rules.streakDay,
  };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}

/**
 * Compatibilité : `experience(f)` des versions 1.x (règles anciennes et paliers). Conservée pour les tests et l'instantané.
 * Les paliers renvoyés sont désormais des paliers d'engagement.
 */
export function experience(f = {}, rules = XP_RULES_LEGACY) {
  const { total, parts } = experienceLegacy(f, rules);
  return { total, parts, ...engagementTier(total) };
}

/**
 * Instantané des XP gagnés avant la 2.0 : { version, at, legacyTotal, legacyParts, v2AtCutoff }. Il est pris UNE fois
 * par profil (au premier calcul en 2.0) et conservé : les XP déjà gagnés ne sont jamais retirés. Ensuite :
 * total = legacyTotal + max(0, XP 2.0 actuels − XP 2.0 au moment de l'instantané).
 */
export function legacySnapshot({ legacy, v2, at, version = '2.0' }) {
  return { version, at, legacyTotal: legacy.total, legacyParts: legacy.parts, v2AtCutoff: v2.total };
}

/** XP affichés : instantané (s'il existe) + progression selon les règles 2.0 depuis l'instantané. */
export function displayedExperience(v2, snapshot = null) {
  const since = snapshot ? Math.max(0, v2.total - (snapshot.v2AtCutoff || 0)) : v2.total;
  const total = (snapshot?.legacyTotal || 0) + since;
  return { total, before: snapshot?.legacyTotal || 0, since, parts: v2.parts, snapshot, ...engagementTier(total) };
}
