// PianoMaster — Preuves de compétences hors leçons (fonctions pures, testées)
//
// Les leçons ne sont pas les seules activités qui démontrent une compétence : les manches des jeux, les exercices du
// lecteur (y compris ceux des défis), les épreuves d'examen et les questions du quiz en apportent aussi la preuve.
// Ce module relie chacune de ces activités à UNE compétence EXISTANTE de la carte (competencies.js) et à sa capacité
// (comprendre, lire, jouer, entendre, reproduire d'oreille). Aucune compétence n'est créée pour un jeu : une même
// notion travaillée dans plusieurs jeux alimente la même compétence.
//
// Résultat d'une manche (même échelle que les leçons, correction.js) :
//   immediate  réussie du premier coup, sans réécoute supplémentaire ni indice
//   hint       réussie du premier coup, mais après une réécoute volontaire ou un indice
//   corrected  réussie après une ou plusieurs nouvelles tentatives (ou après avoir vu la correction)
//   failed     non réussie (question passée, partie terminée sur cette erreur)
// Les activités qui ne correspondent à aucune compétence mesurable sont enregistrées sans compétence (limite
// documentée dans competences-et-recommandations.md) : elles ne modifient pas la carte.

import { tx } from '../../Core/I18n/i18n.js';
import { competenciesFor, stepCapacity, competencyOf } from './competencies.js';

/**
 * Compétence démontrée par une manche de jeu. `round` : la manche telle que générée (games.js), qui porte parfois
 * son jeu d'origine (`fromId`, labyrinthe et grand défi) ou sa leçon (`lessonId`, quiz).
 */
export function gameRoundCompetency(gameId, level, round = {}) {
  const id = round.fromId || gameId;
  const lv = Math.max(1, Math.min(5, Number(round.fromLevel ?? level) || 1));
  const black = (pcs) => (pcs || []).some((pc) => [1, 3, 6, 8, 10].includes(((pc % 12) + 12) % 12));
  switch (id) {
    case 'detective': {
      const pc = round.pc ?? (round.pitch != null ? round.pitch % 12 : null);
      return pc != null && black([pc]) ? hit('alterations-clavier', 'play') : hit('notes-clavier', 'play');
    }
    case 'course': return black((round.notes || []).map((p) => p % 12)) ? hit('alterations-clavier', 'play') : hit('notes-clavier', 'play');
    case 'puzzle': return black((round.show || []).map((p) => p % 12)) ? hit('alterations-savoir', 'know') : hit('notes-noms', 'know');
    case 'rythme': return lv >= 4 ? hit('rythme-avance-jouer', 'play') : hit('rythme-simple-jouer', 'play');
    case 'oreille': return hit('hauteurs-entendre', 'hear');
    case 'accords': return round.type === 'chord' ? hit('accords-jouer', 'play') : hit('accords-entendre', 'hear');
    case 'erreurs': return hit('contours-entendre', 'hear');
    case 'chef': return hit('pulsation-jouer', 'play');
    case 'tempo': return hit('pulsation-jouer', 'play');
    case 'memoire': case 'simon': return hit('memoire-reproduire', 'imitate');
    case 'motif': return hit('notes-noms', 'know');
    case 'fugitives': return round.staff?.clef === 'bass' ? hit('lire-cle-fa', 'read') : hit('lire-cle-sol', 'read');
    case 'doigtes': return lv <= 2 ? hit('doigts-numeros', 'know') : hit('doigtes-savoir', 'know');
    case 'gammes': return round.type === 'seq' ? hit('gamme-majeure-jouer', 'play') : hit('gammes-entendre', 'hear');
    case 'atelier': return hit('improviser', 'play');
    case 'intervalles': return round.listen ? hit('intervalles-entendre', 'hear') : none(tx('Intervalles repérés sur le clavier : aucune compétence de la carte ne correspond exactement (les intervalles lus sont mesurés sur la portée).'));
    case 'quiz': {
      if (!round.lessonId) return none(tx('Question sans leçon d\'origine.'));
      const cap = stepCapacity(round);
      const c = competenciesFor(round.lessonId, cap)[0] || competenciesFor(round.lessonId, 'know')[0];
      if (c) return hit(c.id, c.capacity);
      // questions de réserve sans équivalent dans les étapes de la leçon : notion de connaissance la plus proche
      if (QUIZ_KNOW_FALLBACK[round.lessonId] && cap === 'know') return hit(QUIZ_KNOW_FALLBACK[round.lessonId], 'know');
      return none(tx`Aucune compétence pour ${round.lessonId}.`);
    }
    default: return none(tx`Jeu inconnu : ${id}.`);
  }
}

// solf-06 (silences et valeurs) : ses étapes se lisent sur la portée, mais ses questions de réserve (quiz) portent sur
// la connaissance des durées → « Connaître les durées : valeurs, silences… ».
const QUIZ_KNOW_FALLBACK = { 'solf-06': 'valeurs-savoir' };

