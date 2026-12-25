// PianoMaster — Moteur pédagogique › Défis (du jour, de la semaine) et rattrapage
// Défi du jour : un par profil et par jour, adapté au niveau. Il est déterminé par (profil, jour) puis enregistré dès
// sa première consultation : recharger l'application ou changer de niveau dans la journée ne le modifie pas.
// Le dimanche, un défi spécial (plus long) est proposé. La récompense n'est accordée qu'une fois par jour.
// Défi de la semaine : un petit parcours de 4 étapes (compétences différentes, de la plus simple à une synthèse),
// réalisables n'importe quel jour de la semaine.
// Chaque défi indique ses compétences, sa durée estimée, son niveau et la leçon qui l'enseigne : un défi dont la
// leçon n'a pas encore été suivie n'est proposé que si le niveau le justifie, et la leçon est alors signalée.
// Après un échec : rattrapage (comprendre, s'entraîner plus lentement sans enjeu) puis nouvelle variante du défi
// (autres notes ou autre tonalité, même compétence), qui compte de nouveau.

import { tx, lower } from '../../Core/I18n/i18n.js';
import { chooseVariant, variantKeyOf, variantNotice } from '../Exercises/variants.js';

const KEYS_BY_RANK = [[0], [0, 7, 5], [0, 7, 5, 9], [7, 5, 2, 9, 4], [2, 4, 10, 3, 9], [11, 1, 6, 3, 8]];
const LEVEL_NAMES = [tx('Découverte'), tx('Débutant'), tx('Élémentaire'), tx('Intermédiaire'), tx('Avancé'), tx('Virtuose')];

/** Graine reproductible à partir d'un texte (FNV-1a). */
export function seedOf(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h || 1;
}

/**
 * Modèles de défis. `learn` : leçon du parcours qui enseigne la compétence (identifiant de path.js) ;
 * `minutes` : durée estimée d'une tentative ; `skills` : compétences mobilisées (affichées à l'élève).
 */
export const TEMPLATES = [
  { kind: 'notes', minRank: 1, title: tx('Reconnaître des notes'), skills: [tx('Lecture des notes'), tx('Repérage sur le clavier')], minutes: 3, learn: 'not-2',
    make: (r, k, s) => ({ spec: { type: 'reading', key: k, hands: r >= 3 && s % 2 ? 'L' : 'R', level: Math.min(3, r), length: 10 + 2 * r, bpm: 60, seed: s }, mode: 'wait', goal: 90 }) },
  { kind: 'scale', minRank: 1, title: tx('Jouer une gamme'), skills: [tx('Gammes'), tx('Passage du pouce'), tx('Doigtés')], minutes: 3, learn: 'dm-2',
    make: (r, k) => ({ spec: { type: 'scale', key: k, scale: 'major', hands: r >= 3 ? 'both' : 'R', octaves: r >= 5 ? 2 : 1, bpm: 56 + 8 * r }, mode: r >= 4 ? 'play' : 'wait', goal: 90 }) },
  { kind: 'five', minRank: 1, title: tx('Cinq doigts réguliers'), skills: [tx('Position de Do'), tx('Indépendance des doigts')], minutes: 2, learn: 'dec-2',
    make: (r, k) => ({ spec: { type: 'fiveFinger', key: r >= 3 ? k : 0, hands: 'R', bpm: 60 + 6 * r }, mode: 'wait', goal: 90 }) },
  { kind: 'five-left', minRank: 1, title: tx('Main gauche en position'), skills: [tx('Main gauche'), tx('Position de Do')], minutes: 2, learn: 'dec-3',
    make: (r, k) => ({ spec: { type: 'fiveFinger', key: r >= 3 ? k : 0, hands: 'L', bpm: 56 + 6 * r }, mode: 'wait', goal: 90 }) },
  { kind: 'intervals', minRank: 2, title: tx('Repérer des intervalles'), skills: [tx('Intervalles'), tx('Distances sur le clavier')], minutes: 3, learn: 'not-4',
    make: (r, k) => ({ spec: { type: 'intervals', key: k, hands: 'R', bpm: 60 }, mode: 'wait', goal: 90 }) },
  { kind: 'chords', minRank: 2, title: tx('Enchaîner des accords'), skills: [tx('Accords'), tx('Renversements')], minutes: 3, learn: 'acc-1',
    make: (r, k) => ({ spec: { type: r >= 5 ? 'diatonic' : 'chords', key: k, hands: 'R', bpm: 60 + 4 * r }, mode: 'wait', goal: 90 }) },
  { kind: 'rhythm', minRank: 2, title: tx('Reproduire un rythme'), skills: [tx('Rythme'), tx('Pulsation')], minutes: 3, learn: 'ryt-1',
    make: (r, k, s) => ({ spec: { type: 'rhythm', key: k, hands: 'R', level: Math.min(3, r - 1), bpm: 72, seed: s }, mode: 'play', goal: 80 }) },
  { kind: 'hands', minRank: 3, title: tx('Coordonner les deux mains'), skills: [tx('Coordination des mains'), tx('Mouvement contraire')], minutes: 4, learn: 'dm-1',
    make: (r, k) => ({ spec: { type: 'contrary', key: k, hands: 'both', bpm: 56 + 4 * r }, mode: 'wait', goal: 90 }) },
  { kind: 'melody', minRank: 4, title: tx('Déchiffrer une mélodie'), skills: [tx('Lecture à vue'), tx('Rythme')], minutes: 4, learn: 'pm-1',
    make: (r, k, s) => ({ spec: { type: 'sight', engine: 2,key: k, hands: 'R', level: Math.min(3, r - 2), bpm: 60, seed: s }, mode: 'play', goal: 80 }) },
  { kind: 'agility', minRank: 4, title: tx('Agilité'), skills: [tx('Dextérité'), tx('Régularité')], minutes: 4, learn: 'int-5',
    make: (r, k) => ({ spec: { type: 'hanon', key: k, hands: r >= 5 ? 'both' : 'R', bpm: 60 + 8 * (r - 3) }, mode: 'play', goal: 85 }) },
];

