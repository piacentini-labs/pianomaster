// PianoMaster — Moteur pédagogique › Cours progressif (20 leçons)
// Chaque leçon : objectif, explication, démonstration sonore, étapes interactives validées automatiquement
// (avec explication de l'erreur), critère de réussite, et exercices pratiques dans le lecteur.
// Les questions sont générées à partir de modèles (graine aléatoire) : « Recommencer » propose d'autres questions.
// Ce module est pur (aucune dépendance à l'interface) : il est testé automatiquement.

import { isBlack, pitchClassName, noteName } from '../../Piano/Notes/notes.js';

// ——— Aides musicales ———
export const NATURALS = [0, 2, 4, 5, 7, 9, 11];
export const FR = ['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
export const EN = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const pcOf = (p) => ((p % 12) + 12) % 12;

/** Repère visuel de chaque note par rapport aux groupes de touches noires. */
export const LANDMARKS = {
  0: 'Do est la touche blanche juste à gauche du groupe de deux touches noires.',
  1: 'Do♯ (= Ré♭) est la première touche noire du groupe de deux.',
  2: 'Ré est la touche blanche au milieu du groupe de deux touches noires.',
  3: 'Ré♯ (= Mi♭) est la seconde touche noire du groupe de deux.',
  4: 'Mi est la touche blanche juste à droite du groupe de deux touches noires.',
  5: 'Fa est la touche blanche juste à gauche du groupe de trois touches noires.',
  6: 'Fa♯ (= Sol♭) est la première touche noire du groupe de trois.',
  7: 'Sol est la touche blanche entre la première et la deuxième touche noire du groupe de trois.',
  8: 'Sol♯ (= La♭) est la deuxième touche noire du groupe de trois.',
  9: 'La est la touche blanche entre la deuxième et la troisième touche noire du groupe de trois.',
  10: 'La♯ (= Si♭) est la troisième touche noire du groupe de trois.',
  11: 'Si est la touche blanche juste à droite du groupe de trois touches noires.',
};

// Notation des noms affichés dans les consignes et corrections : celle choisie dans les paramètres (setNotation).
// Par défaut : solfège, numérotation internationale (Do4 = Do central = MIDI 60).
let NOTATION = { lang: 'fr', octaveStyle: 'intl' };
export function setNotation({ lang = 'fr', octaveStyle = 'intl' } = {}) {
  NOTATION = { lang, octaveStyle };
}
const nm = (p, octave = false) => noteName(p, { lang: NOTATION.lang, octave, octaveStyle: NOTATION.octaveStyle });
const pcn = (pc) => pitchClassName(pc, { lang: NOTATION.lang });

/** Explication d'une erreur de note (attendue : classe de hauteur ou hauteur exacte). */
export function explainNote(expected, played, { exact = false } = {}) {
  const ep = exact ? expected : null;
  const epc = pcOf(expected);
  const ppc = pcOf(played);
  const lines = [];
  if (!exact && epc === ppc) return 'Bonne note.';
  if (exact && ppc === epc && played !== expected) {
    const d = Math.round((played - expected) / 12);
    return `C'est bien un ${pcn(epc)}, mais ${Math.abs(d) === 1 ? 'une octave' : `${Math.abs(d)} octaves`} trop ${d > 0 ? 'haut (aigu)' : 'bas (grave)'}. Il fallait jouer ${nm(ep, true)}.`;
  }
  const diff = exact ? played - expected : ((ppc - epc + 18) % 12) - 6;
  lines.push(`Vous avez joué ${pcn(ppc)} au lieu de ${pcn(epc)}.`);
  if (diff) lines.push(`Il fallait aller ${Math.abs(diff)} demi-ton${Math.abs(diff) > 1 ? 's' : ''} plus ${diff > 0 ? 'à gauche (plus grave)' : 'à droite (plus aigu)'}.`);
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
    return { ok, message: ok ? 'Bravo !' : step.accept.why || 'Ce n\'est pas la touche demandée.' };
  }
  if (step.pitch != null) {
    const ok = played === step.pitch;
    return { ok, message: ok ? 'Bravo !' : explainNote(step.pitch, played, { exact: true }) };
  }
  const ok = pcOf(played) === step.pc;
  return { ok, message: ok ? 'Bravo !' : explainNote(step.pc, played) };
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
  if (!ok) return { ok: false, done: false, count: n, message: step.accept.why || 'Cette note sort du cadre proposé.' };
  const count = n + 1;
  return { ok: true, done: count >= step.count, count, message: count >= step.count ? 'Bravo, improvisation réussie !' : `${count} / ${step.count}` };
}

/** Suivi d'une étape « seq » : retourne { ok, done, message, index }. */
export function checkSeq(step, state, played) {
  const i = state.index || 0;
  const expected = step.notes[i];
  const good = step.anyOctave ? pcOf(played) === pcOf(expected) : played === expected;
  if (!good) return { ok: false, done: false, index: i, message: `Note ${i + 1} : ${step.anyOctave ? explainNote(pcOf(expected), played) : explainNote(expected, played, { exact: true })}` };
  const next = i + 1;
  return { ok: true, done: next >= step.notes.length, index: next, message: next >= step.notes.length ? 'Suite complète !' : `${next} / ${step.notes.length}` };
}

/** Accord : toutes les notes demandées tenues ensemble (n'importe quelle octave si anyOctave). */
export function checkChord(step, held) {
  const want = step.anyOctave ? new Set(step.notes.map(pcOf)) : new Set(step.notes);
  const have = step.anyOctave ? new Set([...held].map(pcOf)) : new Set(held);
  const missing = [...want].filter((x) => !have.has(x));
  const extra = [...have].filter((x) => !want.has(x));
  if (!missing.length && !extra.length) return { ok: true, complete: true, message: 'Accord juste !' };
  const name = (x) => (step.anyOctave ? pcn(x) : nm(x, true));
  return { ok: false, complete: false, missing, extra, message: `${missing.length ? `Il manque : ${missing.map(name).join(', ')}. ` : ''}${extra.length ? `En trop : ${extra.map(name).join(', ')}.` : ''}`.trim() };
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
  const parts = [`${hits} / ${onsets.length} frappes en place`];
  if (extra) parts.push(`${extra} frappe${extra > 1 ? 's' : ''} en trop`);
  if (late > early && late) parts.push('tendance à être en retard : anticipez légèrement');
  else if (early > late && early) parts.push('tendance à être en avance : attendez le clic');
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
  { fr: 'Ronde', beats: 4, rest: 'Pause' },
  { fr: 'Blanche', beats: 2, rest: 'Demi-pause' },
  { fr: 'Noire', beats: 1, rest: 'Soupir' },
  { fr: 'Croche', beats: 0.5, rest: 'Demi-soupir' },
  { fr: 'Double croche', beats: 0.25, rest: 'Quart de soupir' },
];
const beatsText = (b) => (b === 0.5 ? '½ temps' : b === 0.25 ? '¼ de temps' : b === 1.5 ? '1 temps ½' : `${b} temps`);