function hit(competency, capacity) {
  return competencyOf(competency) ? { competency, capacity } : none(tx`Compétence absente de la carte : ${competency}.`);
}
function none(why) { return { competency: null, capacity: null, why }; }

/**
 * Résultat pédagogique d'une manche à partir de ce qui s'est réellement passé : première réponse juste ou non,
 * réussite finale, nombre de tentatives, réécoutes volontaires (au-delà de l'écoute automatique), indice, correction vue.
 */
export function roundOutcome({ firstOk = false, finalOk = false, attempts = 1, replays = 0, hinted = false, revealed = false } = {}) {
  if (firstOk && attempts <= 1) return replays > 0 || hinted ? 'hint' : 'immediate';
  if (finalOk) return 'corrected';
  void revealed;
  return 'failed';
}

const BLACK_KEYS = [1, 3, 6, 8, 10];
/**
 * Jeux (niveau d'entrée, notes ciblées éventuelles) qui entraînent une compétence : base des propositions
 * « s'entraîner avec un jeu ». Touches noires : le jeu est limité aux notes altérées.
 */
export const GAMES_FOR_COMPETENCY = {
  'notes-clavier': [['detective', 1], ['course', 1]],
  'alterations-clavier': [['detective', 2, BLACK_KEYS]],
  'notes-noms': [['puzzle', 1], ['motif', 1]],
  'alterations-savoir': [['puzzle', 2, BLACK_KEYS]],
  'rythme-simple-jouer': [['rythme', 1]],
  'rythme-avance-jouer': [['rythme', 4]],
  'hauteurs-entendre': [['oreille', 1]],
  'contours-entendre': [['erreurs', 1]],
  'intervalles-entendre': [['intervalles', 1]],
  'accords-entendre': [['accords', 1]],
  'accords-jouer': [['accords', 4]],
  'gammes-entendre': [['gammes', 1]],
  'gamme-majeure-jouer': [['gammes', 4]],
  'pulsation-jouer': [['chef', 1], ['tempo', 1]],
  'memoire-reproduire': [['memoire', 1], ['simon', 1]],
  'lire-cle-sol': [['fugitives', 1]],
  'lire-cle-fa': [['fugitives', 3, null, { clef: 'bass' }]],
  'doigts-numeros': [['doigtes', 1]],
  'doigtes-savoir': [['doigtes', 3]],
  'improviser': [['atelier', 1]],
};
export const gamesFor = (competencyId) => (GAMES_FOR_COMPETENCY[competencyId] || []).map(([game, level, focus, extra]) => ({ game, level, ...(focus ? { focus } : {}), ...(extra || {}) }));

/**
 * Confusions de notes répétées dans les jeux de notes (détective, puzzle, course, notes fugitives) : paires
 * (note attendue, note donnée) apparues au moins `min` fois parmi les `window` dernières réponses de ces jeux.
 * Retourne [{ a, b, count, total, game }] (classes de hauteur), les plus fréquentes d'abord.
 */
export function noteConfusions(activities, { window = 40, min = 2 } = {}) {
  const NOTE_GAMES = /^jeu:(detective|puzzle|course|fugitives)$/;
  const list = activities.filter((r) => NOTE_GAMES.test(r.activity || '') || NOTE_GAMES.test(`jeu:${r.detail?.from || ''}`))
    .sort((x, y) => String(y.at).localeCompare(String(x.at))).slice(0, window);
  const pairs = new Map();
  for (const r of list) {
    const e = r.detail?.expectedPc;
    const f = r.detail?.firstPc;
    if (e == null || f == null || e === f) continue;
    const key = [Math.min(e, f), Math.max(e, f)].join('-');
    const p = pairs.get(key) || { a: Math.min(e, f), b: Math.max(e, f), count: 0, games: {} };
    p.count++;
    const g = r.detail?.from || r.activity.slice(4);
    p.games[g] = (p.games[g] || 0) + 1;
    pairs.set(key, p);
  }
  return [...pairs.values()].filter((p) => p.count >= min).sort((x, y) => y.count - x.count)
    .map((p) => ({ a: p.a, b: p.b, count: p.count, total: list.length, game: Object.entries(p.games).sort((x, y) => y[1] - x[1])[0][0] }));
}

// ——— Exercices du lecteur (gammes, lecture, rythme…), y compris ceux des défis et des examens ———

const MINOR_SCALES = new Set(['minor', 'harmonic', 'melodic', 'pentaMinor', 'pentaMajor', 'blues', 'dorian', 'chromatic']);

