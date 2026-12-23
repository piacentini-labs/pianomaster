// PianoMaster — Module H (lecture de partitions), module I (coordination des mains), module M (entraînement avancé)
// Questions générées sur la portée (graine) : chaque réponse se calcule à partir des hauteurs affichées. Les exercices
// pratiques utilisent le générateur vérifié (lecture, lecture à vue, coordination, mélodie accompagnée, agilité).

import { tx, txc, COLON } from '../../Core/I18n/i18n.js';
import { quiz, exactStep, shuffle, pick, choicesWith, noteLabel, pitchLabel, rhythmStaff, rhythmOnsets } from './course.js';
import { staffPosition } from '../../Piano/Notation/staff.js';
import { RHYTHM_BANKS } from './rhythm-course.js';

/** Nom des figures de notes et de silences (valeur en temps ; négatif = silence). */
export const FIGURE = { 4: tx('Ronde'), 3: tx('Blanche pointée'), 2: tx('Blanche'), 1.5: tx('Noire pointée'), 1: tx('Noire'), 0.5: tx('Croche'), 0.25: tx('Double croche'), '-4': txc('silence', 'Pause'), '-2': tx('Demi-pause'), '-1': tx('Soupir'), '-0.5': tx('Demi-soupir') };
const DUR_TXT = { 4: tx('4 temps'), 3: tx('3 temps'), 2: tx('2 temps'), 1.5: tx('1 temps ½'), 1: tx('1 temps'), 0.5: tx('½ temps'), 0.25: tx('¼ de temps') };
const READ_BANKS =['long', 'eighths', 'rests', 'dotted', 'sixteenths', 'offbeat'];

const NAT = [0, 2, 4, 5, 7, 9, 11];
const isNat = (p) => NAT.includes(((p % 12) + 12) % 12);
const naturals = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(isNat);
const TREBLE = naturals(60, 81); // Do4 → La5
const BASS = naturals(40, 60); // Mi2 → Do4
const names = () => NAT.map((pc) => pitchLabel(pc));
/** Nombre de noms de notes entre deux notes naturelles (2 = seconde, 3 = tierce…), d'après la portée. */
const stepsBetween = (a, b, clef) => Math.abs(staffPosition(b, clef) - staffPosition(a, clef)) + 1;
const INTERVAL = { 2: tx('Seconde'), 3: tx('Tierce'), 4: tx('Quarte'), 5: tx('Quinte'), 6: tx('Sixte'), 7: tx('Septième'), 8: tx('Octave') };

