// PianoMaster — Coach pédagogique (intelligence locale, sans connexion)
// Observe les séances, détecte les difficultés et recommande la suite : leçon, morceau, échauffement, tempo.

import { tx, PERCENT } from '../Core/I18n/i18n.js';
import { nextLesson } from '../Learning/Progression/path.js';
import { isBlack, noteName } from '../Piano/Notes/notes.js';
import { pitchMastery, handMastery, measureDifficulties } from '../Learning/Statistics/mastery.js';
import { handsOf as handsOfPiece } from '../MIDI/Library/sorting.js';

/** Niveau estimé de l'élève (0 à 5) d'après les morceaux maîtrisés et le parcours. */
export function estimateUserLevel({ pieces = [], progress = {}, lessonProgress = {} }) {
  let level = 0;
  for (const p of pieces) {
    const pr = progress[p.id];
    if (pr && pr.progress >= 80) level = Math.max(level, p.level ?? 0);
  }
  const done = Object.values(lessonProgress).filter((l) => l.completed).length;
  level = Math.max(level, done >= 30 ? 4 : done >= 20 ? 3 : done >= 12 ? 2 : done >= 5 ? 1 : 0);
  return level;
}

/**
 * Synthèse des difficultés ACTUELLES : notes encore fragiles, main la plus fragile, part de touches noires.
 * Une note dont la maîtrise récente est confirmée (« acquis ») n'est plus signalée, même si elle a beaucoup été
 * manquée par le passé. Pour les séances antérieures à la 1.2 (réussites par note inconnues), seules les erreurs servent.
 */
export function analyzeErrors(sessions, settings = {}) {
  const weak = pitchMastery(sessions).filter((m) => m.status === 'struggling' || m.status === 'progress' || (m.status === 'none' && m.historyErrors > 0) || (m.status === 'new' && m.recent != null && m.recent < 0.7));
  const counts = new Map(weak.map((m) => [m.pitch, Math.max(1, m.historyErrors)]));
  let total = 0;
  for (const n of counts.values()) total += n;
  const top = weak.slice(0, 5).map((m) => ({ pitch: m.pitch, count: counts.get(m.pitch), status: m.status, recent: m.recent, name: noteName(m.pitch, settings) }));
  let left = 0;
  let black = 0;
  for (const [pitch, n] of counts) {
    if (pitch < 60) left += n;
    if (isBlack(pitch)) black += n;
  }
  // main la plus fragile : mesurée par main lorsque les séances le permettent (1.2+), sinon estimée par la hauteur
  const hands = handMastery(sessions);
  let leftShare = total ? left / total : 0;
  const errL = sessions.reduce((s, x) => s + (x.hand_stats?.L?.errors || 0), 0);
  const errR = sessions.reduce((s, x) => s + (x.hand_stats?.R?.errors || 0), 0);
  if (errL + errR >= 8) leftShare = errL / (errL + errR);
  return { total, top, leftShare, blackShare: total ? black / total : 0, hands };
}

const HAND_TEXT = { R: tx('main droite'), L: tx('main gauche'), both: tx('deux mains') };
const pct = (x) => `${Math.round(x)}${PERCENT}`;

/**
 * Suite pédagogique d'un morceau après son dernier passage (2.0). `last` : dernière séance jouée ; `twoHands` : le
 * morceau a deux mains ; `hands` : mains apprises { R, L, both } (null = inconnu). Retourne { title, text, params?,
 * lesson? } : jamais « deux mains » avant la coordination, jamais une autre main avant qu'elle soit apprise.
 */