const clampRank = (rank) => Math.max(1, Math.min(6, Math.round(rank || 1)));

/**
 * Modèles autorisés : niveau suffisant, et notion déjà enseignée (leçon suivie) ou acquise à un niveau antérieur.
 * Les défis de découverte (niveau 1 : notes, gamme de Do, position de cinq doigts) restent toujours proposés, avec
 * la leçon correspondante signalée si elle n'a pas encore été suivie.
 */
function allowedTemplates(r, taught) {
  const byRank = TEMPLATES.filter((t) => t.minRank <= r);
  if (!taught) return byRank;
  return byRank.filter((t) => t.minRank === 1 || taught.has(t.learn) || t.minRank < r);
}

function decorate(t, made, r, extra = {}) {
  return { skills: t.skills, minutes: t.minutes, learn: t.learn, level: LEVEL_NAMES[r - 1], ...made, ...extra };
}

/**
 * Défi du jour. `rank` : niveau de l'élève (1 = Découverte … 6) ; `improvable` : morceaux réellement travaillés
 * (mode Attente ou Jeu) dont le meilleur résultat peut être amélioré [{ id, title, best, level? }] ;
 * `taught` : leçons déjà suivies (Set d'identifiants) ; `weekday` : 0 = dimanche (défi spécial).
 */
