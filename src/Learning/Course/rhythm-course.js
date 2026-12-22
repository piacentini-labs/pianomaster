// PianoMaster — Module D : rythme (13 leçons, dont l'anacrouse et les triolets depuis la 1.4)
// Les rythmes se tapent sur n'importe quelle touche (ou la barre d'espace), après un décompte, avec le métronome ;
// la précision est mesurée frappe par frappe (course.js › checkRhythm). Valeurs en temps (noire = 1) ; valeur
// négative = silence. Les rythmes sont tirés de banques vérifiées (chaque mesure fait exactement le bon nombre de
// temps : contrôlé par les tests), ce qui fournit des variantes pour chaque leçon.

import { quiz, shuffle, pick, choicesWith } from './course.js';

const tap = (pattern, bpm, prompt, extra = {}) => ({ type: 'rhythm', pattern, bpm, prompt, ...extra });
const T = 1 / 3; // croche de triolet
const beatsText = (b) => ({ 0.25: '¼ de temps', 0.5: '½ temps', 0.75: '¾ de temps', 1: '1 temps', 1.5: '1 temps ½', 2: '2 temps', 3: '3 temps', 4: '4 temps' }[b] || `${b} temps`);

/** Banques de mesures (4 temps sauf indication), par notion. */
export const RHYTHM_BANKS = {
  long: [[4], [2, 2], [2, 1, 1], [1, 1, 2], [1, 2, 1], [3, 1], [1, 3], [1, 1, 1, 1]],
  eighths: [[0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [1, 1, 0.5, 0.5, 1], [0.5, 0.5, 0.5, 0.5, 2], [1, 0.5, 0.5, 0.5, 0.5, 1], [0.5, 0.5, 1, 0.5, 0.5, 1]],
  sixteenths: [[0.25, 0.25, 0.25, 0.25, 1, 2], [1, 0.25, 0.25, 0.25, 0.25, 2], [0.25, 0.25, 0.5, 1, 2], [0.5, 0.25, 0.25, 1, 2], [0.25, 0.25, 0.25, 0.25, 0.5, 0.5, 2]],
  rests: [[1, -1, 1, 1], [1, 1, -1, 1], [2, -1, 1], [-1, 1, 1, 1], [1, -1, 2], [1, 1, 1, -1]],
  dotted: [[1.5, 0.5, 2], [1.5, 0.5, 1, 1], [3, 1], [1, 1.5, 0.5, 1], [1.5, 0.5, 1.5, 0.5]],
  syncope: [[0.5, 1, 0.5, 2], [1, 0.5, 1, 0.5, 1], [0.5, 1, 1, 1, 0.5], [0.5, 1, 0.5, 1, 1]],
  offbeat: [[-0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5], [1, -0.5, 0.5, 1, -0.5, 0.5], [-0.5, 0.5, 1, -0.5, 0.5, 1]],
  // 6/8 : 6 croches par mesure = 3 temps de noire (2 temps pointés)
  sixEight: [[0.5, 0.5, 0.5, 0.5, 0.5, 0.5], [1, 0.5, 1, 0.5], [1.5, 1.5], [1, 0.5, 1.5], [0.5, 0.5, 0.5, 1.5], [1.5, 1, 0.5]],
  // mesures à 2 et 3 temps
  two: [[1, 1], [2], [0.5, 0.5, 1], [1, 0.5, 0.5]],
  three: [[1, 1, 1], [2, 1], [1, 2], [3], [0.5, 0.5, 1, 1]],
  // triolets de croches (trois croches dans un temps) : 4 temps par mesure
  triplets: [[T, T, T, 1, 2], [1, T, T, T, 2], [T, T, T, T, T, T, 2], [1, 1, T, T, T, 1], [T, T, T, 1, T, T, T, 1]],
  // croches « ordinaires » de même dessin, pour distinguer à l'écoute deux croches et un triolet
  tripletsVs: [[0.5, 0.5, 1, 2], [1, 0.5, 0.5, 2], [0.5, 0.5, 0.5, 0.5, 2], [1, 1, 0.5, 0.5, 1]],
};
export const BANK_BEATS = { sixEight: 3, two: 2, three: 3 };

/**
 * Anacrouse (levée) : la mélodie commence avant le premier temps fort. Les silences du début complètent la première
 * mesure (ils ne sont pas écrits : `anacrusis`) ; chaque motif fait trois mesures complètes. [mesure, motif]
 */
export const PICKUPS = [
  [4, [-1, -1, -1, 1, 2, 1, 1, 4]],
  [4, [-1, -1, -1, 1, 1, 1, 2, 3, 1]],
  [4, [-1, -1, -0.5, 0.5, 1, 2, 2, 4]],
  [4, [-1, -1, -1, 0.5, 0.5, 1, 1, 1, 1, 4]],
  [3, [-1, -1, 1, 2, 1, 1, 1, 1, 3]],
  [3, [-1, -1, 0.5, 0.5, 2, 1, 2, 1, 3]],
];
/** Mêmes durées, mais commençant sur le premier temps (pour entendre la différence). */
const DOWNBEATS = [[1, 1, 2, 2, 1, 1, 4], [2, 1, 1, 1, 1, 2, 4], [1, 2, 1, 2, 2, 4]];

const bars = (r, bank, n) => shuffle(r, RHYTHM_BANKS[bank]).slice(0, n).flat();

// Les compétences rythmiques sont distinctes et vérifiées différemment :
// — LIRE et jouer : `tap` (rythme écrit, frappes mesurées) ; mesures complètes → barres de mesure (`barBeats`) ;
// — REPRODUIRE d'oreille : `byEar` (rien n'est écrit : on écoute le modèle, puis on tape ; frappes mesurées) ;
// — RECONNAÎTRE à l'écoute : `hearQ` (un rythme est joué, on choisit son écriture parmi trois : réponse vérifiée).
const NAMES = { 4: 'ronde', 3: 'blanche pointée', 2: 'blanche', 1.5: 'noire pointée', 1: 'noire', 0.5: 'croche', 0.25: 'double croche', '-4': 'pause', '-2': 'demi-pause', '-1': 'soupir', '-0.5': 'demi-soupir' };
/**
 * Écriture d'un rythme en toutes lettres (« noire – croche – croche – blanche »). Trois croches de triolet
 * consécutives s'écrivent « triolet de croches ».
 */
export function patternWords(p) {
  const words = [];
  for (let i = 0; i < p.length; i++) {
    if (Math.abs(p[i] - T) < 1e-9 && Math.abs((p[i + 1] ?? 0) - T) < 1e-9 && Math.abs((p[i + 2] ?? 0) - T) < 1e-9) { words.push('triolet de croches'); i += 2; continue; }
    words.push(NAMES[p[i]] || `${p[i]} temps`);
  }
  return words.join(' – ');
}
const byEar = (pattern, bpm, prompt) => tap(pattern, bpm, prompt, { byEar: true });
/** Reconnaître à l'écoute : le rythme joué est l'un des trois proposés, tous tirés de la même banque (même mesure). */
function hearQ(r, bank, bpm) {
  const [answer, ...others] = shuffle(r, RHYTHM_BANKS[bank]).slice(0, 3);
  return quiz('Écoutez ce rythme (après 4 clics) : lequel est écrit ?', [answer, ...others].map(patternWords), patternWords(answer),
    `Vous avez entendu : ${patternWords(answer)} (${rhythmOnsetsCount(answer)} frappes).`, { listenRhythm: { pattern: answer, bpm } });
}
const rhythmOnsetsCount = (p) => p.filter((d) => d > 0).length;

export const RHYTHM_COURSE = [
  {
    id: 'ry-01', title: 'Pulsation et tempo', level: 0, minutes: 6,
    objective: 'Sentir une pulsation régulière et la taper avec le métronome, à deux tempos.',
    explain: `<p>La <strong>pulsation</strong> est le battement régulier de la musique, celui sur lequel on tape du pied. Le <strong>tempo</strong> est sa vitesse, en battements par minute (<strong>bpm</strong>) : 60 bpm = un battement par seconde ; 120 bpm = deux par seconde.</p>
      <p>Taper juste, c'est taper <em>avec</em> le clic, ni avant ni après. Écoutez d'abord le décompte de quatre clics, puis tapez.</p>`,
    demo: [], range: [55, 72], pass: 0.65,
    steps: (r) => [
      quiz('À 60 bpm, combien de battements par seconde ?', ['1', '2', '½', '60'], '1', '60 battements par minute = 1 par seconde.'),
      quiz('Un tempo de 120 bpm est…', ['deux fois plus rapide que 60 bpm', 'deux fois plus lent que 60 bpm', 'identique à 60 bpm', 'sans pulsation'], 'deux fois plus rapide que 60 bpm', '120 battements par minute = 2 par seconde.'),
      tap([1, 1, 1, 1, 1, 1, 1, 1], pick(r, [60, 66]), 'Tapez huit pulsations régulières.'),
      tap([1, 1, 1, 1, 1, 1, 1, 1], pick(r, [84, 92]), 'Même chose, plus vite.'),
      quiz('Le tempo indique…', ['la vitesse de la pulsation', 'la hauteur des notes', 'le nombre de notes', 'la force du son'], 'la vitesse de la pulsation', 'Tempo = vitesse ; hauteur = grave/aigu ; nuance = force.'),
    ],
    practice: [{ title: 'Rythme : noires et blanches', spec: { type: 'rhythm', key: 0, hands: 'R', level: 0, bpm: 66, seed: 11 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'ry-02', title: 'Rondes, blanches et noires', level: 0, minutes: 7,
    objective: 'Tenir et enchaîner des valeurs de 4, 2 et 1 temps.',
    explain: `<p><strong>Ronde</strong> = 4 temps, <strong>blanche</strong> = 2 temps, <strong>noire</strong> = 1 temps. Une note longue ne se « tape » qu'une fois : on la tient en continuant de compter. Comptez à voix haute « 1, 2, 3, 4 ».</p>
      <p>Méthode : écoutez d'abord le modèle, comptez les temps à voix haute en même temps que le métronome, puis tapez. Le logiciel vérifie le <strong>moment</strong> de chaque frappe (pas sa force) : une frappe en trop pendant une note tenue est signalée.</p>`,
    demo: [{ label: 'Ronde, blanches, noires', notes: [[67, 0, 3.8], [67, 4, 1.9], [67, 6, 1.9], [67, 8, 0.9], [67, 9, 0.9], [67, 10, 0.9], [67, 11, 0.9]], bpm: 72 }],
    range: [55, 72], pass: 0.65,
    steps: (r) => {
      const out = [];
      out.push(quiz('Combien de noires dans une ronde ?', choicesWith(r, '4', ['2', '3', '4', '8']), '4', 'Ronde = 4 temps = 4 noires = 2 blanches.'));
      out.push(quiz('Une blanche vaut…', choicesWith(r, '2 temps', ['1 temps', '2 temps', '3 temps', '4 temps']), '2 temps', 'Blanche = 2 temps.'));
      out.push(hearQ(r, 'long', 72));
      for (let i = 0; i < 3; i++) out.push(tap(bars(r, 'long', 2), 72, 'Tapez ce rythme (une frappe par note, comptez les temps tenus).', { barBeats: 4 }));
      out.push(byEar(bars(r, 'long', 1), 72, 'Sans partition : écoutez le modèle, puis reproduisez ce rythme d\'une mesure.'));
      return out;
    },
    practice: [],
  },
  {
    id: 'ry-03', title: 'Les croches', level: 1, minutes: 7,
    objective: 'Partager le temps en deux croches régulières.',
    explain: `<p>Deux <strong>croches</strong> font une noire : chaque croche dure <strong>½ temps</strong>. Comptez « 1 et 2 et 3 et 4 et » : les croches tombent sur les chiffres et sur les « et ».</p>
      <p>Les deux croches doivent être <strong>égales</strong> : ni « longue-courte », ni précipitées. Écrites seules, elles ont un crochet ; par deux, elles sont reliées par une barre (ligature).</p>`,
    demo: [{ label: 'Noires puis croches', notes: [[67, 0, 0.9], [67, 1, 0.9], [67, 2, 0.45], [67, 2.5, 0.45], [67, 3, 0.45], [67, 3.5, 0.45]], bpm: 72 }],
    range: [55, 72], pass: 0.65,
    steps: (r) => [
      quiz('Combien de croches dans une blanche ?', ['4', '2', '8', '1'], '4', 'Blanche = 2 temps = 4 croches.'),
      quiz('Comment compter deux croches sur un temps ?', ['« 1 et »', '« 1, 2 »', '« 1 »', '« 1-2-3 »'], '« 1 et »', 'La première croche sur le chiffre, la seconde sur « et ».'),
      hearQ(r, 'eighths', 66),
      ...shuffle(r, RHYTHM_BANKS.eighths).slice(0, 3).map((p) => tap(p, 66, 'Tapez ce rythme avec croches.', { barBeats: 4 })),
      byEar(pick(r, RHYTHM_BANKS.eighths), 66, 'Sans partition : écoutez, puis reproduisez ce rythme avec croches.'),
    ],
    practice: [{ title: 'Rythme avec croches', spec: { type: 'rhythm', key: 0, hands: 'R', level: 2, bpm: 66, seed: 13 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'ry-04', title: 'Les doubles croches', level: 2, minutes: 8,
    objective: 'Jouer quatre doubles croches par temps, à tempo lent.',
    explain: `<p>Quatre <strong>doubles croches</strong> font une noire : chacune dure <strong>¼ de temps</strong>. Comptez « 1 i et a, 2 i et a… ». Commencez lentement : la régularité compte plus que la vitesse.</p>
      <p>Écrites, elles portent <strong>deux</strong> crochets (ou deux barres de ligature). Travaillez d'abord à tempo lent (52 ici) : quatre frappes bien égales par clic. On n'accélère qu'une fois le rythme régulier.</p>`,
    demo: [{ label: 'Une noire, puis quatre doubles croches', notes: [[67, 0, 0.9], [67, 1, 0.22], [67, 1.25, 0.22], [67, 1.5, 0.22], [67, 1.75, 0.22], [67, 2, 1.9]], bpm: 52 }],
    range: [55, 72], pass: 0.6,
    steps: (r) => [
      quiz('Combien de doubles croches dans une noire ?', ['4', '2', '8', '3'], '4', 'Noire = 2 croches = 4 doubles croches.'),
      quiz('Une double croche dure…', choicesWith(r, '¼ de temps', ['¼ de temps', '½ temps', '1 temps', '2 temps']), '¼ de temps', 'Double croche = moitié d\'une croche.'),
      ...shuffle(r, RHYTHM_BANKS.sixteenths).slice(0, 3).map((p) => tap(p, 52, 'Tapez ce rythme (tempo lent).', { barBeats: 4 })),
      hearQ(r, 'sixteenths', 52),
    ],
    practice: [{ title: 'Rythme avec croches', spec: { type: 'rhythm', key: 0, hands: 'R', level: 2, bpm: 56, seed: 14 }, goal: 75, mode: 'play' }],
  },
  {
    id: 'ry-05', title: 'Compter les silences', level: 1, minutes: 7,
    objective: 'Respecter les silences en continuant de compter.',
    explain: `<p>Un silence se compte comme une note : <strong>soupir</strong> = 1 temps, <strong>demi-pause</strong> = 2 temps, <strong>pause</strong> = 4 temps (ou une mesure entière), <strong>demi-soupir</strong> = ½ temps. Pendant le silence, on ne tape pas mais la pulsation continue.</p>
      <p>Astuce : dites le temps du silence à voix basse (« chut ») ou levez légèrement la main : la note suivante arrive alors à l'heure. Une frappe pendant un silence compte comme une frappe en trop.</p>`,
    demo: [{ label: 'Noire, soupir, noire, noire', notes: [[67, 0, 0.9], [67, 2, 0.9], [67, 3, 0.9]], bpm: 72 }],
    range: [55, 72], pass: 0.65,
    steps: (r) => [
      quiz('Le soupir correspond à…', choicesWith(r, 'une noire', ['une noire', 'une blanche', 'une ronde', 'une croche']), 'une noire', 'Soupir = 1 temps de silence.'),
      quiz('Pendant un silence, la pulsation…', ['continue', 's\'arrête', 'ralentit', 'accélère'], 'continue', 'On compte les temps du silence sans jouer.'),
      hearQ(r, 'rests', 72),
      ...shuffle(r, RHYTHM_BANKS.rests).slice(0, 3).map((p) => tap(p, 72, 'Tapez ce rythme ; ne tapez pas pendant les silences.', { barBeats: 4 })),
      byEar(pick(r, RHYTHM_BANKS.rests), 72, 'Sans partition : écoutez (le silence s\'entend comme un trou), puis reproduisez.'),
    ],
    practice: [{ title: 'Rythme : noires et blanches', spec: { type: 'rhythm', key: 0, hands: 'R', level: 1, bpm: 66, seed: 15 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'ry-06', title: 'Les notes pointées', level: 2, minutes: 8,
    objective: 'Comprendre et jouer la noire pointée et la blanche pointée.',
    explain: `<p>Le <strong>point</strong> allonge une note de la moitié de sa valeur : <strong>blanche pointée</strong> = 2 + 1 = 3 temps ; <strong>noire pointée</strong> = 1 + ½ = 1 temps ½. La noire pointée est souvent suivie d'une croche : « long-court » (1 temps ½ + ½ temps).</p>
      <p>Pour placer la croche après la noire pointée, comptez les « et » : « 1 – et – 2 <strong>et</strong> » : la croche tombe sur le « et » du deuxième temps. Erreur fréquente : raccourcir la noire pointée et jouer la croche trop tôt.</p>`,
    demo: [{ label: 'Noire pointée – croche, deux fois', notes: [[67, 0, 1.4], [67, 1.5, 0.45], [67, 2, 1.4], [67, 3.5, 0.45]], bpm: 66 }],
    range: [55, 72], pass: 0.6,
    steps: (r) => {
      const v = pick(r, [['Blanche pointée', 3], ['Noire pointée', 1.5]]);
      return [
        quiz(`Combien vaut une ${v[0].toLowerCase()} ?`, choicesWith(r, beatsText(v[1]), [beatsText(1.5), beatsText(3), beatsText(2), beatsText(4)]), beatsText(v[1]), 'Le point ajoute la moitié de la valeur de la note.'),
        quiz('Le point placé après une note…', ['ajoute la moitié de sa valeur', 'double sa valeur', 'la rend plus forte', 'la raccourcit'], 'ajoute la moitié de sa valeur', 'Noire pointée = 1 + ½.'),
        ...shuffle(r, RHYTHM_BANKS.dotted).slice(0, 3).map((p) => tap(p, 66, 'Tapez ce rythme pointé.', { barBeats: 4 })),
        hearQ(r, 'dotted', 66),
        byEar(pick(r, RHYTHM_BANKS.dotted), 66, 'Sans partition : écoutez le « long-court », puis reproduisez.'),
      ];
    },
    practice: [{ title: 'Rythme : pointés et syncopes', spec: { type: 'rhythm', key: 0, hands: 'R', level: 3, bpm: 60, seed: 16 }, goal: 75, mode: 'play' }],
  },
  {
    id: 'ry-07', title: 'Les liaisons de prolongation', level: 2, minutes: 6,
    objective: 'Additionner les valeurs liées : une seule frappe pour deux notes liées.',
    explain: `<p>Une <strong>liaison de prolongation</strong> relie deux notes <strong>de même hauteur</strong> : on ne joue que la première et on la tient pendant la durée des deux. Elle sert notamment à prolonger une note au-delà de la barre de mesure.</p>
      <p>À ne pas confondre avec la <strong>liaison de phrasé</strong>, qui relie des notes <em>différentes</em> à jouer legato (module Symboles).</p>`,
    demo: [{ label: 'Blanche liée à une noire : une seule frappe, 3 temps', notes: [[67, 0, 0.9], [67, 1, 0.9], [67, 2, 2.9], [67, 5, 0.9]], bpm: 72 }],
    range: [55, 72], pass: 0.6,
    steps: (r) => {
      const [a, b] = pick(r, [[2, 1], [1, 1], [2, 2], [1, 0.5], [4, 2]]);
      const answer = beatsText(a + b);
      const wrong = [a, b, a + b + 1, a * 2 + b].map(beatsText).filter((x) => x !== answer);
      return [
        quiz(`Une note de ${beatsText(a)} liée à une note de ${beatsText(b)} (même hauteur) dure…`, choicesWith(r, answer, [answer, ...new Set(wrong)]), answer, 'Les valeurs liées s\'additionnent ; on ne rejoue pas la seconde note.'),
        quiz('Avec une liaison de prolongation, la seconde note…', ['n\'est pas rejouée', 'est rejouée plus fort', 'est rejouée plus doucement', 'est jouée une octave plus haut'], 'n\'est pas rejouée', 'On tient la première note pendant la durée totale.'),
        quiz('Une liaison relie Do et Ré : c\'est…', ['une liaison de phrasé (jouer legato)', 'une liaison de prolongation', 'un silence', 'une reprise'], 'une liaison de phrasé (jouer legato)', 'La prolongation relie deux notes de même hauteur ; entre notes différentes, c\'est une liaison de phrasé.'),
        tap([1, 1, 3, 1, 2], 72, 'Tapez : noire, noire, blanche liée à une noire (une seule frappe, tenue 3 temps), noire, blanche.'),
        tap([2, 3, 1, 2], 72, 'Tapez : blanche, blanche liée à une noire (3 temps, une seule frappe), noire, blanche.'),
      ];
    },
    practice: [],
  },
  {
    id: 'ry-08', title: 'Mesures à 2, 3 et 4 temps', level: 1, minutes: 8,
    objective: 'Lire le chiffrage d\'une mesure simple et sentir son premier temps.',
    explain: `<p>Le <strong>chiffrage</strong> au début de la portée indique la mesure : <strong>2/4</strong> = 2 noires par mesure (marche), <strong>3/4</strong> = 3 noires (valse), <strong>4/4</strong> = 4 noires (le plus courant, aussi noté C). Le <strong>premier temps</strong> de chaque mesure est un peu plus appuyé.</p>
      <p>Les <strong>barres de mesure</strong> découpent la portée en mesures de même durée. Dans les exercices, le métronome marque le premier temps par un clic plus aigu : repérez-le pour savoir où commence chaque mesure.</p>`,
    demo: [{ label: '3/4 : UN-deux-trois, deux fois', notes: [[67, 0, 0.9, 110], [67, 1, 0.9, 60], [67, 2, 0.9, 60], [67, 3, 0.9, 110], [67, 4, 0.9, 60], [67, 5, 0.9, 60]], bpm: 84 }],
    range: [55, 72], pass: 0.65,
    steps: (r) => {
      const m = pick(r, [['2/4', '2'], ['3/4', '3'], ['4/4', '4']]);
      return [
        quiz(`Combien de noires dans une mesure à ${m[0]} ?`, ['2', '3', '4', '6'], m[1], 'Le chiffre du haut donne le nombre de temps ; le 4 du bas : la noire est l\'unité.'),
        quiz('Une valse est généralement à…', ['3 temps', '2 temps', '4 temps', '6 temps'], '3 temps', 'Valse : « UN-deux-trois ».'),
        quiz('Quel temps est le plus appuyé ?', ['Le premier temps de la mesure', 'Le dernier', 'Aucun', 'Le deuxième'], 'Le premier temps de la mesure', 'Le premier temps structure la mesure.'),
        tap(bars(r, 'three', 3), 84, 'Mesure à 3 temps : tapez ces trois mesures.', { timeSignature: [3, 4] }),
        tap(bars(r, 'two', 4), 84, 'Mesure à 2 temps : tapez ces quatre mesures.', { timeSignature: [2, 4] }),
        hearQ(r, 'three', 84),
      ];
    },
    practice: [],
  },
  {
    id: 'ry-09', title: 'La mesure à 6/8', level: 3, minutes: 9,
    objective: 'Sentir une mesure composée : deux temps, chacun partagé en trois croches.',
    explain: `<p>En <strong>6/8</strong>, chaque mesure contient <strong>six croches</strong>, groupées par trois : on la bat <strong>à deux temps</strong>, chacun valant une <strong>noire pointée</strong> (« UN-deux-trois, DEUX-deux-trois »). C'est la mesure des barcarolles et de nombreuses chansons à danser.</p>
      <p>Dans cette leçon, le métronome marque les deux grands temps (chaque noire pointée) : comptez trois croches par clic.</p>`,
    // deux mesures de 6/8 : six croches (grands temps appuyés), puis noire – croche, noire – croche
    demo: [{ label: '6/8 : UN-deux-trois DEUX-deux-trois, puis noire – croche', notes: [[67, 0, 0.45, 105], [67, 0.5, 0.45, 60], [67, 1, 0.45, 60], [67, 1.5, 0.45, 105], [67, 2, 0.45, 60], [67, 2.5, 0.45, 60], [67, 3, 0.95, 105], [67, 4, 0.45, 60], [67, 4.5, 0.95, 105], [67, 5.5, 0.45, 60]], bpm: 80 }],
    range: [55, 72], pass: 0.6,
    steps: (r) => [
      quiz('En 6/8, combien de croches par mesure ?', ['6', '3', '8', '2'], '6', '6 croches, groupées par 3.'),
      quiz('En 6/8, combien de grands temps (battus) par mesure ?', ['2', '6', '3', '4'], '2', 'Deux temps, chacun valant une noire pointée (3 croches).'),
      quiz('Une noire pointée en 6/8 vaut…', ['3 croches', '2 croches', '4 croches', '6 croches'], '3 croches', 'Noire pointée = noire (2 croches) + croche.'),
      // deux mesures de 6/8 ; le clic bat la noire pointée (1,5 temps de noire)
      ...shuffle(r, RHYTHM_BANKS.sixEight).slice(0, 3).map((p, i, all) => tap([...p, ...all[(i + 1) % all.length]], 80, 'Tapez ces deux mesures à 6/8 (un clic par grand temps : trois croches par clic).', { timeSignature: [6, 8], clickEvery: 1.5 })),
    ],
    practice: [],
  },
  {
    id: 'ry-10', title: 'Syncopes et contretemps', level: 3, minutes: 9,
    objective: 'Jouer des notes qui tombent entre les temps et les tenir par-dessus le temps.',
    explain: `<p>Un <strong>contretemps</strong> est une note jouée <strong>entre</strong> deux temps (sur le « et »), le temps lui-même étant un silence. Une <strong>syncope</strong> est une note attaquée sur une partie faible et <strong>prolongée</strong> sur le temps suivant (croche – noire – croche). Ces rythmes donnent l'élan du jazz, de la pop et des musiques latines.</p>
      <p>Méthode : gardez la pulsation au pied ou en comptant « 1 et 2 et », et placez la note sur le « et ». La tentation est de déplacer la note sur le temps : le métronome vous aide à le sentir.</p>`,
    demo: [{ label: 'Syncope : croche – noire – croche', notes: [[67, 0, 0.45], [67, 0.5, 0.9], [67, 1.5, 0.45], [67, 2, 1.9]], bpm: 66 }],
    range: [55, 72], pass: 0.55,
    steps: (r) => [
      quiz('Un contretemps est une note jouée…', ['entre deux temps, sur le « et »', 'sur le premier temps', 'très fort', 'très longtemps'], 'entre deux temps, sur le « et »', 'Le temps est silencieux, la note vient juste après.'),
      quiz('Une syncope…', ['commence sur une partie faible et se prolonge sur le temps suivant', 'est un silence', 'est un accord', 'change le tempo'], 'commence sur une partie faible et se prolonge sur le temps suivant', 'Rythme typique : croche – noire – croche.'),
      ...shuffle(r, RHYTHM_BANKS.syncope).slice(0, 2).map((p) => tap(p, 66, 'Tapez cette syncope.', { barBeats: 4 })),
      ...shuffle(r, RHYTHM_BANKS.offbeat).slice(0, 1).map((p) => tap(p, 66, 'Contretemps : tapez uniquement sur les « et ».', { barBeats: 4 })),
      hearQ(r, 'syncope', 66),
    ],
    practice: [{ title: 'Rythme : pointés et syncopes', spec: { type: 'rhythm', key: 0, hands: 'R', level: 3, bpm: 60, seed: 21 }, goal: 75, mode: 'play' }],
  },
  {
    id: 'ry-11', title: 'Changer de tempo : accelerando, ritardando', level: 2, minutes: 6,
    objective: 'Connaître les indications de changement de tempo et garder un rythme stable à différentes vitesses.',
    explain: `<p><strong>Accelerando</strong> (accel.) : en accélérant ; <strong>ritardando</strong> ou <strong>rallentando</strong> (rit., rall.) : en ralentissant ; <strong>a tempo</strong> : revenir au tempo initial ; <strong>rubato</strong> : liberté expressive du tempo. Un même rythme doit rester juste quelle que soit la vitesse.</p>
      <p>Les changements indiqués par accel. et rit. sont <strong>progressifs</strong>, sur plusieurs notes. Les proportions ne changent pas : une blanche dure toujours deux noires, à 60 comme à 96. Les exercices ci-dessous jouent le même rythme à deux tempos fixes pour le vérifier.</p>`,
    demo: [{ label: 'Le même motif, lent puis rapide', notes: [[67, 0, 0.45], [67, 0.5, 0.45], [67, 1, 0.9], [67, 4, 0.28], [67, 4.3, 0.28], [67, 4.6, 0.55]], bpm: 60 }],
    range: [55, 72], pass: 0.6,
    steps: (r) => {
      const p = bars(r, 'eighths', 1).concat(bars(r, 'long', 1));
      return [
        quiz('« rit. » signifie…', ['en ralentissant', 'en accélérant', 'revenir au tempo', 'plus fort'], 'en ralentissant', 'Ritardando : ralentir progressivement.'),
        quiz('« a tempo » signifie…', ['revenir au tempo initial', 'jouer très vite', 'jouer sans tempo', 'ralentir'], 'revenir au tempo initial', 'Après un rit. ou un accel., on reprend le tempo de départ.'),
        quiz('« accel. » signifie…', ['en accélérant', 'en ralentissant', 'plus doux', 'plus fort'], 'en accélérant', 'Accelerando : accélérer progressivement.'),
        tap(p, 60, 'Ce rythme, lentement (60).', { barBeats: 4 }),
        tap(p, 96, 'Le même rythme, plus vite (96).', { barBeats: 4 }),
      ];
    },
    practice: [],
  },
  {
    id: 'ry-12', title: 'L\'anacrouse : commencer par une levée', level: 2, minutes: 7,
    objective: 'Reconnaître et jouer une mélodie qui commence avant le premier temps fort.',
    explain: `<p>Beaucoup de mélodies ne commencent pas sur le premier temps : elles démarrent par une ou deux notes d'élan, la <strong>levée</strong>, qui mènent au premier temps fort. Cette mesure incomplète du début s'appelle l'<strong>anacrouse</strong>.</p>
      <p>Sur la partition, la première mesure est plus courte : on n'écrit pas les temps qui manquent. Pour la jouer, on compte la mesure entière dans sa tête : en 4/4, avec une levée d'un temps, on compte « 1, 2, 3 » en silence et la levée tombe sur le <strong>4</strong>. Le temps fort arrive juste après la première barre de mesure. Souvent, la dernière mesure du morceau est raccourcie d'autant.</p>
      <p>Dans les exercices, le métronome donne une mesure de décompte, puis continue : comptez les temps silencieux jusqu'à la levée.</p>`,
    demo: [{ label: 'Levée sur le 4e temps, puis temps fort', notes: [[67, 3, 0.9, 70], [72, 4, 1.9, 110], [71, 6, 0.9, 70], [69, 7, 0.9, 70], [67, 8, 3.8, 100]], bpm: 80 }],
    range: [55, 72], pass: 0.6,
    steps: (r) => {
      const four = shuffle(r, PICKUPS.filter(([b]) => b === 4));
      const three = pick(r, PICKUPS.filter(([b]) => b === 3));
      const pickup = r() < 0.5;
      const heard = pickup ? four[2][1] : pick(r, DOWNBEATS);
      return [
        quiz('La mesure incomplète au début d\'un morceau s\'appelle…', ['une anacrouse (levée)', 'une syncope', 'un contretemps', 'une reprise'], 'une anacrouse (levée)', 'Anacrouse = levée : la mélodie commence avant le premier temps fort.'),
        quiz('En 4/4, une levée d\'un temps tombe sur…', ['le 4e temps', 'le 1er temps', 'le 2e temps', 'aucun temps'], 'le 4e temps', 'On compte « 1, 2, 3 » en silence ; la levée est sur 4, le temps fort vient après la barre.'),
        quiz('Après la levée, le premier temps fort se trouve…', ['juste après la première barre de mesure', 'au début de la levée', 'à la fin du morceau', 'n\'importe où'], 'juste après la première barre de mesure', 'La barre de mesure annonce toujours un premier temps.'),
        tap(four[0][1], 76, 'Lisez et tapez : comptez en silence jusqu\'à la levée (sur le 4e temps), puis continuez.', { timeSignature: [4, 4], anacrusis: true, notationOnly: true }),
        tap(four[1][1], 76, 'Une autre levée, en 4/4 : tapez à partir de la levée.', { timeSignature: [4, 4], anacrusis: true, notationOnly: true }),
        tap(three[1], 84, 'En 3/4 : comptez « 1, 2 » en silence, la levée tombe sur le 3e temps.', { timeSignature: [3, 4], anacrusis: true, notationOnly: true }),
        quiz('Écoutez (le métronome continue, clic aigu = premier temps) : la mélodie commence…', ['par une levée, avant le premier temps fort', 'sur le premier temps fort'], pickup ? 'par une levée, avant le premier temps fort' : 'sur le premier temps fort',
          pickup ? 'La première note arrive avant le clic aigu : c\'est une levée.' : 'La première note tombe avec le clic aigu : la mélodie commence sur le temps fort.', { listenRhythm: { pattern: heard, bpm: 80, withClicks: true } }),
      ];
    },
    practice: [],
  },
  {
    id: 'ry-13', title: 'Les triolets', level: 3, minutes: 8,
    objective: 'Partager un temps en trois notes égales et distinguer à l\'écoute triolet et croches.',
    explain: `<p>Un <strong>triolet</strong> fait entrer <strong>trois notes égales</strong> dans la durée de deux. Le plus courant, le triolet de croches, place trois croches dans un temps (une noire) : chacune dure <strong>⅓ de temps</strong>. On l'écrit avec un petit <strong>3</strong> au-dessus des trois croches (noté ♪³ dans PianoMaster).</p>
      <p>Pour le sentir, dites « <strong>tri-o-let</strong> » sur un temps, ou « 1-et-a », en gardant les trois syllabes égales. Le piège : jouer « longue-courte-courte » ou deux croches et un retard. Comparez avec deux croches (« 1 et ») : le triolet roule, les croches marchent.</p>`,
    demo: [{ label: 'Deux croches, puis un triolet, sur chaque temps', notes: [[67, 0, 0.45], [67, 0.5, 0.45], [67, 1, 0.3], [67, 1 + T, 0.3], [67, 1 + 2 * T, 0.3], [67, 2, 0.45], [67, 2.5, 0.45], [67, 3, 0.3], [67, 3 + T, 0.3], [67, 3 + 2 * T, 0.3]], bpm: 66 }],
    range: [55, 72], pass: 0.55,
    steps: (r) => {
      const k = Math.floor(r() * RHYTHM_BANKS.tripletsVs.length);
      const triplet = r() < 0.5;
      const pair = [RHYTHM_BANKS.triplets[k], RHYTHM_BANKS.tripletsVs[k]];
      const heard = triplet ? pair[0] : pair[1];
      return [
        quiz('Un triolet de croches, c\'est…', ['trois croches égales dans un temps', 'trois temps', 'une croche pointée', 'trois noires'], 'trois croches égales dans un temps', 'Trois notes égales dans la durée de deux croches.'),
        quiz('Chaque note d\'un triolet de croches dure…', choicesWith(r, '⅓ de temps', ['⅓ de temps', '½ temps', '¼ de temps', '1 temps']), '⅓ de temps', 'Une noire partagée en trois parts égales.'),
        quiz('Écoutez : ce rythme contient-il un triolet ou seulement des croches ?', pair.map(patternWords), patternWords(heard),
          triplet ? 'Trois notes égales roulent sur un temps : c\'est un triolet.' : 'Deux notes égales par temps : ce sont des croches, sans triolet.', { listenRhythm: { pattern: heard, bpm: 66 } }),
        ...shuffle(r, RHYTHM_BANKS.triplets).slice(0, 3).map((p) => tap(p, 60, 'Tapez ce rythme : trois frappes égales sous chaque « 3 » (triolet).', { barBeats: 4 })),
        byEar(pick(r, RHYTHM_BANKS.triplets), 60, 'Sans partition : écoutez, puis reproduisez ce rythme avec triolet.'),
      ];
    },
    practice: [],
  },
];
