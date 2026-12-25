// PianoMaster — Module N : révisions et consolidation (8 bilans cumulatifs)
// Chaque bilan reprend les notions de plusieurs modules et demande de les APPLIQUER (jouer, lire, entendre, taper un
// rythme), pas seulement de réciter une définition. Questions tirées au hasard dans des réserves : « Recommencer »
// donne un autre bilan. Une erreur est expliquée par le moteur commun ; un échec propose les leçons préalables
// (CROSS_PREREQS du registre). Aucune notion nouvelle : seulement ce qui a été enseigné dans les modules A à K.

import { tx } from '../../Core/I18n/i18n.js';
import { pitchClassName } from '../../Piano/Notes/notes.js';
import { quiz, exactStep, shuffle, pick, choicesWith, noteLabel, pitchLabel } from './course.js';

const WHITE = [0, 2, 4, 5, 7, 9, 11];
const one = (p, clef = 'treble') => ({ clef, notes: [{ pitch: p, dur: 'w' }] });
const seq = (notes, prompt, extra = {}) => ({ type: 'seq', notes, prompt, ...extra });
const chord = (notes, prompt, extra = {}) => ({ type: 'chord', notes, prompt, ...extra });
const listenQ = (prompt, choices, answer, explain, notes, melodic = true) => quiz(prompt, choices, answer, explain, { listen: notes, melodic });