export function challengeFor({ profileId, day, rank = 1, improvable = [], taught = null, weekday = new Date(`${day}T12:00:00`).getDay() }) {
  const r = clampRank(rank);
  const seed = seedOf(`${profileId}|${day}`);
  const keys = KEYS_BY_RANK[r - 1];
  const key = keys[seed % keys.length];
  const tag = `jour:${day}`;
  if (weekday === 0) {
    // défi spécial du dimanche : une gamme sur deux octaves, en mesure
    return {
      day, tag, kind: 'special', special: true, title: tx('Défi spécial du dimanche'), reward: 'special',
      description: tx('Gamme sur deux octaves en mesure : régularité avant vitesse.'), skills: [tx('Gammes'), tx('Régularité'), tx('Passage du pouce')], minutes: 5, learn: 'dm-2', level: LEVEL_NAMES[r - 1],
      spec: { type: 'scale', key, scale: 'major', hands: r >= 3 ? 'both' : 'R', octaves: 2, bpm: 52 + 8 * r, level: r >= 3 ? 3 : 1, title: tx('Défi spécial du dimanche'), challengeTag: tag }, mode: 'play', goal: 85,
    };
  }
  // un jour sur quatre : améliorer un résultat antérieur réel (jamais un morceau seulement écouté, ni trop difficile).
  // 1.5 : les niveaux des morceaux vont de 0 (Découverte) à 5, ceux de l'élève de 1 (Découverte) à 6 : un morceau
  // convient s'il est AU PLUS du niveau de l'élève (r - 1). L'ancienne règle (≤ r + 1) laissait deux niveaux d'écart,
  // et un niveau inconnu était accepté. Le moteur adaptatif (daily-adaptive.js) remplace cette fonction dans
  // l'application ; elle reste pour la compatibilité des défis déjà enregistrés et des tests.
  const candidates = improvable.filter((p) => (p.best ?? 0) >= 20 && (p.best ?? 0) < 95 && p.level != null && p.level <= r - 1);
  if (candidates.length && seed % 4 === 0) {
    const p = candidates[seed % candidates.length];
    const goal = Math.min(100, Math.max(60, Math.round((p.best ?? 0) + 5)));
    return {
      day, tag, kind: 'improve', special: false, title: tx('Améliorer un résultat'), description: tx`Dépasser ${goal} % de précision sur « ${p.title} » en mode Attente (meilleur résultat : ${Math.round(p.best ?? 0)} %).`,
      pieceId: p.id, pieceTitle: p.title, mode: 'wait', goal, skills: [tx('Morceau'), tx('Précision')], minutes: 5, level: LEVEL_NAMES[r - 1],
    };
  }
  const pool = allowedTemplates(r, taught);
  const t = pool[seed % pool.length];
  const made = t.make(r, key, seed % 1000);
  return {
    day, tag, kind: t.kind, special: false, title: t.title, description: tx`Objectif : ${made.goal} % de précision${made.mode === 'play' ? tx(', en mesure') : ''}, sur tout l'exercice.`,
    ...decorate(t, made, r), spec: { ...made.spec, title: tx`Défi du jour — ${t.title}`, challengeTag: tag },
  };
}

/**
 * Nouvelle variante d'un défi (après un échec ou un rattrapage) : même compétence, même objectif, MÊMES notions —
 * même tonalité, mêmes notes possibles, même main, même niveau (2.0 : avant, une gamme sans graine changeait de
 * TONALITÉ, introduisant des altérations jamais apprises). Seuls changent la série, l'ordre ou le motif (variants.js).
 * La n-ième variante est reproductible (étiquette du défi + n) ; elle compte pour le défi (même étiquette).
 * `recent` : variantes déjà faites (historique) à éviter si possible.
 */
export function challengeVariant(challenge, n = 1, { recent = [] } = {}) {
  if (!challenge?.spec) return challenge;
  const current = variantKeyOf(challenge.spec);
  const choice = chooseVariant(challenge.spec, [current, ...recent], { seed: seedOf(`${challenge.tag || challenge.spec.challengeTag || ''}#${n}`), exclude: [current] });
  const spec = { ...choice.spec, title: challenge.spec.title, challengeTag: challenge.spec.challengeTag };
  return { ...challenge, spec, variant: n, variantLabel: choice.label, variantNotice: variantNotice(choice) };
}

/**
 * Rattrapage après un échec : comprendre (leçon), s'entraîner sans enjeu (plus lent, mode Attente, plus court),
 * puis nouvelle variante qui compte. Pour « améliorer un résultat » : travail lent des passages difficiles.
 */