export function pieceNextStep(last, { twoHands = true, hands = null } = {}) {
  const h = last.hands || 'R';
  const speed = last.max_speed ?? last.speed ?? 1;
  if (last.mode === 'wait') return { title: tx('en mode Jeu, en mesure'), text: tx`le jouer en mode Jeu (en mesure), ${HAND_TEXT[h]}, à 70 % du tempo`, params: { mode: 'play', hands: h, speed: 0.7 } };
  if (speed < 0.999) return { title: tx('tempo +10 %'), text: tx`garder le mode Jeu et accélérer de 10 % (${pct(Math.min(1, speed + 0.1) * 100)} du tempo)`, params: { mode: 'play', hands: h, speed: Math.min(1, Math.round((speed + 0.1) * 100) / 100) } };
  if (twoHands && h !== 'both') {
    const other = h === 'R' ? 'L' : 'R';
    const otherDone = Boolean(last.otherHandDone);
    if (!otherDone && (!hands || hands[other])) return { title: HAND_TEXT[other], text: tx`travailler la ${HAND_TEXT[other]} seule, en mode Attente`, params: { mode: 'wait', hands: other, speed: 1 } };
    if (!otherDone) return { title: tx`apprendre la ${HAND_TEXT[other]}`, text: tx`apprendre d'abord la ${HAND_TEXT[other]} (leçon « Main gauche : position de Do »)`, lesson: { course: 'lessons', lesson: 'cours-11' } };
    if (!hands || hands.both) return { title: tx('deux mains'), text: tx('assembler les deux mains, en mode Attente, à 70 % du tempo'), params: { mode: 'wait', hands: 'both', speed: 0.7 } };
    return { title: tx('apprendre les deux mains'), text: tx('apprendre à jouer à deux mains (leçon « Alterner les mains ») avant d\'assembler ce morceau'), lesson: { course: 'coordination', lesson: 'co-01' } };
  }
  return { title: tx('révision'), text: tx('morceau réussi en entier : le réviser dans quelques jours, ou en commencer un autre'), params: null };
}