export const READING_COURSE = [
  {
    id: 'le-01', title: tx('Lire lentement, avec méthode'), level: 1, minutes: 8,
    objective: tx('Adopter une méthode de lecture : clé, armure, mesure, puis notes repères.'),
    explain: `<p>${tx`Avant de jouer une partition, on regarde dans l'ordre : la <strong>clé</strong> (sol ou fa), l'<strong>armure</strong> (dièses ou bémols), la <strong>mesure</strong> (chiffrage), puis le <strong>tempo</strong>. Ensuite, on lit les notes à partir de <strong>notes repères</strong> : le Sol de la clé de sol (2e ligne), le Fa de la clé de fa (4e ligne) et le Do central (ligne supplémentaire entre les deux portées).`}</p>
      <p>${tx`Lire lentement, sans s'arrêter, vaut mieux que lire vite avec des hésitations.`}</p>`,
    demo: [], range: [40, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz(tx('Que regarde-t-on en premier sur une partition ?'), [tx('La clé, l\'armure et la mesure'), tx('La dernière note'), tx('Le nombre de pages'), tx('Le titre seulement')], tx('La clé, l\'armure et la mesure'), tx('Ces repères évitent la plupart des erreurs de lecture.'))];
      for (const p of shuffle(r, TREBLE).slice(0, 3)) out.push(quiz(tx('Quelle est cette note ?'), choicesWith(r, pitchLabel(p % 12), names()), pitchLabel(p % 12), `${noteLabel(p, true)}.`, { staff: { clef: 'treble', notes: [{ pitch: p, dur: 'w' }] } }));
      for (const p of shuffle(r, BASS).slice(0, 2)) out.push(quiz(tx('Et celle-ci, en clé de fa ?'), choicesWith(r, pitchLabel(p % 12), names()), pitchLabel(p % 12), `${noteLabel(p, true)}.`, { staff: { clef: 'bass', notes: [{ pitch: p, dur: 'w' }] } }));
      const q = pick(r, TREBLE.filter((p) => p >= 60 && p <= 72));
      out.push(exactStep(q, tx('Jouez la note écrite (à la bonne octave).'), { staff: { clef: 'treble', notes: [{ pitch: q, dur: 'w' }] } }));
      return out;
    },
    practice: [{ title: tx('Lecture de notes (main droite)'), spec: { type: 'reading', key: 0, hands: 'R', level: 2, length: 14, bpm: 60, seed: 501 }, goal: 85 }],
  },
  {
    id: 'le-02', title: tx('Lire par intervalles'), level: 2, minutes: 8,
    objective: tx('Reconnaître sur la portée une seconde, une tierce, une quarte ou une quinte sans nommer chaque note.'),
    explain: `<p>${tx`Les bons lecteurs lisent souvent <strong>par distances</strong> : d'une ligne à l'interligne voisin, c'est une <strong>seconde</strong> ; d'une ligne à la ligne suivante (ou d'un interligne au suivant), une <strong>tierce</strong> ; deux lignes plus haut, une <strong>quinte</strong>. Il suffit alors de connaître la première note pour trouver les suivantes.`}</p>`,
    demo: [], range: [55, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 6; i++) {
        const a = pick(r, TREBLE.slice(0, 8));
        const d = pick(r, [2, 3, 4, 5]);
        const b = TREBLE[TREBLE.indexOf(a) + d - 1];
        const n = stepsBetween(a, b, 'treble');
        const choices = [2, 3, 4, 5].map((x) => INTERVAL[x]);
        out.push(quiz(tx('Quel intervalle sépare ces deux notes ?'), choices, INTERVAL[n], tx`${noteLabel(a)} → ${noteLabel(b)} : ${n} noms de notes, une ${INTERVAL[n].toLowerCase()}.`, { staff: { clef: 'treble', notes: [{ pitch: a, dur: 'h' }, { pitch: b, dur: 'h' }] }, keepOrder: true }));
      }
      out.push(quiz(tx('Deux notes sur deux lignes voisines forment…'), [tx('une tierce'), tx('une seconde'), tx('une quinte'), tx('une octave')], tx('une tierce'), tx('Ligne → ligne suivante : on saute un interligne, donc une tierce.')));
      // au clavier : lire la première note, puis trouver la seconde par l'intervalle
      for (let i = 0; i < 2; i++) {
        const a = pick(r, TREBLE.slice(0, 6));
        const b = TREBLE[TREBLE.indexOf(a) + pick(r, [2, 3, 4])];
        out.push({ type: 'seq', notes: [a, b], prompt: tx('Jouez ces deux notes, à la bonne octave : lisez la première, puis comptez l\'intervalle.'), staff: { clef: 'treble', notes: [{ pitch: a, dur: 'h' }, { pitch: b, dur: 'h' }] } });
      }
      return out;
    },
    practice: [{ title: tx('Lecture à vue (mouvements conjoints)'), spec: { type: 'sight', engine: 2,key: 0, hands: 'R', level: 1, bpm: 60, seed: 502 }, goal: 80, mode: 'wait' }],
  },
  {
    id: 'le-03', title: tx('Lire les deux clés ensemble'), level: 2, minutes: 8,
    objective: tx('Lire sur la grande portée une note de chaque main et les jouer ensemble.'),
    explain: `<p>${tx`Sur la <strong>grande portée</strong>, la portée du haut (clé de sol) est en général pour la main droite, celle du bas (clé de fa) pour la main gauche. Deux notes alignées verticalement se jouent <strong>ensemble</strong>. Repère commun : le Do central, juste entre les deux portées.`}</p>
      <p>${tx`Méthode : lisez d'abord la note du bas (main gauche) à partir du Fa de la clé de fa, puis celle du haut à partir du Sol de la clé de sol, et enfoncez les deux ensemble. Les questions ne demandent que la note de la main gauche : c'est souvent la moins familière.`}</p>`,
    demo: [], range: [40, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 3; i++) {
        const lh = pick(r, BASS.slice(2, 10));
        const rh = pick(r, TREBLE.slice(0, 8));
        out.push(quiz(tx('Quelle est la note de la main gauche (portée du bas) ?'), choicesWith(r, pitchLabel(lh % 12), names()), pitchLabel(lh % 12), tx`Main gauche : ${noteLabel(lh, true)} ; main droite : ${noteLabel(rh, true)}.`, { staff: { clef: 'grand', notes: [{ pitches: [rh, lh], dur: 'w' }] } }));
      }
      for (let i = 0; i < 2; i++) {
        const lh = pick(r, BASS.slice(4, 10));
        const rh = pick(r, TREBLE.slice(0, 6));
        out.push({ type: 'chord', notes: [lh, rh], anyOctave: false, prompt: tx('Jouez ensemble la note de chaque main.'), staff: { clef: 'grand', notes: [{ pitches: [rh, lh], dur: 'w' }] } });
      }
      return out;
    },
    practice: [{ title: tx('Lecture main gauche'), spec: { type: 'reading', key: 0, hands: 'L', level: 2, length: 12, bpm: 60, seed: 503 }, goal: 85 }],
  },
  {
    id: 'le-04', title: tx('Reconnaître les motifs'), level: 2, minutes: 7,
    objective: tx('Repérer d\'un coup d\'œil une gamme, un arpège ou une note répétée.'),
    explain: `<p>${tx`Une partition est faite de <strong>motifs</strong> : notes répétées (sur la même ligne), <strong>gamme</strong> (notes voisines qui montent ou descendent), <strong>arpège</strong> (notes de l'accord, en sautant une ligne ou un interligne). Les reconnaître évite de lire chaque note séparément et prépare la main.`}</p>`,
    demo: [], range: [55, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      const kinds = {
        [tx('Gamme montante')]: (s) => [0, 1, 2, 3].map((k) => TREBLE[s + k]),
        [tx('Gamme descendante')]: (s) => [3, 2, 1, 0].map((k) => TREBLE[s + k]),
        [tx('Arpège')]: (s) => [0, 2, 4, 7].map((k) => TREBLE[s + k]),
        [tx('Note répétée')]: (s) => [0, 0, 0, 0].map((k) => TREBLE[s + k]),
      };
      for (const kind of shuffle(r, [...Object.keys(kinds), ...Object.keys(kinds)]).slice(0, 6)) {
        const s = pick(r, [0, 1, 2, 3, 4]);
        const notes = kinds[kind](s);
        out.push(quiz(tx('Quel motif voyez-vous ?'), Object.keys(kinds), kind, `${notes.map((p) => pitchLabel(p % 12)).join(' – ')}.`, { staff: { clef: 'treble', notes: notes.map((pitch) => ({ pitch, dur: 'q' })) } }));
      }
      // jouer un motif lu d'un coup d'œil (gamme ou arpège)
      const kind = pick(r, [tx('Gamme montante'), tx('Arpège')]);
      const notes = kinds[kind](pick(r, [0, 2, 4]));
      out.push({ type: 'seq', notes, prompt: tx`Repérez le motif (${kind.toLowerCase()}), puis jouez-le sans vous arrêter.`, staff: { clef: 'treble', notes: notes.map((pitch) => ({ pitch, dur: 'q' })) } });
      return out;
    },
    practice: [{ title: tx('Arpège de Do majeur'), spec: { type: 'arpeggio', key: 0, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'le-07', title: tx('Lire le rythme sur la portée'), level: 2, minutes: 8,
    objective: tx('Lire les figures de notes et de silences écrites, puis taper le rythme sans aide.'),
    explain: `<p>${tx`Sur la portée, la <strong>forme</strong> de la note donne sa durée : tête blanche sans hampe = <strong>ronde</strong> (4 temps) ; tête blanche avec hampe = <strong>blanche</strong> (2) ; tête noire = <strong>noire</strong> (1) ; un crochet = <strong>croche</strong> (½) ; deux crochets = <strong>double croche</strong> (¼). Un <strong>point</strong> ajoute la moitié de la valeur. Les silences ont aussi leur figure : <strong>soupir</strong> (1 temps), <strong>demi-soupir</strong> (½).`}</p>
      <p>${tx`Pour lire un rythme : repérez les notes longues, comptez les temps à voix haute, et tapez une seule fois par note.`}</p>`,
    demo: [], range: [55, 79], pass: 0.65,
    steps: (r) => {
      const bar = () => pick(r, RHYTHM_BANKS[pick(r, READ_BANKS)]);
      const out = [];
      for (let i = 0; i < 2; i++) {
        const p = bar();
        const n = rhythmOnsets(p).onsets.length;
        out.push(quiz(tx('Combien de frappes faut-il pour ce rythme ?'), choicesWith(r, String(n), ['2', '3', '4', '5', '6', '7', '8'].filter((x) => x !== String(n))), String(n), tx`Une frappe par note, aucune sur les silences : ${n}.`, { staff: rhythmStaff(p) }));
      }
      for (let i = 0; i < 2; i++) {
        const p = bar();
        const name = FIGURE[p[0]];
        out.push(quiz(tx('Quelle est cette figure ?'), choicesWith(r, name, Object.values(FIGURE)), name, `${name}${COLON}${DUR_TXT[Math.abs(p[0])]}${p[0] < 0 ? tx(' de silence') : ''}.`, { staff: rhythmStaff([p[0]]) }));
      }
      for (let i = 0; i < 3; i++) out.push({ type: 'rhythm', pattern: [...bar(), ...bar()], bpm: 66, notationOnly: true, barBeats: 4, prompt: tx('Lisez ce rythme sur la portée et tapez-le (une frappe par note).') });
      return out;
    },
    practice: [{ title: tx('Rythme avec croches'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 2, bpm: 66, seed: 508 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'le-05', title: tx('Lecture à vue : anticiper'), level: 3, minutes: 9,
    objective: tx('Déchiffrer une mélodie inconnue en gardant la pulsation.'),
    explain: `<p>${tx`En lecture à vue, l'œil lit <strong>un peu en avance</strong> sur les mains (une ou deux notes, puis une mesure). On ne s'arrête pas pour corriger : on garde la <strong>pulsation</strong>, quitte à manquer une note. Avant de commencer, 30 secondes d'observation : clé, armure, mesure, notes les plus hautes et les plus basses, rythmes difficiles.`}</p>`,
    demo: [], range: [55, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('En lecture à vue, si l\'on se trompe de note…'), [tx('on continue en gardant la pulsation'), tx('on recommence depuis le début'), tx('on s\'arrête pour corriger'), tx('on ralentit beaucoup')], tx('on continue en gardant la pulsation'), tx('La continuité prime.')),
      quiz(tx('Où regardent les yeux pendant que l\'on joue ?'), [tx('Un peu en avance sur les mains'), tx('Sur les mains'), tx('Sur la note jouée'), tx('Ailleurs')], tx('Un peu en avance sur les mains'), tx('Anticiper laisse le temps de préparer la suite.')),
      quiz(tx('Avant de déchiffrer, on observe…'), [tx('la clé, l\'armure, la mesure, l\'étendue et les rythmes difficiles'), tx('seulement le titre'), tx('le nombre de notes'), tx('rien')], tx('la clé, l\'armure, la mesure, l\'étendue et les rythmes difficiles'), tx('Trente secondes d\'observation suffisent.')),
      quiz(tx('Pour progresser en lecture à vue, il vaut mieux…'), [tx('lire chaque jour de courtes pièces faciles'), tx('lire une fois par mois une pièce difficile'), tx('apprendre par cœur'), tx('toujours regarder ses mains')], tx('lire chaque jour de courtes pièces faciles'), tx('Beaucoup de lecture facile et régulière.')),
    ]).concat([0, 1].map(() => {
      // petite mélodie inconnue en mouvements conjoints (pas de seconde, parfois de tierce), dans la position de Do
      let i = pick(r, [1, 2, 3]);
      const notes = [TREBLE[i]];
      for (let k = 0; k < 5; k++) {
        const moves = [-1, 1, -2, 2].filter((d) => i + d >= 0 && i + d <= 6);
        i += pick(r, moves);
        notes.push(TREBLE[i]);
      }
      return { type: 'seq', notes, prompt: tx('Déchiffrez ces six notes sans vous arrêter : lisez une note en avance.'), staff: { clef: 'treble', notes: notes.map((pitch) => ({ pitch, dur: 'q' })) } };
    })),
    practice: [{ title: tx('Lecture à vue, en mesure'), spec: { type: 'sight', engine: 2,key: 0, hands: 'R', level: 2, bpm: 60, seed: 505 }, goal: 75, mode: 'play' }, { title: tx('Lecture à vue en Sol majeur'), spec: { type: 'sight', engine: 2,key: 7, hands: 'R', level: 2, bpm: 60, seed: 506 }, goal: 75, mode: 'play' }],
  },
  {
    id: 'le-06', title: tx('Lire à deux mains'), level: 3, minutes: 9,
    objective: tx('Lire en même temps une mélodie et un accompagnement simple.'),
    explain: `<p>${tx`À deux mains, on lit <strong>verticalement</strong> : ce qui est aligné se joue ensemble. Commencez par lire la main gauche seule (souvent plus simple : notes longues, accords), puis la main droite, puis les deux, lentement. Repérez les moments où une main tient pendant que l'autre bouge.`}</p>`,
    demo: [], range: [40, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz(tx('Deux notes alignées verticalement sur la grande portée se jouent…'), [tx('ensemble'), tx('l\'une après l\'autre'), tx('à une octave de distance'), tx('à des tempos différents')], tx('ensemble'), tx('Lecture verticale.'))];
      for (let i = 0; i < 3; i++) {
        const lh = pick(r, [48, 53, 55]);
        const rh = pick(r, [64, 65, 67, 69, 72]);
        out.push({ type: 'chord', notes: [lh, rh], anyOctave: false, prompt: tx('Jouez ensemble les deux notes écrites.'), staff: { clef: 'grand', notes: [{ pitches: [rh, lh], dur: 'w' }] } });
      }
      out.push(quiz(tx('Pour lire à deux mains, on commence en général par…'), [tx('chaque main seule, puis ensemble lentement'), tx('les deux mains à pleine vitesse'), tx('la fin du morceau'), tx('la main la plus facile seulement')], tx('chaque main seule, puis ensemble lentement'), tx('Puis on rassemble, au ralenti.')));
      return out;
    },
    practice: [{ title: tx('Mélodie accompagnée (basse simple)'), spec: { type: 'accompanied', key: 0, prog: 'cadence', level: 1, bpm: 66, seed: 507 }, goal: 80 }],
  },
];

export const COORDINATION_COURSE = [
  {
    id: 'co-01', title: tx('Alterner les mains'), level: 1, minutes: 6,
    objective: tx('Passer d\'une main à l\'autre sans rupture de pulsation.'),
    explain: `<p>${tx`Beaucoup de pièces font <strong>alterner</strong> les mains : une phrase à droite, une réponse à gauche. Le secret : préparer la main qui va jouer <strong>pendant</strong> que l'autre joue, et garder la pulsation au moment du passage.`}</p>
      <p>${tx`Dans les exercices, chaque main joue trois notes de la position de Do (main gauche une octave plus bas). L'ordre des notes est vérifié : la dernière note d'une main et la première de l'autre doivent s'enchaîner comme dans une seule phrase.`}</p>`,
    demo: [{ label: tx('Main droite puis main gauche'), notes: [[60, 0, 0.5], [62, 0.5, 0.5], [64, 1, 1], [48, 2, 0.5], [50, 2.5, 0.5], [52, 3, 1]], bpm: 90 }],
    range: [43, 72], pass: 0.7,
    steps: (r) => [
      { type: 'seq', notes: [60, 62, 64, 48, 50, 52], prompt: tx('Main droite Do Ré Mi, puis main gauche Do Ré Mi (une octave plus bas), sans interruption.') },
      { type: 'seq', notes: [67, 65, 64, 55, 53, 52], prompt: tx('Main droite Sol Fa Mi, puis main gauche Sol Fa Mi.') },
      { type: 'seq', notes: [48, 52, 55, 60, 64, 67], prompt: tx('Cette fois, la main gauche commence : Do Mi Sol (grave), puis la main droite continue Do Mi Sol, comme une seule phrase.') },
      { type: 'seq', notes: [64, 52, 62, 50, 60, 48], prompt: tx('Écho : une note à droite, la même une octave plus bas à gauche (Mi, Mi, Ré, Ré, Do, Do).') },
      ...shuffle(r, [
        quiz(tx('Quand préparer la main qui va jouer ?'), [tx('Pendant que l\'autre main joue'), tx('Après un silence'), tx('Jamais'), tx('Au début du morceau seulement')], tx('Pendant que l\'autre main joue'), tx('Elle est prête au bon moment.')),
        quiz(tx('Au passage d\'une main à l\'autre, la pulsation…'), [tx('continue sans s\'arrêter'), tx('s\'arrête un temps'), tx('ralentit toujours'), tx('accélère')], tx('continue sans s\'arrêter'), tx('Le passage doit être inaudible.')),
      ]),
    ],
    practice: [{ title: tx('Lecture main gauche (alternance)'), spec: { type: 'reading', key: 0, hands: 'L', level: 1, length: 10, bpm: 60, seed: 601 }, goal: 85 }],
  },
  {
    id: 'co-02', title: tx('Mouvements parallèle et contraire'), level: 2, minutes: 7,
    objective: tx('Jouer les deux mains ensemble, dans le même sens puis en sens opposés.'),
    explain: `<p>${tx`<strong>Mouvement parallèle</strong> : les deux mains montent (ou descendent) ensemble. <strong>Mouvement contraire</strong> : elles s'écartent ou se rapprochent, en miroir — souvent plus facile au début, car les mêmes doigts jouent en même temps (le pouce avec le pouce).`}</p>
      <p>${tx`En mouvement parallèle, les doigts diffèrent d'une main à l'autre (5 à gauche avec 1 à droite) : c'est là que la coordination demande le plus d'attention. Jouez lentement et écoutez si les deux notes partent exactement ensemble.`}</p>`,
    demo: [
      { label: tx('Parallèle : Do Ré Mi aux deux mains'), notes: [[60, 0, 0.8], [48, 0, 0.8], [62, 0.8, 0.8], [50, 0.8, 0.8], [64, 1.6, 0.8], [52, 1.6, 0.8]], bpm: 80 },
      { label: tx('Contraire : la droite monte, la gauche descend'), notes: [[60, 0, 0.8], [48, 0, 0.8], [62, 0.8, 0.8], [47, 0.8, 0.8], [64, 1.6, 0.8], [45, 1.6, 0.8]], bpm: 80 },
    ],
    range: [43, 79], pass: 0.7,
    steps: (r) => [
      quiz(tx('En mouvement contraire depuis Do, les deux pouces jouent…'), [tx('ensemble'), tx('l\'un après l\'autre'), tx('jamais'), tx('à l\'octave')], tx('ensemble'), tx('Même doigt aux deux mains : c\'est le mouvement « miroir ».')),
      quiz(tx('Les deux mains montent ensemble : c\'est un mouvement…'), [tx('parallèle'), tx('contraire'), tx('oblique'), tx('chromatique')], tx('parallèle'), tx('Même direction.')),
      { type: 'chord', notes: [48, 60], prompt: tx('Jouez Do avec les deux mains (pouce droit, auriculaire gauche), une octave d\'écart.') },
      { type: 'chord', notes: [50, 62], prompt: tx('Puis Ré aux deux mains, ensemble.') },
      { type: 'chord', notes: [52, 64], prompt: tx('Puis Mi aux deux mains, ensemble.') },
    ],
    practice: [{ title: tx('Coordination : mouvements parallèle et contraire'), spec: { type: 'contrary', key: 0, hands: 'both', bpm: 56 }, goal: 85 }],
  },
  {
    id: 'co-03', title: tx('Mélodie et accompagnement'), level: 2, minutes: 8,
    objective: tx('Faire chanter la mélodie au-dessus d\'un accompagnement plus doux.'),
    explain: `<p>${tx`Quand la main droite joue la mélodie et la gauche l'accompagnement, la mélodie doit <strong>ressortir</strong> : un peu plus de poids dans la main droite, une main gauche plus légère. Travaillez d'abord la main gauche seule jusqu'à ce qu'elle soit automatique.`}</p>
      <p>${tx`Dans les étapes, chaque note de la mélodie est posée sur une basse (Do, Fa, Sol, Do : l'enchaînement I – IV – V – I). Les deux notes doivent être enfoncées ensemble ; la différence de volume se travaille ensuite avec un clavier sensible à la vélocité.`}</p>`,
    demo: [], range: [43, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Dans une mélodie accompagnée, la main qui joue l\'accompagnement est en général…'), [tx('plus douce'), tx('plus forte'), tx('aussi forte'), tx('muette')], tx('plus douce'), tx('La mélodie chante au-dessus.')),
      quiz(tx('Quelle main travailler seule d\'abord, le plus souvent ?'), [tx('L\'accompagnement (main gauche)'), tx('La mélodie seulement'), tx('Aucune'), tx('Les deux à pleine vitesse')], tx('L\'accompagnement (main gauche)'), tx('Une main gauche automatique libère l\'attention pour la mélodie.')),
      quiz(tx('Pour équilibrer les mains, on agit sur…'), [tx('le poids et la vitesse de la touche'), tx('la pédale uniquement'), tx('le tempo'), tx('le doigté')], tx('le poids et la vitesse de la touche'), tx('Plus de poids = plus de son.')),
    ]).concat([
      // une note de basse (main gauche) sous chaque note de la mélodie : Do – Fa – Sol – Do (I – IV – V – I)
      ...[[48, 64], [53, 65], [55, 67], [48, 72]].map(([lh, rh], i) => ({ type: 'chord', notes: [lh, rh], prompt: tx`${[tx('Do'), tx('Fa'), tx('Sol'), tx('Do')][i]} à la basse, mélodie au-dessus : jouez les deux ensemble (la mélodie un peu plus fort).`, staff: { clef: 'grand', notes: [{ pitches: [rh, lh], dur: 'w' }] } })),
    ]),
    practice: [{ title: tx('Mélodie accompagnée, basse et accords'), spec: { type: 'accompanied', key: 0, prog: 'cadence', level: 2, bpm: 66, seed: 603 }, goal: 80 }],
  },
  {
    id: 'co-04', title: tx('Rythmes différents entre les mains'), level: 3, minutes: 8,
    objective: tx('Tenir une note à une main pendant que l\'autre joue des valeurs plus courtes.'),
    explain: `<p>${tx`Souvent, une main joue des <strong>notes longues</strong> (accords, basses) pendant que l'autre joue des <strong>notes rapides</strong>. Comptez à voix haute, travaillez au métronome très lentement, et vérifiez que la note longue est bien <strong>tenue</strong> jusqu'au bout.`}</p>
      <p>${tx`Ce que vérifie l'exercice : l'ordre des attaques (d'abord la note tenue, puis les notes de l'autre main). La tenue elle-même n'est pas mesurée : écoutez-la, la note grave doit continuer de sonner sous les notes rapides.`}</p>`,
    demo: [], range: [43, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('La main gauche tient une blanche pendant que la droite joue des noires : combien de notes à droite pendant la blanche ?'), ['2', '1', '4', '3'], '2', tx('Blanche = 2 temps = 2 noires.')),
      quiz(tx('Et pendant une ronde de la main gauche, combien de croches à droite ?'), ['8', '4', '2', '16'], '8', tx('4 temps × 2 croches.')),
      quiz(tx('Pour travailler deux rythmes différents, on commence…'), [tx('très lentement, en comptant à voix haute'), tx('à pleine vitesse'), tx('sans métronome'), tx('avec une seule main seulement')], tx('très lentement, en comptant à voix haute'), tx('La coordination se construit au ralenti.')),
    ]).concat([
      // l'ordre des attaques est vérifié ; la tenue de la note longue est à surveiller soi-même
      { type: 'seq', notes: [48, 64, 65], prompt: tx('Main gauche : Do grave (blanche) — gardez-le enfoncé. Pendant ce temps, main droite : Mi puis Fa (deux noires).') },
      { type: 'seq', notes: [55, 67, 65, 64, 62], prompt: tx('Main gauche : Sol (ronde), tenu. Main droite pendant ce temps : Sol, Fa, Mi, Ré (quatre noires).') },
      { type: 'rhythm', pattern: [1, 0.5, 0.5, 1, 0.5, 0.5], bpm: 60, prompt: tx('Tapez le rythme de la main droite (noire, deux croches…) en comptant les temps de la main gauche à voix haute.') },
    ]),
    practice: [{ title: tx('Mélodie accompagnée (rythmes variés)'), spec: { type: 'accompanied', key: 7, prog: 'cadence', level: 3, bpm: 60, seed: 604 }, goal: 75 }],
  },
  {
    id: 'co-05', title: tx('Indépendance des mains'), level: 4, minutes: 8,
    objective: tx('Varier nuance et articulation d\'une main à l\'autre.'),
    explain: `<p>${tx`L'indépendance, c'est pouvoir jouer <strong>legato</strong> d'une main et <strong>staccato</strong> de l'autre, <strong>forte</strong> à droite et <strong>piano</strong> à gauche. Elle se travaille en isolant chaque difficulté : d'abord les notes, puis le rythme, puis l'articulation, puis la nuance.`}</p>
      <p>${tx`Les exercices alternent les mains note à note, puis les font aller en sens opposés, puis superposent une basse et un accord : trois façons de rendre chaque main autonome. Restez détendu : une main crispée entraîne l'autre.`}</p>`,
    demo: [], range: [43, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Pour travailler l\'indépendance, on ajoute les difficultés…'), [tx('une à une : notes, rythme, articulation, nuance'), tx('toutes en même temps'), tx('dans le désordre'), tx('jamais')], tx('une à une : notes, rythme, articulation, nuance'), tx('Chaque couche s\'ajoute à une base solide.')),
      quiz(tx('Main droite legato, main gauche staccato : la main gauche…'), [tx('joue court et détaché'), tx('joue lié'), tx('ne joue pas'), tx('joue plus fort')], tx('joue court et détaché'), tx('Staccato = détaché.')),
      quiz(tx('Un exercice utile pour l\'indépendance est…'), [tx('tenir une note d\'une main pendant que l\'autre joue'), tx('jouer les deux mains toujours à l\'unisson'), tx('jouer sans regarder la partition'), tx('changer de tempo souvent')], tx('tenir une note d\'une main pendant que l\'autre joue'), tx('La main qui tient reste immobile et détendue.')),
    ]).concat([
      { type: 'seq', notes: [48, 64, 52, 65, 55, 67], prompt: tx('Une note chacune : gauche Do, droite Mi, gauche Mi, droite Fa, gauche Sol, droite Sol — régulièrement.') },
      { type: 'seq', notes: [60, 48, 62, 47, 64, 45], prompt: tx('Mouvement contraire en alternance : la droite monte (Do Ré Mi) pendant que la gauche descend (Do Si La).') },
      { type: 'chord', notes: [43, 67, 71, 74], prompt: tx('Main gauche : Sol grave seul ; main droite : accord de Sol (Sol Si Ré). Tout ensemble.') },
    ]),
    practice: [{ title: tx('Agilité à deux mains'), spec: { type: 'hanon', key: 0, hands: 'both', bpm: 56 }, goal: 80, mode: 'play' }],
  },
];

export const TRAINING_COURSE = [
  {
    id: 'en-01', title: tx('Gagner en vitesse sans perdre en précision'), level: 3, minutes: 7,
    objective: tx('Augmenter le tempo par petites étapes, uniquement quand c\'est juste.'),
    explain: `<p>${tx`La vitesse vient de la <strong>régularité</strong>. Méthode : trouver le tempo où le passage est juste trois fois de suite, puis monter de <strong>5 %</strong> (ou 4 à 8 bpm) ; en cas d'erreurs, redescendre d'un cran. La boucle intelligente et le tempo adaptatif de PianoMaster appliquent ce principe.`}</p>`,
    demo: [], range: [55, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Quand augmenter le tempo ?'), [tx('Quand le passage est juste plusieurs fois de suite'), tx('Dès le premier essai'), tx('Après chaque erreur'), tx('Jamais')], tx('Quand le passage est juste plusieurs fois de suite'), tx('La précision d\'abord.')),
      quiz(tx('De combien augmenter à chaque étape ?'), [tx('Peu : environ 5 %'), tx('Du double'), tx('De 50 %'), tx('Au hasard')], tx('Peu : environ 5 %'), tx('Des petits pas stables.')),
      quiz(tx('En cas d\'erreurs répétées à un nouveau tempo, on…'), [tx('redescend d\'un cran'), tx('accélère encore'), tx('abandonne'), tx('change de morceau')], tx('redescend d\'un cran'), tx('On consolide avant de remonter.')),
    ]).concat([
      // d'abord juste et lent, puis la même régularité un petit cran plus vite
      { type: 'seq', notes: [60, 62, 64, 65, 67, 65, 64, 62, 60], prompt: tx('Lentement et sans erreur : Do Ré Mi Fa Sol Fa Mi Ré Do (doigts 1 2 3 4 5 4 3 2 1).') },
      { type: 'rhythm', pattern: [1, 1, 1, 1, 1, 1, 1, 1], bpm: 60, prompt: tx('Pulsation de départ : 60 bpm, huit frappes régulières.') },
      { type: 'rhythm', pattern: [1, 1, 1, 1, 1, 1, 1, 1], bpm: 66, prompt: tx('Un petit cran plus vite (+6 bpm) : 66 bpm, toujours aussi régulier.') },
    ]),
    practice: [{ title: tx('Agilité (Hanon n°1)'), spec: { type: 'hanon', key: 0, hands: 'R', bpm: 72 }, goal: 85, mode: 'play' }],
  },
  {
    id: 'en-02', title: tx('Précision et contrôle des erreurs'), level: 3, minutes: 7,
    objective: tx('Repérer, isoler et corriger durablement une erreur récurrente.'),
    explain: `<p>${tx`Une erreur répétée devient une habitude. Dès qu'elle revient : <strong>isoler</strong> le passage (2 à 4 notes autour de l'erreur), le jouer <strong>lentement</strong> et juste plusieurs fois, puis l'élargir à la mesure et le replacer dans la phrase. Les statistiques de PianoMaster indiquent les notes et passages à travailler.`}</p>`,
    demo: [], range: [55, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Face à une erreur qui revient, on commence par…'), [tx('isoler le passage et le jouer lentement'), tx('rejouer tout le morceau vite'), tx('ignorer l\'erreur'), tx('changer de doigté à chaque fois')], tx('isoler le passage et le jouer lentement'), tx('Petite zone, lentement, plusieurs fois juste.')),
      quiz(tx('Où voir les passages à travailler ?'), [tx('Dans les Statistiques (passages et notes à travailler)'), tx('Dans la Bibliothèque seulement'), tx('Nulle part'), tx('Dans l\'Aide')], tx('Dans les Statistiques (passages et notes à travailler)'), tx('Avec un bouton pour les boucler au ralenti.')),
      quiz(tx('Combien de répétitions justes avant d\'élargir le passage ?'), [tx('Plusieurs de suite (3 ou plus)'), tx('Une seule'), tx('Aucune'), tx('Cent')], tx('Plusieurs de suite (3 ou plus)'), tx('La répétition juste fixe le geste.')),
    ]).concat([
      // passage piège : le passage du pouce (Mi → Fa) isolé, puis replacé dans la gamme
      { type: 'seq', notes: [62, 64, 65, 67], prompt: tx('Passage isolé : Ré Mi Fa Sol, avec le pouce qui passe sous le 3e doigt sur Fa (doigts 2 3 1 2).') },
      { type: 'seq', notes: [62, 64, 65, 67], prompt: tx('Encore une fois, juste et lentement : la répétition juste fixe le geste.') },
      { type: 'seq', notes: [60, 62, 64, 65, 67, 69, 71, 72], prompt: tx('Replacez-le dans la gamme de Do majeur complète (1 2 3 1 2 3 4 5).') },
    ]),
    practice: [{ title: tx('Gamme de Ré majeur, deux octaves'), spec: { type: 'scale', key: 2, scale: 'major', hands: 'R', octaves: 2, bpm: 72, level: 3 }, goal: 90, mode: 'play' }],
  },
  {
    id: 'en-03', title: tx('Endurance adaptée'), level: 3, minutes: 5,
    objective: tx('Construire l\'endurance sans fatigue excessive ni douleur.'),
    explain: `<p>${tx`L'endurance se construit <strong>progressivement</strong> : allonger peu à peu la durée des passages enchaînés, avec des <strong>pauses</strong> régulières et des mains détendues. Une fatigue légère passe vite ; une <strong>douleur n'est jamais normale</strong> : on s'arrête.`}</p>
      <p>${tx`Organisez la séance en <strong>blocs courts</strong> (5 à 10 minutes) séparés par une vraie pause : mains posées sur les cuisses, épaules relâchées, quelques respirations. Alternez les mains et les difficultés plutôt que de répéter longtemps le même geste.`}</p>`,
    demo: [{ label: tx('Bloc régulier, sans crispation'), notes: [60, 62, 64, 65, 67, 65, 64, 62, 60].map((p, i) => [p, i * 0.5, 0.5]), bpm: 72 }],
    range: [43, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Pour gagner en endurance, on…'), [tx('allonge progressivement la durée de jeu, avec des pauses'), tx('joue deux heures d\'un coup'), tx('joue en serrant les doigts'), tx('saute l\'échauffement')], tx('allonge progressivement la durée de jeu, avec des pauses'), tx('Progressivité et pauses.')),
      quiz(tx('Une douleur au poignet pendant l\'exercice…'), [tx('impose de s\'arrêter'), tx('est normale'), tx('disparaît en jouant plus fort'), tx('est un bon signe')], tx('impose de s\'arrêter'), tx('La douleur n\'est jamais normale.')),
      quiz(tx('Pendant un long passage, les épaules restent…'), [tx('détendues'), tx('remontées'), tx('crispées'), tx('immobiles et dures')], tx('détendues'), tx('Relâcher entre les phrases.')),
      quiz(tx('Une bonne séance d\'endurance alterne…'), [tx('des blocs de jeu courts et de vraies pauses (mains relâchées)'), tx('une heure sans s\'arrêter'), tx('des exercices de plus en plus forts'), tx('la même note répétée longtemps')], tx('des blocs de jeu courts et de vraies pauses (mains relâchées)'), tx('Par exemple 5 à 10 minutes de jeu, puis une courte pause.')),
    ]).concat([
      { type: 'seq', notes: [60, 62, 64, 65, 67, 65, 64, 62, 60, 62, 64, 65, 67, 65, 64, 62, 60], prompt: tx('Bloc 1 : deux allers-retours Do → Sol → Do, sans crispation. Relâchez ensuite les mains quelques secondes.') },
      { type: 'seq', notes: [48, 50, 52, 53, 55, 53, 52, 50, 48, 50, 52, 53, 55, 53, 52, 50, 48], prompt: tx('Bloc 2 : la même chose à la main gauche (Do grave → Sol). Arrêtez-vous si une gêne apparaît.') },
    ]),
    practice: [{ title: tx('Agilité (Hanon n°1), main droite'), spec: { type: 'hanon', key: 0, hands: 'R', bpm: 60 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'en-04', title: tx('Préparer une évaluation'), level: 3, minutes: 6,
    objective: tx('Se préparer sereinement à un examen de niveau ou à une évaluation.'),
    explain: `<p>${tx`Quelques jours avant : jouer les épreuves <strong>à la vitesse demandée</strong>, en conditions réelles (une seule fois, sans s'arrêter), puis retravailler lentement ce qui a coincé. Le jour même : échauffement court, respiration, tempo un peu plus calme que d'habitude. Les examens de PianoMaster ont des critères fixes, affichés avant de commencer, et se repassent autant de fois que nécessaire.`}</p>`,
    demo: [], range: [55, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Avant un examen, on s\'entraîne…'), [tx('en conditions réelles, une fois, sans s\'arrêter'), tx('uniquement très lentement'), tx('jamais en entier'), tx('sans métronome ni bilan')], tx('en conditions réelles, une fois, sans s\'arrêter'), tx('Puis on retravaille lentement ce qui a coincé.')),
      quiz(tx('Les critères d\'un examen PianoMaster…'), [tx('sont fixes et affichés avant de commencer'), tx('changent selon vos réglages'), tx('sont secrets'), tx('dépendent du jour')], tx('sont fixes et affichés avant de commencer'), tx('Vos réglages personnels ne les modifient pas.')),
      quiz(tx('Après un examen non réussi…'), [tx('on peut le repasser ; rien n\'est perdu'), tx('il faut tout recommencer'), tx('le niveau est bloqué pour toujours'), tx('les leçons sont effacées')], tx('on peut le repasser ; rien n\'est perdu'), tx('Un bilan indique quoi travailler.')),
    ]).concat([
      // répétition générale : trois épreuves courtes, une seule fois, sans s'arrêter
      { type: 'seq', notes: [67, 69, 71, 72, 74, 76, 78, 79], prompt: tx('Répétition générale 1 : gamme de Sol majeur en montant (n\'oubliez pas le Fa♯), une seule fois.') },
      { type: 'chord', notes: [60, 64, 67], prompt: tx('Épreuve 2 : accord de Do majeur.') },
      { type: 'chord', notes: [57, 60, 64], prompt: tx('Puis La mineur.') },
      { type: 'rhythm', pattern: [1, 0.5, 0.5, 2, 1.5, 0.5, 2], bpm: 72, prompt: tx('Épreuve 3 : ce rythme, en mesure, sans recommencer.') },
    ]),
    practice: [{ title: tx('Ouvrir Niveaux et examens'), route: 'levels', goal: 0 }],
  },
];
