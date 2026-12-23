// PianoMaster — Module A (compléments) : installation, posture, premier clavier MIDI, échauffement et prévention.
// Module L : improvisation guidée et création (6 leçons). Étapes « free » : jouer librement dans un cadre (touches
// noires, pentatonique, blues…) — toute note du cadre est juste, seule une note hors cadre est signalée.

import { tx } from '../../Core/I18n/i18n.js';
import { quiz, shuffle, pick } from './course.js';

const free = (count, accept, prompt, extra = {}) => ({ type: 'free', count, accept, prompt, ...extra });
const BLACK_PCS = [1, 3, 6, 8, 10];
const C_PENTA = [0, 2, 4, 7, 9];
const C_MAJOR = [0, 2, 4, 5, 7, 9, 11];
const C_BLUES = [0, 3, 5, 6, 7, 10];
const keysIn = (set, lo = 55, hi = 79) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((p) => set.includes(p % 12));

export const BASICS_COURSE = [
  {
    id: 'ba-01', title: tx('S\'installer au piano : posture'), level: 0, minutes: 6,
    objective: tx('Régler le siège et adopter une posture souple et stable.'),
    explain: `<p>${tx`Une bonne posture évite la fatigue et rend le jeu plus facile :`}</p>
      <ul><li>${tx`<strong>Hauteur du siège</strong> : avant-bras à peu près horizontaux, coudes au niveau des touches ou légèrement au-dessus.`}</li>
      <li>${tx`<strong>Distance</strong> : assis sur la moitié avant du siège, coudes un peu en avant du buste ; on doit pouvoir atteindre les deux extrémités du clavier en se penchant légèrement.`}</li>
      <li>${tx`<strong>Dos</strong> droit sans raideur, <strong>épaules</strong> basses et relâchées, <strong>pieds</strong> à plat (le droit près de la pédale).`}</li>
      <li>${tx`<strong>Mains</strong> : doigts arrondis comme autour d'une balle, poignets souples au niveau des touches, on joue avec le bout des doigts.`}</li>
      <li>${tx`Placez-vous face au <strong>Do central</strong> (au milieu du clavier).`}</li></ul>`,
    demo: [], range: [48, 72], pass: 0.7,
    steps: (r) => [...shuffle(r, [
      quiz(tx('À quelle hauteur régler le siège ?'), [tx('Avant-bras à peu près horizontaux'), tx('Le plus bas possible'), tx('Coudes bien plus haut que les épaules'), tx('Peu importe')], tx('Avant-bras à peu près horizontaux'), tx('Coudes au niveau des touches ou légèrement au-dessus.')),
      quiz(tx('Comment placer les doigts ?'), [tx('Arrondis, jeu du bout des doigts'), tx('Tendus et à plat'), tx('Crispés'), tx('Seulement l\'index')], tx('Arrondis, jeu du bout des doigts'), tx('Comme si la main tenait une balle.')),
      quiz(tx('Les épaules doivent être…'), [tx('basses et relâchées'), tx('remontées'), tx('tendues vers l\'avant'), tx('appuyées sur le clavier')], tx('basses et relâchées'), tx('La tension des épaules gagne les bras et les mains.')),
      quiz(tx('Face à quelle note s\'asseoir ?'), [tx('Le Do central'), tx('La touche la plus grave'), tx('La touche la plus aiguë'), tx('N\'importe laquelle')], tx('Le Do central'), tx('Au milieu du clavier : les deux mains atteignent leurs registres.')),
      quiz(tx('Où s\'asseoir sur le siège ?'), [tx('Sur la moitié avant'), tx('Tout au fond, adossé'), tx('Debout'), tx('Sur le bord extrême')], tx('Sur la moitié avant'), tx('Le buste reste mobile pour atteindre les extrémités du clavier.')),
      quiz(tx('Les poignets…'), [tx('restent souples, au niveau des touches'), tx('sont posés sur le bois du piano'), tx('sont très hauts et raides'), tx('pendent sous le clavier')], tx('restent souples, au niveau des touches'), tx('Un poignet souple transmet le poids sans crispation.')),
    ]).slice(0, 5), { type: 'note', pitch: 60, prompt: tx('Asseyez-vous face au Do central et jouez-le (main droite, pouce).') }],
    practice: [],
  },
  {
    id: 'ba-02', title: tx('Brancher et régler un clavier MIDI'), level: 0, minutes: 6,
    objective: tx('Connecter un clavier MIDI, le choisir comme entrée et vérifier qu\'il fonctionne.'),
    explain: `<p>${tx`Un <strong>clavier MIDI</strong> se branche en USB (ou par une interface MIDI). PianoMaster le détecte : dans <strong>Clavier et son</strong>, choisissez-le comme <strong>entrée</strong> (ou « Tous les claviers ») et jouez une touche : son nom, son octave et sa <strong>vélocité</strong> (force de frappe, 1 à 127) s'affichent.`}</p>
      <p>${tx`Le son peut venir du synthétiseur de PianoMaster ou de votre instrument (sortie MIDI). Si vous entendez un léger retard, utilisez une sortie audio filaire et fermez les autres programmes audio. Une <strong>pédale</strong> de sustain branchée sur le clavier est aussi reconnue.`}</p>
      <p>${tx`Sans clavier MIDI, vous pouvez jouer avec le <strong>clavier d'ordinateur</strong> ou la souris : la plupart des leçons restent possibles (sauf celles qui mesurent la force de frappe).`}</p>`,
    demo: [], range: [48, 84], pass: 0.7,
    steps: (r) => [...shuffle(r, [
      quiz(tx('Où choisir le clavier MIDI utilisé ?'), [tx('Clavier et son (entrée MIDI)'), tx('Bibliothèque'), tx('Statistiques'), tx('Défis')], tx('Clavier et son (entrée MIDI)'), tx('Aussi dans Paramètres › Clavier MIDI.')),
      quiz(tx('La vélocité indique…'), [tx('la force (vitesse) de frappe de la touche'), tx('la hauteur de la note'), tx('la durée de la note'), tx('le tempo')], tx('la force (vitesse) de frappe de la touche'), tx('De 1 (très doux) à 127 (très fort).')),
      quiz(tx('Sans clavier MIDI, on peut jouer…'), [tx('avec le clavier d\'ordinateur ou la souris'), tx('uniquement écouter'), tx('rien du tout'), tx('seulement en examen')], tx('avec le clavier d\'ordinateur ou la souris'), tx('La force de frappe ne peut alors pas être mesurée.')),
      quiz(tx('Un retard entre la touche et le son vient souvent…'), [tx('de la sortie audio (sans fil, autres programmes)'), tx('du clavier qui est trop lourd'), tx('de la posture'), tx('du tempo')], tx('de la sortie audio (sans fil, autres programmes)'), tx('Préférez une sortie filaire.')),
      quiz(tx('Si rien ne se passe quand vous jouez, que vérifier d\'abord ?'), [tx('Que le clavier est branché et choisi comme entrée'), tx('La posture'), tx('Le thème de couleurs'), tx('Le niveau')], tx('Que le clavier est branché et choisi comme entrée'), tx('Le témoin « clavier connecté » en bas du menu l\'indique.')),
    ]).slice(0, 4), { type: 'note', accept: { kind: 'any' }, prompt: tx('Jouez une touche de votre choix : le son et l\'affichage confirment que le clavier fonctionne.') }],
    practice: [{ title: tx('Ouvrir la page Clavier et son'), route: 'devices', goal: 0 }],
  },
  {
    id: 'ba-03', title: tx('Échauffement, pauses et prévention'), level: 0, minutes: 5,
    objective: tx('Pratiquer sans douleur : échauffement, pauses, signaux d\'alerte.'),
    explain: `<p>${tx`Commencez par quelques minutes d'<strong>échauffement</strong> : exercices lents (position de cinq doigts, gammes), sans forcer. Faites une <strong>pause</strong> de quelques minutes toutes les 20 à 30 minutes ; plusieurs séances courtes valent mieux qu'une longue.`}</p>
      <p>${tx`Une <strong>douleur n'est jamais normale</strong> : en cas de douleur, de fourmillements ou de raideur, arrêtez-vous, relâchez, et demandez conseil à un professionnel de santé si elle persiste. La fatigue musculaire légère après un travail intense disparaît vite ; la douleur, non.`}</p>`,
    demo: [{ label: tx('Échauffement lent, cinq doigts'), notes: [60, 62, 64, 65, 67, 65, 64, 62, 60].map((p, i) => [p, i, 0.95]), bpm: 60 }],
    range: [43, 72], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Une douleur en jouant est…'), [tx('un signal pour s\'arrêter et demander conseil'), tx('normale quand on progresse'), tx('à ignorer'), tx('un signe de bonne technique')], tx('un signal pour s\'arrêter et demander conseil'), tx('La douleur n\'est jamais normale.')),
      quiz(tx('Pour progresser, mieux vaut…'), [tx('plusieurs séances courtes et régulières'), tx('une très longue séance par semaine'), tx('jouer jusqu\'à la douleur'), tx('ne jamais faire de pause')], tx('plusieurs séances courtes et régulières'), tx('La régularité compte plus que la durée.')),
      quiz(tx('Un bon échauffement…'), [tx('est lent et sans forcer'), tx('est le plus rapide possible'), tx('est inutile'), tx('se fait à pleine puissance')], tx('est lent et sans forcer'), tx('Quelques minutes d\'exercices lents.')),
      quiz(tx('Toutes les 20 à 30 minutes, il est conseillé de…'), [tx('faire une courte pause'), tx('accélérer'), tx('changer de clavier'), tx('jouer plus fort')], tx('faire une courte pause'), tx('Relâcher les mains, les épaules, et le regard.')),
    ]).concat([
      // l'échauffement lui-même, lent et sans forcer (une main, puis l'autre)
      { type: 'seq', notes: [60, 62, 64, 65, 67, 65, 64, 62, 60], prompt: tx('Échauffement, main droite : Do → Sol → Do, lentement, poignet souple. Relâchez la main ensuite.') },
      { type: 'seq', notes: [48, 50, 52, 53, 55, 53, 52, 50, 48], prompt: tx('Main gauche, même chose (Do grave → Sol → Do), sans crisper les épaules.') },
    ]),
    practice: [{ title: tx('Échauffement : cinq doigts, main droite'), spec: { type: 'fiveFinger', key: 0, hands: 'R', bpm: 56 }, goal: 80 }],
  },
];

export const IMPRO_COURSE = [
  {
    id: 'im-01', title: tx('Improviser sur les touches noires'), level: 0, minutes: 6,
    objective: tx('Oser jouer librement : sur les cinq touches noires, aucune note n\'est fausse.'),
    explain: `<p>${tx`Les cinq touches noires forment une <strong>gamme pentatonique</strong> : toutes les notes s'accordent entre elles. Jouez librement, lentement, en écoutant : répétez une petite idée, montez, descendez, laissez des silences. C'est déjà de l'improvisation !`}</p>
      <p>${tx`Ce que vérifie l'exercice : le nombre de notes jouées et qu'elles restent sur les touches noires (une touche blanche est signalée, sans effacer ce qui est déjà juste). Il ne juge pas la beauté de votre musique : c'est à vous de l'écouter. Idée de départ : trois notes qui montent, puis les mêmes trois notes qui descendent.`}</p>`,
    demo: [{ label: tx('Exemple d\'improvisation'), notes: [[66, 0, 1], [68, 1, 0.5], [70, 1.5, 0.5], [73, 2, 2], [70, 4, 0.5], [68, 4.5, 0.5], [66, 5, 1], [63, 6, 2]], bpm: 90 }],
    range: [54, 79], pass: 0.7,
    steps: (r) => [
      free(8, { kind: 'black', why: tx('Restez sur les touches noires : elles forment la gamme proposée.') }, tx('Improvisez 8 notes sur les touches noires.'), { show: keysIn(BLACK_PCS, 54, 79) }),
      free(12, { kind: 'black', why: tx('Restez sur les touches noires.') }, tx('Encore 12 notes : essayez de répéter une petite idée (motif) en la déplaçant.'), { show: keysIn(BLACK_PCS, 54, 79) }),
      quiz(tx('Pourquoi aucune note n\'est-elle « fausse » sur les touches noires ?'), [tx('Elles forment une gamme pentatonique'), tx('Elles sont plus fortes'), tx('Elles sont accordées différemment'), tx('C\'est un hasard')], tx('Elles forment une gamme pentatonique'), tx('Cinq notes sans demi-ton dissonant entre elles.')),
    ],
    practice: [],
  },
  {
    id: 'im-02', title: tx('Questions et réponses'), level: 1, minutes: 7,
    objective: tx('Répondre à une phrase musicale par une autre, dans la pentatonique de Do.'),
    explain: `<p>${tx`Comme dans une conversation, une phrase « <strong>question</strong> » reste en suspens (elle se termine sur une note autre que Do) et une phrase « <strong>réponse</strong> » conclut (elle se termine sur <strong>Do</strong>). Utilisez la pentatonique de Do : <strong>Do Ré Mi Sol La</strong>.`}</p>
      <p>${tx`Pour que la réponse « réponde » vraiment, reprenez un élément de la question (son rythme, ses premières notes, sa direction) et changez la fin pour retomber sur Do. L'exercice vérifie que vos notes restent dans la pentatonique ; l'enchaînement question-réponse, lui, s'écoute : enregistrez-vous dans le Mode libre pour comparer.`}</p>`,
    demo: [{ label: tx('Question puis réponse'), notes: [[60, 0, 1], [62, 1, 1], [64, 2, 1], [67, 3, 1], [69, 4, 1], [67, 5, 1], [64, 6, 1], [62, 7, 1], [60, 8, 2]], bpm: 90 }],
    range: [55, 79], pass: 0.7,
    steps: (r) => {
      const q = shuffle(r, [[60, 62, 64, 67], [64, 67, 69, 67], [67, 64, 62, 64], [60, 64, 67, 69]])[0];
      return [
        { type: 'seq', notes: q, prompt: tx('Jouez cette question (elle reste en suspens).'), listen: q, melodic: true },
        free(6, { kind: 'inSet', set: C_PENTA, why: tx('Restez dans la pentatonique de Do : Do Ré Mi Sol La.') }, tx('Répondez librement par 6 notes de la pentatonique de Do ; terminez de préférence sur Do.'), { show: keysIn(C_PENTA) }),
        quiz(tx('Une phrase « réponse » se termine souvent…'), [tx('sur la tonique (Do)'), tx('sur n\'importe quelle note'), tx('sur une note très aiguë'), tx('par un silence long')], tx('sur la tonique (Do)'), tx('La tonique donne la sensation de conclusion.')),
        quiz(tx('Quelles sont les notes de la pentatonique de Do ?'), [tx('Do Ré Mi Sol La'), tx('Do Ré Mi Fa Sol'), tx('Do Mi Sol Si'), tx('Do Ré Fa Sol La')], tx('Do Ré Mi Sol La'), tx('La gamme de Do majeur sans Fa ni Si.')),
      ];
    },
    practice: [{ title: tx('Créer et enregistrer sa réponse (Mode libre)'), route: 'compose', goal: 0 }],
  },
  {
    id: 'im-03', title: tx('Mélodie sur une basse'), level: 2, minutes: 8,
    objective: tx('Improviser une mélodie dans la gamme de Do pendant que la main gauche tient la basse.'),
    explain: `<p>${tx`La main gauche joue une note longue de basse (Do, puis Fa, puis Sol, puis Do : les accords I, IV, V, I). La main droite improvise dans la <strong>gamme de Do majeur</strong>. Les notes de l'accord en cours (Do–Mi–Sol sur Do, Fa–La–Do sur Fa, Sol–Si–Ré sur Sol) sonnent le plus « posées » : visez-les sur les temps forts.`}</p>`,
    demo: [{ label: tx('Basse Do – Fa – Sol – Do'), notes: [[36, 0, 4], [41, 4, 4], [43, 8, 4], [36, 12, 4]], bpm: 90 }],
    range: [36, 84], pass: 0.7,
    steps: (r) => [
      { type: 'seq', notes: [36, 41, 43, 36], prompt: tx('Main gauche : jouez la basse Do – Fa – Sol – Do.') },
      free(10, { kind: 'inSet', set: C_MAJOR, why: tx('Restez dans la gamme de Do (touches blanches).') }, tx('Main droite : improvisez 10 notes dans la gamme de Do (touches blanches).'), { show: keysIn(C_MAJOR, 60, 84) }),
      quiz(tx('Sur la basse Fa, quelles notes sonnent le plus « posées » ?'), [tx('Fa La Do'), tx('Si Ré Fa'), tx('Mi Sol Si'), tx('Ré Fa La')], tx('Fa La Do'), tx('Les notes de l\'accord de Fa majeur (IV).')),
      quiz(tx('Sur la basse Sol, l\'accord est…'), [tx('Sol Si Ré (V)'), tx('Do Mi Sol (I)'), tx('Fa La Do (IV)'), tx('La Do Mi')], tx('Sol Si Ré (V)'), tx('Le Ve degré, la dominante.')),
    ],
    practice: [{ title: tx('Mélodie accompagnée (exercice)'), spec: { type: 'accompanied', key: 0, prog: 'cadence', level: 1, bpm: 72, seed: 31 }, goal: 80 }],
  },
  {
    id: 'im-04', title: tx('Motifs et variations'), level: 2, minutes: 7,
    objective: tx('Créer un motif et le varier : répétition, transposition, rythme, inversion.'),
    explain: `<p>${tx`Un <strong>motif</strong> est une petite idée de 3 ou 4 notes. On le développe en le <strong>répétant</strong>, en le <strong>transposant</strong> (le même dessin plus haut ou plus bas), en changeant son <strong>rythme</strong>, ou en l'<strong>inversant</strong> (ce qui montait descend). La plupart des mélodies célèbres sont construites ainsi.`}</p>`,
    demo: [{ label: tx('Motif Do–Ré–Mi, puis transposé sur Ré–Mi–Fa'), notes: [[60, 0, 0.5], [62, 0.5, 0.5], [64, 1, 1], [62, 2, 0.5], [64, 2.5, 0.5], [65, 3, 1]], bpm: 90 }],
    range: [55, 79], pass: 0.7,
    steps: (r) => {
      const motif = pick(r, [[60, 62, 64], [60, 64, 62], [64, 62, 60], [60, 64, 67]]);
      const up = motif.map((p) => p + (p % 12 === 4 || p % 12 === 11 ? 1 : 2)); // un degré plus haut dans la gamme de Do
      return [
        { type: 'seq', notes: motif, prompt: tx('Jouez le motif.'), listen: motif, melodic: true },
        { type: 'seq', notes: up, prompt: tx('Jouez le même motif un degré plus haut (transposé dans la gamme de Do).') },
        quiz(tx('Transposer un motif, c\'est…'), [tx('rejouer le même dessin plus haut ou plus bas'), tx('le jouer plus fort'), tx('le jouer à l\'envers dans le temps'), tx('en changer toutes les notes au hasard')], tx('rejouer le même dessin plus haut ou plus bas'), tx('Le contour est conservé.')),
        quiz(tx('Un motif qui « monte puis monte », inversé (renversé), devient…'), [tx('descend puis descend'), tx('monte puis monte'), tx('reste sur place'), tx('monte puis descend')], tx('descend puis descend'), tx('L\'inversion retourne la direction de chaque intervalle.')),
        free(8, { kind: 'inSet', set: C_MAJOR, why: tx('Restez dans la gamme de Do.') }, tx('À vous : inventez un motif de trois notes et répétez-le en le variant (8 notes au total, gamme de Do).'), { show: keysIn(C_MAJOR) }),
      ];
    },
    practice: [{ title: tx('Composer et enregistrer ses motifs (Mode libre)'), route: 'compose', goal: 0 }],
  },
  {
    id: 'im-05', title: tx('Le blues'), level: 3, minutes: 9,
    objective: tx('Connaître la grille de blues en 12 mesures et improviser avec la gamme blues de Do.'),
    explain: `<p>${tx`La <strong>grille de blues</strong> classique compte <strong>12 mesures</strong> : 4 mesures sur I (Do), 2 sur IV (Fa), 2 sur I, 1 sur V (Sol), 1 sur IV, 2 sur I. La <strong>gamme blues</strong> de Do : <strong>Do Mi♭ Fa Fa♯ Sol Si♭</strong>. Sa « blue note » (Fa♯) donne la couleur caractéristique : passez dessus sans vous y arrêter.`}</p>`,
    demo: [{ label: tx('Gamme blues de Do'), notes: [60, 63, 65, 66, 67, 70, 72].map((p, i) => [p, i * 0.5, 0.5]), bpm: 90 }],
    range: [55, 79], pass: 0.7,
    steps: (r) => [
      quiz(tx('Combien de mesures dans une grille de blues classique ?'), ['12', '8', '16', '4'], '12', tx('Le « 12 mesures » : I I I I · IV IV I I · V IV I I.')),
      quiz(tx('Quelles sont les notes de la gamme blues de Do ?'), [tx('Do Mi♭ Fa Fa♯ Sol Si♭'), tx('Do Ré Mi Fa Sol La Si'), tx('Do Ré Mi Sol La'), tx('Do Mi Sol Si♭')], tx('Do Mi♭ Fa Fa♯ Sol Si♭'), tx('La pentatonique mineure (Do Mi♭ Fa Sol Si♭) plus la « blue note » Fa♯.')),
      quiz(tx('Dans la grille, la 9e mesure est sur…'), [tx('V (Sol)'), tx('I (Do)'), tx('IV (Fa)'), tx('VI (La)')], tx('V (Sol)'), tx('Mesures 9 et 10 : V puis IV, avant le retour sur I.')),
      free(12, { kind: 'inSet', set: C_BLUES, why: tx('Restez dans la gamme blues de Do (touches marquées).') }, tx('Improvisez 12 notes avec la gamme blues de Do.'), { show: keysIn(C_BLUES) }),
    ],
    practice: [],
  },
  {
    id: 'im-06', title: tx('Composer une petite pièce'), level: 2, minutes: 10,
    objective: tx('Assembler motifs, réponses et accords en une courte composition, puis l\'enregistrer.'),
    explain: `<p>${tx`Une courte pièce peut suivre la forme <strong>A – B – A</strong> : une première idée (A, 4 mesures), une idée contrastante (B, 4 mesures, par exemple plus aiguë ou sur d'autres accords), puis le retour de A. Accompagnez avec les accords I, IV, V et finissez sur I.`}</p>
      <p>${tx`Dans le <strong>Mode libre</strong>, enregistrez au clavier, corrigez les notes, ajoutez accords et silences, réglez le tempo, puis exportez en MIDI ou envoyez la pièce à la bibliothèque pour l'apprendre.`}</p>`,
    demo: [], range: [48, 84], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('La forme A – B – A signifie…'), [tx('une idée, une idée contrastante, retour de la première'), tx('trois idées identiques'), tx('deux idées seulement'), tx('aucune répétition')], tx('une idée, une idée contrastante, retour de la première'), tx('Une forme simple et équilibrée, très courante.')),
      quiz(tx('Pour conclure une pièce en Do majeur, on termine en général sur…'), [tx('l\'accord de Do (I)'), tx('l\'accord de Sol (V)'), tx('un silence'), tx('l\'accord de Fa (IV)')], tx('l\'accord de Do (I)'), tx('Le retour sur I donne la sensation de fin.')),
      quiz(tx('Où enregistrer et corriger sa composition ?'), [tx('Dans le Mode libre'), tx('Dans les Statistiques'), tx('Dans les Défis'), tx('Ce n\'est pas possible')], tx('Dans le Mode libre'), tx('Enregistrement, grille de notes, accords, export MIDI.')),
      quiz(tx('Une partie B contrastante peut…'), [tx('être plus aiguë ou utiliser d\'autres accords'), tx('être identique à A'), tx('être silencieuse'), tx('n\'avoir qu\'une note')], tx('être plus aiguë ou utiliser d\'autres accords'), tx('Le contraste met A en valeur à son retour.')),
    ]),
    practice: [{ title: tx('Composer dans le Mode libre'), route: 'compose', goal: 0 }],
  },
];