/** Recommandations du jour, par ordre de priorité. `hands` (2.0) : mains apprises { R, L, both }. */
export function recommendations({ pieces = [], progress = {}, lessonProgress = {}, sessions = [], summary = {}, settings = {}, hands = null }) {
  const cards = [];
  const level = estimateUserLevel({ pieces, progress, lessonProgress });
  const recent = sessions.slice(0, 30);
  const errors = analyzeErrors(recent, settings);

  // 1. Reprendre le morceau en cours le plus récent — 2.0 : résultat RÉEL du dernier passage et suite appropriée ;
  //    une mesure n'est citée comme difficile que si les passages récents (mêmes mains, même mode) le confirment
  const inProgress = pieces
    .filter((p) => progress[p.id] && progress[p.id].progress > 0 && progress[p.id].progress < 90)
    .sort((a, b) => (progress[b.id].last_session_at || '').localeCompare(progress[a.id].last_session_at || ''));
  if (inProgress.length) {
    const p = inProgress[0];
    const pr = progress[p.id];
    const mine = sessions.filter((s) => s.piece_id === p.id && s.mode !== 'listen' && ((s.hits || 0) + (s.wrong || 0)) > 0);
    const last = mine[0] || null;
    const diff = mine.length ? measureDifficulties(mine) : { items: [] };
    const confirmed = diff.items.filter((m) => m.status === 'confirmed').map((m) => m.measure).slice(0, 3);
    const improving = diff.items.filter((m) => m.status === 'improving').map((m) => m.measure).slice(0, 3);
    const twoHands = handsOfPiece(p) !== 1;
    const success = last && (last.accuracy ?? 0) >= 90 && (last.coverage ?? 0) >= 0.95;
    const lastText = last ? tx`Dernier passage : ${pct(last.accuracy ?? 0)}${(last.coverage ?? 0) < 0.95 ? ` ${tx`sur ${pct((last.coverage ?? 0) * 100)} du morceau`}` : ''} (${HAND_TEXT[last.hands] || tx('main droite')}, mode ${last.mode === 'play' ? tx('Jeu') : tx('Attente')}${(last.max_speed ?? last.speed ?? 1) < 0.999 ? tx`, ${pct((last.max_speed ?? last.speed) * 100)} du tempo` : ''}).` : tx`Progression ${pct(pr.progress)}.`;
    if (last && success && !confirmed.length) {
      const otherHand = last.hands === 'R' ? 'L' : last.hands === 'L' ? 'R' : null;
      const otherDone = Boolean(otherHand && mine.some((s) => s.hands === otherHand && (s.accuracy ?? 0) >= 85 && (s.coverage ?? 0) >= 0.95));
      const next = pieceNextStep({ ...last, otherHandDone: otherDone }, { twoHands, hands });
      cards.push({
        kind: 'resume', pieceId: p.id, priority: 1, title: tx`Suite de « ${p.title} » : ${next.title}`,
        text: tx`${lastText} Étape suivante : ${next.text}.${improving.length ? ` ${tx`Mesure${improving.length > 1 ? 's' : ''} ${improving.join(', ')} réussie${improving.length > 1 ? 's' : ''} au dernier passage après des difficultés : à confirmer.`}` : ''}`,
        hardMeasures: [], next,
      });
    } else {
      cards.push({
        kind: 'resume', pieceId: p.id, priority: 1, title: tx`Continuer « ${p.title} »`,
        text: confirmed.length
          ? tx`${lastText} Les mesures ${confirmed.join(', ')} restent difficiles aux derniers passages : travaillez-les en boucle au ralenti.`
          : tx`${lastText} Rejouez-le en entier, à votre rythme.`,
        hardMeasures: confirmed,
        next: last ? { params: { mode: last.mode, hands: last.hands } } : null,
      });
    }
  }

  // 2. Prochaine leçon du parcours
  const lesson = nextLesson(lessonProgress);
  if (lesson) cards.push({ kind: 'lesson', lessonId: lesson.id, priority: 2, title: tx`Leçon : ${lesson.title}`, text: tx`Étape « ${lesson.stageTitle} ». Objectif : ${lesson.goal} % de précision.` });

  // 3. Échauffement ciblé
  if (errors.total >= 8) {
    if (errors.blackShare > 0.45) {
      cards.push({ kind: 'exercise', priority: 3, title: tx('Échauffement : touches noires'), text: tx('Beaucoup d\'erreurs sur les touches noires. Une gamme riche en altérations va vous aider.'), spec: { type: 'scale', key: 2, scale: 'major', hands: 'R', bpm: 60 } });
    } else if (errors.leftShare > 0.55 && (!hands || hands.L)) {
      cards.push({ kind: 'exercise', priority: 3, title: tx('Échauffement : main gauche'), text: tx('La main gauche concentre la plupart des erreurs. Renforcez-la avec la position de cinq doigts.'), spec: { type: 'fiveFinger', key: 0, hands: 'L', bpm: 60 } });
    } else if (errors.top.length) {
      const worst = errors.top[0];
      cards.push({ kind: 'exercise', priority: 3, title: tx`Échauffement : la note ${worst.name}`, text: worst.recent != null ? tx`${worst.name} n'est pas encore sûre (${Math.round(worst.recent * 100)} % de réussite récente). Exercice de lecture ciblé.` : tx`${worst.name} a souvent été manquée (${worst.count} fois). Exercice de lecture ciblé.`, spec: { type: 'reading', pool: [worst.pitch, worst.pitch + 2, worst.pitch - 1, worst.pitch + 4].filter((p) => p >= 21 && p <= 108), hands: worst.pitch < 60 ? 'L' : 'R', length: 12, bpm: 60, seed: worst.pitch } });
    }
  } else {
    // 2.0 : deux mains seulement si elles ont été apprises ; autre tonalité que Do seulement à partir du niveau 2
    cards.push({ kind: 'exercise', priority: 4, title: tx('Échauffement du jour'), text: tx('Quelques minutes de position de cinq doigts ou de gamme avant de jouer : doigts déliés, oreille prête.'), spec: level >= 2 ? { type: 'scale', key: [0, 7, 5, 2][new Date().getDay() % 4], scale: 'major', hands: hands && !hands.both ? 'R' : 'both', bpm: 60 + level * 8 } : { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 0, pattern: ['monte-descend', 'tierces', 'broderies', 'echos'][new Date().getDay() % 4] } });
  }

  // 4. Découverte d'un nouveau morceau adapté
  const candidates = pieces.filter((p) => !p.missing && !/fichier incomplet/.test(p.tags || '') && !progress[p.id] && (p.level ?? 0) <= level + 1).sort((a, b) => Math.abs((a.level ?? 0) - level - 0.5) - Math.abs((b.level ?? 0) - level - 0.5));
  if (candidates.length) {
    const p = candidates[(new Date().getDate()) % Math.min(candidates.length, 5)];
    cards.push({ kind: 'discover', pieceId: p.id, priority: 5, title: tx`Découvrir « ${p.title} »`, text: tx`Niveau ${p.level ?? 0}, adapté à votre progression actuelle (niveau estimé ${level}).` });
  }

  // 5. Conseil de tempo
  const last = recent[0];
  if (last && last.accuracy >= 95 && last.speed < 1) cards.push({ kind: 'tip', priority: 6, title: tx('Accélérez !'), text: tx`Dernière séance à ${Math.round(last.accuracy)} % de précision à ${Math.round(last.speed * 100)} % de la vitesse : essayez +10 %.` });
  else if (last && last.accuracy < 70 && last.expected > 20) cards.push({ kind: 'tip', priority: 6, title: tx('Ralentissez pour progresser'), text: tx('Précision inférieure à 70 % : baissez la vitesse de 20 % et utilisez le mode « Attente ». La vitesse viendra d\'elle-même.') });

  if (summary.streak >= 2) cards.push({ kind: 'tip', priority: 7, title: tx`Série de ${summary.streak} jours 🔥`, text: tx('Continuez demain pour prolonger votre série !') });

  return { level, errors, cards: cards.sort((a, b) => a.priority - b.priority) };
}

