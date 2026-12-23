// PianoMaster — Moteur pédagogique › Parcours des accords et des mélodies accompagnées (10 leçons)
// Progression : jouer un accord → passer à un deuxième → enchaîner → ajouter une mélodie → coordonner les deux mains →
// mineurs, renversements, septièmes, diminués / augmentés / suspendus → mélodie accompagnée complète.
// Même moteur que le cours (pages/lessons.js) : explication, démonstration, étapes corrigées, seuil, exercices pratiques.

import { tx } from '../../Core/I18n/i18n.js';
import { quiz, shuffle, choicesWith, pitchLabel, currentNotation } from './course.js';
import { chordName } from '../../Piano/Chords/chords.js';

const SHAPE = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7], sus2: [0, 2, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10] };
const notesOf = (root, type) => SHAPE[type].map((i) => root + i);
const label = (root, type) => chordName(root % 12, type, root % 12, currentNotation().lang);
const names = (...pcs) => pcs.map((pc) => pitchLabel(pc)).join(' – ');
const chordStep = (pitches, prompt, extra = {}) => ({ type: 'chord', notes: pitches, anyOctave: false, prompt, staff: { clef: pitches[0] >= 57 ? 'treble' : 'grand', notes: [{ pitches, dur: 'w' }] }, ...extra });
const playChord = (root, type, extra = {}) => chordStep(notesOf(root, type), tx`Jouez l'accord de ${label(root, type)} (toutes les notes ensemble).`, extra);
const earQuiz = (r, root, type, options) => quiz(tx('Écoutez : quel type d\'accord ?'), options, { maj: tx('Majeur'), min: tx('Mineur'), dim: tx('Diminué'), aug: tx('Augmenté'), sus4: tx('Suspendu (sus4)') }[type],
  { maj: tx('Majeur : son clair, stable.'), min: tx('Mineur : son plus sombre, mélancolique.'), dim: tx('Diminué : tendu, instable.'), aug: tx('Augmenté : étrange, comme en suspens vers le haut.'), sus4: tx('Suspendu : ni majeur ni mineur, il demande à se résoudre.') }[type],
  { listen: notesOf(root, type) });

const demo = (chords, bpm = 70, beats = 2) => chords.flatMap(([root, type], i) => notesOf(root, type).map((p) => [p, i * beats, beats]));

