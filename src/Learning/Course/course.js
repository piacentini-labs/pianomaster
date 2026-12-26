// PianoMaster — Moteur pédagogique › Cours progressif (20 leçons)
// Chaque leçon : objectif, explication, démonstration sonore, étapes interactives validées automatiquement
// (avec explication de l'erreur), critère de réussite, et exercices pratiques dans le lecteur.
// Les questions sont générées à partir de modèles (graine aléatoire) : « Recommencer » propose d'autres questions.
// Ce module est pur (aucune dépendance à l'interface) : il est testé automatiquement.

import { lower, tx, txc } from '../../Core/I18n/i18n.js';
import { isBlack, pitchClassName, noteName, TEXT_NOTATION, LETTER_NOTATION, solfege, spelledName, octaveNumber } from '../../Piano/Notes/notes.js';
import { chordSpelling } from '../../Piano/Chords/explorer.js';

// ——— Aides musicales ———
export const NATURALS = [0, 2, 4, 5, 7, 9, 11];
/** Formule d'une gamme (T = ton, ½ = demi-ton) : « T » dans la langue de l'application (GT en allemand). */
export const formula = (s) => s.replaceAll('T', txc('ton abrégé', 'T'));
export const FR = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'].map(solfege); // noms en solfège, dans toutes les langues
export const EN = ['C', 'D', 'E', 'F', 'G', 'A', LETTER_NOTATION === 'de' ? 'H' : 'B'];
/** Noms des touches blanches dans la langue de l'interface. */
const KEY_NAMES = TEXT_NOTATION === 'fr' ? FR : EN;
const pcOf = (p) => ((p % 12) + 12) % 12;

/** Repère visuel de chaque note par rapport aux groupes de touches noires. */
export const LANDMARKS = {
  0: tx('Do est la touche blanche juste à gauche du groupe de deux touches noires.'),
  1: tx('Do♯ (= Ré♭) est la première touche noire du groupe de deux.'),
  2: tx('Ré est la touche blanche au milieu du groupe de deux touches noires.'),
  3: tx('Ré♯ (= Mi♭) est la seconde touche noire du groupe de deux.'),
  4: tx('Mi est la touche blanche juste à droite du groupe de deux touches noires.'),
  5: tx('Fa est la touche blanche juste à gauche du groupe de trois touches noires.'),
  6: tx('Fa♯ (= Sol♭) est la première touche noire du groupe de trois.'),
  7: tx('Sol est la touche blanche entre la première et la deuxième touche noire du groupe de trois.'),
  8: tx('Sol♯ (= La♭) est la deuxième touche noire du groupe de trois.'),
  9: tx('La est la touche blanche entre la deuxième et la troisième touche noire du groupe de trois.'),
  10: tx('La♯ (= Si♭) est la troisième touche noire du groupe de trois.'),
  11: tx('Si est la touche blanche juste à droite du groupe de trois touches noires.'),
};

// Notation des noms affichés dans les consignes et corrections : celle choisie dans les paramètres (setNotation).
// Par défaut : solfège, numérotation internationale (Do4 = Do central = MIDI 60).
let NOTATION = { lang: TEXT_NOTATION, octaveStyle: 'intl' };
export function setNotation({ lang = TEXT_NOTATION, octaveStyle = 'intl' } = {}) {
  NOTATION = { lang, octaveStyle };
}
const nm = (p, octave = false) => noteName(p, { lang: NOTATION.lang, octave, octaveStyle: NOTATION.octaveStyle });
const pcn = (pc) => pitchClassName(pc, { lang: NOTATION.lang });

/** Nom des notes d'un accord, avec leur orthographe exacte (Do mineur : Do – Mi♭ – Sol) : fonction (note, avec octave ?). */
export function chordNoteNamer(notes) {
  const spelled = chordSpelling(notes);
  return (p, octave = false) => {
    const n = spelled?.get(pcOf(p));
    if (!n) return nm(p, octave);
    return `${spelledName(n, NOTATION.lang)}${octave ? octaveNumber(p - n.acc, NOTATION.octaveStyle) : ''}`;
  };
}
/** « Do – Mi♭ – Sol » : notes d'un accord, dans l'ordre donné. */
export const chordNoteNames = (notes, separator = ' – ') => notes.map((p) => chordNoteNamer(notes)(p)).join(separator);

/** Explication d'une erreur de note (attendue : classe de hauteur ou hauteur exacte). */
export function explainNote(expected, played, { exact = false } = {}) {
  const ep = exact ? expected : null;
  const epc = pcOf(expected);
  const ppc = pcOf(played);
  const lines = [];
  if (!exact && epc === ppc) return tx('Bonne note.');
  if (exact && ppc === epc && played !== expected) {
    const d = Math.round((played - expected) / 12);
    return tx`C'est bien un ${pcn(epc)}, mais ${Math.abs(d) === 1 ? tx('une octave') : tx`${Math.abs(d)} octaves`} trop ${d > 0 ? tx('haut (aigu)') : tx('bas (grave)')}. Il fallait jouer ${nm(ep, true)}.`;
  }
  const diff = exact ? played - expected : ((ppc - epc + 18) % 12) - 6;
  lines.push(tx`Vous avez joué ${pcn(ppc)} au lieu de ${pcn(epc)}.`);
  if (diff) lines.push(tx`Il fallait aller ${Math.abs(diff)} demi-ton${Math.abs(diff) > 1 ? 's' : ''} plus ${diff > 0 ? tx('à gauche (plus grave)') : tx('à droite (plus aigu)')}.`);
  lines.push(LANDMARKS[epc]);
  return lines.join(' ');
}