/** Mesures les plus difficiles d'une séance (au moins deux erreurs), triées par nombre d'erreurs. */
export function hardMeasures(errorsByMeasure, max = 4) {
  return Object.entries(errorsByMeasure || {})
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([m]) => Number(m))
    .sort((a, b) => a - b);
}

/**
 * Conseils après une séance, fondés uniquement sur ce qui a été observé, chacun avec sa raison.
 * rec : enregistrement de séance (accuracy, hits, wrong, misses, error_types, timing_ms, timing_bias_ms, mode, hands, speed).
 * Retourne une liste triée : { id, title, reason, action }.
 */
export function adviceAfterSession(rec, { hard = [], hands = null, songHands = null, freePiece = false } = {}) {
  const out = [];
  const t = rec.error_types || {};
  const errors = (rec.wrong || 0) + (rec.misses || 0);
  const acc = rec.accuracy ?? 0;
  if ((rec.hits || 0) + errors < 5) return [{ id: 'short', title: tx('Séance trop courte pour un conseil fiable'), reason: tx('Moins de cinq notes jouées : aucune tendance ne peut être tirée.'), action: null }];
  if (hard.length) {
    out.push({ id: 'loop', title: tx`Boucler ${hard.length > 1 ? tx`les mesures ${hard[0]} à ${hard[hard.length - 1]}` : tx`la mesure ${hard[0]}`} au ralenti`, reason: tx`Les erreurs se concentrent sur ${hard.length > 1 ? tx('ces mesures') : tx('cette mesure')} (au moins deux erreurs chacune). Les répéter lentement est plus efficace que de rejouer tout le morceau.`, action: 'loop' });
  }
  const share = (k) => (errors ? (t[k] || 0) / errors : 0);
  if (rec.mode === 'play' && share('pitch') + share('extra') >= 0.5 && acc < 85) {
    out.push({ id: 'wait', title: tx('Passer en mode Attente'), reason: tx`${Math.round((share('pitch') + share('extra')) * 100)} % des erreurs sont des fausses notes : la recherche des notes n'est pas encore sûre. Le mode Attente vous laisse le temps de trouver chaque note.`, action: 'wait' });
  }
  if (rec.mode === 'play' && share('missing') >= 0.4) {
    out.push({ id: 'slower', title: tx('Ralentir de 20 %'), reason: tx`${t.missing} notes n'ont pas été jouées à temps : le tempo est encore trop rapide pour vous.`, action: 'slower' });
  }
  if (share('chord') >= 0.3) {
    out.push({ id: 'chords', title: tx('Travailler les accords plaqués'), reason: tx`${t.chord} accords incomplets : entraînez-vous à poser toutes les notes ensemble (exercice de cadence).`, action: 'chords' });
  }
  const timing = (t.early || 0) + (t.late || 0);
  if (rec.mode === 'play' && rec.hits && timing / rec.hits >= 0.3) {
    const bias = rec.timing_bias_ms;
    out.push({ id: 'metronome', title: tx('Jouer avec le métronome'), reason: tx`${timing} notes justes mais ${bias != null && bias < 0 ? tx('en avance') : tx('en retard')} (écart moyen ${Math.round(rec.timing_ms || 0)} ms). Le métronome aide à régulariser la pulsation.`, action: 'metronome' });
  }
  // coordination et régularité (mesurées en mode Jeu) : la vitesse ne vient qu'après
  if (rec.mode === 'play' && rec.hands_sync_ms != null && rec.hands_sync_ms > 70) {
    out.push({ id: 'sync', title: tx('Synchroniser les deux mains'), reason: tx`Écart moyen de ${Math.round(rec.hands_sync_ms)} ms entre les mains sur les notes à jouer ensemble : ralentissez et visez une attaque simultanée.`, action: 'slower' });
  }
  if (rec.mode === 'play' && rec.timing_sd_ms != null && rec.timing_sd_ms > 90 && !out.some((o) => o.id === 'metronome')) {
    out.push({ id: 'regularity', title: tx('Gagner en régularité'), reason: tx`Vos notes s'écartent de ± ${Math.round(rec.timing_sd_ms)} ms autour du temps : le métronome aide à égaliser le jeu.`, action: 'metronome' });
  }
  // 2.2 : le mode Attente n'entraîne pas le rythme et rien n'invitait à en sortir. Morceau joué librement, notes sûres :
  // l'étape suivante est de le jouer en mesure (mode Jeu, au tempo de départ réglé). Pas dans une leçon, un exercice ou
  // un examen : la suite y est fixée par le programme.
  if (freePiece && rec.mode === 'wait' && acc >= 90) {
    out.push({ id: 'play', title: tx('Passer en mode Jeu'), reason: tx`Les notes sont sûres en mode Attente (${Math.round(acc)} %) : jouez maintenant en mesure. Le morceau défile au tempo de départ et chaque note est évaluée en justesse et en rythme.`, action: 'play' });
  }
  if (acc >= 95 && (rec.speed ?? 1) < 1) out.push({ id: 'faster', title: tx('Accélérer de 10 %'), reason: tx`${Math.round(acc)} % de précision à ${Math.round((rec.speed ?? 1) * 100)} % de la vitesse : vous êtes prêt pour un tempo plus rapide.`, action: 'faster' });
  // 2.0 : « deux mains » seulement si le morceau ou l'exercice a deux mains ET si le jeu à deux mains a été appris
  // (avant : proposé après toute réussite à une main, même pour un exercice sans main gauche ; la séance « deux mains »
  // n'attendait alors aucune note et était enregistrée comme un échec)
  if (acc >= 90 && rec.hands && rec.hands !== 'both') {
    const other = rec.hands === 'R' ? 'L' : 'R';
    const hasBoth = !songHands || (songHands.has('R') && songHands.has('L'));
    const label = rec.hands === 'R' ? tx('droite') : tx('gauche');
    if (!hasBoth) {
      // exercice à une seule main : pas de « deux mains » possible
    } else if (!hands || hands.both) {
      out.push({ id: 'both', title: tx('Essayer les deux mains'), reason: tx`La main ${label} seule est maîtrisée (${Math.round(acc)} %) : l'étape suivante est de jouer les deux mains ensemble.`, action: 'both' });
    } else if (hands[other] && !rec.otherHandDone) {
      out.push({ id: 'other', title: tx`Travailler la main ${other === 'L' ? tx('gauche') : tx('droite')} seule`, reason: tx`La main ${label} est réussie (${Math.round(acc)} %). Avant de jouer à deux mains, chaque main doit être sûre seule : travaillez maintenant l'autre main.`, action: other === 'L' ? 'left' : 'right' });
    } else {
      out.push({ id: 'coordination', title: tx('Apprendre à jouer à deux mains'), reason: tx`La main ${label} est réussie (${Math.round(acc)} %). Jouer à deux mains n'a pas encore été appris : la leçon « Alterner les mains » prépare cette étape${hands[other] ? '' : tx(', après la main gauche seule (leçon « Main gauche : position de Do »)')}.`, action: 'coordination' });
    }
  }
  if (!out.length) out.push({ id: 'repeat', title: acc >= 90 ? tx('Passer à la suite') : tx('Rejouer à la même vitesse'), reason: acc >= 90 ? tx('Séance réussie sans difficulté particulière.') : tx`Précision de ${Math.round(acc)} % sans erreur dominante : quelques répétitions suffiront.`, action: acc >= 90 ? 'next' : 'restart' });
  return out;
}

/** Message d'encouragement en fin de séance. */
export function sessionFeedback(stats) {
  const acc = stats.accuracy ?? 0;
  if (stats.expected < 5) return tx('Séance courte enregistrée.');
  // mode Attente : pas de tempo joué par l'élève ; la suite est le jeu en mesure (2.2)
  if (acc >= 98) return stats.mode === 'wait' ? tx('Parfait ! Toutes les notes sont trouvées : place au jeu en mesure.') : tx('Parfait ! Vous pouvez augmenter la vitesse.');
  if (acc >= 90) return tx('Excellent travail, presque sans faute.');
  if (acc >= 75) return tx('Bonne séance. Quelques passages à consolider.');
  if (acc >= 50) return tx('Ça vient ! Travaillez les passages difficiles en boucle au ralenti.');
  return tx('Ralentissez et utilisez le mode Attente : la précision d\'abord, la vitesse ensuite.');
}