export const CHORDS_COURSE = [
  {
    id: 'acc-01', title: tx('Un premier accord : Do majeur'), level: 0, minutes: 6,
    objective: tx('Comprendre ce qu\'est un accord et jouer Do majeur avec le bon doigté.'),
    explain: `<p>${tx`Un <strong>accord</strong>, ce sont plusieurs notes jouées <strong>en même temps</strong>. L'accord de base (accord parfait) compte trois notes : on prend une note, on en saute une, on prend la suivante, on en saute une, on prend la suivante.`}</p>
      <p>${tx`<strong>Do majeur</strong> = Do – Mi – Sol, avec les doigts <strong>1 – 3 – 5</strong> de la main droite (pouce sur Do). Enfoncez les trois touches exactement ensemble, poignet souple.`}</p>`,
    demo: [{ label: tx('Do majeur'), notes: demo([[60, 'maj']], 70, 3), bpm: 70 }],
    range: [55, 79], pass: 0.75,
    steps: (r) => [
      quiz(tx('Quelles notes forment l\'accord de Do majeur ?'), shuffle(r, [names(0, 4, 7), names(0, 2, 4), names(0, 5, 9), names(2, 5, 9)]), names(0, 4, 7), tx('Une note sur deux à partir de Do : Do, (Ré), Mi, (Fa), Sol.')),
      playChord(60, 'maj'),
      quiz(tx('Avec quels doigts de la main droite ?'), ['1 – 3 – 5', '1 – 2 – 3', '2 – 3 – 4', '1 – 4 – 5'], '1 – 3 – 5', tx('Pouce (1) sur Do, majeur (3) sur Mi, auriculaire (5) sur Sol.')),
      playChord(65, 'maj'),
      playChord(67, 'maj'),
    ],
    practice: [{ title: tx('Cadence en Do majeur (main droite)'), spec: { type: 'chords', key: 0, hands: 'R', bpm: 56 }, goal: 90 }],
  },
  {
    id: 'acc-02', title: tx('Passer d\'un accord à l\'autre'), level: 1, minutes: 8,
    objective: tx('Changer d\'accord sans lever toute la main, grâce aux renversements.'),
    explain: `<p>${tx`Pour passer de Do majeur à Sol majeur, inutile de déplacer toute la main : on garde la <strong>note commune</strong> (Sol) et on bouge le moins possible. Sol majeur s'écrit alors <strong>Si – Ré – Sol</strong> : c'est un <strong>renversement</strong> (les mêmes notes, dans un autre ordre).`}</p>
      <p>${tx`De même, Fa majeur se joue <strong>Do – Fa – La</strong> juste à côté de Do majeur. Doigtés : Do – Mi – Sol (1-3-5), Si – Ré – Sol (1-2-5), Do – Fa – La (1-3-5).`}</p>`,
    demo: [{ label: tx('Do → Fa → Sol → Do'), notes: [[60, 0, 2], [64, 0, 2], [67, 0, 2], [60, 2, 2], [65, 2, 2], [69, 2, 2], [59, 4, 2], [62, 4, 2], [67, 4, 2], [60, 6, 3], [64, 6, 3], [67, 6, 3]], bpm: 70 }],
    range: [55, 79], pass: 0.75,
    steps: (r) => [
      chordStep([60, 64, 67], tx('Jouez Do majeur (1-3-5).')),
      chordStep([59, 62, 67], tx('Gardez le Sol, descendez les autres : Si – Ré – Sol (1-2-5).')),
      chordStep([60, 64, 67], tx('Revenez sur Do majeur.')),
      chordStep([60, 65, 69], tx('Gardez le Do : Do – Fa – La (Fa majeur, 1-3-5).')),
      quiz(tx('Quelle note Do majeur et Fa majeur ont-ils en commun ?'), choicesWith(r, pitchLabel(0), [0, 2, 4, 5, 7, 9, 11].map((pc) => pitchLabel(pc))), pitchLabel(0), tx('Do – Mi – Sol et Fa – La – Do partagent le Do : il reste sous le pouce.')),
    ],
    practice: [{ title: tx('I – IV – V – I avec renversements'), spec: { type: 'progression', key: 0, prog: 'cadence', hands: 'R', bpm: 56, level: 0 }, goal: 90 }],
  },
  {
    id: 'acc-03', title: tx('Enchaîner plusieurs accords'), level: 1, minutes: 8,
    objective: tx('Jouer sans s\'arrêter la suite I – V – vi – IV, présente dans d\'innombrables chansons.'),
    explain: `<p>${tx`Beaucoup de chansons de variété reposent sur <strong>quatre accords</strong> : en Do majeur, <strong>Do – Sol – La mineur – Fa</strong> (degrés I – V – vi – IV).`}</p>
      <p>${tx`Comptez « 1, 2, 3, 4 » sur chaque accord et préparez le suivant pendant le dernier temps : c'est l'anticipation qui rend l'enchaînement fluide.`}</p>`,
    demo: [{ label: tx('Do – Sol – Lam – Fa'), notes: [[64, 0, 2], [67, 0, 2], [72, 0, 2], [62, 2, 2], [67, 2, 2], [71, 2, 2], [64, 4, 2], [69, 4, 2], [72, 4, 2], [65, 6, 2], [69, 6, 2], [72, 6, 2]], bpm: 80 }],
    range: [55, 79], pass: 0.75,
    steps: () => [
      chordStep([64, 67, 72], tx('Do majeur, renversé : Mi – Sol – Do.')),
      chordStep([62, 67, 71], tx('Sol majeur : Ré – Sol – Si.')),
      chordStep([64, 69, 72], tx('La mineur : Mi – La – Do.')),
      chordStep([65, 69, 72], tx('Fa majeur : Fa – La – Do.')),
      quiz(tx('Dans la suite Do – Sol – La mineur – Fa, quel accord est mineur ?'), [tx('La mineur'), tx('Sol'), tx('Fa'), tx('Do')], tx('La mineur'), tx('Le vie degré d\'une gamme majeure est un accord mineur.')),
    ],
    practice: [{ title: tx('I – V – vi – IV (variété)'), spec: { type: 'progression', key: 0, prog: 'pop', hands: 'R', bpm: 60, level: 0 }, goal: 90 }],
  },
  {
    id: 'acc-04', title: tx('Ajouter une mélodie simple'), level: 2, minutes: 10,
    objective: tx('Jouer une petite mélodie à la main droite au-dessus d\'une basse tenue à la main gauche.'),
    explain: `<p>${tx`Une mélodie s'appuie sur les accords : sur les temps forts, elle joue souvent une <strong>note de l'accord</strong> ; entre deux, des <strong>notes de passage</strong> relient ces appuis.`}</p>
      <p>${tx`Commencez avec une main gauche très simple : la <strong>fondamentale</strong> de l'accord (Do sous Do majeur, Fa sous Fa majeur…), tenue toute la mesure. La main droite chante par-dessus.`}</p>`,
    demo: [{ label: tx('Mélodie sur basse tenue'), notes: [[48, 0, 4], [67, 0, 1], [65, 1, 1], [64, 2, 1], [62, 3, 1], [53, 4, 4], [65, 4, 1], [64, 5, 1], [65, 6, 2], [55, 8, 4], [62, 8, 1], [64, 9, 1], [65, 10, 2], [48, 12, 4], [64, 12, 4]], bpm: 80 }],
    range: [43, 79], pass: 0.7,
    steps: (r) => [
      quiz(tx('Sur un accord de Do majeur, quelle note la mélodie joue-t-elle de préférence sur le temps fort ?'), choicesWith(r, pitchLabel(4), [2, 4, 5, 11].map((pc) => pitchLabel(pc))), pitchLabel(4), tx('Mi appartient à l\'accord Do – Mi – Sol ; Ré, Fa ou Si sont des notes de passage.')),
      chordStep([48, 64], tx('Main gauche Do grave, main droite Mi : ensemble.')),
      chordStep([53, 65], tx('Main gauche Fa, main droite Fa : ensemble.')),
      chordStep([55, 62], tx('Main gauche Sol, main droite Ré : ensemble.')),
      chordStep([48, 60], tx('Main gauche Do, main droite Do : pour conclure.')),
    ],
    practice: [{ title: tx('Mélodie accompagnée — basse tenue'), spec: { type: 'accompanied', key: 0, prog: 'cadence', level: 0, bpm: 60, seed: 41 }, goal: 85 }],
  },
  {
    id: 'acc-05', title: tx('Coordonner les deux mains'), level: 2, minutes: 10,
    objective: tx('Accords plaqués à la main gauche, mélodie à la main droite.'),
    explain: `<p>${tx`Étape suivante : la main gauche plaque l'<strong>accord entier</strong> (5-3-1) au début de chaque mesure pendant que la main droite continue la mélodie.`}</p>
      <p>${tx`Méthode : main gauche seule, puis main droite seule, puis les deux <strong>très lentement</strong> (mode Attente). Les deux mains doivent tomber exactement ensemble sur le premier temps.`}</p>`,
    demo: [{ label: tx('Accords et mélodie'), notes: [[48, 0, 4], [52, 0, 4], [55, 0, 4], [67, 0, 2], [64, 2, 2], [48, 4, 4], [53, 4, 4], [57, 4, 4], [65, 4, 2], [69, 6, 2], [47, 8, 4], [50, 8, 4], [55, 8, 4], [67, 8, 2], [62, 10, 2], [48, 12, 4], [52, 12, 4], [55, 12, 4], [60, 12, 4]], bpm: 80 }],
    range: [43, 79], pass: 0.7,
    steps: () => [
      chordStep([48, 52, 55, 67], tx('Main gauche Do – Mi – Sol, main droite Sol : les quatre notes ensemble.')),
      chordStep([48, 53, 57, 65], tx('Main gauche Do – Fa – La, main droite Fa.')),
      chordStep([47, 50, 55, 67], tx('Main gauche Si – Ré – Sol, main droite Sol.')),
      chordStep([48, 52, 55, 60], tx('Main gauche Do – Mi – Sol, main droite Do.')),
    ],
    practice: [{ title: tx('Mélodie accompagnée — accords plaqués'), spec: { type: 'accompanied', key: 0, prog: 'cadence', level: 1, bpm: 56, seed: 51 }, goal: 85 }],
  },
  {
    id: 'acc-06', title: tx('Les accords mineurs'), level: 2, minutes: 8,
    objective: tx('Former, entendre et jouer les accords mineurs.'),
    explain: `<p>${tx`Un accord <strong>mineur</strong> ne diffère du majeur que par sa <strong>note du milieu</strong> (la tierce), un demi-ton plus bas : Do majeur = Do – Mi – Sol ; Do mineur = Do – Mi♭ – Sol.`}</p>
      <p>${tx`À l'oreille : le majeur sonne clair, le mineur plus sombre. Les accords mineurs les plus simples n'utilisent que des touches blanches : <strong>La mineur, Ré mineur, Mi mineur</strong>.`}</p>`,
    demo: [{ label: tx('Do majeur puis Do mineur'), notes: [[60, 0, 2], [64, 0, 2], [67, 0, 2], [60, 2, 2], [63, 2, 2], [67, 2, 2]], bpm: 60 }],
    range: [55, 79], pass: 0.75,
    steps: (r) => {
      const opts = [tx('Majeur'), tx('Mineur')];
      return [
        ...shuffle(r, [[60, 'maj'], [60, 'min'], [69, 'min'], [65, 'maj'], [62, 'min']]).slice(0, 3).map(([root, type]) => earQuiz(r, root, type, opts)),
        playChord(57, 'min'), playChord(62, 'min'), playChord(64, 'min'),
      ];
    },
    practice: [{ title: tx('i – iv – V – i en La mineur'), spec: { type: 'progression', key: 9, prog: 'minor', hands: 'R', bpm: 56, level: 0 }, goal: 90 }],
  },
  {
    id: 'acc-07', title: tx('Renversements et enchaînements fluides'), level: 3, minutes: 10,
    objective: tx('Choisir le renversement le plus proche pour enchaîner sans saut.'),
    explain: `<p>${tx`Chaque accord de trois sons a trois positions : <strong>fondamentale</strong> (Do – Mi – Sol), <strong>premier renversement</strong> (Mi – Sol – Do), <strong>second renversement</strong> (Sol – Do – Mi).`}</p>
      <p>${tx`Règle d'or : <strong>garder les notes communes, déplacer les autres vers la note la plus proche</strong>. La main bouge à peine et l'enchaînement est lié.`}</p>`,
    demo: [{ label: tx('I – vi – IV – V lié'), notes: [[60, 0, 2], [64, 0, 2], [67, 0, 2], [60, 2, 2], [64, 2, 2], [69, 2, 2], [60, 4, 2], [65, 4, 2], [69, 4, 2], [59, 6, 2], [62, 6, 2], [67, 6, 2]], bpm: 70 }],
    range: [55, 79], pass: 0.75,
    steps: (r) => [
      chordStep([64, 67, 72], tx('Do majeur, premier renversement : Mi – Sol – Do.')),
      chordStep([67, 72, 76], tx('Do majeur, second renversement : Sol – Do – Mi.')),
      quiz(tx('Après Do – Mi – Sol, quel La mineur est le plus proche ?'), [tx('Do – Mi – La'), tx('La – Do – Mi'), tx('Mi – La – Do')], tx('Do – Mi – La'), tx('Do et Mi restent en place, seul Sol monte d\'un ton vers La.')),
      chordStep([60, 64, 69], tx('Jouez ce La mineur proche : Do – Mi – La.')),
      chordStep([60, 65, 69], tx('Puis Fa majeur proche : Do – Fa – La.')),
    ],
    practice: [{ title: tx('I – vi – IV – V (années 50), renversements proches'), spec: { type: 'progression', key: 0, prog: 'doowop', hands: 'R', bpm: 66, level: 2 }, goal: 90 }],
  },
  {
    id: 'acc-08', title: tx('Les accords de septième'), level: 3, minutes: 10,
    objective: tx('Ajouter la septième : accords de 7e de dominante, majeur 7 et mineur 7.'),
    explain: `<p>${tx`En empilant une tierce de plus, on obtient un accord de <strong>quatre sons</strong> : la <strong>septième</strong>.`}</p>
      <ul><li>${tx`<strong>Sol7</strong> (septième de dominante) : Sol – Si – Ré – Fa, tendu, il appelle Do.`}</li><li>${tx`<strong>Domaj7</strong> : Do – Mi – Sol – Si, doux et lumineux.`}</li><li>${tx`<strong>Rém7</strong> : Ré – Fa – La – Do, rond et calme.`}</li></ul>
      <p>${tx`L'enchaînement <strong>Rém7 – Sol7 – Domaj7</strong> (ii – V – I) est la base du jazz.`}</p>`,
    demo: [{ label: tx('Rém7 – Sol7 – Domaj7'), notes: demo([[62, 'm7'], [55, '7'], [60, 'maj7']], 70, 2), bpm: 70 }],
    range: [52, 79], pass: 0.75,
    steps: (r) => [
      playChord(55, '7'), playChord(60, 'maj7'), playChord(62, 'm7'),
      quiz(tx('Quel accord « appelle » le plus fortement l\'accord de Do ?'), choicesWith(r, label(55, '7'), [label(55, '7'), label(60, 'maj7'), label(62, 'm7'), label(57, 'm7')]), label(55, '7'), tx('La septième de dominante (Sol7) se résout naturellement sur Do.')),
      // construction : quelle note ajouter, quelle note change
      quiz(tx('Pour passer de l\'accord de Sol majeur (Sol – Si – Ré) à Sol7, on ajoute…'), [tx('Fa'), tx('Fa♯'), tx('Mi'), tx('La')], tx('Fa'), tx('Sol7 = Sol – Si – Ré – Fa : une tierce mineure au-dessus de Ré (septième mineure de Sol).')),
      quiz(tx('Domaj7 (Do – Mi – Sol – Si) et Do7 diffèrent par…'), [tx('la septième : Si dans Domaj7, Si♭ dans Do7'), tx('la tierce'), tx('la quinte'), tx('la fondamentale')], tx('la septième : Si dans Domaj7, Si♭ dans Do7'), tx('Septième majeure (maj7) : Si ; septième mineure (7, « de dominante ») : Si♭.')),
    ],
    practice: [{ title: tx('ii7 – V7 – Imaj7 en Do'), spec: { type: 'progression', key: 0, prog: 'jazz', hands: 'R', bpm: 60, level: 2 }, goal: 85 }],
  },
  {
    id: 'acc-09', title: tx('Accords diminués, augmentés et suspendus'), level: 3, minutes: 10,
    objective: tx('Reconnaître à l\'oreille et jouer les couleurs diminuée, augmentée et suspendue.'),
    explain: `<ul><li>${tx`<strong>Diminué</strong> : deux tierces mineures (Si – Ré – Fa). Tendu, instable.`}</li>
      <li>${tx`<strong>Augmenté</strong> : deux tierces majeures (Do – Mi – Sol♯). Étrange, en suspens.`}</li>
      <li>${tx`<strong>Suspendu (sus4)</strong> : la tierce remplacée par la quarte (Do – Fa – Sol). Il se résout souvent sur l'accord majeur (Do – Mi – Sol).`}</li></ul>`,
    demo: [{ label: tx('Csus4 → C, Caug, Bdim → C'), notes: demo([[60, 'sus4'], [60, 'maj'], [60, 'aug'], [59, 'dim'], [60, 'maj']], 70, 2), bpm: 70 }],
    range: [55, 79], pass: 0.75,
    steps: (r) => {
      const opts = [tx('Majeur'), tx('Mineur'), tx('Diminué'), tx('Augmenté'), tx('Suspendu (sus4)')];
      return [
        ...shuffle(r, [[59, 'dim'], [60, 'aug'], [60, 'sus4'], [62, 'min']]).slice(0, 3).map(([root, type]) => earQuiz(r, root, type, opts)),
        playChord(59, 'dim'), playChord(60, 'aug'), playChord(60, 'sus4'),
      ];
    },
    practice: [{ title: tx('Accords de la gamme de Do (dont Si diminué)'), spec: { type: 'diatonic', key: 0, hands: 'R', bpm: 60 }, goal: 90 }],
  },
  {
    id: 'acc-10', title: tx('Mélodie accompagnée complète'), level: 4, minutes: 12,
    objective: tx('Main gauche en accords brisés, main droite mélodique : un vrai accompagnement.'),
    explain: `<p>${tx`Les <strong>accords brisés</strong> égrènent l'accord note par note à la main gauche (par exemple fondamentale – quinte – tierce – quinte, en croches). L'accompagnement devient mouvant et la mélodie respire au-dessus.`}</p>
      <p>${tx`Travaillez la main gauche seule jusqu'à ce qu'elle soit régulière et légère, puis ajoutez la mélodie, lentement, en mode Attente avant le mode Jeu.`}</p>`,
    demo: [{ label: tx('Accords brisés en Do'), notes: [48, 55, 52, 55, 48, 55, 52, 55].map((p, i) => [p, i * 0.5, 0.5]).concat([[67, 0, 2], [64, 2, 2]]), bpm: 72 }],
    range: [43, 79], pass: 0.7,
    steps: (r) => [
      quiz(tx('Dans un accompagnement en accords brisés, la main gauche…'), [tx('joue les notes de l\'accord l\'une après l\'autre'), tx('plaque l\'accord une seule fois'), tx('joue la mélodie')], tx('joue les notes de l\'accord l\'une après l\'autre'), tx('Les notes de l\'accord sont égrenées : le son est continu et léger.')),
      { type: 'seq', notes: [48, 55, 52, 55], anyOctave: false, prompt: tx('Main gauche : Do – Sol – Mi – Sol (accord de Do brisé).'), staff: { clef: 'bass', notes: [48, 55, 52, 55].map((p) => ({ pitch: p, dur: 'e' })) } },
      { type: 'seq', notes: [48, 57, 53, 57], anyOctave: false, prompt: tx('Main gauche : Do – La – Fa – La (accord de Fa).'), staff: { clef: 'bass', notes: [48, 57, 53, 57].map((p) => ({ pitch: p, dur: 'e' })) } },
      chordStep([48, 67], tx('Premier temps, ensemble : Do (main gauche) et Sol (main droite).')),
    ],
    practice: [
      { title: tx('Mélodie accompagnée — basse et accord'), spec: { type: 'accompanied', key: 0, prog: 'pop', level: 2, bpm: 56, seed: 101 }, goal: 85 },
      { title: tx('Mélodie accompagnée — accords brisés'), spec: { type: 'accompanied', key: 7, prog: 'cadence', level: 3, bpm: 52, seed: 102 }, goal: 80 },
    ],
  },
];