export function challengeRemediation(challenge, { hardMeasures = [], attempt = 1 } = {}) {
  if (!challenge) return [];
  if (challenge.kind === 'improve' || challenge.kind === 'piece') {
    const m = hardMeasures[0];
    const hands = challenge.hands && challenge.hands !== 'both' ? { hands: challenge.hands } : {};
    return [
      { id: 'slow', title: m ? tx`Travailler lentement les mesures ${Math.max(1, m - 1)} à ${m + 1}` : tx('Rejouer lentement le morceau'), why: tx('Les erreurs se corrigent d\'abord au ralenti, en boucle, avant de remonter le tempo.'), counts: false,
        target: { route: 'player', params: { pieceId: challenge.pieceId, mode: 'wait', ...hands, ...(m ? { loopMeasures: [Math.max(1, m - 1), m + 1] } : {}) } } },
      { id: 'retry', title: tx('Nouvelle tentative du défi'), why: tx`Objectif : ${challenge.goal} % en mode Attente sur tout le morceau${hands.hands === 'R' ? tx(', main droite seule') : ''}.`, counts: true, target: { route: 'player', params: { pieceId: challenge.pieceId, mode: 'wait', ...hands } } },
    ];
  }
  if (challenge.kind === 'game' && challenge.game) {
    const g = challenge.game;
    const steps = [];
    if (challenge.learn) steps.push({ id: 'learn', title: tx('Revoir la leçon'), why: tx('Rappel de la notion, sans être noté.'), counts: false, target: { route: 'path', params: { start: challenge.learn } } });
    steps.push({ id: 'slow', title: tx('S\'entraîner au même jeu, sans enjeu'), why: tx('Partie d\'entraînement : réécoutez, réessayez après une erreur ; elle ne compte pas pour le défi.'), counts: false,
      target: { route: 'games', params: { game: g.id, level: g.level } } });
    // nouvelles questions, reproductibles : la graine dépend de l'étiquette du défi et du numéro de l'essai
    steps.push({ id: 'retry', title: tx('Nouvelle tentative du défi'), why: tx`Objectif : ${g.goalCount} manches sur ${g.rounds} du premier coup (nouvelles questions, même niveau).`, counts: true,
      target: { route: 'games', params: { game: g.id, level: g.level, rounds: g.rounds, challengeTag: g.challengeTag, seed: seedOf(`${g.challengeTag}#${attempt}`) } } });
    return steps;
  }
  if (challenge.kind === 'lesson' && challenge.lesson) {
    return [{ id: 'learn', title: tx`Reprendre la leçon « ${challenge.lesson.title} »`, why: tx('Nouvelles questions à chaque reprise ; la leçon est validée quand son objectif est atteint.'), counts: true,
      target: { route: 'lesson', params: { lesson: challenge.lesson.id } } }];
  }
  const spec = challenge.spec || {};
  const easier = { ...spec, title: tx`Entraînement — ${challenge.title}`, challengeTag: undefined, bpm: Math.max(40, Math.round((spec.bpm || 60) * 0.75)) };
  if (easier.length) easier.length = Math.max(6, Math.round(easier.length * 0.6));
  if (easier.octaves > 1) easier.octaves = 1;
  if (easier.hands === 'both' && attempt >= 2) easier.hands = 'R';
  const steps = [];
  if (challenge.learn) steps.push({ id: 'learn', title: tx('Revoir la leçon'), why: tx('Rappel de la notion et démonstration, sans être noté.'), counts: false, target: { route: 'path', params: { start: challenge.learn } } });
  steps.push({ id: 'slow', title: tx('S\'entraîner plus lentement, sans enjeu'), why: tx`${Math.round((easier.bpm / (spec.bpm || 60)) * 100)} % du tempo, en mode Attente${easier.hands !== spec.hands ? tx(', main droite seule') : ''} : cet essai ne compte pas pour le défi.`, counts: false,
    target: { route: 'player', params: { exercise: easier, mode: 'wait', returnTo: 'challenges' } } });
  const v = challengeVariant(challenge, attempt);
  steps.push({ id: 'retry', title: tx('Nouvelle variante du défi'), why: tx('Mêmes compétences, autres notes : cet essai compte pour le défi.'), counts: true,
    target: { route: 'player', params: { exercise: v.spec, mode: challenge.mode, returnTo: 'challenges' } } });
  return steps;
}

/** La séance réalise-t-elle le défi ? (même défi ou variante, même mode, objectif atteint sur l'ensemble) */
export function challengeResult(challenge, session) {
  if (!challenge || !session) return { matches: false, passed: false };
  let matches;
  if (challenge.kind === 'game') return { matches: false, passed: false }; // jeu : vérifié à l'enregistrement de la partie
  if (challenge.kind === 'improve' || challenge.kind === 'piece') {
    // main imposée (main droite seule) : une séance à deux mains la contient aussi ; défi à deux mains : deux mains
    const h = challenge.hands;
    matches = session.piece_id === challenge.pieceId && (!h ? true : h === 'both' ? session.hands === 'both' : session.hands === h || session.hands === 'both');
  } else if (challenge.tag && session.exercise?.challengeTag) matches = session.exercise.challengeTag === challenge.tag;
  // défis enregistrés avant la 1.3 (sans étiquette) : même titre, même type, même tonalité
  else matches = Boolean(session.exercise) && session.exercise.title === challenge.spec?.title && session.exercise.type === challenge.spec?.type && session.exercise.key === challenge.spec?.key;
  if (!matches) return { matches: false, passed: false };
  const passed = session.mode === challenge.mode && (session.coverage ?? 0) >= 0.95 && (session.accuracy ?? 0) >= challenge.goal;
  return { matches: true, passed };
}