// ——— Les 20 leçons ———
const C4 = 60;
export const COURSE = [
  {
    id: 'cours-01', title: 'Découverte du clavier', level: 0, minutes: 5,
    objective: 'Repérer les touches blanches et noires, le grave et l\'aigu, et le Do central.',
    explain: `<p>Le clavier d'un piano complet compte <strong>88 touches</strong> : 52 blanches et 36 noires. À gauche, les sons sont <strong>graves</strong> ; plus on va vers la droite, plus ils deviennent <strong>aigus</strong>.</p>
      <p>Les touches noires sont groupées par <strong>deux</strong> et par <strong>trois</strong> : ce motif se répète sur tout le clavier et sert de repère. Au milieu du clavier se trouve le <strong>Do central</strong> (appelé Do3 en France, C4 dans les pays anglo-saxons).</p>
      <p>Asseyez-vous face au Do central, dos droit, avant-bras à hauteur du clavier, doigts arrondis comme si vous teniez une balle.</p>`,
    demo: [{ label: 'Du grave à l\'aigu', notes: [[36, 0, 1], [48, 1, 1], [60, 2, 1], [72, 3, 1], [84, 4, 1.5]], bpm: 90 }],
    range: [48, 84],
    pass: 0.75,
    steps: (r) => [
      quiz('Dans quelle direction les sons deviennent-ils plus aigus ?', ['Vers la droite', 'Vers la gauche'], 'Vers la droite', 'Les sons montent vers la droite du clavier, descendent vers la gauche.'),
      { type: 'note', prompt: 'Jouez une touche blanche, n\'importe laquelle.', accept: { kind: 'white', why: 'Vous avez joué une touche noire : les touches blanches sont les plus longues, au premier plan.' } },
      { type: 'note', prompt: 'Jouez maintenant une touche noire.', accept: { kind: 'black', why: 'C\'est une touche blanche : les touches noires sont plus courtes, en retrait, groupées par deux ou trois.' } },
      exactStep(C4, 'Jouez le Do central (il clignote sur le clavier).', { show: [C4] }),
      { type: 'note', prompt: 'Jouez une note plus AIGUË que le Do central.', accept: { kind: 'above', pitch: C4, why: 'Cette note est plus grave (ou égale) : allez vers la droite du Do central.' }, show: [C4] },
      { type: 'note', prompt: 'Jouez une note plus GRAVE que le Do central.', accept: { kind: 'below', pitch: C4, why: 'Cette note est plus aiguë (ou égale) : allez vers la gauche du Do central.' }, show: [C4] },
      quiz('Combien de touches compte un piano complet ?', ['88', '61', '76', '100'], '88', 'Un piano acoustique standard a 88 touches (7 octaves et quart). Les claviers numériques ont souvent 61 ou 76 touches.'),
    ],
    practice: [],
  },
  {
    id: 'cours-02', title: 'Groupes de deux et trois touches noires', level: 0, minutes: 5,
    objective: 'Reconnaître instantanément les groupes de deux et de trois touches noires.',
    explain: `<p>Regardez les touches noires : elles forment une alternance de <strong>groupes de deux</strong> et de <strong>groupes de trois</strong>. C'est la carte du clavier : sans ces groupes, toutes les touches blanches se ressembleraient.</p>
      <p>Entre deux groupes, il y a toujours <strong>deux touches blanches côte à côte</strong> sans touche noire entre elles (Mi–Fa et Si–Do).</p>`,
    demo: [{ label: 'Groupes de deux puis de trois', notes: [[61, 0, 0.5], [63, 0.5, 0.5], [66, 1.5, 0.5], [68, 2, 0.5], [70, 2.5, 0.5]], bpm: 80 }],
    range: [48, 84],
    pass: 0.75,
    steps: (r) => {
      const steps = [];
      for (let i = 0; i < 3; i++) steps.push({ type: 'note', prompt: 'Jouez une touche noire d\'un groupe de DEUX.', accept: { kind: 'group2', why: 'Cette touche n\'appartient pas à un groupe de deux touches noires.' } });
      for (let i = 0; i < 3; i++) steps.push({ type: 'note', prompt: 'Jouez une touche noire d\'un groupe de TROIS.', accept: { kind: 'group3', why: 'Cette touche n\'appartient pas à un groupe de trois touches noires.' } });
      steps.push(quiz('Entre quelles touches blanches n\'y a-t-il PAS de touche noire ?', ['Mi–Fa et Si–Do', 'Do–Ré et Fa–Sol', 'Ré–Mi et La–Si'], 'Mi–Fa et Si–Do', 'Mi–Fa et Si–Do sont séparées d\'un demi-ton : il n\'y a pas de place pour une touche noire.'));
      steps.push(quiz('Combien de groupes de deux touches noires y a-t-il sur un piano de 88 touches ?', ['7', '5', '8', '12'], '7', 'Il y a 7 groupes de deux et 7 groupes de trois (plus une touche noire isolée tout en bas).'));
      return shuffle(r, steps.slice(0, 6)).concat(steps.slice(6));
    },
    practice: [],
  },
  {
    id: 'cours-03', title: 'Les octaves', level: 0, minutes: 6,
    objective: 'Comprendre qu\'une même note revient toutes les 12 touches et savoir changer d\'octave.',
    explain: `<p>Après Do, Ré, Mi, Fa, Sol, La, Si, on retrouve un <strong>Do</strong> : il sonne « pareil », mais plus aigu. L'écart entre deux notes de même nom est une <strong>octave</strong>. Une octave compte <strong>12 touches</strong> (7 blanches + 5 noires), c'est-à-dire 12 demi-tons.</p>
      <p>Pour distinguer les octaves, on les numérote. Deux usages coexistent : en France, le Do central s'appelle traditionnellement <strong>Do3</strong> ; dans la notation internationale (scientifique), c'est <strong>C4</strong>, soit <strong>Do4</strong>. PianoMaster utilise par défaut la notation internationale et permet de choisir (Paramètres › Affichage du piano › Numérotation des octaves).</p>`,
    demo: [{ label: 'Les Do successifs', notes: [[36, 0, 1], [48, 1, 1], [60, 2, 1], [72, 3, 1], [84, 4, 1]], bpm: 90 }],
    range: [36, 84],
    pass: 0.75,
    steps: (r) => {
      const base = pick(r, [48, 60, 67, 64]);
      const up = r() > 0.5 ? 1 : -1;
      return [
        noteStep(0, 'Jouez un Do (n\'importe lequel).'),
        noteStep(0, 'Jouez un autre Do, dans une autre octave.'),
        { type: 'note', prompt: `Jouez la note une octave ${up > 0 ? 'au-dessus' : 'en dessous'} de celle qui clignote.`, accept: { kind: 'octaveOf', pitch: base, dir: up, why: `Il faut la même note que celle qui clignote, 12 touches plus ${up > 0 ? 'à droite' : 'à gauche'}.` }, show: [base] },
        quiz('Combien de demi-tons (touches blanches et noires) dans une octave ?', ['12', '7', '8', '10'], '12', '7 touches blanches + 5 touches noires = 12 demi-tons.'),
        quiz('En France, comment s\'appelle le Do central ?', ['Do3', 'Do4', 'Do1', 'Do5'], 'Do3', 'Do3 en notation française ; C4 (ou Do4) en notation internationale.'),
        exactStep(48, `Jouez ${nm(48, true)} (une octave sous le Do central).`, { show: [60] }),
      ];
    },
    practice: [],
  },
  {
    id: 'cours-04', title: 'Do, Ré, Mi, Fa, Sol, La, Si', level: 0, minutes: 8,
    objective: 'Nommer et retrouver les sept notes blanches sans hésiter.',
    explain: `<p>Les touches blanches portent sept noms qui se répètent : <strong>Do, Ré, Mi, Fa, Sol, La, Si</strong>.</p>
      <ul><li><strong>Do</strong> : à gauche du groupe de deux noires ; <strong>Ré</strong> au milieu ; <strong>Mi</strong> à droite.</li>
      <li><strong>Fa</strong> : à gauche du groupe de trois noires ; <strong>Sol</strong> et <strong>La</strong> entre elles ; <strong>Si</strong> à droite.</li></ul>
      <p>Astuce : ne comptez pas depuis Do ; repérez directement le groupe de noires le plus proche.</p>`,
    demo: [{ label: 'Gamme de Do', notes: [60, 62, 64, 65, 67, 69, 71, 72].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [48, 84],
    pass: 0.8,
    steps: (r) => {
      const out = [];
      const pcs = shuffle(r, NATURALS);
      for (const pc of pcs.slice(0, 4)) {
        const p = pick(r, [48, 60, 72]) + pc;
        out.push(quiz('Quel est le nom de la touche qui clignote ?', choicesWith(r, FR[NATURALS.indexOf(pc)], FR), FR[NATURALS.indexOf(pc)], LANDMARKS[pc], { show: [p] }));
      }
      for (const pc of shuffle(r, NATURALS).slice(0, 5)) out.push(noteStep(pc, `Jouez un ${FR[NATURALS.indexOf(pc)]}.`));
      return out;
    },
    practice: [{ title: 'Lecture : les notes de Do à Sol', spec: { type: 'reading', key: 0, hands: 'R', level: 1, length: 12, bpm: 60, seed: 41 }, goal: 85 }],
  },
  {
    id: 'cours-05', title: 'Notation française et anglaise', level: 0, minutes: 5,
    objective: 'Passer sans effort de Do-Ré-Mi à C-D-E.',
    explain: `<p>Les pays anglo-saxons et germaniques nomment les notes avec des lettres :</p>
      <table class="table-mini"><tr><th>Français</th>${FR.map((n) => `<td>${n}</td>`).join('')}</tr><tr><th>Anglais</th>${EN.map((n) => `<td>${n}</td>`).join('')}</tr></table>
      <p>On commence à <strong>La = A</strong> (A, B, C… dans l'ordre de l'alphabet à partir de La). Les grilles d'accords, les partitions modernes et beaucoup de logiciels utilisent ces lettres. Attention : en allemand, Si se dit H (et B désigne Si♭).</p>`,
    demo: [],
    range: [48, 84],
    pass: 0.8,
    steps: (r) => {
      const out = [];
      for (const i of shuffle(r, [0, 1, 2, 3, 4, 5, 6]).slice(0, 4)) out.push(quiz(`Comment dit-on « ${FR[i]} » en anglais ?`, choicesWith(r, EN[i], EN), EN[i], `${FR[i]} = ${EN[i]}.`));
      for (const i of shuffle(r, [0, 1, 2, 3, 4, 5, 6]).slice(0, 2)) out.push(quiz(`Quelle note est « ${EN[i]} » ?`, choicesWith(r, FR[i], FR), FR[i], `${EN[i]} = ${FR[i]}.`));
      for (const i of shuffle(r, [0, 1, 2, 3, 4, 5, 6]).slice(0, 3)) out.push(noteStep(NATURALS[i], `Jouez un ${EN[i]}.`));
      return out;
    },
    practice: [],
  },
  {
    id: 'cours-06', title: 'Dièses et bémols', level: 1, minutes: 8,
    objective: 'Comprendre les altérations et trouver n\'importe quelle touche noire.',
    explain: `<p>Le <strong>dièse (♯)</strong> élève une note d'un <strong>demi-ton</strong> : on prend la touche immédiatement à droite. Le <strong>bémol (♭)</strong> abaisse d'un demi-ton : la touche immédiatement à gauche. Le <strong>bécarre (♮)</strong> annule l'altération.</p>
      <p>Une même touche noire a donc deux noms : Do♯ = Ré♭, Fa♯ = Sol♭… On parle de notes <strong>enharmoniques</strong>. Une altération peut aussi tomber sur une touche blanche : Mi♯ = Fa, Si♯ = Do, Fa♭ = Mi, Do♭ = Si.</p>`,
    demo: [{ label: 'Do, Do♯, Ré, Ré♭', notes: [[60, 0, 1], [61, 1, 1], [62, 2, 1], [61, 3, 1]], bpm: 80 }],
    range: [48, 84],
    pass: 0.8,
    steps: (r) => {
      const black = [[1, 'Do♯'], [3, 'Mi♭'], [6, 'Fa♯'], [8, 'La♭'], [10, 'Si♭'], [3, 'Ré♯'], [1, 'Ré♭'], [8, 'Sol♯']];
      const out = shuffle(r, black).slice(0, 5).map(([pc, n]) => noteStep(pc, `Jouez un ${n}.`));
      out.push(quiz('Ré♭ est la même touche que…', ['Do♯', 'Ré♯', 'Mi♭', 'Do'], 'Do♯', 'Ré abaissé d\'un demi-ton = Do élevé d\'un demi-ton : même touche noire.'));
      out.push(quiz('Mi♯ correspond à quelle touche ?', ['Fa', 'Mi', 'Fa♯', 'Ré♯'], 'Fa', 'Il n\'y a pas de touche noire entre Mi et Fa : Mi élevé d\'un demi-ton donne Fa.'));
      out.push(noteStep(5, 'Jouez un Mi♯ (attention, piège !).'));
      return out;
    },
    practice: [],
  },
  {
    id: 'cours-07', title: 'Lire les notes sur le clavier', level: 1, minutes: 8,
    objective: 'Enchaîner des notes nommées, sans indice visuel, de plus en plus vite.',
    explain: `<p>Lire, c'est relier un nom à une touche <strong>sans compter</strong>. Placez votre main droite en <strong>position de Do</strong> : pouce sur Do central, puis un doigt par touche jusqu'à Sol. Ainsi, chaque note de Do à Sol correspond à un doigt.</p>
      <p>Lisez la suite en entier avant de jouer, puis jouez-la sans vous arrêter.</p>`,
    demo: [],
    range: [55, 79],
    pass: 0.75,
    steps: (r) => {
      const out = [];
      for (let k = 0; k < 5; k++) {
        const len = 3 + Math.min(3, k);
        const notes = Array.from({ length: len }, () => 60 + pick(r, [0, 2, 4, 5, 7]));
        out.push({ type: 'seq', notes, anyOctave: false, prompt: `Jouez dans l'ordre : ${notes.map((p) => nm(p)).join(' – ')}`, fingers: true });
      }
      return out;
    },
    practice: [{ title: 'Lecture de notes (toute l\'octave)', spec: { type: 'reading', key: 0, hands: 'R', level: 2, length: 16, bpm: 60, seed: 71 }, goal: 85 }],
  },
  {
    id: 'cours-08', title: 'Valeurs de notes et silences', level: 1, minutes: 8,
    objective: 'Connaître la durée des figures de notes et des silences.',
    explain: `<p>La durée d'une note se compte en <strong>temps</strong> (battements). Dans une mesure à 4 temps :</p>
      <table class="table-mini"><tr><th>Note</th><th>Durée</th><th>Silence équivalent</th></tr>${VALUES.map((v) => `<tr><td>${v.fr}</td><td>${beatsText(v.beats)}</td><td>${v.rest}</td></tr>`).join('')}</table>
      <p>Un <strong>point</strong> après une note ajoute la moitié de sa valeur : une blanche pointée vaut 3 temps, une noire pointée 1 temps ½. Un <strong>silence</strong> se compte exactement comme une note : on ne joue pas, mais le temps continue.</p>`,
    demo: [{ label: 'Ronde, blanches, noires, croches', notes: [[60, 0, 4], [62, 4, 2], [64, 6, 2], [65, 8, 1], [67, 9, 1], [69, 10, 1], [71, 11, 1], [72, 12, 0.5], [71, 12.5, 0.5], [69, 13, 0.5], [67, 13.5, 0.5], [65, 14, 2]], bpm: 80 }],
    range: [48, 84],
    pass: 0.8,
    steps: (r) => {
      const out = [];
      for (const v of shuffle(r, VALUES).slice(0, 4)) out.push(quiz(`Combien dure une ${v.fr.toLowerCase()} ?`, choicesWith(r, beatsText(v.beats), VALUES.map((x) => beatsText(x.beats))), beatsText(v.beats), `${v.fr} = ${beatsText(v.beats)}.`));
      out.push(quiz('Quel silence dure autant qu\'une noire ?', ['Soupir', 'Pause', 'Demi-pause', 'Demi-soupir'], 'Soupir', 'Soupir = 1 temps, comme la noire.'));
      out.push(quiz('Combien dure une blanche pointée ?', ['3 temps', '2 temps', '2 temps ½', '4 temps'], '3 temps', '2 temps + la moitié (1 temps) = 3 temps.'));
      out.push(quiz('Combien de croches dans une blanche ?', ['4', '2', '8', '3'], '4', 'Une blanche = 2 temps = 4 demi-temps.'));
      out.push({ type: 'rhythm', prompt: 'Tapez ce rythme : noire, noire, blanche (4 temps, tempo 70).', pattern: [1, 1, 2], bpm: 70 });
      return out;
    },
    practice: [{ title: 'Rythme : noires et blanches', spec: { type: 'rhythm', key: 0, hands: 'R', level: 0, bpm: 72, seed: 81 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'cours-09', title: 'Pulsation, mesure, tempo et métronome', level: 1, minutes: 8,
    objective: 'Sentir la pulsation, compter les temps et jouer avec le métronome.',
    explain: `<p>La <strong>pulsation</strong> est le battement régulier de la musique, celui sur lequel on tape du pied. Les pulsations sont regroupées en <strong>mesures</strong> : 2, 3 ou 4 temps (indiqué par le chiffrage : 2/4, 3/4, 4/4). Le premier temps de chaque mesure est le <strong>temps fort</strong>.</p>
      <p>Le <strong>tempo</strong> est la vitesse de la pulsation, en battements par minute (bpm) : 60 bpm = un battement par seconde, 120 bpm = deux. Le <strong>métronome</strong> donne ce battement ; PianoMaster accentue le temps fort.</p>`,
    demo: [{ label: 'Valse (3 temps)', notes: [[48, 0, 1], [64, 1, 0.8], [67, 2, 0.8], [43, 3, 1], [65, 4, 0.8], [67, 5, 0.8]], bpm: 100 }],
    range: [48, 84],
    pass: 0.75,
    steps: (r) => [
      { type: 'rhythm', prompt: 'Tapez sur chaque clic, 4 temps à 60 bpm (n\'importe quelle touche ou la barre d\'espace).', pattern: [1, 1, 1, 1], bpm: 60 },
      { type: 'rhythm', prompt: 'Même chose un peu plus vite : 8 temps à 80 bpm.', pattern: [1, 1, 1, 1, 1, 1, 1, 1], bpm: 80 },
      quiz('À 120 bpm, combien de battements par seconde ?', ['2', '1', '4', '½'], '2', '120 battements par minute ÷ 60 secondes = 2 par seconde.'),
      quiz('Dans une mesure à 3/4, combien de temps par mesure ?', ['3', '4', '2', '6'], '3', 'Le chiffre du haut indique le nombre de temps par mesure.'),
      quiz('Quel est le temps fort d\'une mesure ?', ['Le premier', 'Le dernier', 'Le deuxième', 'Aucun'], 'Le premier', 'Le premier temps est le plus appuyé ; le métronome l\'accentue.'),
      { type: 'rhythm', prompt: 'Rythme avec un silence : noire, noire, soupir, noire (70 bpm).', pattern: [1, 1, -1, 1], bpm: 70 },
    ],
    practice: [{ title: 'Jouer en mesure avec le métronome', spec: { type: 'rhythm', key: 0, hands: 'R', level: 1, bpm: 66, seed: 91 }, goal: 80, mode: 'play', metronome: true }],
  },
  {
    id: 'cours-10', title: 'Main droite : position de Do', level: 1, minutes: 10,
    objective: 'Placer les cinq doigts de la main droite et jouer de façon régulière.',
    explain: `<p>Les doigts sont numérotés de <strong>1 (pouce)</strong> à <strong>5 (auriculaire)</strong>, pour les deux mains.</p>
      <p>Position de Do, main droite : <strong>1 sur Do central</strong>, 2 sur Ré, 3 sur Mi, 4 sur Fa, 5 sur Sol. Chaque doigt reste au-dessus de sa touche : on ne déplace pas la main. Jouez avec le bout du doigt, poignet souple, et relâchez complètement chaque touche avant la suivante.</p>`,
    demo: [{ label: 'Do Ré Mi Fa Sol Fa Mi Ré Do', notes: [60, 62, 64, 65, 67, 65, 64, 62, 60].map((p, i) => [p, i, 1]), bpm: 90 }],
    range: [55, 79],
    fingers: { 60: '1', 62: '2', 64: '3', 65: '4', 67: '5' },
    pass: 0.75,
    steps: () => [
      { type: 'seq', notes: [60, 62, 64, 65, 67], prompt: 'Montez : Do Ré Mi Fa Sol (doigts 1 2 3 4 5).' },
      { type: 'seq', notes: [67, 65, 64, 62, 60], prompt: 'Descendez : Sol Fa Mi Ré Do (doigts 5 4 3 2 1).' },
      { type: 'seq', notes: [60, 64, 62, 65, 64, 67], prompt: 'Doigts alternés : 1 3 2 4 3 5.' },
      { type: 'seq', notes: [60, 60, 62, 62, 64, 64, 65, 65, 67], prompt: 'Chaque note deux fois, régulièrement.' },
      // autonomie : plus de numéros affichés sur les touches
      { type: 'seq', notes: [60, 64, 67, 64, 60], fingers: {}, prompt: 'Sans les numéros affichés : Do Mi Sol Mi Do, avec les doigts 1 3 5 3 1 (la main ne bouge pas).' },
    ],
    practice: [{ title: 'Position de 5 doigts, main droite', spec: { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 0 }, goal: 85 }],
  },
  {
    id: 'cours-11', title: 'Main gauche : position de Do', level: 1, minutes: 10,
    objective: 'Placer les cinq doigts de la main gauche, plus faible au début : patience !',
    explain: `<p>Main gauche en position de Do grave : <strong>5 (auriculaire) sur le Do situé une octave sous le Do central</strong>, 4 sur Ré, 3 sur Mi, 2 sur Fa, <strong>1 (pouce) sur Sol</strong>. La numérotation est la même qu'à droite (pouce = 1), mais en miroir.</p>
      <p>La main gauche est souvent moins habile : travaillez-la lentement, en écoutant l'égalité des sons.</p>`,
    demo: [{ label: 'Main gauche, montée et descente', notes: [48, 50, 52, 53, 55, 53, 52, 50, 48].map((p, i) => [p, i, 1]), bpm: 90 }],
    range: [43, 67],
    fingers: { 48: '5', 50: '4', 52: '3', 53: '2', 55: '1' },
    pass: 0.75,
    steps: () => [
      { type: 'seq', notes: [48, 50, 52, 53, 55], prompt: 'Montez : Do Ré Mi Fa Sol (doigts 5 4 3 2 1).' },
      { type: 'seq', notes: [55, 53, 52, 50, 48], prompt: 'Descendez : Sol Fa Mi Ré Do (doigts 1 2 3 4 5).' },
      { type: 'seq', notes: [48, 52, 50, 53, 52, 55], prompt: 'Doigts alternés : 5 3 4 2 3 1.' },
      exactStep(48, `Jouez ${nm(48, true)} avec le doigt 5 (la note clignote).`, { show: [48] }),
      { type: 'seq', notes: [48, 48, 50, 50, 52, 52, 53, 53, 55], prompt: 'Chaque note deux fois, régulièrement (5 5 4 4 3 3 2 2 1).' },
      // autonomie : plus de numéros affichés sur les touches
      { type: 'seq', notes: [48, 52, 55, 52, 48], fingers: {}, prompt: 'Sans les numéros affichés : Do Mi Sol Mi Do, avec les doigts 5 3 1 3 5.' },
    ],
    practice: [{ title: 'Position de 5 doigts, main gauche', spec: { type: 'fiveFinger', key: 0, hands: 'L', bpm: 60, level: 0 }, goal: 85 }],
  },
  {
    id: 'cours-12', title: 'Mains ensemble', level: 2, minutes: 12,
    objective: 'Coordonner les deux mains : mouvement parallèle et contraire.',
    explain: `<p>Jouer à deux mains, c'est d'abord jouer <strong>exactement en même temps</strong>. Deux façons de bouger :</p>
      <ul><li><strong>Mouvement parallèle</strong> : les deux mains vont dans le même sens (Do–Do, Ré–Ré…), avec des doigts différents (5 à gauche, 1 à droite).</li>
      <li><strong>Mouvement contraire</strong> : les mains s'éloignent en miroir, avec les mêmes doigts (1–1, 2–2…) — souvent plus facile au début.</li></ul>
      <p>Travaillez d'abord chaque main seule, puis ensemble très lentement.</p>`,
    demo: [{ label: 'Mouvement contraire', notes: [[60, 0, 1], [60, 0, 1], [62, 1, 1], [59, 1, 1], [64, 2, 1], [57, 2, 1], [65, 3, 1], [55, 3, 1], [67, 4, 2], [53, 4, 2]], bpm: 80 }],
    range: [43, 79],
    pass: 0.75,
    steps: () => [
      { type: 'chord', notes: [48, 60], prompt: `Jouez ensemble ${nm(48, true)} (main gauche, doigt 5) et ${nm(60, true)} (main droite, doigt 1).` },
      { type: 'chord', notes: [50, 62], prompt: `Ensemble : ${nm(50, true)} et ${nm(62, true)}.` },
      { type: 'chord', notes: [52, 64], prompt: `Ensemble : ${nm(52, true)} et ${nm(64, true)}.` },
      { type: 'chord', notes: [55, 67], prompt: `Ensemble : ${nm(55, true)} et ${nm(67, true)}.` },
      { type: 'chord', notes: [60, 64, 48], prompt: 'Main droite Do + Mi, main gauche Do grave : trois notes ensemble.' },
      quiz('Dans le mouvement contraire, les mains…', ['s\'éloignent ou se rapprochent en miroir', 'vont dans le même sens', 'jouent l\'une après l\'autre'], 's\'éloignent ou se rapprochent en miroir', 'Contraire = sens opposés, avec les mêmes numéros de doigts.'),
    ],
    practice: [{ title: 'Position de Do à deux mains', spec: { type: 'fiveFinger', key: 0, hands: 'both', bpm: 56, level: 0 }, goal: 80 }, { title: 'Cadence avec la basse', spec: { type: 'chords', key: 0, hands: 'both', bpm: 56 }, goal: 80 }],
  },
  {
    id: 'cours-13', title: 'Mélodies simples', level: 2, minutes: 12,
    objective: 'Jouer vos premières mélodies connues à la main droite.',
    explain: `<p>Une <strong>mélodie</strong>, c'est l'air d'une chanson : une suite de notes jouées l'une après l'autre, que l'on pourrait chanter.</p>
      <p>Une mélodie se découpe en <strong>phrases musicales</strong>, comme un texte se découpe en phrases : chacune a un début, un sommet et une fin. Dans « Au clair de la lune », la première phrase va de « Au clair » à « Pierrot ».</p>
      <p>Pour apprendre une mélodie, suivez toujours le même ordre : 1. écoutez-la ; 2. regardez sur le clavier les notes qui se répètent et le sens du mouvement (ça monte, ça descend, ça saute) ; 3. jouez une phrase lentement, sans vous arrêter ; 4. enchaînez les phrases.</p>
      <p>Les mélodies proposées sont des airs traditionnels du domaine public, en <strong>position de Do</strong> : chaque note a son doigt, la main ne bouge pas.</p>`,
    demo: [{ label: 'Au clair de la lune', notes: [[60, 0, 1], [60, 1, 1], [60, 2, 1], [62, 3, 1], [64, 4, 2], [62, 6, 2], [60, 8, 1], [64, 9, 1], [62, 10, 1], [62, 11, 1], [60, 12, 4]], bpm: 100 }],
    range: [55, 79],
    pass: 0.7,
    steps: () => [
      { type: 'seq', notes: [60, 60, 60, 62, 64, 62], prompt: 'Au clair de la lune (1re phrase) : Do Do Do Ré Mi Ré.' },
      { type: 'seq', notes: [60, 64, 62, 62, 60], prompt: 'Suite : Do Mi Ré Ré Do.' },
      { type: 'seq', notes: [60, 62, 64, 60, 60, 62, 64, 60], prompt: 'Frère Jacques : Do Ré Mi Do, Do Ré Mi Do.' },
      { type: 'seq', notes: [64, 65, 67, 64, 65, 67], prompt: 'Frère Jacques (suite) : Mi Fa Sol, Mi Fa Sol.' },
      { type: 'seq', notes: [60, 60, 67, 67, 69, 69, 67], prompt: 'Ah ! vous dirai-je, maman : Do Do Sol Sol La La Sol.' },
    ],
    practice: [{ title: 'Au clair de la lune — main droite', demoId: 'demo-au-clair-de-la-lune', hands: 'R', goal: 85 }, { title: 'Frère Jacques', demoId: 'demo-frere-jacques', hands: 'R', goal: 85 }],
  },
  {
    id: 'cours-14', title: 'Accords majeurs et mineurs', level: 2, minutes: 12,
    objective: 'Construire, jouer et reconnaître à l\'oreille les accords majeurs et mineurs.',
    oral: {
      intro: 'Dans cette leçon, vous allez construire vos premiers accords, et entendre la différence entre un accord majeur et un accord mineur.',
      'explain-1': 'Pour construire un accord, on part d\'une note : la fondamentale. C\'est elle qui donne son nom à l\'accord. Ensuite, on prend une touche blanche sur deux. Do, on saute Ré, Mi, on saute Fa, Sol. Regardez le clavier : voici l\'accord de Do.',
      'explain-3': 'Majeur ou mineur ? Tout se joue sur la note du milieu, la tierce. Dans l\'accord majeur, elle est quatre demi-tons au-dessus de la fondamentale. Dans l\'accord mineur, trois seulement. Écoutez la démonstration : le premier accord sonne clair, le second plus sombre.',
      practice: 'À vous de jouer ! Plaquez les trois notes ensemble, avec les doigts un, trois et cinq. Si une note manque, je vous dirai laquelle.',
    },
    explain: `<p>Un <strong>accord</strong>, ce sont plusieurs notes jouées en même temps. Le plus courant en compte trois : on l'appelle <strong>accord parfait</strong>.</p>
      <p>Pour le construire, on part d'une note, la <strong>fondamentale</strong> : c'est elle qui donne son nom à l'accord. Puis on prend une touche blanche sur deux : Do, (on saute Ré), Mi, (on saute Fa), Sol. Do-Mi-Sol est l'accord de Do.</p>
      <p>Les deux autres notes ont un nom selon leur écart avec la fondamentale : Mi est la <strong>tierce</strong> (Do, Ré, Mi : trois notes) et Sol la <strong>quinte</strong> (Do, Ré, Mi, Fa, Sol : cinq notes).</p>
      <p><strong>Majeur</strong> ou <strong>mineur</strong> ? Tout se joue sur la tierce. En comptant les demi-tons (les touches voisines, noires comprises) : accord majeur = fondamentale, puis 4 demi-tons, puis 3 demi-tons (Do-Mi-Sol, son clair). Accord mineur = 3 demi-tons, puis 4 (Do-Mi♭-Sol, son plus sombre).</p>
      <p>Seule la tierce bouge, d'un seul demi-ton : passez de Mi à Mi♭ et écoutez la couleur changer. Doigté de la main droite : 1-3-5 (pouce, majeur, auriculaire).</p>`,
    demo: [{ label: 'Do majeur puis Do mineur', notes: [[60, 0, 2], [64, 0, 2], [67, 0, 2], [60, 2.5, 2], [63, 2.5, 2], [67, 2.5, 2]], bpm: 70 }, { label: 'La tierce seule : Mi puis Mi♭', notes: [[64, 0, 1.5], [63, 2, 1.5]], bpm: 70 }],
    range: [48, 79],
    pass: 0.75,
    steps: (r) => {
      const out = [
        { type: 'chord', notes: [60, 64, 67], prompt: 'Jouez Do majeur : Do – Mi – Sol (doigts 1 3 5).' },
        { type: 'chord', notes: [57, 60, 64], prompt: 'Jouez La mineur : La – Do – Mi.' },
        { type: 'chord', notes: [65, 69, 72], prompt: 'Jouez Fa majeur : Fa – La – Do.' },
        { type: 'chord', notes: [67, 71, 74], prompt: 'Jouez Sol majeur : Sol – Si – Ré.' },
        { type: 'chord', notes: [62, 65, 69], prompt: 'Jouez Ré mineur : Ré – Fa – La.' },
      ];
      for (let i = 0; i < 3; i++) {
        const root = 57 + Math.floor(r() * 10);
        const minor = r() > 0.5;
        out.push(quiz('Écoutez l\'accord : majeur ou mineur ?', ['Majeur', 'Mineur'], minor ? 'Mineur' : 'Majeur', minor ? 'Mineur : tierce de 3 demi-tons, couleur plus sombre.' : 'Majeur : tierce de 4 demi-tons, couleur lumineuse.', { listen: [root, root + (minor ? 3 : 4), root + 7] }));
      }
      return out;
    },
    practice: [{ title: 'Cadence en Do majeur', spec: { type: 'chords', key: 0, hands: 'R', bpm: 60 }, goal: 85 }, { title: 'Cadence en La mineur', spec: { type: 'chords', key: 9, minor: true, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'cours-15', title: 'Renversements', level: 3, minutes: 10,
    objective: 'Jouer un accord dans ses trois positions pour passer d\'un accord à l\'autre sans sauter.',
    explain: `<p>Les trois notes d'un accord peuvent être empilées dans un autre ordre : on parle de <strong>renversement</strong>. Les notes restent les mêmes ; l'accord garde son nom.</p>
      <p>Pour renverser, prenez la note la plus grave et jouez-la une octave plus haut. Do-Mi-Sol (état fondamental : la fondamentale Do en bas) devient Mi-Sol-Do (1er renversement : la tierce Mi en bas), puis Sol-Do-Mi (2e renversement : la quinte Sol en bas).</p>
      <p>À quoi ça sert ? À passer d'un accord à l'autre en bougeant à peine la main. Exemple : de Do-Mi-Sol à Fa, au lieu de sauter jusqu'à Fa-La-Do, jouez Do-Fa-La : le Do ne bouge pas, deux doigts avancent d'une touche.</p>`,
    demo: [{ label: 'Do majeur et ses renversements', notes: [[60, 0, 1.5], [64, 0, 1.5], [67, 0, 1.5], [64, 2, 1.5], [67, 2, 1.5], [72, 2, 1.5], [67, 4, 1.5], [72, 4, 1.5], [76, 4, 1.5]], bpm: 70 }, { label: 'Do puis Fa en bougeant peu la main (Do-Fa-La)', notes: [[60, 0, 1.5], [64, 0, 1.5], [67, 0, 1.5], [60, 2, 1.5], [65, 2, 1.5], [69, 2, 1.5]], bpm: 70 }],
    range: [55, 79],
    pass: 0.75,
    steps: () => [
      { type: 'chord', notes: [60, 64, 67], prompt: 'Do majeur, état fondamental : Do – Mi – Sol.' },
      { type: 'chord', notes: [64, 67, 72], prompt: '1er renversement : Mi – Sol – Do.' },
      { type: 'chord', notes: [67, 72, 76], prompt: '2e renversement : Sol – Do – Mi.' },
      quiz('Sol – Do – Mi est…', ['Do majeur, 2e renversement', 'Sol majeur', 'Do majeur, 1er renversement', 'Mi mineur'], 'Do majeur, 2e renversement', 'Les notes Do, Mi, Sol forment Do majeur ; la quinte (Sol) est en bas : 2e renversement.'),
      quiz('La – Do – Fa est…', ['Fa majeur, 2e renversement', 'La mineur', 'Fa majeur, 1er renversement', 'Ré mineur'], 'Fa majeur, 1er renversement', 'Fa–La–Do = Fa majeur ; la tierce (La) est en bas : 1er renversement.'),
      { type: 'chord', notes: [65, 69, 72], prompt: 'Fa majeur, état fondamental : Fa – La – Do.' },
      { type: 'chord', notes: [64, 67, 71], prompt: 'Enchaînez : Mi – Sol – Si (Mi mineur).' },
    ],
    practice: [{ title: 'Renversements de Do majeur', spec: { type: 'inversions', key: 0, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'cours-16', title: 'Gammes et arpèges', level: 3, minutes: 15,
    objective: 'Comprendre la construction de la gamme majeure et le passage du pouce.',
    explain: `<p>Une <strong>gamme majeure</strong> suit toujours le même schéma d'intervalles : <strong>ton, ton, demi-ton, ton, ton, ton, demi-ton</strong>. En partant de Do, toutes les notes sont blanches. En partant de Sol, il faut un Fa♯ pour respecter le schéma.</p>
      <p>Pour jouer 8 notes avec 5 doigts, le <strong>pouce passe sous la main</strong> (main droite en montant : 1-2-3, pouce sous le 3, puis 1-2-3-4-5). Un <strong>arpège</strong> égrène les notes d'un accord (Do–Mi–Sol–Do).</p>
      <p>La page « Gammes » détaille les 12 tonalités majeures et mineures, avec doigtés, démonstration et suivi.</p>`,
    demo: [{ label: 'Gamme de Do majeur', notes: [60, 62, 64, 65, 67, 69, 71, 72].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [55, 84],
    fingers: { 60: '1', 62: '2', 64: '3', 65: '1', 67: '2', 69: '3', 71: '4', 72: '5' },
    pass: 0.75,
    steps: () => [
      { type: 'seq', notes: [60, 62, 64, 65, 67, 69, 71, 72], prompt: 'Gamme de Do majeur, main droite : 1 2 3, pouce sous, 1 2 3 4 5.' },
      { type: 'seq', notes: [67, 69, 71, 72, 74, 76, 78, 79], prompt: 'Gamme de Sol majeur : n\'oubliez pas le Fa♯ !' },
      quiz('Quel est le schéma de la gamme majeure ?', ['T T ½ T T T ½', 'T ½ T T ½ T T', 'T T T ½ T T ½', '½ T T T ½ T T'], 'T T ½ T T T ½', 'Ton, ton, demi-ton, ton, ton, ton, demi-ton.'),
      quiz('Quelle altération contient la gamme de Ré majeur ?', ['Fa♯ et Do♯', 'Si♭', 'Fa♯ seulement', 'Aucune'], 'Fa♯ et Do♯', 'Ré Mi Fa♯ Sol La Si Do♯ Ré : deux dièses.'),
      { type: 'seq', notes: [60, 64, 67, 72], prompt: 'Arpège de Do majeur : Do Mi Sol Do (1 2 3 5).' },
    ],
    practice: [{ title: 'Gamme de Do majeur, deux mains', spec: { type: 'scale', key: 0, scale: 'major', hands: 'both', bpm: 60 }, goal: 85 }, { title: 'Arpège de Do majeur', spec: { type: 'arpeggio', key: 0, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'cours-17', title: 'Lecture à vue', level: 3, minutes: 12,
    objective: 'Déchiffrer une mélodie inconnue sans s\'arrêter.',
    explain: `<p>La <strong>lecture à vue</strong> consiste à jouer un morceau inconnu du premier coup. La règle d'or : <strong>ne jamais s'arrêter</strong>, quitte à laisser passer une note.</p>
      <ul><li>Avant de jouer : repérez la tonalité, la position de la main, les notes les plus graves et les plus aiguës.</li>
      <li>Lisez par <strong>intervalles</strong> (la note suivante monte-t-elle ou descend-elle, d'un pas ou d'un saut ?) plutôt que note par note.</li>
      <li>Gardez les yeux sur les notes à venir, pas sur vos mains.</li></ul>`,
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
        out.push({ type: 'seq', notes, prompt: `Déchiffrez : ${notes.map((x) => nm(x)).join(' – ')}` });
      }
      out.push(quiz('En lecture à vue, si vous faites une erreur…', ['vous continuez sans vous arrêter', 'vous recommencez du début', 'vous corrigez la note'], 'vous continuez sans vous arrêter', 'La continuité prime : le rythme et la ligne générale comptent plus qu\'une note isolée.'));
      return out;
    },
    practice: [{ title: 'Déchiffrage : mélodie conjointe', spec: { type: 'sight', engine: 2,key: 0, hands: 'R', level: 1, bpm: 60, seed: 171 }, goal: 80, mode: 'play' }, { title: 'Déchiffrage en Sol majeur', spec: { type: 'sight', engine: 2,key: 7, hands: 'R', level: 2, bpm: 60, seed: 172 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'cours-18', title: 'Morceaux progressifs', level: 3, minutes: 20,
    objective: 'Apprendre un morceau complet avec une méthode efficace.',
    explain: `<p>Méthode recommandée pour chaque morceau :</p>
      <ol><li><strong>Écoutez</strong> le morceau (mode Écoute).</li><li>Travaillez chaque <strong>main seule</strong>, en mode Attente.</li>
      <li>Découpez-le en <strong>passages</strong> de 2 à 4 mesures ; bouclez les passages difficiles au ralenti (boucle intelligente, touche B).</li>
      <li>Assemblez les deux mains <strong>lentement</strong> (50–70 %), puis augmentez progressivement (tempo adaptatif).</li>
      <li>Jouez le morceau entier en mode Jeu et enregistrez-vous pour vous réécouter.</li></ol>`,
    demo: [],
    range: [48, 84],
    pass: 0.7,
    steps: () => [
      quiz('Par quoi commencer l\'apprentissage d\'un nouveau morceau ?', ['L\'écouter, puis chaque main seule', 'Le jouer directement à deux mains à vitesse réelle', 'Apprendre la fin d\'abord'], 'L\'écouter, puis chaque main seule', 'Écouter donne le modèle ; séparer les mains réduit la difficulté.'),
      quiz('Un passage résiste après plusieurs essais. Que faire ?', ['Le boucler au ralenti puis accélérer', 'Rejouer tout le morceau', 'L\'ignorer'], 'Le boucler au ralenti puis accélérer', 'Isoler et ralentir est la méthode la plus efficace.'),
      quiz('À quelle vitesse assembler les deux mains la première fois ?', ['Lentement, vers 50 à 70 % du tempo', 'Au tempo final', 'Plus vite que le tempo final', 'Peu importe'], 'Lentement, vers 50 à 70 % du tempo', 'Lentement, puis le tempo adaptatif augmente la vitesse quand c\'est juste.'),
      // la méthode appliquée à un vrai passage : Ode à la joie (Beethoven), 1re phrase, main droite seule
      { type: 'seq', notes: [64, 64, 65, 67, 67, 65, 64, 62], prompt: 'Passage 1 isolé (main droite seule) : Mi Mi Fa Sol Sol Fa Mi Ré — le début de l\'Ode à la joie.' },
      { type: 'seq', notes: [60, 60, 62, 64, 64, 62, 62], prompt: 'Passage 2 : Do Do Ré Mi Mi Ré Ré — la fin de la phrase.' },
      { type: 'seq', notes: [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62], prompt: 'Assemblez les deux passages : la phrase entière, d\'un seul trait.' },
      quiz('Quand jouer le morceau entier en mode Jeu ?', ['Quand chaque passage est juste au ralenti', 'Dès le premier jour', 'Jamais', 'Seulement après l\'avoir appris par cœur'], 'Quand chaque passage est juste au ralenti', 'Puis enregistrez-vous et réécoutez.'),
    ],
    practice: [
      { title: 'Ah ! vous dirai-je, maman', demoId: 'demo-ah-vous-dirai-je', hands: 'both', goal: 85 },
      { title: 'Ode à la joie', demoId: 'demo-ode-a-la-joie', hands: 'both', goal: 85 },
      { title: 'Lettre à Élise (début)', demoId: 'demo-lettre-a-elise', hands: 'R', goal: 80 },
      { title: 'Prélude en Do majeur (Bach)', demoId: 'demo-prelude-en-do', hands: 'both', goal: 80 },
    ],
  },
  {
    id: 'cours-19', title: 'Rythme et régularité', level: 3, minutes: 12,
    objective: 'Jouer des rythmes variés avec une pulsation stable.',
    explain: `<p>Un rythme juste repose sur une <strong>pulsation intérieure stable</strong>. Comptez à voix haute : « 1 et 2 et 3 et 4 et » ; les croches tombent sur les chiffres et sur les « et ».</p>
      <p>Une note <strong>pointée</strong> est suivie d'une note courte : « long-court ». Une <strong>syncope</strong> déplace l'accent hors du temps. Travaillez toujours avec le métronome, d'abord lentement.</p>`,
    demo: [{ label: 'Noire pointée – croche', notes: [[60, 0, 1.5], [62, 1.5, 0.5], [64, 2, 1.5], [65, 3.5, 0.5], [67, 4, 2]], bpm: 80 }],
    range: [48, 84],
    pass: 0.7,
    steps: () => [
      { type: 'rhythm', prompt: 'Croches : 1 et 2 et (noire, croche, croche, noire, noire) à 70 bpm.', pattern: [1, 0.5, 0.5, 1, 1], bpm: 70, barBeats: 4 },
      { type: 'rhythm', prompt: 'Noire pointée – croche, deux fois (70 bpm).', pattern: [1.5, 0.5, 1.5, 0.5], bpm: 70, barBeats: 4 },
      { type: 'rhythm', prompt: 'Avec silences : noire, demi-soupir, croche, blanche (70 bpm).', pattern: [1, -0.5, 0.5, 2], bpm: 70, barBeats: 4 },
      { type: 'rhythm', prompt: 'Syncope : croche, noire, croche, blanche (66 bpm).', pattern: [0.5, 1, 0.5, 2], bpm: 66, barBeats: 4 },
      // autonomie : un rythme lu seulement sur la portée, puis un rythme reproduit d'oreille (rien d'écrit)
      { type: 'rhythm', prompt: 'Lisez ce rythme sur la portée et tapez-le (deux mesures).', pattern: [1, 0.5, 0.5, 1.5, 0.5, 0.5, 1, 0.5, 2], bpm: 66, barBeats: 4, notationOnly: true },
      { type: 'rhythm', prompt: 'Écoutez le modèle, puis reproduisez-le.', pattern: [1.5, 0.5, 1, 1, 0.5, 0.5, 0.5, 0.5, 2], bpm: 66, byEar: true },
    ],
    practice: [{ title: 'Rythme : les croches', spec: { type: 'rhythm', key: 0, hands: 'R', level: 2, bpm: 72, seed: 191 }, goal: 80, mode: 'play', metronome: true }, { title: 'Pointées et syncopes', spec: { type: 'rhythm', key: 0, hands: 'R', level: 3, bpm: 66, seed: 192 }, goal: 75, mode: 'play', metronome: true }],
  },
  {
    id: 'cours-20', title: 'Autonomie et interprétation', level: 4, minutes: 15,
    objective: 'Donner vie à la musique : nuances, phrasé, pédale, et organiser son travail seul.',
    explain: `<p>Jouer juste ne suffit pas : il faut <strong>interpréter</strong>.</p>
      <ul><li><strong>Nuances</strong> : <em>p</em> (piano, doux), <em>mf</em> (mezzo-forte), <em>f</em> (forte, fort) ; <em>crescendo</em> (de plus en plus fort), <em>decrescendo</em>. Au piano, la nuance dépend de la vitesse d'enfoncement de la touche (vélocité).</li>
      <li><strong>Phrasé</strong> : <em>legato</em> (lié) ou <em>staccato</em> (détaché).</li>
      <li><strong>Pédale de sustain</strong> (droite) : elle prolonge le son ; changez-la à chaque changement d'harmonie.</li></ul>
      <p>Pour progresser seul : fixez un objectif par séance, enregistrez-vous, réécoutez, et suivez les conseils du coach dans le bilan.</p>`,
    demo: [{ label: 'Doux puis fort', notes: [[60, 0, 1, 35], [64, 1, 1, 45], [67, 2, 1, 60], [72, 3, 2, 110]], bpm: 80 }],
    range: [48, 84],
    pass: 0.7,
    steps: () => [
      { type: 'velocity', prompt: 'Jouez Do central DOUCEMENT (piano).', pitch: 60, max: 55 },
      { type: 'velocity', prompt: 'Jouez Do central FORT (forte).', pitch: 60, min: 90 },
      quiz('Que signifie « p » sur une partition ?', ['Doux', 'Pédale', 'Pause', 'Presque'], 'Doux', 'p = piano = doux ; f = forte = fort.'),
      quiz('Legato signifie…', ['lié', 'détaché', 'rapide', 'lent'], 'lié', 'Legato : les notes s\'enchaînent sans coupure ; staccato : détachées.'),
      quiz('Quand changer la pédale de sustain ?', ['À chaque changement d\'harmonie', 'Jamais', 'À chaque note'], 'À chaque changement d\'harmonie', 'Sinon les accords successifs se mélangent.'),
    ],
    practice: [{ title: 'Morceau au choix en mode Jeu (bibliothèque)', library: true, goal: 85 }],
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