export const CONSOLIDATION_COURSE = [
  {
    id: 're-01', title: tx('Bilan 1 : le clavier et les noms des notes'), level: 1, minutes: 8,
    objective: tx('Vérifier que vous trouvez n\'importe quelle note blanche sans compter, à la bonne octave.'),
    explain: `<p>${tx`Ce bilan reprend les modules A et B. Rappel des repères : Do est juste à gauche des deux touches noires, Fa juste à gauche des trois. Le <strong>Do central</strong> est au milieu du clavier ; une <strong>octave</strong> plus haut, on retrouve un Do.`}</p>
      <p>${tx`Jouez sans vous presser : la précision compte plus que la vitesse. Une erreur est expliquée, puis une question proche vous est proposée.`}</p>`,
    demo: [{ label: tx('Les Do, du grave à l\'aigu'), notes: [[48, 0, 0.9], [60, 1, 0.9], [72, 2, 1.4]], bpm: 70 }], range: [48, 84], pass: 0.75,
    steps: (r) => {
      const notes = shuffle(r, WHITE.map((pc) => 60 + pc)).slice(0, 4);
      return [
        ...notes.map((p) => exactStep(p, tx`Jouez ${noteLabel(p, true)}.`)),
        exactStep(72, tx`Jouez le Do une octave au-dessus du Do central (${noteLabel(72, true)}).`),
        quiz(tx('Combien de touches (blanches et noires) entre un Do et le Do suivant, ce dernier compris ?'), ['12', '7', '8', '10'], '12', tx('Une octave compte 12 demi-tons : 7 touches blanches et 5 noires.')),
        quiz(tx`En notation anglaise, ${pitchLabel(7)} se dit…`, ['G', 'F', 'A', 'D'], 'G', tx('Do = C, Ré = D, Mi = E, Fa = F, Sol = G, La = A, Si = B.')),
      ];
    },
    practice: [],
  },
  {
    id: 're-02', title: tx('Bilan 2 : dièses, bémols, tons et demi-tons'), level: 1, minutes: 8,
    objective: tx('Appliquer dièse, bémol, ton et demi-ton directement au clavier.'),
    explain: `<p>${tx`Rappel : un <strong>demi-ton</strong> sépare deux touches voisines ; un <strong>ton</strong> vaut deux demi-tons. Le <strong>dièse</strong> monte d'un demi-ton (touche juste à droite), le <strong>bémol</strong> descend d'un demi-ton (touche juste à gauche).`}</p>
      <p>${tx`Attention aux deux paires de touches blanches sans noire entre elles : Mi-Fa et Si-Do sont déjà à un demi-ton.`}</p>`,
    demo: [{ label: tx('Demi-ton (Mi-Fa), puis ton (Fa-Sol)'), notes: [[64, 0, 0.9], [65, 1, 0.9], [65, 2.5, 0.9], [67, 3.5, 0.9]], bpm: 70 }], range: [55, 79], pass: 0.75,
    steps: (r) => {
      const sharp = pick(r, [60, 62, 65, 67, 69]);
      const flat = pick(r, [62, 64, 67, 69, 71]);
      return [
        exactStep(sharp + 1, tx`Jouez ${noteLabel(sharp + 1, true)} (${noteLabel(sharp, true)} dièse).`),
        exactStep(flat - 1, tx`Jouez ${pitchClassName(flat - 1, { flats: true })} (au-dessus du Do central) : un demi-ton sous ${pitchLabel(flat)}.`),
        exactStep(66, tx`Jouez la note un ton au-dessus de ${noteLabel(64, true)}.`),
        exactStep(60, tx`Jouez la note un demi-ton au-dessous de ${noteLabel(61, true)}.`),
        quiz(tx('Mi♯ correspond à quelle touche ?'), [tx('Fa'), tx('Mi'), tx('Fa♯'), tx('Une touche noire')], tx('Fa'), tx('Entre Mi et Fa, il n\'y a pas de touche noire : Mi monté d\'un demi-ton tombe sur Fa.')),
        quiz(tx('Do → Ré, c\'est…'), [tx('un ton'), tx('un demi-ton'), tx('une octave')], tx('un ton'), tx('Il y a une touche noire entre Do et Ré : deux demi-tons, donc un ton.')),
      ];
    },
    practice: [],
  },
  {
    id: 're-03', title: tx('Bilan 3 : lire les notes sur la portée'), level: 1, minutes: 10,
    objective: tx('Lire une note en clé de sol ou en clé de fa et la jouer à la bonne hauteur.'),
    explain: `<p>${tx`Ce bilan reprend le solfège (module C). En <strong>clé de sol</strong>, la deuxième ligne en partant du bas est Sol ; en <strong>clé de fa</strong>, la quatrième ligne est Fa. Le Do central s'écrit sur une <strong>ligne supplémentaire</strong> : sous la portée en clé de sol, au-dessus en clé de fa.`}</p>
      <p>${tx`Méthode : repérez d'abord la clé, puis comptez à partir du repère le plus proche (ligne, interligne, ligne…).`}</p>`,
    demo: [{ label: tx('Sol (clé de sol), puis Fa (clé de fa)'), notes: [[67, 0, 1.4], [53, 2, 1.4]], bpm: 60 }], range: [43, 79], pass: 0.75,
    steps: (r) => {
      const treble = shuffle(r, [60, 62, 64, 65, 67, 69, 71, 72]).slice(0, 3);
      const bass = shuffle(r, [48, 50, 52, 53, 55, 57, 59]).slice(0, 2);
      return [
        ...treble.map((p) => exactStep(p, tx('Jouez la note écrite (clé de sol).'), { staff: one(p) })),
        ...bass.map((p) => exactStep(p, tx('Jouez la note écrite (clé de fa).'), { staff: one(p, 'bass') })),
        quiz(tx('Quelle est cette note ?'), choicesWith(r, pitchLabel(64), [tx('Do'), tx('Ré'), tx('Mi'), tx('Fa'), tx('Sol'), tx('La'), tx('Si')].map((_, i) => pitchLabel(WHITE[i]))), pitchLabel(64), tx('Première ligne de la clé de sol : Mi.'), { staff: one(64) }),
      ];
    },
    practice: [],
  },
  {
    id: 're-04', title: tx('Bilan 4 : durées, silences et mesures'), level: 1, minutes: 8,
    objective: tx('Taper des rythmes en respectant les durées et les silences, et compter une mesure.'),
    explain: `<p>${tx`Ce bilan reprend le rythme (module D). Rappel des <strong>valeurs des notes</strong> : ronde 4 temps, blanche 2, noire 1, croche ½. Un <strong>silence</strong> se compte comme une note : on ne joue pas, mais le temps continue.`}</p>
      <p>${tx`Pour taper un rythme : écoutez le décompte, comptez dans votre tête « 1-2-3-4 » et tapez au début de chaque note (une touche du clavier ou la barre d'espace).`}</p>`,
    demo: [{ label: tx('Noire, noire, blanche'), notes: [[67, 0, 0.9], [67, 1, 0.9], [67, 2, 1.9]], bpm: 70 }], range: [55, 79], pass: 0.7,
    steps: (r) => [
      ...shuffle(r, [
        { type: 'rhythm', prompt: tx('Tapez : noire, noire, blanche (70 bpm).'), pattern: [1, 1, 2], bpm: 70 },
        { type: 'rhythm', prompt: tx('Tapez : blanche, noire, noire (70 bpm).'), pattern: [2, 1, 1], bpm: 70 },
        { type: 'rhythm', prompt: tx('Tapez : noire, soupir (silence d\'un temps), noire, noire (70 bpm).'), pattern: [1, -1, 1, 1], bpm: 70 },
        { type: 'rhythm', prompt: tx('Tapez : deux croches, noire, deux croches, noire (66 bpm).'), pattern: [0.5, 0.5, 1, 0.5, 0.5, 1], bpm: 66 },
      ]).slice(0, 3),
      quiz(tx('Une blanche pointée dure…'), [tx('3 temps'), tx('2 temps'), tx('4 temps'), tx('1 temps ½')], tx('3 temps'), tx('Le point ajoute la moitié de la valeur : 2 + 1 = 3 temps.')),
      quiz(tx('Dans une mesure à 3 temps, combien de noires ?'), ['3', '4', '2', '6'], '3', tx('Le chiffre du haut du chiffrage (3/4) donne le nombre de temps ; la noire vaut un temps.')),
    ],
    practice: [],
  },
  {
    id: 're-05', title: tx('Bilan 5 : position de Do et deux mains'), level: 2, minutes: 10,
    objective: tx('Jouer en position de Do avec le bon doigté, puis coordonner les deux mains.'),
    explain: `<p>${tx`Ce bilan reprend les doigtés et la coordination (modules E et I). En <strong>position de Do</strong>, chaque doigt reste au-dessus de sa touche : main droite 1 sur Do central … 5 sur Sol ; main gauche 5 sur le Do une octave plus bas … 1 sur Sol.`}</p>
      <p>${tx`À deux mains, jouez exactement en même temps : préparez les deux doigts, puis enfoncez-les ensemble.`}</p>`,
    demo: [{ label: tx('Main droite Do-Ré-Mi-Fa-Sol, puis deux mains ensemble'), notes: [[60, 0, 0.5], [62, 0.5, 0.5], [64, 1, 0.5], [65, 1.5, 0.5], [67, 2, 0.9], [48, 3.5, 1.4], [60, 3.5, 1.4]], bpm: 70 }], range: [43, 79], pass: 0.75,
    steps: (r) => [
      seq(pick(r, [[60, 62, 64, 65, 67], [60, 64, 62, 65, 64, 67]]), tx('Main droite en position de Do : jouez la suite (doigts indiqués sur le clavier).'), { fingers: true }),
      seq([48, 50, 52, 53, 55], tx('Main gauche : Do Ré Mi Fa Sol (doigts 5 4 3 2 1).')),
      chord([48, 60], tx`Ensemble : ${noteLabel(48, true)} (main gauche, 5) et ${noteLabel(60, true)} (main droite, 1).`),
      chord([52, 64], tx`Ensemble : ${noteLabel(52, true)} et ${noteLabel(64, true)} (doigts 3 des deux mains).`),
      quiz(tx('Quel doigt porte le numéro 1 ?'), [tx('Le pouce'), tx('L\'index'), tx('L\'auriculaire')], tx('Le pouce'), tx('Pour les deux mains : 1 = pouce, 5 = auriculaire.')),
    ],
    practice: [],
  },
  {
    id: 're-06', title: tx('Bilan 6 : intervalles et gammes'), level: 2, minutes: 10,
    objective: tx('Construire et jouer une gamme majeure, reconnaître tierce et quinte.'),
    explain: `<p>${tx`Ce bilan reprend les gammes et les intervalles (module F et oreille). Une <strong>gamme majeure</strong> suit l'escalier ton, ton, demi-ton, ton, ton, ton, demi-ton. En partant de Sol, il faut un Fa♯ pour respecter cet escalier.`}</p>
      <p>${tx`Un <strong>intervalle</strong> se nomme en comptant les notes : Do-Mi = <strong>tierce</strong> (3 notes), Do-Sol = <strong>quinte</strong> (5 notes).`}</p>`,
    demo: [{ label: tx('Gamme de Sol majeur'), notes: [55, 57, 59, 60, 62, 64, 66, 67].map((p, i) => [p, i * 0.5, 0.45]), bpm: 80 }], range: [53, 79], pass: 0.75,
    steps: (r) => [
      seq([60, 62, 64, 65, 67, 69, 71, 72], tx('Jouez la gamme de Do majeur en montant (pouce sous la main après Mi).')),
      seq([55, 57, 59, 60, 62, 64, 66, 67], tx('Jouez la gamme de Sol majeur en montant (n\'oubliez pas le Fa♯).')),
      exactStep(64, tx`Jouez la tierce au-dessus de ${noteLabel(60, true)}.`),
      exactStep(67, tx`Jouez la quinte au-dessus de ${noteLabel(60, true)}.`),
      listenQ(tx('Écoutez : ces deux notes forment-elles une tierce ou une quinte ?'), ...(() => { const q = pick(r, ['tierce', 'quinte']); return [[tx('tierce'), tx('quinte')], q === 'tierce' ? tx('tierce') : tx('quinte'), q === 'tierce' ? tx('Do puis Mi : trois notes, une tierce.') : tx('Do puis Sol : cinq notes, une quinte (son plus « vide »).'), q === 'tierce' ? [60, 64] : [60, 67]]; })()),
    ],
    practice: [],
  },
  {
    id: 're-07', title: tx('Bilan 7 : accords et renversements'), level: 3, minutes: 10,
    objective: tx('Plaquer des accords majeurs et mineurs, puis un renversement, et les reconnaître à l\'oreille.'),
    explain: `<p>${tx`Ce bilan reprend les accords (module G). Un <strong>accord</strong> majeur : <strong>fondamentale</strong>, puis 4 demi-tons, puis 3 (Do-Mi-Sol). Mineur : 3 demi-tons, puis 4 (La-Do-Mi). Un <strong>renversement</strong> garde les mêmes notes dans un autre ordre.`}</p>`,
    demo: [{ label: tx('Do majeur, La mineur, puis Do-Fa-La'), notes: [[60, 0, 1.4], [64, 0, 1.4], [67, 0, 1.4], [57, 2, 1.4], [60, 2, 1.4], [64, 2, 1.4], [60, 4, 1.4], [65, 4, 1.4], [69, 4, 1.4]], bpm: 70 }], range: [53, 79], pass: 0.75,
    steps: (r) => [
      chord([60, 64, 67], tx('Plaquez l\'accord de Do majeur (doigts 1-3-5).')),
      chord([57, 60, 64], tx('Plaquez l\'accord de La mineur (La-Do-Mi).')),
      chord([65, 69, 72], tx('Plaquez l\'accord de Fa majeur (Fa-La-Do).')),
      chord([64, 67, 72], tx('Plaquez le 1er renversement de Do majeur (Mi en bas).')),
      (() => { const maj = pick(r, [true, false]); return listenQ(tx('Écoutez cet accord : majeur ou mineur ?'), [tx('majeur'), tx('mineur')], maj ? tx('majeur') : tx('mineur'), maj ? tx('Tierce de 4 demi-tons : son clair, majeur.') : tx('Tierce de 3 demi-tons : son plus sombre, mineur.'), maj ? [60, 64, 67] : [60, 63, 67], false); })(),
    ],
    practice: [],
  },
  {
    id: 're-08', title: tx('Bilan 8 : écouter, reproduire et interpréter'), level: 3, minutes: 10,
    objective: tx('Rejouer de mémoire une courte mélodie et choisir une interprétation adaptée.'),
    explain: `<p>${tx`Ce bilan relie l'oreille (module K) et l'interprétation (module J). Écoutez d'abord, chantez dans votre tête, puis rejouez. Pour l'interprétation, rappelez-vous : les <strong>nuances</strong> règlent le volume (p doux, f fort), l'<strong>articulation</strong> relie (legato) ou détache (staccato) les notes.`}</p>`,
    demo: [{ label: tx('Mélodie à rejouer : Do Ré Mi Do'), notes: [[60, 0, 0.9], [62, 1, 0.9], [64, 2, 0.9], [60, 3, 1.4]], bpm: 80 }], range: [55, 79], pass: 0.7,
    steps: (r) => [
      seq([60, 62, 64, 60], tx('Écoutez, puis rejouez de mémoire (première note : Do central).'), { listen: [60, 62, 64, 60], melodic: true, show: [60] }),
      seq(pick(r, [[60, 64, 67, 64, 60], [67, 65, 64, 62, 60]]), tx('Écoutez, puis rejouez (la première note est montrée).'), { listen: null, melodic: true }),
      quiz(tx('Une berceuse se joue plutôt…'), [tx('p (doux) et legato (lié)'), tx('f (fort) et staccato (détaché)'), tx('le plus vite possible')], tx('p (doux) et legato (lié)'), tx('Le caractère calme demande un son doux et des notes liées.')),
      quiz(tx('Un point au-dessus d\'une note demande de la jouer…'), [tx('détachée (staccato)'), tx('plus fort'), tx('plus longtemps')], tx('détachée (staccato)'), tx('Le point de staccato : note courte, avec un petit silence après.')),
    ].map((st) => (st.listen === null ? { ...st, listen: st.notes, show: [st.notes[0]] } : st)),
    practice: [],
  },
];