/** Compétence démontrée par un exercice généré (spécification de generator.js). */
export function exerciseCompetency(spec) {
  if (!spec?.type) return none(tx('Exercice sans type.'));
  const both = spec.hands === 'both';
  switch (spec.type) {
    case 'reading': return hit('notes-clavier', 'play');
    case 'fiveFinger': return both ? hit('mains-ensemble', 'play') : hit('cinq-doigts-jouer', 'play');
    case 'scale': return MINOR_SCALES.has(spec.scale) ? hit('gammes-mineures-jouer', 'play') : hit('gamme-majeure-jouer', 'play');
    case 'arpeggio': return hit('arpeges-jouer', 'play');
    case 'chords': return hit('accords-jouer', 'play');
    case 'inversions': case 'progression': return hit('enchainements-jouer', 'play');
    case 'diatonic': return hit('accords-avances-jouer', 'play');
    case 'accompanied': return hit('melodie-accompagnee', 'play');
    case 'contrary': return hit('mains-ensemble', 'play');
    case 'rhythm': return (spec.level ?? 1) >= 3 ? hit('rythme-avance-jouer', 'play') : hit('rythme-simple-jouer', 'play');
    case 'hanon': return hit('vitesse-precision', 'play');
    case 'sight': return hit('dechiffrer-phrase', 'play');
    case 'intervals': return none(tx('Intervalles joués depuis la tonique : aucune compétence de la carte ne correspond exactement.'));
    default: return none(tx`Type d'exercice non relié : ${spec.type}.`);
  }
}

/** Seuils de résultat d'un exercice joué jusqu'au bout (précision du lecteur : notes justes / notes jouées). */
export const EXERCISE_OUTCOME = Object.freeze({ immediate: 90, corrected: 75, minCoverage: 0.95, slowSpeed: 0.9, minNotes: 5 });

/**
 * Résultat d'une séance d'exercice : uniquement si l'exercice a été joué presque entièrement (couverture ≥ 95 %) et
 * contient assez de notes (2.0 : une séance « deux mains » d'un exercice à une main n'attendait AUCUNE note et était
 * enregistrée comme un échec à 0 %). Ralentir nettement le tempo est une aide (« hint »). Retourne null sinon.
 */
export function exerciseOutcome(session, rules = EXERCISE_OUTCOME) {
  if (!session || session.mode === 'listen' || (session.coverage ?? 0) < rules.minCoverage) return null;
  if ((session.expected ?? 0) < rules.minNotes || ((session.hits ?? 0) + (session.wrong ?? 0)) < rules.minNotes) return null;
  const acc = Number(session.accuracy) || 0;
  if (acc >= rules.immediate) return (session.max_speed ?? session.speed ?? 1) < rules.slowSpeed ? 'hint' : 'immediate';
  if (acc >= rules.corrected) return 'corrected';
  return 'failed';
}

/**
 * Lignes activity_results à enregistrer pour une séance du lecteur (exercice généré, défi, épreuve d'examen).
 * Un morceau du répertoire n'est relié à aucune compétence précise (limite documentée).
 */
export function sessionEvidence(session, { verdict = null, challengeTag = null } = {}) {
  const spec = session?.exercise;
  if (!spec?.type) return [];
  const c = exerciseCompetency(spec);
  // examen : le verdict du programme (critères fixes de l'épreuve) fait foi, s'il existe
  let outcome = exerciseOutcome(session);
  if (verdict && session.completed) outcome = verdict.passed ? (outcome === 'hint' ? 'hint' : 'immediate') : 'failed';
  if (!outcome) return [];
  const context = session.exam ? 'examen' : (challengeTag || spec.challengeTag) ? 'defi' : session.lesson_id ? 'lecon-pratique' : 'exercice';
  const activity = session.exam ? `examen:${session.exam.runId}` : `exercice:${spec.type}`;
  return [{
    skill: c.competency || `exercice:${spec.type}`, activity, outcome, correct: outcome !== 'failed',
    detail: { competency: c.competency, capacity: c.capacity, source: context, accuracy: session.accuracy, mode: session.mode, hands: spec.hands, speed: session.max_speed ?? session.speed ?? 1, tag: spec.challengeTag || null },
  }];
}

/**
 * Lignes activity_results des manches d'une partie de jeu. `rounds` : [{ k, round, firstOk, finalOk, attempts,
 * replays, hinted, revealed, seconds, first, expected }] tels que relevés par la page des jeux.
 */
export function gameEvidence(gameId, level, rounds = [], context = {}) {
  return rounds.map((r) => {
    const c = gameRoundCompetency(gameId, level, r.round || {});
    const outcome = roundOutcome(r);
    return {
      skill: c.competency || `jeu:${gameId}`, activity: `jeu:${gameId}`, outcome, correct: outcome !== 'failed',
      detail: {
        competency: c.competency, capacity: c.capacity, game: gameId, from: r.round?.fromId || null, level, round: r.k,
        question: String(r.round?.prompt || '').slice(0, 140), expected: r.expected ?? null, first: r.first ?? null,
        expectedPc: Number.isInteger(r.expectedPc) ? r.expectedPc : null, firstPc: Number.isInteger(r.firstPc) ? r.firstPc : null,
        attempts: r.attempts ?? 1, replays: r.replays ?? 0, hinted: Boolean(r.hinted), revealed: Boolean(r.revealed),
        seconds: r.seconds != null ? Math.round(r.seconds * 10) / 10 : null, mode: context.mode || 'partie', seed: context.seed ?? null,
      },
    };
  });
}