// ——— Défi de la semaine ———

/** Semaine ISO d'un jour « AAAA-MM-JJ » : « 2026-S42 ». */
export function weekOf(day) {
  const d = new Date(`${day}T12:00:00Z`);
  const wd = (d.getUTCDay() + 6) % 7; // lundi = 0
  d.setUTCDate(d.getUTCDate() - wd + 3); // jeudi de la semaine
  const year = d.getUTCFullYear();
  const first = new Date(Date.UTC(year, 0, 4));
  const week = 1 + Math.round(((d - first) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  return `${year}-S${String(week).padStart(2, '0')}`;
}

/**
 * Défi de la semaine : 4 étapes de compétences différentes, des plus simples à une synthèse, objectifs un peu plus
 * souples que le défi du jour (on cherche la régularité sur la semaine). Déterminé par (profil, semaine, niveau).
 */
export function weeklyChallengeFor({ profileId, week, rank = 1, taught = null }) {
  const r = clampRank(rank);
  const seed = seedOf(`${profileId}|${week}|semaine`);
  const keys = KEYS_BY_RANK[r - 1];
  const pool = allowedTemplates(r, taught);
  // ordre stable mais différent chaque semaine, puis du plus simple au plus exigeant
  const order = pool.map((t, i) => ({ t, k: seedOf(`${seed}|${i}`) })).sort((a, b) => a.k - b.k).map((x) => x.t);
  // jamais deux fois la même compétence : moins d'étapes plutôt qu'une répétition artificielle
  const picked = [];
  for (const t of order) if (picked.length < 4 && !picked.some((p) => p.kind === t.kind)) picked.push(t);
  picked.sort((a, b) => a.minRank - b.minRank || a.minutes - b.minutes);
  const tag = `semaine:${week}`;
  const steps = picked.map((t, i) => {
    const key = keys[(seed + i) % keys.length];
    const made = t.make(r, key, (seed + 37 * i) % 1000);
    const goal = Math.max(75, made.goal - 5);
    const id = `e${i + 1}`;
    return { id, kind: t.kind, title: `${i + 1}. ${t.title}`, skills: t.skills, minutes: t.minutes, learn: t.learn, mode: made.mode, goal,
      spec: { ...made.spec, title: tx`Défi de la semaine — ${t.title}`, challengeTag: `${tag}:${id}` } };
  });
  const skills = [...new Set(steps.flatMap((s) => s.skills))];
  return {
    week, tag, kind: 'weekly', title: tx('Défi de la semaine'), level: LEVEL_NAMES[r - 1], skills, minutes: steps.reduce((s, x) => s + x.minutes, 0),
    description: tx`${[tx('Une étape'), tx('Deux étapes'), tx('Trois étapes'), tx('Quatre étapes')][steps.length - 1]} à réussir d'ici dimanche, dans l'ordre que vous voulez : ${steps.map((s) => s.title.replace(/^\d+\. /, '')).map((x) => lower(x)).join(', ')}.`,
    steps,
  };
}

/** Étape du défi de la semaine réalisée par la séance (null si la séance ne correspond à aucune étape). */
export function weeklyStepResult(weekly, session) {
  const tag = session?.exercise?.challengeTag;
  if (!weekly || !tag || !tag.startsWith(`${weekly.tag}:`)) return null;
  const step = weekly.steps.find((s) => s.spec?.challengeTag === tag); // étapes de jeu (1.5) : vérifiées à la fin de la partie
  if (!step) return null;
  const passed = session.mode === step.mode && (session.coverage ?? 0) >= 0.95 && (session.accuracy ?? 0) >= step.goal;
  return { step, passed };
}
