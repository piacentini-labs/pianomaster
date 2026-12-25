// PianoMaster — Illustrations écrites à la main pour les étapes des premières leçons (cours guidé, slides.js)
// Une illustration explique ce que dit le paragraphe correspondant : touches repérées, noms, doigts, légende.
// Format clavier : { type: 'keyboard', low, high, marks: { hauteur: classe }, texts: { hauteur: texte },
//   names: [hauteurs nommées dans la notation choisie], octaveNames: [hauteurs nommées avec leur octave],
//   bilingual: [hauteurs nommées en solfège et en lettres], caption }.
// Classes : mark-root (violet, repère principal), mark-scale (bleu), mark-group (vert), mark-target (jaune, à jouer).
// Les clés `explain` suivent l'ordre des blocs de l'explication (lessonBlocks) ; le test « cours-guide » le vérifie.

import { i18n, tx, txc, ordinal } from '../../Core/I18n/i18n.js';

const TONE = txc('ton abrégé', 'T'); // « ton » en une ou deux lettres sur les touches (GT en allemand)
const INVERSION = { feminine: ['es', 'pt'].includes(i18n.language) }; // « inversión » est féminin
const BLACK2 = [49, 51, 61, 63, 73, 75]; // groupes de deux touches noires (Do♯, Ré♯)
const BLACK3 = [54, 56, 58, 66, 68, 70, 78, 80, 82]; // groupes de trois (Fa♯, Sol♯, La♯)
const marks = (list, cls) => Object.fromEntries(list.map((p) => [p, cls]));
const WHITES_C4 = [60, 62, 64, 65, 67, 69, 71];
const GROUPS_C4 = { type: 'keyboard', low: 60, high: 71, marks: { 60: 'mark-root', 62: 'mark-root', 64: 'mark-root', 61: 'mark-group', 63: 'mark-group', 65: 'mark-scale', 67: 'mark-scale', 69: 'mark-scale', 71: 'mark-scale', 66: 'mark-group', 68: 'mark-group', 70: 'mark-group' }, names: WHITES_C4, caption: tx('Do, Ré, Mi autour du groupe de deux noires ; Fa, Sol, La, Si autour du groupe de trois.') };