/** Générateur pseudo-aléatoire reproductible. */
export function rng(seed = 1) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
function shuffle(r, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function choicesWith(r, answer, pool, n = 4) {
  return shuffle(r, [answer, ...shuffle(r, pool.filter((x) => x !== answer)).slice(0, n - 1)]);
}

// ——— Types d'étapes ———
// note   : jouer une note (classe de hauteur `pc`, n'importe quelle octave, ou hauteur exacte `pitch`) ou vérifier `accept`
// seq    : jouer une suite de notes dans l'ordre
// chord  : jouer plusieurs notes ensemble (tenues simultanément)
// choice : question à choix multiple (éventuellement avec touche montrée ou son à écouter)
// rhythm : taper un rythme en mesure (n'importe quelle touche ou la barre d'espace)
// velocity : jouer une note doucement / fort (clavier MIDI sensible à la vélocité requis)

const noteStep = (pc, prompt, extra = {}) => ({ type: 'note', pc, prompt, ...extra });
const exactStep = (pitch, prompt, extra = {}) => ({ type: 'note', pitch, prompt, ...extra });
const quiz = (prompt, choices, answer, explain, extra = {}) => ({ type: 'choice', prompt, choices, answer, explain, ...extra });

/** Vérifie une note jouée pour une étape « note ». Retourne { ok, message }. */
export function checkNote(step, played) {
  if (step.accept) {
    const ok = ACCEPT[step.accept.kind](played, step.accept);
    return { ok, message: ok ? tx('Bravo !') : step.accept.why || tx('Ce n\'est pas la touche demandée.') };
  }
  if (step.pitch != null) {
    const ok = played === step.pitch;
    return { ok, message: ok ? tx('Bravo !') : explainNote(step.pitch, played, { exact: true }) };
  }
  const ok = pcOf(played) === step.pc;
  return { ok, message: ok ? tx('Bravo !') : explainNote(step.pc, played) };
}

/** Critères d'acceptation nommés (sérialisables). */
export const ACCEPT = {
  white: (p) => !isBlack(p),
  black: (p) => isBlack(p),
  above: (p, a) => p > a.pitch,
  below: (p, a) => p < a.pitch,
  group2: (p) => [1, 3].includes(pcOf(p)),
  group3: (p) => [6, 8, 10].includes(pcOf(p)),
  octaveOf: (p, a) => p === a.pitch + 12 * a.dir,
  any: () => true,
  // note appartenant à un ensemble de classes de hauteur (gamme d'improvisation)
  inSet: (p, a) => a.set.includes(pcOf(p)),
};

/**
 * Étape « free » (improvisation guidée) : jouer librement `count` notes qui respectent le critère `accept`.
 * Retourne { ok, done, count, message }. Une note hors du cadre est signalée sans effacer les notes justes.
 */
export function checkFree(step, state, played) {
  const n = state.count || 0;
  const ok = ACCEPT[step.accept.kind](played, step.accept);
  if (!ok) return { ok: false, done: false, count: n, message: step.accept.why || tx('Cette note sort du cadre proposé.') };
  const count = n + 1;
  return { ok: true, done: count >= step.count, count, message: count >= step.count ? tx('Bravo, improvisation réussie !') : `${count} / ${step.count}` };
}

/** Suivi d'une étape « seq » : retourne { ok, done, message, index }. */
export function checkSeq(step, state, played) {
  const i = state.index || 0;
  const expected = step.notes[i];
  const good = step.anyOctave ? pcOf(played) === pcOf(expected) : played === expected;
  if (!good) return { ok: false, done: false, index: i, message: tx`Note ${i + 1} : ${step.anyOctave ? explainNote(pcOf(expected), played) : explainNote(expected, played, { exact: true })}` };
  const next = i + 1;
  return { ok: true, done: next >= step.notes.length, index: next, message: next >= step.notes.length ? tx('Suite complète !') : `${next} / ${step.notes.length}` };
}

/** Accord : toutes les notes demandées tenues ensemble (n'importe quelle octave si anyOctave). */
export function checkChord(step, held) {
  const want = step.anyOctave ? new Set(step.notes.map(pcOf)) : new Set(step.notes);
  const have = step.anyOctave ? new Set([...held].map(pcOf)) : new Set(held);
  const missing = [...want].filter((x) => !have.has(x));
  const extra = [...have].filter((x) => !want.has(x));
  if (!missing.length && !extra.length) return { ok: true, complete: true, message: tx('Accord juste !') };
  const spelled = chordNoteNamer(step.notes); // « Il manque : Mi♭ » pour Do mineur, pas Ré♯
  const name = (x) => spelled(x, !step.anyOctave);
  return { ok: false, complete: false, missing, extra, message: `${missing.length ? `${tx`Il manque : ${missing.map(name).join(', ')}.`} ` : ''}${extra.length ? tx`En trop : ${extra.map(name).join(', ')}.` : ''}`.trim() };
}

/**
 * Rythme tapé : `onsets` (temps attendus en battements) et `taps` (temps tapés en battements, même origine).
 * Tolérance en battements. Retourne { score (0–1), details[], message }.
 */
export function checkRhythm(onsets, taps, tolerance = 0.18) {
  const used = new Set();
  const details = onsets.map((o) => {
    let best = null;
    taps.forEach((t, i) => {
      if (used.has(i)) return;
      if (best == null || Math.abs(t - o) < Math.abs(taps[best] - o)) best = i;
    });
    if (best != null && Math.abs(taps[best] - o) <= tolerance) {
      used.add(best);
      return { onset: o, offset: taps[best] - o, ok: true };
    }
    return { onset: o, offset: null, ok: false };
  });
  const extra = taps.length - used.size;
  const hits = details.filter((d) => d.ok).length;
  const score = Math.max(0, (hits - extra * 0.5) / onsets.length);
  const late = details.filter((d) => d.ok && d.offset > tolerance / 2).length;
  const early = details.filter((d) => d.ok && d.offset < -tolerance / 2).length;
  const parts = [tx`${hits} / ${onsets.length} frappes en place`];
  if (extra) parts.push(tx`${extra} frappe${extra > 1 ? 's' : ''} en trop`);
  if (late > early && late) parts.push(tx('tendance à être en retard : anticipez légèrement'));
  else if (early > late && early) parts.push(tx('tendance à être en avance : attendez le clic'));
  return { score, details, extra, message: parts.join(' · ') };
}

/** Durée d'un rythme : suite de valeurs en battements (négatif = silence) → attaques. */
export function rhythmOnsets(pattern) {
  const out = [];
  let b = 0;
  for (const d of pattern) {
    if (d > 0) out.push(b);
    b += Math.abs(d);
  }
  return { onsets: out, beats: b };
}

const DUR_CODE = { 4: 'w', 3: 'hd', 2: 'h', 1.5: 'qd', 1: 'q', 0.5: 'e', 0.25: 's' };
/**
 * Rythme → portée à lire (une seule hauteur : Si4, ligne du milieu de la clé de sol). Silences : pause, demi-pause,
 * soupir, demi-soupir, quart de soupir. Retourne null si une valeur n'a pas de figure simple (ex. silence pointé).
 * `barBeats` (facultatif, mesure connue) : barres de mesure et chiffrage (4 → 4/4, 3 → 3/4, 2 → 2/4).
 */
export function rhythmStaff(pattern, { pitch = 71, barBeats = 0, time = null, hideLeadingRests = false } = {}) {
  const notes = [];
  let beat = 0;
  let started = false;
  // fin de mesure atteinte ? (tolérance : une croche de triolet, ⅓, n'est pas représentable exactement en binaire)
  const barEnd = (i) => barBeats && i < pattern.length - 1 && Math.abs(beat / barBeats - Math.round(beat / barBeats)) < 1e-6;
  for (let i = 0; i < pattern.length; i++) {
    const d = pattern[i];
    // croche de triolet (⅓ de temps) : écrite comme une croche, groupée par trois sous un « 3 »
    if (Math.abs(d - 1 / 3) < 1e-9) {
      started = true;
      notes.push({ pitch, dur: 'e', tuplet: 3 });
      beat += d;
      if (barEnd(i)) notes.push({ bar: true });
      continue;
    }
    const dur = DUR_CODE[Math.abs(d)];
    if (!dur || (d < 0 && dur.endsWith('d'))) return null;
    // anacrouse : les silences qui précèdent la levée ne sont pas écrits (mesure incomplète), mais ils comptent
    // toujours pour placer les barres de mesure
    if (d > 0) started = true;
    if (d < 0 && hideLeadingRests && !started) { beat += Math.abs(d); continue; }
    notes.push(d < 0 ? { rest: true, dur } : { pitch, dur });
    beat += Math.abs(d);
    if (barEnd(i)) notes.push({ bar: true });
  }
  return { clef: 'treble', notes, ...(time ? { time } : barBeats ? { time: [barBeats, 4] } : {}) };
}

/**
 * Métronome d'un rythme à taper : un clic tous les `clickEvery` temps (1 = noire ; 1,5 = noire pointée en 6/8), le
 * premier temps de chaque mesure accentué, décompte d'une mesure (deux mesures si elle n'a que deux clics).
 * `barBeats` : durée de la mesure en noires (0 = mesure non précisée → 4/4).
 */
export function clickPlan({ barBeats = 0, clickEvery = 1 } = {}) {
  const every = clickEvery || 1;
  const perBar = Math.max(1, Math.round((barBeats || 4) / every));
  const countIn = perBar >= 3 ? perBar : perBar * 2;
  return { every, perBar, countIn, lead: countIn * every, accent: (i) => i % perBar === 0 };
}

// ——— Valeurs rythmiques ———
export const VALUES = [
  { fr: tx('Ronde'), beats: 4, rest: txc('silence', 'Pause') },
  { fr: tx('Blanche'), beats: 2, rest: tx('Demi-pause') },
  { fr: tx('Noire'), beats: 1, rest: tx('Soupir') },
  { fr: tx('Croche'), beats: 0.5, rest: tx('Demi-soupir') },
  { fr: tx('Double croche'), beats: 0.25, rest: tx('Quart de soupir') },
];
const beatsText = (b) => (b === 0.5 ? tx('½ temps') : b === 0.25 ? tx('¼ de temps') : b === 1.5 ? tx('1 temps ½') : tx`${b} temps`);

// ——— Les 20 leçons ———
const C4 = 60;
export const COURSE = [
  {
    id: 'cours-01', title: tx('Découverte du clavier'), level: 0, minutes: 5,
    objective: tx('Repérer les touches blanches et noires, le grave et l\'aigu, et le Do central.'),
    explain: `<p>${tx`Le clavier d'un piano complet compte <strong>88 touches</strong> : 52 blanches et 36 noires. À gauche, les sons sont <strong>graves</strong> ; plus on va vers la droite, plus ils deviennent <strong>aigus</strong>.`}</p>
      <p>${tx`Les touches noires sont groupées par <strong>deux</strong> et par <strong>trois</strong> : ce motif se répète sur tout le clavier et sert de repère. Au milieu du clavier se trouve le <strong>Do central</strong> (appelé Do3 en France, C4 dans les pays anglo-saxons).`}</p>
      <p>${tx`Asseyez-vous face au Do central, dos droit, avant-bras à hauteur du clavier, doigts arrondis comme si vous teniez une balle.`}</p>`,
    demo: [{ label: tx('Du grave à l\'aigu'), notes: [[36, 0, 1], [48, 1, 1], [60, 2, 1], [72, 3, 1], [84, 4, 1.5]], bpm: 90 }],
    range: [48, 84],
    pass: 0.75,
    steps: (r) => [
      quiz(tx('Dans quelle direction les sons deviennent-ils plus aigus ?'), [tx('Vers la droite'), tx('Vers la gauche')], tx('Vers la droite'), tx('Les sons montent vers la droite du clavier, descendent vers la gauche.')),
      { type: 'note', prompt: tx('Jouez une touche blanche, n\'importe laquelle.'), accept: { kind: 'white', why: tx('Vous avez joué une touche noire : les touches blanches sont les plus longues, au premier plan.') } },
      { type: 'note', prompt: tx('Jouez maintenant une touche noire.'), accept: { kind: 'black', why: tx('C\'est une touche blanche : les touches noires sont plus courtes, en retrait, groupées par deux ou trois.') } },
      exactStep(C4, tx('Jouez le Do central (il clignote sur le clavier).'), { show: [C4] }),
      { type: 'note', prompt: tx('Jouez une note plus AIGUË que le Do central.'), accept: { kind: 'above', pitch: C4, why: tx('Cette note est plus grave (ou égale) : allez vers la droite du Do central.') }, show: [C4] },
      { type: 'note', prompt: tx('Jouez une note plus GRAVE que le Do central.'), accept: { kind: 'below', pitch: C4, why: tx('Cette note est plus aiguë (ou égale) : allez vers la gauche du Do central.') }, show: [C4] },
      quiz(tx('Combien de touches compte un piano complet ?'), ['88', '61', '76', '100'], '88', tx('Un piano acoustique standard a 88 touches (7 octaves et quart). Les claviers numériques ont souvent 61 ou 76 touches.')),
    ],
    practice: [],
  },
  {
    id: 'cours-02', title: tx('Groupes de deux et trois touches noires'), level: 0, minutes: 5,
    objective: tx('Reconnaître instantanément les groupes de deux et de trois touches noires.'),
    explain: `<p>${tx`Regardez les touches noires : elles forment une alternance de <strong>groupes de deux</strong> et de <strong>groupes de trois</strong>. C'est la carte du clavier : sans ces groupes, toutes les touches blanches se ressembleraient.`}</p>
      <p>${tx`Entre deux groupes, il y a toujours <strong>deux touches blanches côte à côte</strong> sans touche noire entre elles (Mi–Fa et Si–Do).`}</p>`,
    demo: [{ label: tx('Groupes de deux puis de trois'), notes: [[61, 0, 0.5], [63, 0.5, 0.5], [66, 1.5, 0.5], [68, 2, 0.5], [70, 2.5, 0.5]], bpm: 80 }],
    range: [48, 84],
    pass: 0.75,
    steps: (r) => {
      const steps = [];
      for (let i = 0; i < 3; i++) steps.push({ type: 'note', prompt: tx('Jouez une touche noire d\'un groupe de DEUX.'), accept: { kind: 'group2', why: tx('Cette touche n\'appartient pas à un groupe de deux touches noires.') } });
      for (let i = 0; i < 3; i++) steps.push({ type: 'note', prompt: tx('Jouez une touche noire d\'un groupe de TROIS.'), accept: { kind: 'group3', why: tx('Cette touche n\'appartient pas à un groupe de trois touches noires.') } });
      steps.push(quiz(tx('Entre quelles touches blanches n\'y a-t-il PAS de touche noire ?'), [tx('Mi–Fa et Si–Do'), tx('Do–Ré et Fa–Sol'), tx('Ré–Mi et La–Si')], tx('Mi–Fa et Si–Do'), tx('Mi–Fa et Si–Do sont séparées d\'un demi-ton : il n\'y a pas de place pour une touche noire.')));
      steps.push(quiz(tx('Combien de groupes de deux touches noires y a-t-il sur un piano de 88 touches ?'), ['7', '5', '8', '12'], '7', tx('Il y a 7 groupes de deux et 7 groupes de trois (plus une touche noire isolée tout en bas).')));
      return shuffle(r, steps.slice(0, 6)).concat(steps.slice(6));
    },
    practice: [],
  },
  {
    id: 'cours-03', title: tx('Les octaves'), level: 0, minutes: 6,
    objective: tx('Comprendre qu\'une même note revient toutes les 12 touches et savoir changer d\'octave.'),
    explain: `<p>${tx`Après Do, Ré, Mi, Fa, Sol, La, Si, on retrouve un <strong>Do</strong> : il sonne « pareil », mais plus aigu. L'écart entre deux notes de même nom est une <strong>octave</strong>. Une octave compte <strong>12 touches</strong> (7 blanches + 5 noires), c'est-à-dire 12 demi-tons.`}</p>
      <p>${tx`Pour distinguer les octaves, on les numérote. Deux usages coexistent : en France, le Do central s'appelle traditionnellement <strong>Do3</strong> ; dans la notation internationale (scientifique), c'est <strong>C4</strong>, soit <strong>Do4</strong>. PianoMaster utilise par défaut la notation internationale et permet de choisir (Paramètres › Affichage du piano › Numérotation des octaves).`}</p>`,
    demo: [{ label: tx('Les Do successifs'), notes: [[36, 0, 1], [48, 1, 1], [60, 2, 1], [72, 3, 1], [84, 4, 1]], bpm: 90 }],
    range: [36, 84],
    pass: 0.75,
    steps: (r) => {
      const base = pick(r, [48, 60, 67, 64]);
      const up = r() > 0.5 ? 1 : -1;
      return [
        noteStep(0, tx('Jouez un Do (n\'importe lequel).')),
        noteStep(0, tx('Jouez un autre Do, dans une autre octave.')),
        { type: 'note', prompt: tx`Jouez la note une octave ${up > 0 ? tx('au-dessus') : tx('en dessous')} de celle qui clignote.`, accept: { kind: 'octaveOf', pitch: base, dir: up, why: tx`Il faut la même note que celle qui clignote, 12 touches plus ${up > 0 ? tx('à droite') : tx('à gauche')}.` }, show: [base] },
        quiz(tx('Combien de demi-tons (touches blanches et noires) dans une octave ?'), ['12', '7', '8', '10'], '12', tx('7 touches blanches + 5 touches noires = 12 demi-tons.')),
        quiz(tx('En France, comment s\'appelle le Do central ?'), [tx('Do3'), tx('Do4'), tx('Do1'), tx('Do5')], tx('Do3'), tx('Do3 en notation française ; C4 (ou Do4) en notation internationale.')),
        exactStep(48, tx`Jouez ${nm(48, true)} (une octave sous le Do central).`, { show: [60] }),
      ];
    },
    practice: [],
  },
  {
    id: 'cours-04', title: tx('Do, Ré, Mi, Fa, Sol, La, Si'), level: 0, minutes: 8,
    objective: tx('Nommer et retrouver les sept notes blanches sans hésiter.'),
    explain: `<p>${tx`Les touches blanches portent sept noms qui se répètent : <strong>Do, Ré, Mi, Fa, Sol, La, Si</strong>.`}</p>
      <ul><li>${tx`<strong>Do</strong> : à gauche du groupe de deux noires ; <strong>Ré</strong> au milieu ; <strong>Mi</strong> à droite.`}</li>
      <li>${tx`<strong>Fa</strong> : à gauche du groupe de trois noires ; <strong>Sol</strong> et <strong>La</strong> entre elles ; <strong>Si</strong> à droite.`}</li></ul>
      <p>${tx`Astuce : ne comptez pas depuis Do ; repérez directement le groupe de noires le plus proche.`}</p>`,
    demo: [{ label: tx('Gamme de Do'), notes: [60, 62, 64, 65, 67, 69, 71, 72].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [48, 84],
    pass: 0.8,
    steps: (r) => {
      const out = [];
      const pcs = shuffle(r, NATURALS);
      for (const pc of pcs.slice(0, 4)) {
        const p = pick(r, [48, 60, 72]) + pc;
        out.push(quiz(tx('Quel est le nom de la touche qui clignote ?'), choicesWith(r, KEY_NAMES[NATURALS.indexOf(pc)], KEY_NAMES), KEY_NAMES[NATURALS.indexOf(pc)], LANDMARKS[pc], { show: [p] }));
      }
      for (const pc of shuffle(r, NATURALS).slice(0, 5)) out.push(noteStep(pc, tx`Jouez un ${KEY_NAMES[NATURALS.indexOf(pc)]}.`));
      return out;
    },
    practice: [{ title: tx('Lecture : les notes de Do à Sol'), spec: { type: 'reading', key: 0, hands: 'R', level: 1, length: 12, bpm: 60, seed: 41 }, goal: 85 }],
  },
  {
    id: 'cours-05', title: tx('Notation française et anglaise'), level: 0, minutes: 5,
    objective: tx('Passer sans effort de Do-Ré-Mi à C-D-E.'),
    explain: `<p>${tx`Les pays anglo-saxons et germaniques nomment les notes avec des lettres :`}</p>
      <table class="table-mini"><tr><th>${tx`Français`}</th>${FR.map((n) => `<td>${n}</td>`).join('')}</tr><tr><th>${txc('lettres', 'Anglais')}</th>${EN.map((n) => `<td>${n}</td>`).join('')}</tr></table>
      <p>${tx`On commence à <strong>La = A</strong> (A, B, C… dans l'ordre de l'alphabet à partir de La). Les grilles d'accords, les partitions modernes et beaucoup de logiciels utilisent ces lettres. Attention : en allemand, Si se dit H (et B désigne Si♭).`}</p>`,
    demo: [],
    range: [48, 84],
    pass: 0.8,
    steps: (r) => {
      const out = [];
      for (const i of shuffle(r, [0, 1, 2, 3, 4, 5, 6]).slice(0, 4)) out.push(quiz(tx`Comment dit-on « ${FR[i]} » en anglais ?`, choicesWith(r, EN[i], EN), EN[i], `${FR[i]} = ${EN[i]}.`));
      for (const i of shuffle(r, [0, 1, 2, 3, 4, 5, 6]).slice(0, 2)) out.push(quiz(tx`Quelle note est « ${EN[i]} » ?`, choicesWith(r, FR[i], FR), FR[i], `${EN[i]} = ${FR[i]}.`));
      for (const i of shuffle(r, [0, 1, 2, 3, 4, 5, 6]).slice(0, 3)) out.push(noteStep(NATURALS[i], tx`Jouez un ${EN[i]}.`));
      return out;
    },
    practice: [],
  },
  {
    id: 'cours-06', title: tx('Dièses et bémols'), level: 1, minutes: 8,
    objective: tx('Comprendre les altérations et trouver n\'importe quelle touche noire.'),
    explain: `<p>${tx`Le <strong>dièse (♯)</strong> élève une note d'un <strong>demi-ton</strong> : on prend la touche immédiatement à droite. Le <strong>bémol (♭)</strong> abaisse d'un demi-ton : la touche immédiatement à gauche. Le <strong>bécarre (♮)</strong> annule l'altération.`}</p>
      <p>${tx`Une même touche noire a donc deux noms : Do♯ = Ré♭, Fa♯ = Sol♭… On parle de notes <strong>enharmoniques</strong>. Une altération peut aussi tomber sur une touche blanche : Mi♯ = Fa, Si♯ = Do, Fa♭ = Mi, Do♭ = Si.`}</p>`,
    demo: [{ label: tx('Do, Do♯, Ré, Ré♭'), notes: [[60, 0, 1], [61, 1, 1], [62, 2, 1], [61, 3, 1]], bpm: 80 }],
    range: [48, 84],
    pass: 0.8,
    steps: (r) => {
      const black = [[1, tx('Do♯')], [3, tx('Mi♭')], [6, tx('Fa♯')], [8, tx('La♭')], [10, tx('Si♭')], [3, tx('Ré♯')], [1, tx('Ré♭')], [8, tx('Sol♯')]];
      const out = shuffle(r, black).slice(0, 5).map(([pc, n]) => noteStep(pc, tx`Jouez un ${n}.`));
      out.push(quiz(tx('Ré♭ est la même touche que…'), [tx('Do♯'), tx('Ré♯'), tx('Mi♭'), tx('Do')], tx('Do♯'), tx('Ré abaissé d\'un demi-ton = Do élevé d\'un demi-ton : même touche noire.')));
      out.push(quiz(tx('Mi♯ correspond à quelle touche ?'), [tx('Fa'), tx('Mi'), tx('Fa♯'), tx('Ré♯')], tx('Fa'), tx('Il n\'y a pas de touche noire entre Mi et Fa : Mi élevé d\'un demi-ton donne Fa.')));
      out.push(noteStep(5, tx('Jouez un Mi♯ (attention, piège !).')));
      return out;
    },
    practice: [],
  },
  {
    id: 'cours-07', title: tx('Lire les notes sur le clavier'), level: 1, minutes: 8,
    objective: tx('Enchaîner des notes nommées, sans indice visuel, de plus en plus vite.'),
    explain: `<p>${tx`Lire, c'est relier un nom à une touche <strong>sans compter</strong>. Placez votre main droite en <strong>position de Do</strong> : pouce sur Do central, puis un doigt par touche jusqu'à Sol. Ainsi, chaque note de Do à Sol correspond à un doigt.`}</p>
      <p>${tx`Lisez la suite en entier avant de jouer, puis jouez-la sans vous arrêter.`}</p>`,
    demo: [],
    range: [55, 79],
    pass: 0.75,
    steps: (r) => {
      const out = [];
      for (let k = 0; k < 5; k++) {
        const len = 3 + Math.min(3, k);
        const notes = Array.from({ length: len }, () => 60 + pick(r, [0, 2, 4, 5, 7]));
        out.push({ type: 'seq', notes, anyOctave: false, prompt: tx`Jouez dans l'ordre : ${notes.map((p) => nm(p)).join(' – ')}`, fingers: true });
      }
      return out;
    },
    practice: [{ title: tx('Lecture de notes (toute l\'octave)'), spec: { type: 'reading', key: 0, hands: 'R', level: 2, length: 16, bpm: 60, seed: 71 }, goal: 85 }],
  },
  {
    id: 'cours-08', title: tx('Valeurs de notes et silences'), level: 1, minutes: 8,
    objective: tx('Connaître la durée des figures de notes et des silences.'),
    explain: `<p>${tx`La durée d'une note se compte en <strong>temps</strong> (battements). Dans une mesure à 4 temps :`}</p>
      <table class="table-mini"><tr><th>${tx`Note`}</th><th>${tx`Durée`}</th><th>${tx`Silence équivalent`}</th></tr>${VALUES.map((v) => `<tr><td>${v.fr}</td><td>${beatsText(v.beats)}</td><td>${v.rest}</td></tr>`).join('')}</table>
      <p>${tx`Un <strong>point</strong> après une note ajoute la moitié de sa valeur : une blanche pointée vaut 3 temps, une noire pointée 1 temps ½. Un <strong>silence</strong> se compte exactement comme une note : on ne joue pas, mais le temps continue.`}</p>`,
    demo: [{ label: tx('Ronde, blanches, noires, croches'), notes: [[60, 0, 4], [62, 4, 2], [64, 6, 2], [65, 8, 1], [67, 9, 1], [69, 10, 1], [71, 11, 1], [72, 12, 0.5], [71, 12.5, 0.5], [69, 13, 0.5], [67, 13.5, 0.5], [65, 14, 2]], bpm: 80 }],
    range: [48, 84],
    pass: 0.8,
    steps: (r) => {
      const out = [];
      for (const v of shuffle(r, VALUES).slice(0, 4)) out.push(quiz(tx`Combien dure une ${lower(v.fr)} ?`, choicesWith(r, beatsText(v.beats), VALUES.map((x) => beatsText(x.beats))), beatsText(v.beats), `${v.fr} = ${beatsText(v.beats)}.`));
      out.push(quiz(tx('Quel silence dure autant qu\'une noire ?'), [tx('Soupir'), txc('silence', 'Pause'), tx('Demi-pause'), tx('Demi-soupir')], tx('Soupir'), tx('Soupir = 1 temps, comme la noire.')));
      out.push(quiz(tx('Combien dure une blanche pointée ?'), [tx('3 temps'), tx('2 temps'), tx('2 temps ½'), tx('4 temps')], tx('3 temps'), tx('2 temps + la moitié (1 temps) = 3 temps.')));
      out.push(quiz(tx('Combien de croches dans une blanche ?'), ['4', '2', '8', '3'], '4', tx('Une blanche = 2 temps = 4 demi-temps.')));
      out.push({ type: 'rhythm', prompt: tx('Tapez ce rythme : noire, noire, blanche (4 temps, tempo 70).'), pattern: [1, 1, 2], bpm: 70 });
      return out;
    },
    practice: [{ title: tx('Rythme : noires et blanches'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 0, bpm: 72, seed: 81 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'cours-09', title: tx('Pulsation, mesure, tempo et métronome'), level: 1, minutes: 8,
    objective: tx('Sentir la pulsation, compter les temps et jouer avec le métronome.'),
    explain: `<p>${tx`La <strong>pulsation</strong> est le battement régulier de la musique, celui sur lequel on tape du pied. Les pulsations sont regroupées en <strong>mesures</strong> : 2, 3 ou 4 temps (indiqué par le chiffrage : 2/4, 3/4, 4/4). Le premier temps de chaque mesure est le <strong>temps fort</strong>.`}</p>
      <p>${tx`Le <strong>tempo</strong> est la vitesse de la pulsation, en battements par minute (bpm) : 60 bpm = un battement par seconde, 120 bpm = deux. Le <strong>métronome</strong> donne ce battement ; PianoMaster accentue le temps fort.`}</p>`,
    demo: [{ label: tx('Valse (3 temps)'), notes: [[48, 0, 1], [64, 1, 0.8], [67, 2, 0.8], [43, 3, 1], [65, 4, 0.8], [67, 5, 0.8]], bpm: 100 }],
    range: [48, 84],
    pass: 0.75,
    steps: (r) => [
      { type: 'rhythm', prompt: tx('Tapez sur chaque clic, 4 temps à 60 bpm (n\'importe quelle touche ou la barre d\'espace).'), pattern: [1, 1, 1, 1], bpm: 60 },
      { type: 'rhythm', prompt: tx('Même chose un peu plus vite : 8 temps à 80 bpm.'), pattern: [1, 1, 1, 1, 1, 1, 1, 1], bpm: 80 },
      quiz(tx('À 120 bpm, combien de battements par seconde ?'), ['2', '1', '4', '½'], '2', tx('120 battements par minute ÷ 60 secondes = 2 par seconde.')),
      quiz(tx('Dans une mesure à 3/4, combien de temps par mesure ?'), ['3', '4', '2', '6'], '3', tx('Le chiffre du haut indique le nombre de temps par mesure.')),
      quiz(tx('Quel est le temps fort d\'une mesure ?'), [tx('Le premier'), tx('Le dernier'), tx('Le deuxième'), tx('Aucun')], tx('Le premier'), tx('Le premier temps est le plus appuyé ; le métronome l\'accentue.')),
      { type: 'rhythm', prompt: tx('Rythme avec un silence : noire, noire, soupir, noire (70 bpm).'), pattern: [1, 1, -1, 1], bpm: 70 },
    ],
    practice: [{ title: tx('Jouer en mesure avec le métronome'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 1, bpm: 66, seed: 91 }, goal: 80, mode: 'play', metronome: true }],
  },
  {
    id: 'cours-10', title: tx('Main droite : position de Do'), level: 1, minutes: 10,
    objective: tx('Placer les cinq doigts de la main droite et jouer de façon régulière.'),
    explain: `<p>${tx`Les doigts sont numérotés de <strong>1 (pouce)</strong> à <strong>5 (auriculaire)</strong>, pour les deux mains.`}</p>
      <p>${tx`Position de Do, main droite : <strong>1 sur Do central</strong>, 2 sur Ré, 3 sur Mi, 4 sur Fa, 5 sur Sol. Chaque doigt reste au-dessus de sa touche : on ne déplace pas la main. Jouez avec le bout du doigt, poignet souple, et relâchez complètement chaque touche avant la suivante.`}</p>`,
    demo: [{ label: tx('Do Ré Mi Fa Sol Fa Mi Ré Do'), notes: [60, 62, 64, 65, 67, 65, 64, 62, 60].map((p, i) => [p, i, 1]), bpm: 90 }],
    range: [55, 79],
    fingers: { 60: '1', 62: '2', 64: '3', 65: '4', 67: '5' },
    pass: 0.75,
    steps: () => [
      { type: 'seq', notes: [60, 62, 64, 65, 67], prompt: tx('Montez : Do Ré Mi Fa Sol (doigts 1 2 3 4 5).') },
      { type: 'seq', notes: [67, 65, 64, 62, 60], prompt: tx('Descendez : Sol Fa Mi Ré Do (doigts 5 4 3 2 1).') },
      { type: 'seq', notes: [60, 64, 62, 65, 64, 67], prompt: tx('Doigts alternés : 1 3 2 4 3 5.') },
      { type: 'seq', notes: [60, 60, 62, 62, 64, 64, 65, 65, 67], prompt: tx('Chaque note deux fois, régulièrement.') },
      // autonomie : plus de numéros affichés sur les touches
      { type: 'seq', notes: [60, 64, 67, 64, 60], fingers: {}, prompt: tx('Sans les numéros affichés : Do Mi Sol Mi Do, avec les doigts 1 3 5 3 1 (la main ne bouge pas).') },
    ],
    practice: [{ title: tx('Position de 5 doigts, main droite'), spec: { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 0 }, goal: 85 }],
  },
  {
    id: 'cours-11', title: tx('Main gauche : position de Do'), level: 1, minutes: 10,
    objective: tx('Placer les cinq doigts de la main gauche, plus faible au début : patience !'),
    explain: `<p>${tx`Main gauche en position de Do grave : <strong>5 (auriculaire) sur le Do situé une octave sous le Do central</strong>, 4 sur Ré, 3 sur Mi, 2 sur Fa, <strong>1 (pouce) sur Sol</strong>. La numérotation est la même qu'à droite (pouce = 1), mais en miroir.`}</p>
      <p>${tx`La main gauche est souvent moins habile : travaillez-la lentement, en écoutant l'égalité des sons.`}</p>`,
    demo: [{ label: tx('Main gauche, montée et descente'), notes: [48, 50, 52, 53, 55, 53, 52, 50, 48].map((p, i) => [p, i, 1]), bpm: 90 }],
    range: [43, 67],
    fingers: { 48: '5', 50: '4', 52: '3', 53: '2', 55: '1' },
    pass: 0.75,
    steps: () => [
      { type: 'seq', notes: [48, 50, 52, 53, 55], prompt: tx('Montez : Do Ré Mi Fa Sol (doigts 5 4 3 2 1).') },
      { type: 'seq', notes: [55, 53, 52, 50, 48], prompt: tx('Descendez : Sol Fa Mi Ré Do (doigts 1 2 3 4 5).') },
      { type: 'seq', notes: [48, 52, 50, 53, 52, 55], prompt: tx('Doigts alternés : 5 3 4 2 3 1.') },
      exactStep(48, tx`Jouez ${nm(48, true)} avec le doigt 5 (la note clignote).`, { show: [48] }),
      { type: 'seq', notes: [48, 48, 50, 50, 52, 52, 53, 53, 55], prompt: tx('Chaque note deux fois, régulièrement (5 5 4 4 3 3 2 2 1).') },
      // autonomie : plus de numéros affichés sur les touches
      { type: 'seq', notes: [48, 52, 55, 52, 48], fingers: {}, prompt: tx('Sans les numéros affichés : Do Mi Sol Mi Do, avec les doigts 5 3 1 3 5.') },
    ],
    practice: [{ title: tx('Position de 5 doigts, main gauche'), spec: { type: 'fiveFinger', key: 0, hands: 'L', bpm: 60, level: 0 }, goal: 85 }],
  },
  {
    id: 'cours-12', title: tx('Mains ensemble'), level: 2, minutes: 12,
    objective: tx('Coordonner les deux mains : mouvement parallèle et contraire.'),
    explain: `<p>${tx`Jouer à deux mains, c'est d'abord jouer <strong>exactement en même temps</strong>. Deux façons de bouger :`}</p>
      <ul><li>${tx`<strong>Mouvement parallèle</strong> : les deux mains vont dans le même sens (Do–Do, Ré–Ré…), avec des doigts différents (5 à gauche, 1 à droite).`}</li>
      <li>${tx`<strong>Mouvement contraire</strong> : les mains s'éloignent en miroir, avec les mêmes doigts (1–1, 2–2…) — souvent plus facile au début.`}</li></ul>
      <p>${tx`Travaillez d'abord chaque main seule, puis ensemble très lentement.`}</p>`,
    demo: [{ label: tx('Mouvement contraire'), notes: [[60, 0, 1], [60, 0, 1], [62, 1, 1], [59, 1, 1], [64, 2, 1], [57, 2, 1], [65, 3, 1], [55, 3, 1], [67, 4, 2], [53, 4, 2]], bpm: 80 }],
    range: [43, 79],
    pass: 0.75,
    steps: () => [
      { type: 'chord', notes: [48, 60], prompt: tx`Jouez ensemble ${nm(48, true)} (main gauche, doigt 5) et ${nm(60, true)} (main droite, doigt 1).` },
      { type: 'chord', notes: [50, 62], prompt: tx`Ensemble : ${nm(50, true)} et ${nm(62, true)}.` },
      { type: 'chord', notes: [52, 64], prompt: tx`Ensemble : ${nm(52, true)} et ${nm(64, true)}.` },
      { type: 'chord', notes: [55, 67], prompt: tx`Ensemble : ${nm(55, true)} et ${nm(67, true)}.` },
      { type: 'chord', notes: [60, 64, 48], prompt: tx('Main droite Do + Mi, main gauche Do grave : trois notes ensemble.') },
      quiz(tx('Dans le mouvement contraire, les mains…'), [tx('s\'éloignent ou se rapprochent en miroir'), tx('vont dans le même sens'), tx('jouent l\'une après l\'autre')], tx('s\'éloignent ou se rapprochent en miroir'), tx('Contraire = sens opposés, avec les mêmes numéros de doigts.')),
    ],
    practice: [{ title: tx('Position de Do à deux mains'), spec: { type: 'fiveFinger', key: 0, hands: 'both', bpm: 56, level: 0 }, goal: 80 }, { title: tx('Cadence avec la basse'), spec: { type: 'chords', key: 0, hands: 'both', bpm: 56 }, goal: 80 }],
  },
  {
    id: 'cours-13', title: tx('Mélodies simples'), level: 2, minutes: 12,
    objective: tx('Jouer vos premières mélodies connues à la main droite.'),
    explain: `<p>${tx`Une <strong>mélodie</strong>, c'est l'air d'une chanson : une suite de notes jouées l'une après l'autre, que l'on pourrait chanter.`}</p>
      <p>${tx`Une mélodie se découpe en <strong>phrases musicales</strong>, comme un texte se découpe en phrases : chacune a un début, un sommet et une fin. Dans « Au clair de la lune », la première phrase va de « Au clair » à « Pierrot ».`}</p>
      <p>${tx`Pour apprendre une mélodie, suivez toujours le même ordre : 1. écoutez-la ; 2. regardez sur le clavier les notes qui se répètent et le sens du mouvement (ça monte, ça descend, ça saute) ; 3. jouez une phrase lentement, sans vous arrêter ; 4. enchaînez les phrases.`}</p>
      <p>${tx`Les mélodies proposées sont des airs traditionnels du domaine public, en <strong>position de Do</strong> : chaque note a son doigt, la main ne bouge pas.`}</p>`,
    demo: [{ label: tx('Au clair de la lune'), notes: [[60, 0, 1], [60, 1, 1], [60, 2, 1], [62, 3, 1], [64, 4, 2], [62, 6, 2], [60, 8, 1], [64, 9, 1], [62, 10, 1], [62, 11, 1], [60, 12, 4]], bpm: 100 }],
    range: [55, 79],
    pass: 0.7,
    steps: () => [
      { type: 'seq', notes: [60, 60, 60, 62, 64, 62], prompt: tx('Au clair de la lune (1re phrase) : Do Do Do Ré Mi Ré.') },
      { type: 'seq', notes: [60, 64, 62, 62, 60], prompt: tx('Suite : Do Mi Ré Ré Do.') },
      { type: 'seq', notes: [60, 62, 64, 60, 60, 62, 64, 60], prompt: tx('Frère Jacques : Do Ré Mi Do, Do Ré Mi Do.') },
      { type: 'seq', notes: [64, 65, 67, 64, 65, 67], prompt: tx('Frère Jacques (suite) : Mi Fa Sol, Mi Fa Sol.') },
      { type: 'seq', notes: [60, 60, 67, 67, 69, 69, 67], prompt: tx('Ah ! vous dirai-je, maman : Do Do Sol Sol La La Sol.') },
    ],
    practice: [{ title: tx('Au clair de la lune — main droite'), demoId: 'demo-au-clair-de-la-lune', hands: 'R', goal: 85 }, { title: tx('Frère Jacques'), demoId: 'demo-frere-jacques', hands: 'R', goal: 85 }],
  },
  {
    id: 'cours-14', title: tx('Accords majeurs et mineurs'), level: 2, minutes: 12,
    objective: tx('Construire, jouer et reconnaître à l\'oreille les accords majeurs et mineurs.'),
    oral: {
      intro: tx('Dans cette leçon, vous allez construire vos premiers accords, et entendre la différence entre un accord majeur et un accord mineur.'),
      'explain-1': tx('Pour construire un accord, on part d\'une note : la fondamentale. C\'est elle qui donne son nom à l\'accord. Ensuite, on prend une touche blanche sur deux. Do, on saute Ré, Mi, on saute Fa, Sol. Regardez le clavier : voici l\'accord de Do.'),
      'explain-3': tx('Majeur ou mineur ? Tout se joue sur la note du milieu, la tierce. Dans l\'accord majeur, elle est quatre demi-tons au-dessus de la fondamentale. Dans l\'accord mineur, trois seulement. Écoutez la démonstration : le premier accord sonne clair, le second plus sombre.'),
      practice: tx('À vous de jouer ! Plaquez les trois notes ensemble, avec les doigts un, trois et cinq. Si une note manque, je vous dirai laquelle.'),
    },
    explain: `<p>${tx`Un <strong>accord</strong>, ce sont plusieurs notes jouées en même temps. Le plus courant en compte trois : on l'appelle <strong>accord parfait</strong>.`}</p>
      <p>${tx`Pour le construire, on part d'une note, la <strong>fondamentale</strong> : c'est elle qui donne son nom à l'accord. Puis on prend une touche blanche sur deux : Do, (on saute Ré), Mi, (on saute Fa), Sol. Do-Mi-Sol est l'accord de Do.`}</p>
      <p>${tx`Les deux autres notes ont un nom selon leur écart avec la fondamentale : Mi est la <strong>tierce</strong> (Do, Ré, Mi : trois notes) et Sol la <strong>quinte</strong> (Do, Ré, Mi, Fa, Sol : cinq notes).`}</p>
      <p>${tx`<strong>Majeur</strong> ou <strong>mineur</strong> ? Tout se joue sur la tierce. En comptant les demi-tons (les touches voisines, noires comprises) : accord majeur = fondamentale, puis 4 demi-tons, puis 3 demi-tons (Do-Mi-Sol, son clair). Accord mineur = 3 demi-tons, puis 4 (Do-Mi♭-Sol, son plus sombre).`}</p>
      <p>${tx`Seule la tierce bouge, d'un seul demi-ton : passez de Mi à Mi♭ et écoutez la couleur changer. Doigté de la main droite : 1-3-5 (pouce, majeur, auriculaire).`}</p>`,
    demo: [{ label: tx('Do majeur puis Do mineur'), notes: [[60, 0, 2], [64, 0, 2], [67, 0, 2], [60, 2.5, 2], [63, 2.5, 2], [67, 2.5, 2]], bpm: 70 }, { label: tx('La tierce seule : Mi puis Mi♭'), notes: [[64, 0, 1.5], [63, 2, 1.5]], bpm: 70 }],
    range: [48, 79],
    pass: 0.75,
    steps: (r) => {
      const out = [
        { type: 'chord', notes: [60, 64, 67], prompt: tx('Jouez Do majeur : Do – Mi – Sol (doigts 1 3 5).') },
        { type: 'chord', notes: [57, 60, 64], prompt: tx('Jouez La mineur : La – Do – Mi.') },
        { type: 'chord', notes: [65, 69, 72], prompt: tx('Jouez Fa majeur : Fa – La – Do.') },
        { type: 'chord', notes: [67, 71, 74], prompt: tx('Jouez Sol majeur : Sol – Si – Ré.') },
        { type: 'chord', notes: [62, 65, 69], prompt: tx('Jouez Ré mineur : Ré – Fa – La.') },
      ];
      for (let i = 0; i < 3; i++) {
        const root = 57 + Math.floor(r() * 10);
        const minor = r() > 0.5;
        out.push(quiz(tx('Écoutez l\'accord : majeur ou mineur ?'), [tx('Majeur'), tx('Mineur')], minor ? tx('Mineur') : tx('Majeur'), minor ? tx('Mineur : tierce de 3 demi-tons, couleur plus sombre.') : tx('Majeur : tierce de 4 demi-tons, couleur lumineuse.'), { listen: [root, root + (minor ? 3 : 4), root + 7] }));
      }
      return out;
    },
    practice: [{ title: tx('Cadence en Do majeur'), spec: { type: 'chords', key: 0, hands: 'R', bpm: 60 }, goal: 85 }, { title: tx('Cadence en La mineur'), spec: { type: 'chords', key: 9, minor: true, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'cours-15', title: tx('Renversements'), level: 3, minutes: 10,
    objective: tx('Jouer un accord dans ses trois positions pour passer d\'un accord à l\'autre sans sauter.'),
    explain: `<p>${tx`Les trois notes d'un accord peuvent être empilées dans un autre ordre : on parle de <strong>renversement</strong>. Les notes restent les mêmes ; l'accord garde son nom.`}</p>
      <p>${tx`Pour renverser, prenez la note la plus grave et jouez-la une octave plus haut. Do-Mi-Sol (état fondamental : la fondamentale Do en bas) devient Mi-Sol-Do (1er renversement : la tierce Mi en bas), puis Sol-Do-Mi (2e renversement : la quinte Sol en bas).`}</p>
      <p>${tx`À quoi ça sert ? À passer d'un accord à l'autre en bougeant à peine la main. Exemple : de Do-Mi-Sol à Fa, au lieu de sauter jusqu'à Fa-La-Do, jouez Do-Fa-La : le Do ne bouge pas, deux doigts avancent d'une touche.`}</p>`,
    demo: [{ label: tx('Do majeur et ses renversements'), notes: [[60, 0, 1.5], [64, 0, 1.5], [67, 0, 1.5], [64, 2, 1.5], [67, 2, 1.5], [72, 2, 1.5], [67, 4, 1.5], [72, 4, 1.5], [76, 4, 1.5]], bpm: 70 }, { label: tx('Do puis Fa en bougeant peu la main (Do-Fa-La)'), notes: [[60, 0, 1.5], [64, 0, 1.5], [67, 0, 1.5], [60, 2, 1.5], [65, 2, 1.5], [69, 2, 1.5]], bpm: 70 }],
    range: [55, 79],
    pass: 0.75,
    steps: () => [
      { type: 'chord', notes: [60, 64, 67], prompt: tx('Do majeur, état fondamental : Do – Mi – Sol.') },
      { type: 'chord', notes: [64, 67, 72], prompt: tx('1er renversement : Mi – Sol – Do.') },
      { type: 'chord', notes: [67, 72, 76], prompt: tx('2e renversement : Sol – Do – Mi.') },
      quiz(tx('Sol – Do – Mi est…'), [tx('Do majeur, 2e renversement'), tx('Sol majeur'), tx('Do majeur, 1er renversement'), tx('Mi mineur')], tx('Do majeur, 2e renversement'), tx('Les notes Do, Mi, Sol forment Do majeur ; la quinte (Sol) est en bas : 2e renversement.')),
      quiz(tx('La – Do – Fa est…'), [tx('Fa majeur, 2e renversement'), tx('La mineur'), tx('Fa majeur, 1er renversement'), tx('Ré mineur')], tx('Fa majeur, 1er renversement'), tx('Fa–La–Do = Fa majeur ; la tierce (La) est en bas : 1er renversement.')),
      { type: 'chord', notes: [65, 69, 72], prompt: tx('Fa majeur, état fondamental : Fa – La – Do.') },
      { type: 'chord', notes: [64, 67, 71], prompt: tx('Enchaînez : Mi – Sol – Si (Mi mineur).') },
    ],
    practice: [{ title: tx('Renversements de Do majeur'), spec: { type: 'inversions', key: 0, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'cours-16', title: tx('Gammes et arpèges'), level: 3, minutes: 15,
    objective: tx('Comprendre la construction de la gamme majeure et le passage du pouce.'),
    explain: `<p>${tx`Une <strong>gamme majeure</strong> suit toujours le même schéma d'intervalles : <strong>ton, ton, demi-ton, ton, ton, ton, demi-ton</strong>. En partant de Do, toutes les notes sont blanches. En partant de Sol, il faut un Fa♯ pour respecter le schéma.`}</p>
      <p>${tx`Pour jouer 8 notes avec 5 doigts, le <strong>pouce passe sous la main</strong> (main droite en montant : 1-2-3, pouce sous le 3, puis 1-2-3-4-5). Un <strong>arpège</strong> égrène les notes d'un accord (Do–Mi–Sol–Do).`}</p>
      <p>${tx`La page « Gammes » détaille les 12 tonalités majeures et mineures, avec doigtés, démonstration et suivi.`}</p>`,
    demo: [{ label: tx('Gamme de Do majeur'), notes: [60, 62, 64, 65, 67, 69, 71, 72].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [55, 84],
    fingers: { 60: '1', 62: '2', 64: '3', 65: '1', 67: '2', 69: '3', 71: '4', 72: '5' },
    pass: 0.75,
    steps: () => [
      { type: 'seq', notes: [60, 62, 64, 65, 67, 69, 71, 72], prompt: tx('Gamme de Do majeur, main droite : 1 2 3, pouce sous, 1 2 3 4 5.') },
      { type: 'seq', notes: [67, 69, 71, 72, 74, 76, 78, 79], prompt: tx('Gamme de Sol majeur : n\'oubliez pas le Fa♯ !') },
      quiz(tx('Quel est le schéma de la gamme majeure ?'), ['T T ½ T T T ½', 'T ½ T T ½ T T', 'T T T ½ T T ½', '½ T T T ½ T T'].map(formula), formula('T T ½ T T T ½'), tx('Ton, ton, demi-ton, ton, ton, ton, demi-ton.')),
      quiz(tx('Quelle altération contient la gamme de Ré majeur ?'), [tx('Fa♯ et Do♯'), tx('Si♭'), tx('Fa♯ seulement'), tx('Aucune')], tx('Fa♯ et Do♯'), tx('Ré Mi Fa♯ Sol La Si Do♯ Ré : deux dièses.')),
      { type: 'seq', notes: [60, 64, 67, 72], prompt: tx('Arpège de Do majeur : Do Mi Sol Do (1 2 3 5).') },
    ],
    practice: [{ title: tx('Gamme de Do majeur, deux mains'), spec: { type: 'scale', key: 0, scale: 'major', hands: 'both', bpm: 60 }, goal: 85 }, { title: tx('Arpège de Do majeur'), spec: { type: 'arpeggio', key: 0, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'cours-17', title: tx('Lecture à vue'), level: 3, minutes: 12,
    objective: tx('Déchiffrer une mélodie inconnue sans s\'arrêter.'),
    explain: `<p>${tx`La <strong>lecture à vue</strong> consiste à jouer un morceau inconnu du premier coup. La règle d'or : <strong>ne jamais s'arrêter</strong>, quitte à laisser passer une note.`}</p>
      <ul><li>${tx`Avant de jouer : repérez la tonalité, la position de la main, les notes les plus graves et les plus aiguës.`}</li>
      <li>${tx`Lisez par <strong>intervalles</strong> (la note suivante monte-t-elle ou descend-elle, d'un pas ou d'un saut ?) plutôt que note par note.`}</li>
      <li>${tx`Gardez les yeux sur les notes à venir, pas sur vos mains.`}</li></ul>`,
    demo: [],
    range: [55, 79],
    pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let k = 0; k < 4; k++) {
        let p = 60 + pick(r, [0, 2, 4]);
        const notes = [p];
        for (let i = 1; i < 6; i++) {
          const scale = [60, 62, 64, 65, 67, 69, 71, 72];
          const idx = Math.max(0, Math.min(scale.length - 1, scale.indexOf(p) + pick(r, [-2, -1, -1, 1, 1, 2])));
          p = scale[idx];
          notes.push(p);
        }
        out.push({ type: 'seq', notes, prompt: tx`Déchiffrez : ${notes.map((x) => nm(x)).join(' – ')}` });
      }
      out.push(quiz(tx('En lecture à vue, si vous faites une erreur…'), [tx('vous continuez sans vous arrêter'), tx('vous recommencez du début'), tx('vous corrigez la note')], tx('vous continuez sans vous arrêter'), tx('La continuité prime : le rythme et la ligne générale comptent plus qu\'une note isolée.')));
      return out;
    },
    practice: [{ title: tx('Déchiffrage : mélodie conjointe'), spec: { type: 'sight', engine: 2,key: 0, hands: 'R', level: 1, bpm: 60, seed: 171 }, goal: 80, mode: 'play' }, { title: tx('Déchiffrage en Sol majeur'), spec: { type: 'sight', engine: 2,key: 7, hands: 'R', level: 2, bpm: 60, seed: 172 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'cours-18', title: tx('Morceaux progressifs'), level: 3, minutes: 20,
    objective: tx('Apprendre un morceau complet avec une méthode efficace.'),
    explain: `<p>${tx`Méthode recommandée pour chaque morceau :`}</p>
      <ol><li>${tx`<strong>Écoutez</strong> le morceau (mode Écoute).`}</li><li>${tx`Travaillez chaque <strong>main seule</strong>, en mode Attente.`}</li>
      <li>${tx`Découpez-le en <strong>passages</strong> de 2 à 4 mesures ; bouclez les passages difficiles au ralenti (boucle intelligente, touche B).`}</li>
      <li>${tx`Assemblez les deux mains <strong>lentement</strong> (50–70 %), puis augmentez progressivement (tempo adaptatif).`}</li>
      <li>${tx`Jouez le morceau entier en mode Jeu et enregistrez-vous pour vous réécouter.`}</li></ol>`,
    demo: [],
    range: [48, 84],
    pass: 0.7,
    steps: () => [
      quiz(tx('Par quoi commencer l\'apprentissage d\'un nouveau morceau ?'), [tx('L\'écouter, puis chaque main seule'), tx('Le jouer directement à deux mains à vitesse réelle'), tx('Apprendre la fin d\'abord')], tx('L\'écouter, puis chaque main seule'), tx('Écouter donne le modèle ; séparer les mains réduit la difficulté.')),
      quiz(tx('Un passage résiste après plusieurs essais. Que faire ?'), [tx('Le boucler au ralenti puis accélérer'), tx('Rejouer tout le morceau'), tx('L\'ignorer')], tx('Le boucler au ralenti puis accélérer'), tx('Isoler et ralentir est la méthode la plus efficace.')),
      quiz(tx('À quelle vitesse assembler les deux mains la première fois ?'), [tx('Lentement, vers 50 à 70 % du tempo'), tx('Au tempo final'), tx('Plus vite que le tempo final'), tx('Peu importe')], tx('Lentement, vers 50 à 70 % du tempo'), tx('Lentement, puis le tempo adaptatif augmente la vitesse quand c\'est juste.')),
      // la méthode appliquée à un vrai passage : Ode à la joie (Beethoven), 1re phrase, main droite seule
      { type: 'seq', notes: [64, 64, 65, 67, 67, 65, 64, 62], prompt: tx('Passage 1 isolé (main droite seule) : Mi Mi Fa Sol Sol Fa Mi Ré — le début de l\'Ode à la joie.') },
      { type: 'seq', notes: [60, 60, 62, 64, 64, 62, 62], prompt: tx('Passage 2 : Do Do Ré Mi Mi Ré Ré — la fin de la phrase.') },
      { type: 'seq', notes: [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62], prompt: tx('Assemblez les deux passages : la phrase entière, d\'un seul trait.') },
      quiz(tx('Quand jouer le morceau entier en mode Jeu ?'), [tx('Quand chaque passage est juste au ralenti'), tx('Dès le premier jour'), tx('Jamais'), tx('Seulement après l\'avoir appris par cœur')], tx('Quand chaque passage est juste au ralenti'), tx('Puis enregistrez-vous et réécoutez.')),
    ],
    practice: [
      { title: tx('Ah ! vous dirai-je, maman'), demoId: 'demo-ah-vous-dirai-je', hands: 'both', goal: 85 },
      { title: tx('Ode à la joie'), demoId: 'demo-ode-a-la-joie', hands: 'both', goal: 85 },
      { title: tx('Lettre à Élise (début)'), demoId: 'demo-lettre-a-elise', hands: 'R', goal: 80 },
      { title: tx('Prélude en Do majeur (Bach)'), demoId: 'demo-prelude-en-do', hands: 'both', goal: 80 },
    ],
  },
  {
    id: 'cours-19', title: tx('Rythme et régularité'), level: 3, minutes: 12,
    objective: tx('Jouer des rythmes variés avec une pulsation stable.'),
    explain: `<p>${tx`Un rythme juste repose sur une <strong>pulsation intérieure stable</strong>. Comptez à voix haute : « 1 et 2 et 3 et 4 et » ; les croches tombent sur les chiffres et sur les « et ».`}</p>
      <p>${tx`Une note <strong>pointée</strong> est suivie d'une note courte : « long-court ». Une <strong>syncope</strong> déplace l'accent hors du temps. Travaillez toujours avec le métronome, d'abord lentement.`}</p>`,
    demo: [{ label: tx('Noire pointée – croche'), notes: [[60, 0, 1.5], [62, 1.5, 0.5], [64, 2, 1.5], [65, 3.5, 0.5], [67, 4, 2]], bpm: 80 }],
    range: [48, 84],
    pass: 0.7,
    steps: () => [
      { type: 'rhythm', prompt: tx('Croches : 1 et 2 et (noire, croche, croche, noire, noire) à 70 bpm.'), pattern: [1, 0.5, 0.5, 1, 1], bpm: 70, barBeats: 4 },
      { type: 'rhythm', prompt: tx('Noire pointée – croche, deux fois (70 bpm).'), pattern: [1.5, 0.5, 1.5, 0.5], bpm: 70, barBeats: 4 },
      { type: 'rhythm', prompt: tx('Avec silences : noire, demi-soupir, croche, blanche (70 bpm).'), pattern: [1, -0.5, 0.5, 2], bpm: 70, barBeats: 4 },
      { type: 'rhythm', prompt: tx('Syncope : croche, noire, croche, blanche (66 bpm).'), pattern: [0.5, 1, 0.5, 2], bpm: 66, barBeats: 4 },
      // autonomie : un rythme lu seulement sur la portée, puis un rythme reproduit d'oreille (rien d'écrit)
      { type: 'rhythm', prompt: tx('Lisez ce rythme sur la portée et tapez-le (deux mesures).'), pattern: [1, 0.5, 0.5, 1.5, 0.5, 0.5, 1, 0.5, 2], bpm: 66, barBeats: 4, notationOnly: true },
      { type: 'rhythm', prompt: tx('Écoutez le modèle, puis reproduisez-le.'), pattern: [1.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 2], bpm: 66, byEar: true },
    ],
    practice: [{ title: tx('Rythme : les croches'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 2, bpm: 72, seed: 191 }, goal: 80, mode: 'play', metronome: true }, { title: tx('Pointées et syncopes'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 3, bpm: 66, seed: 192 }, goal: 75, mode: 'play', metronome: true }],
  },
  {
    id: 'cours-20', title: tx('Autonomie et interprétation'), level: 4, minutes: 15,
    objective: tx('Donner vie à la musique : nuances, phrasé, pédale, et organiser son travail seul.'),
    explain: `<p>${tx`Jouer juste ne suffit pas : il faut <strong>interpréter</strong>.`}</p>
      <ul><li>${tx`<strong>Nuances</strong> : <em>p</em> (piano, doux), <em>mf</em> (mezzo-forte), <em>f</em> (forte, fort) ; <em>crescendo</em> (de plus en plus fort), <em>decrescendo</em>. Au piano, la nuance dépend de la vitesse d'enfoncement de la touche (vélocité).`}</li>
      <li>${tx`<strong>Phrasé</strong> : <em>legato</em> (lié) ou <em>staccato</em> (détaché).`}</li>
      <li>${tx`<strong>Pédale de sustain</strong> (droite) : elle prolonge le son ; changez-la à chaque changement d'harmonie.`}</li></ul>
      <p>${tx`Pour progresser seul : fixez un objectif par séance, enregistrez-vous, réécoutez, et suivez les conseils du coach dans le bilan.`}</p>`,
    demo: [{ label: tx('Doux puis fort'), notes: [[60, 0, 1, 35], [64, 1, 1, 45], [67, 2, 1, 60], [72, 3, 2, 110]], bpm: 80 }],
    range: [48, 84],
    pass: 0.7,
    steps: () => [
      { type: 'velocity', prompt: tx('Jouez Do central DOUCEMENT (piano).'), pitch: 60, max: 55 },
      { type: 'velocity', prompt: tx('Jouez Do central FORT (forte).'), pitch: 60, min: 90 },
      quiz(tx('Que signifie « p » sur une partition ?'), [tx('Doux'), tx('Pédale'), tx('Pause'), tx('Presque')], tx('Doux'), tx('p = piano = doux ; f = forte = fort.')),
      quiz(tx('Legato signifie…'), [tx('lié'), tx('détaché'), tx('rapide'), tx('lent')], tx('lié'), tx('Legato : les notes s\'enchaînent sans coupure ; staccato : détachées.')),
      quiz(tx('Quand changer la pédale de sustain ?'), [tx('À chaque changement d\'harmonie'), tx('Jamais'), tx('À chaque note')], tx('À chaque changement d\'harmonie'), tx('Sinon les accords successifs se mélangent.')),
    ],
    practice: [{ title: tx('Morceau au choix en mode Jeu (bibliothèque)'), library: true, goal: 85 }],
  },
];

/**
 * Ordre d'affichage des réponses d'une question : sans lien avec la bonne réponse (beaucoup de questions sont écrites
 * avec la bonne réponse en premier). Nombres : ordre croissant naturel ; `keepOrder` : ordre voulu par la leçon ;
 * sinon mélange déterminé par la graine (même graine = même ordre, pour les variantes et les tests).
 */
export function orderChoices(step, r) {
  if (step.type !== 'choice' || step.keepOrder) return step;
  const numeric = step.choices.every((c) => /^-?\d+([.,]\d+)?$/.test(String(c).trim()));
  const choices = numeric ? [...step.choices].sort((a, b) => parseFloat(String(a).replace(',', '.')) - parseFloat(String(b).replace(',', '.'))) : shuffle(r, step.choices);
  return { ...step, choices };
}

/** Étapes brutes d'une graine (réponses présentées dans un ordre neutre), sans contrôle des doublons. */
function rawSteps(lesson, seed) {
  const order = rng((seed * 7919) ^ 0x5bd1e995);
  return lesson.steps(rng(seed)).map((st) => orderChoices(st, order));
}

/**
 * Deux étapes posent-elles exactement la même question (même consigne, même réponse, même support écrit ou sonore) ?
 * Les étapes à critère ouvert (`accept` : « une touche noire »…), l'improvisation et la vélocité sont des répétitions
 * voulues : elles ne sont jamais considérées comme des doublons.
 */
export function identicalStep(a, b) {
  if (!a || !b || a.type !== b.type || a.accept || b.accept || a.type === 'free' || a.type === 'velocity') return false;
  const same = (k) => JSON.stringify(a[k] ?? null) === JSON.stringify(b[k] ?? null);
  return a.prompt === b.prompt && ['answer', 'pitch', 'pc', 'notes', 'pattern', 'bpm', 'staff', 'listen', 'listenRhythm'].every(same);
}

/**
 * Étapes d'une leçon pour une graine donnée (réponses des questions présentées dans un ordre neutre). Une question
 * tirée deux fois dans la même séance (petits ensembles de notes, d'intervalles ou de reprises) est remplacée par la
 * question de même rang d'une autre graine : l'élève ne reçoit jamais deux fois la même question dans une leçon.
 */
export function lessonSteps(lesson, seed = 1) {
  const steps = rawSteps(lesson, seed);
  for (let i = 1; i < steps.length; i++) {
    if (!steps.slice(0, i).some((p) => identicalStep(p, steps[i]))) continue;
    for (let k = 1; k <= 12; k++) {
      const alt = rawSteps(lesson, seed + 104729 * k)[i];
      if (alt && alt.type === steps[i].type && !steps.some((p, j) => j !== i && identicalStep(p, alt))) { steps[i] = alt; break; }
    }
  }
  return steps;
}

/**
 * Score d'une série d'étapes : part des étapes réussies du premier coup ET sans indice (réussite autonome). Les étapes
 * « passées » faute de matériel ne comptent pas ; les variantes posées après une erreur (correction.js) non plus :
 * elles aident à comprendre mais ne rattrapent pas le score.
 */
export function lessonScore(results) {
  const counted = results.filter((r) => r && !r.skipped && !r.variant);
  if (!counted.length) return 0;
  return counted.filter((r) => r.firstTry && !r.hinted).length / counted.length;
}

/** Identifiant de progression d'un exercice pratique d'une leçon. */
export const practiceId = (lesson, i) => `${lesson.id}-p${i + 1}`;

// Briques partagées avec les autres cours (solfège) : mêmes types d'étapes, même notation.
export { quiz, noteStep, exactStep, shuffle, pick, choicesWith, nm as noteLabel, pcn as pitchLabel };
/** Notation actuellement appliquée aux consignes (système et numérotation des octaves). */
export const currentNotation = () => NOTATION;