export const ILLUSTRATIONS = {
  'cours-01': {
    explain: [
      { type: 'keyboard', low: 36, high: 84, marks: { 36: 'mark-scale', 84: 'mark-root' }, texts: { 36: tx('grave'), 84: tx('aigu') }, caption: tx('À gauche, les sons graves ; vers la droite, ils deviennent aigus.') },
      { type: 'keyboard', low: 48, high: 84, marks: { ...marks(BLACK2, 'mark-group'), ...marks(BLACK3, 'mark-scale'), 60: 'mark-root' }, texts: { 60: tx('Do') }, caption: tx('Touches noires par deux (vert) et par trois (bleu). En violet : le Do central.') },
      { type: 'keyboard', low: 53, high: 67, marks: { 60: 'mark-root' }, texts: { 60: tx('Do') }, caption: tx('Asseyez-vous face au Do central, juste à gauche du groupe de deux touches noires du milieu.') },
    ],
  },
  'cours-02': {
    explain: [
      { type: 'keyboard', low: 48, high: 83, marks: { ...marks(BLACK2, 'mark-group'), ...marks(BLACK3, 'mark-scale') }, caption: tx('Le motif se répète : un groupe de deux (vert), un groupe de trois (bleu), et ainsi de suite.') },
      { type: 'keyboard', low: 52, high: 77, marks: marks([52, 53, 59, 60, 64, 65, 71, 72, 76, 77], 'mark-target'), names: [52, 53, 59, 60, 64, 65, 71, 72, 76, 77], caption: tx('Entre les groupes, deux touches blanches côte à côte : Mi–Fa et Si–Do.') },
    ],
  },
  'cours-03': {
    explain: [
      { type: 'keyboard', low: 36, high: 84, marks: marks([36, 48, 60, 72, 84], 'mark-root'), names: [36, 48, 60, 72, 84], caption: tx('Tous les Do : chacun revient 12 touches plus loin. Cet écart s\'appelle une octave.') },
      { type: 'keyboard', low: 36, high: 84, marks: { 36: 'mark-scale', 48: 'mark-scale', 60: 'mark-root', 72: 'mark-scale', 84: 'mark-scale' }, octaveNames: [36, 48, 60, 72, 84], caption: tx('Chaque Do porte un numéro d\'octave (selon la numérotation choisie dans les paramètres). En violet : le Do central.') },
    ],
  },
  'cours-04': {
    explain: [
      { type: 'keyboard', low: 60, high: 72, marks: marks(WHITES_C4, 'mark-scale'), names: [...WHITES_C4, 72], caption: tx('Sept noms qui se répètent : Do, Ré, Mi, Fa, Sol, La, Si… puis de nouveau Do.') },
      GROUPS_C4,
      { ...GROUPS_C4, caption: tx('Astuce : repérez d\'abord le groupe de noires le plus proche, puis la touche blanche autour de lui.') },
    ],
  },
  'cours-05': {
    explain: [
      { type: 'keyboard', low: 60, high: 71, marks: marks(WHITES_C4, 'mark-scale'), bilingual: WHITES_C4, caption: tx('Le même clavier, deux façons de nommer : Do = C, Ré = D, Mi = E, Fa = F, Sol = G, La = A, Si = B.') },
    ],
  },
  'cours-06': {
    explain: [
      { type: 'keyboard', low: 59, high: 64, marks: { 60: 'mark-root', 61: 'mark-target', 62: 'mark-root' }, texts: { 60: tx('Do'), 61: '♯ ♭', 62: tx('Ré') }, caption: tx('Do dièse : un demi-ton à droite de Do. Ré bémol : un demi-ton à gauche de Ré. C\'est la même touche.') },
      { type: 'keyboard', low: 60, high: 72, marks: { ...marks([61, 63, 66, 68, 70], 'mark-target'), 64: 'mark-scale', 65: 'mark-scale', 71: 'mark-scale', 72: 'mark-scale' }, texts: { 61: tx('Do♯'), 63: tx('Ré♯'), 66: tx('Fa♯'), 68: tx('Sol♯'), 70: tx('La♯') }, caption: tx('Chaque touche noire a deux noms (Do♯ = Ré♭…). Mi♯ = Fa et Si♯ = Do : là, pas de touche noire entre les deux.') },
    ],
  },
  'cours-07': {
    explain: [
      { type: 'keyboard', low: 57, high: 72, marks: marks([60, 62, 64, 65, 67], 'mark-scale'), texts: { 60: '1', 62: '2', 64: '3', 65: '4', 67: '5' }, caption: tx('Position de Do, main droite : pouce (1) sur Do, puis un doigt par touche jusqu\'à Sol (5).') },
    ],
  },
  // ——— Leçons 8 à 16 (mission « école de piano » : rythme sur la portée, doigts, accords, renversements, gammes) ———
  'cours-08': {
    explain: [
      { type: 'staff', clef: 'treble', notes: [{ pitch: 67, dur: 'w', label: '4' }, { bar: true }, { pitch: 67, dur: 'h', label: '2' }, { pitch: 67, dur: 'h', label: '2' }, { bar: true }, { pitch: 67, dur: 'q', label: '1' }, { pitch: 67, dur: 'q', label: '1' }, { pitch: 67, dur: 'e', label: '½' }, { pitch: 67, dur: 'e', label: '½' }, { pitch: 67, dur: 'q', label: '1' }, { bar: true }], caption: tx('Ronde (4 temps), blanches (2), noires (1), croches (½) : chaque mesure fait 4 temps.') },
      { type: 'staff', clef: 'treble', notes: [{ pitch: 67, dur: 'hd', label: '3' }, { pitch: 67, dur: 'q', label: '1' }, { bar: true }, { pitch: 64, dur: 'q', label: '1' }, { rest: true, dur: 'q', label: tx('chut') }, { pitch: 64, dur: 'q', label: '1' }, { rest: true, dur: 'q', label: tx('chut') }, { bar: true }], caption: tx('Blanche pointée = 3 temps. Le soupir (silence d\'un temps) se compte comme une noire.') },
    ],
  },
  'cours-09': {
    explain: [
      { type: 'staff', clef: 'treble', time: [3, 4], notes: [{ pitch: 67, dur: 'q', label: '1' }, { pitch: 64, dur: 'q', label: '2' }, { pitch: 64, dur: 'q', label: '3' }, { bar: true }, { pitch: 65, dur: 'q', label: '1' }, { pitch: 62, dur: 'q', label: '2' }, { pitch: 62, dur: 'q', label: '3' }, { bar: true }], caption: tx('Mesure à 3 temps (chiffrage 3/4) : on compte 1-2-3, le 1 est le temps fort.') },
    ],
  },
  'cours-10': {
    explain: [
      { type: 'keyboard', low: 57, high: 69, marks: marks([60, 62, 64, 65, 67], 'mark-scale'), texts: { 60: '1', 62: '2', 64: '3', 65: '4', 67: '5' }, caption: tx('1 = pouce, 2 = index, 3 = majeur, 4 = annulaire, 5 = auriculaire.') },
      { type: 'keyboard', low: 57, high: 69, marks: { 60: 'mark-root', 62: 'mark-scale', 64: 'mark-scale', 65: 'mark-scale', 67: 'mark-scale' }, names: [60, 62, 64, 65, 67], caption: tx('Position de Do : un doigt au-dessus de chaque touche, de Do (pouce) à Sol (auriculaire).') },
    ],
  },
  'cours-11': {
    explain: [
      { type: 'keyboard', low: 45, high: 62, marks: { 48: 'mark-root', 50: 'mark-scale', 52: 'mark-scale', 53: 'mark-scale', 55: 'mark-scale', 60: 'mark-dim' }, texts: { 48: '5', 50: '4', 52: '3', 53: '2', 55: '1', 60: tx('Do') }, caption: tx('Main gauche : auriculaire (5) sur le Do une octave sous le Do central, pouce (1) sur Sol.') },
    ],
  },
  'cours-12': {
    explain: [
      { type: 'keyboard', low: 45, high: 69, marks: { 48: 'mark-group', 60: 'mark-root' }, texts: { 48: '5', 60: '1' }, caption: tx('Ensemble : main gauche doigt 5 sur Do grave, main droite doigt 1 sur Do central, au même instant.') },
    ],
  },
  'cours-13': {
    explain: [
      { type: 'keyboard', low: 57, high: 69, marks: marks([60, 62, 64], 'mark-scale'), names: [60, 62, 64], caption: tx('« Au clair de la lune » n\'utilise au début que trois touches : Do, Ré, Mi.') },
      { type: 'staff', clef: 'treble', notes: [{ pitch: 60, dur: 'q' }, { pitch: 60, dur: 'q' }, { pitch: 60, dur: 'q' }, { pitch: 62, dur: 'q' }, { bar: true }, { pitch: 64, dur: 'h' }, { pitch: 62, dur: 'h' }, { bar: true }], caption: tx('Début de la première phrase : trois Do répétés, puis la mélodie monte (Ré, Mi) et redescend.') },
      undefined,
      { type: 'keyboard', low: 57, high: 69, marks: marks([60, 62, 64, 65, 67], 'mark-scale'), texts: { 60: '1', 62: '2', 64: '3', 65: '4', 67: '5' }, caption: tx('Position de Do : la main reste en place pendant toute la mélodie.') },
    ],
  },
  'cours-14': {
    explain: [
      { type: 'keyboard', low: 57, high: 72, marks: { 60: 'mark-root', 64: 'mark-scale', 67: 'mark-scale' }, names: [60, 64, 67], caption: tx('Trois notes jouées ensemble : un accord.') },
      { type: 'keyboard', low: 57, high: 72, marks: { 60: 'mark-root', 62: 'mark-dim', 64: 'mark-scale', 65: 'mark-dim', 67: 'mark-scale' }, names: [60, 62, 64, 65, 67], caption: tx('Une touche blanche sur deux : Do, (Ré), Mi, (Fa), Sol.') },
      { type: 'keyboard', low: 57, high: 72, marks: { 60: 'mark-root', 64: 'mark-scale', 67: 'mark-scale' }, texts: { 60: tx('fond.'), 64: tx('tierce'), 67: tx('quinte') }, caption: tx('En violet, la fondamentale (Do) ; Mi est la tierce, Sol la quinte.') },
      { type: 'keyboard', low: 57, high: 72, marks: { 60: 'mark-root', 63: 'mark-target', 64: 'mark-scale', 67: 'mark-scale' }, texts: { 60: tx('Do'), 63: tx('Mi♭'), 64: tx('Mi'), 67: tx('Sol') }, caption: tx('Do-Mi-Sol (majeur) ou Do-Mi♭-Sol (mineur) : seule la tierce change.') },
      { type: 'keyboard', low: 57, high: 72, marks: { 60: 'mark-root', 64: 'mark-scale', 67: 'mark-scale' }, texts: { 60: '1', 64: '3', 67: '5' }, caption: tx('Main droite : pouce (1), majeur (3), auriculaire (5).') },
    ],
  },
  'cours-15': {
    explain: [
      { type: 'keyboard', low: 59, high: 74, marks: { 64: 'mark-scale', 67: 'mark-scale', 72: 'mark-root' }, names: [64, 67, 72], caption: tx('Mi-Sol-Do : les mêmes notes que Do-Mi-Sol, dans un autre ordre.') },
      { type: 'staff', clef: 'treble', notes: [{ pitches: [60, 64, 67], dur: 'w', label: tx('fond.') }, { pitches: [64, 67, 72], dur: 'w', label: ordinal(1, INVERSION) }, { pitches: [67, 72, 76], dur: 'w', label: ordinal(2, INVERSION) }], caption: tx('État fondamental, 1er renversement, 2e renversement : la note du bas change à chaque fois.') },
      { type: 'keyboard', low: 57, high: 72, marks: { 60: 'mark-root', 64: 'mark-dim', 67: 'mark-dim', 65: 'mark-target', 69: 'mark-target' }, texts: { 60: tx('Do'), 64: tx('Mi'), 65: tx('Fa'), 67: tx('Sol'), 69: tx('La') }, caption: tx('De Do-Mi-Sol à Do-Fa-La : Do reste, Mi monte à Fa, Sol monte à La.') },
    ],
  },
  'cours-16': {
    explain: [
      { type: 'keyboard', low: 60, high: 72, marks: { 60: 'mark-root', 62: 'mark-scale', 64: 'mark-target', 65: 'mark-target', 67: 'mark-scale', 69: 'mark-scale', 71: 'mark-target', 72: 'mark-target' }, names: [60, 62, 64, 65, 67, 69, 71, 72], caption: tx('Gamme de Do majeur ; en jaune, les deux paires à un demi-ton (Mi-Fa et Si-Do) ; tous les autres écarts sont des tons.') },
      { type: 'keyboard', low: 60, high: 72, marks: { 60: 'mark-scale', 62: 'mark-scale', 64: 'mark-scale', 65: 'mark-target', 67: 'mark-scale', 69: 'mark-scale', 71: 'mark-scale', 72: 'mark-scale' }, texts: { 60: '1', 62: '2', 64: '3', 65: '1', 67: '2', 69: '3', 71: '4', 72: '5' }, caption: tx('Main droite : 1-2-3, puis le pouce passe sous la main pour jouer Fa (en jaune), puis 2-3-4-5.') },
    ],
  },
  // ——— Solfège, rythme, gammes, accords (premier paragraphe de chaque leçon) ———
  'cle-01': { explain: [{ type: 'staff', clef: 'none', lineNumbers: true, notes: [{ pitch: 64, dur: 'w', label: tx('ligne 1') }, { pitch: 65, dur: 'w', label: tx('interligne') }, { pitch: 67, dur: 'w', label: tx('ligne 2') }], caption: tx('Les lignes se comptent de bas en haut (1 à 5) ; entre deux lignes, un interligne.') }] },
  'solf-01': { explain: [{ type: 'staff', clef: 'treble', notes: [{ pitch: 60, dur: 'q', label: tx('Do') }, { pitch: 62, dur: 'q', label: tx('Ré') }, { pitch: 64, dur: 'q', label: tx('Mi') }, { pitch: 65, dur: 'q', label: tx('Fa') }, { pitch: 67, dur: 'q', label: tx('Sol') }, { pitch: 69, dur: 'q', label: tx('La') }, { pitch: 71, dur: 'q', label: tx('Si') }, { pitch: 72, dur: 'q', label: tx('Do') }], caption: tx('Plus la note est haute sur la portée, plus elle est aiguë : la gamme de Do monte en escalier.') }] },
  'solf-02': { explain: [{ type: 'staff', clef: 'bass', notes: [{ pitch: 53, dur: 'w', label: tx('Fa') }, { pitch: 48, dur: 'w', label: tx('Do') }, { pitch: 60, dur: 'w', label: tx('Do central') }], caption: tx('Clé de fa : ses deux points encadrent la 4e ligne, celle du Fa.') }] },
  'solf-03': { explain: [{ type: 'staff', clef: 'treble', notes: [{ pitch: 60, dur: 'w', label: tx('Do') }, { pitch: 81, dur: 'w', label: tx('La') }], caption: tx('Lignes supplémentaires : Do central sous la portée, La aigu au-dessus.') }] },
  'ry-02': { explain: [{ type: 'staff', clef: 'treble', time: [4, 4], notes: [{ pitch: 71, dur: 'w', label: '1-2-3-4' }, { bar: true }, { pitch: 71, dur: 'h', label: '1-2' }, { pitch: 71, dur: 'h', label: '3-4' }, { bar: true }, { pitch: 71, dur: 'q', label: '1' }, { pitch: 71, dur: 'q', label: '2' }, { pitch: 71, dur: 'q', label: '3' }, { pitch: 71, dur: 'q', label: '4' }, { bar: true }], caption: tx('Une ronde, deux blanches, quatre noires : chaque mesure dure 4 temps.') }] },
  'ry-03': { explain: [{ type: 'staff', clef: 'treble', time: [4, 4], notes: [{ pitch: 71, dur: 'q', label: '1' }, { pitch: 71, dur: 'e', label: '2' }, { pitch: 71, dur: 'e', label: tx('et') }, { pitch: 71, dur: 'q', label: '3' }, { pitch: 71, dur: 'e', label: '4' }, { pitch: 71, dur: 'e', label: tx('et') }, { bar: true }], caption: tx('Deux croches = une noire : on compte « 2 et », « 4 et ».') }] },
  'ry-05': { explain: [{ type: 'staff', clef: 'treble', time: [4, 4], notes: [{ pitch: 71, dur: 'q', label: '1' }, { rest: true, dur: 'q', label: '(2)' }, { pitch: 71, dur: 'q', label: '3' }, { rest: true, dur: 'q', label: '(4)' }, { bar: true }, { rest: true, dur: 'h', label: '(1-2)' }, { pitch: 71, dur: 'h', label: '3-4' }, { bar: true }], caption: tx('Soupirs (1 temps) et demi-pause (2 temps) : on ne joue pas, mais on compte.') }] },
  'ry-06': { explain: [{ type: 'staff', clef: 'treble', time: [3, 4], notes: [{ pitch: 71, dur: 'hd', label: '1-2-3' }, { bar: true }, { pitch: 71, dur: 'qd', label: tx('1 et') }, { pitch: 71, dur: 'e', label: '2' }, { pitch: 71, dur: 'q', label: '3' }, { bar: true }], caption: tx('Blanche pointée = 3 temps ; noire pointée (1 temps ½) suivie d\'une croche.') }] },
  'ga-02': { explain: [{ type: 'keyboard', low: 60, high: 72, marks: { 60: 'mark-root', 62: 'mark-scale', 64: 'mark-scale', 65: 'mark-target', 67: 'mark-scale', 69: 'mark-scale', 71: 'mark-scale', 72: 'mark-target' }, texts: { 62: TONE, 64: TONE, 65: '½', 67: TONE, 69: TONE, 71: TONE, 72: '½' }, caption: tx('Sur chaque touche, l\'écart avec la note précédente : T (ton) ou ½ (demi-ton, en jaune).') }] },
  'ga-04': { explain: [{ type: 'keyboard', low: 57, high: 69, marks: { 57: 'mark-root', 59: 'mark-target', 60: 'mark-target', 62: 'mark-scale', 64: 'mark-target', 65: 'mark-target', 67: 'mark-scale', 69: 'mark-root' }, names: [57, 59, 60, 62, 64, 65, 67, 69], caption: tx('La mineur : les mêmes touches blanches que Do majeur, en partant de La ; en jaune, les deux paires à un demi-ton (Si-Do, Mi-Fa).') }] },
  'acc-01': { explain: [{ type: 'keyboard', low: 57, high: 72, marks: { 60: 'mark-root', 62: 'mark-dim', 64: 'mark-scale', 65: 'mark-dim', 67: 'mark-scale' }, texts: { 60: '1', 64: '3', 67: '5' }, caption: tx('Une touche, on en saute une… : Do-Mi-Sol, doigts 1-3-5.') }] },
  'acc-06': { explain: [{ type: 'keyboard', low: 57, high: 72, marks: { 60: 'mark-root', 63: 'mark-target', 64: 'mark-scale', 67: 'mark-scale' }, texts: { 60: tx('Do'), 63: tx('Mi♭'), 64: tx('Mi'), 67: tx('Sol') }, caption: tx('Seule la note du milieu change : Mi (majeur) ou Mi♭ (mineur).') }] },
};
