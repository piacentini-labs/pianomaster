// PianoMaster — Modules C et J : symboles de la partition, forme et interprétation (11 leçons)
// Nuances, soufflets, articulations, liaisons, reprises (calculées), D.C. / D.S. / Coda (calculés), termes de tempo,
// pédale et ornements, phrasé. Les étapes « vélocité » (jouer doucement / fort) demandent un clavier MIDI sensible à la
// force de frappe : sans lui, elles peuvent être passées sans être comptées.

import { quiz, exactStep, shuffle, pick, choicesWith } from './course.js';

export const DYNAMICS = [
  ['pp', 'pianissimo', 'très doux'], ['p', 'piano', 'doux'], ['mp', 'mezzo piano', 'moyennement doux'],
  ['mf', 'mezzo forte', 'moyennement fort'], ['f', 'forte', 'fort'], ['ff', 'fortissimo', 'très fort'],
];
// du plus lent au plus rapide (ordre usuel)
export const TEMPI = [['Largo', 'large, très lent'], ['Adagio', 'lent'], ['Andante', 'allant, d\'un pas tranquille'], ['Moderato', 'modéré'], ['Allegro', 'rapide, joyeux'], ['Presto', 'très rapide']];

/**
 * Ordre de jeu d'une structure de reprises. Éléments : { m: 'A' } mesure ; { start: true } |: ; { end: true } :| ;
 * { volta: 1 | 2 } début de 1re / 2e fois ; { fine: true } ; { dc: 'fine' } D.C. al Fine ; { segno: true } 𝄋 ;
 * { toCoda: true } ; { ds: 'coda' } D.S. al Coda ; { coda: true } 𝄌. Les reprises sont jouées une seule fois.
 */
export function playOrder(items) {
  const out = [];
  let i = 0;
  let repeated = false;
  let jumped = false;
  let repeatStart = 0;
  const findIndex = (pred) => items.findIndex(pred);
  let guard = 0;
  while (i < items.length && guard++ < 500) {
    const it = items[i];
    if (it.start) repeatStart = i;
    if (it.volta === 1 && repeated) { i = findIndex((x) => x.volta === 2); continue; }
    if (it.m) out.push(it.m);
    if (it.end && !repeated) { repeated = true; i = repeatStart; continue; }
    if (it.fine && jumped) break;
    if (it.toCoda && jumped) { i = findIndex((x) => x.coda); continue; }
    if (it.dc && !jumped) { jumped = true; i = 0; continue; }
    if (it.ds && !jumped) { jumped = true; i = findIndex((x) => x.segno); continue; }
    if (it.coda && !jumped) break; // la coda ne se joue qu'après le saut
    i++;
  }
  return out;
}

/** Écriture lisible d'une structure (pour la question). */
export function structureText(items) {
  return items.map((it) => {
    if (it.m) return it.m;
    if (it.start) return '𝄆';
    if (it.end) return '𝄇';
    if (it.volta) return `[${it.volta}.`;
    if (it.fine) return '(Fine)';
    if (it.dc) return 'D.C. al Fine';
    if (it.segno) return '𝄋';
    if (it.toCoda) return '(vers la Coda ⊕)';
    if (it.ds) return 'D.S. al Coda';
    if (it.coda) return '⊕ Coda';
    return '';
  }).join(' ');
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
function repeatQuestion(r, kind) {
  const L = shuffle(r, LETTERS).slice(0, 5).sort();
  const forms = {
    simple: [{ start: true }, { m: L[0] }, { m: L[1] }, { end: true }, { m: L[2] }],
    volta: [{ start: true }, { m: L[0] }, { volta: 1 }, { m: L[1] }, { end: true }, { volta: 2 }, { m: L[2] }],
    dcFine: [{ m: L[0] }, { m: L[1] }, { fine: true }, { m: L[2] }, { m: L[3] }, { dc: 'fine' }],
    dsCoda: [{ m: L[0] }, { segno: true }, { m: L[1] }, { toCoda: true }, { m: L[2] }, { ds: 'coda' }, { coda: true }, { m: L[3] }],
  };
  const items = forms[kind];
  const answer = playOrder(items).join(' ');
  const naive = items.filter((x) => x.m).map((x) => x.m).join(' ');
  const variants = [naive, `${answer} ${L[0]}`, answer.split(' ').slice(0, -1).join(' '), answer.split(' ').reverse().join(' ')].filter((x) => x && x !== answer);
  return quiz(`Dans quel ordre joue-t-on : ${structureText(items)} ?`, choicesWith(r, answer, [answer, ...new Set(variants)]), answer,
    { simple: 'Les barres de reprise font rejouer une fois le passage encadré.', volta: 'Au second passage, on saute la 1re fois et on joue la 2e fois.', dcFine: 'D.C. (da capo) : retour au début, puis arrêt au mot Fine.', dsCoda: 'D.S. (dal segno) : retour au signe 𝄋, puis au renvoi « vers la Coda » on saute à la Coda.' }[kind]);
}

const vel = (prompt, extra) => ({ type: 'velocity', pitch: 60, prompt, ...extra });

/**
 * Phrases de quatre notes (Do majeur, autour du Do central), de dessins bien distincts : elles servent à construire des
 * formes entendues (AB, ABA…). Dans une écoute, `null` est un silence d'une note entre deux phrases.
 */
export const PHRASES = [
  [60, 62, 64, 67], // montée
  [72, 71, 69, 67], // descente
  [60, 64, 67, 72], // arpège
  [64, 65, 64, 62], // broderie
  [67, 67, 69, 67], // note répétée
  [60, 67, 65, 64], // saut puis descente
];
export const FORMS = { AB: ['A', 'B'], ABA: ['A', 'B', 'A'], AAB: ['A', 'A', 'B'], AABA: ['A', 'A', 'B', 'A'] };
/** Suite de notes d'une forme : phrases séparées par un silence. */
export const formNotes = (form, a, b) => FORMS[form].flatMap((x, i) => [...(i ? [null] : []), ...(x === 'A' ? a : b)]);
const DIATONIC = [0, 2, 4, 5, 7, 9, 11];
const degree = (p, d) => { let q = p + d; while (!DIATONIC.includes(((q % 12) + 12) % 12)) q += d; return q; };
/** Variante d'une phrase : une seule note changée (la 3e, d'un degré de Do majeur vers le haut, ou vers le bas si aiguë). */
export const nearPhrase = (p) => p.map((x, i) => (i === 2 ? degree(x, x >= 72 ? -1 : 1) : x));

export const SYMBOLS_COURSE = [
  {
    id: 'sy-01', title: 'Les nuances', level: 1, minutes: 7,
    objective: 'Lire les nuances de pianissimo à fortissimo et les jouer.',
    explain: `<p>Les <strong>nuances</strong> indiquent la force du son, en italien : <strong>pp</strong> pianissimo (très doux), <strong>p</strong> piano (doux), <strong>mp</strong> mezzo piano (moyennement doux), <strong>mf</strong> mezzo forte (moyennement fort), <strong>f</strong> forte (fort), <strong>ff</strong> fortissimo (très fort).</p>
      <p>Au piano, la force dépend de la <strong>vitesse</strong> de la touche, pas de la pression : pour jouer fort, on laisse tomber le poids du bras ; pour jouer doux, on accompagne la touche lentement. Sans crispation.</p>`,
    demo: [{ label: 'Le même Do, de pp à ff', notes: [[60, 0, 0.8, 25], [60, 1, 0.8, 45], [60, 2, 0.8, 62], [60, 3, 0.8, 80], [60, 4, 0.8, 100], [60, 5, 0.8, 120]], bpm: 70 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (const [sym, it, fr] of shuffle(r, DYNAMICS).slice(0, 3)) out.push(quiz(`Que signifie « ${sym} » ?`, choicesWith(r, fr, DYNAMICS.map((d) => d[2])), fr, `${sym} = ${it} : ${fr}.`));
      for (let i = 0; i < 2; i++) {
        const [a, b] = shuffle(r, DYNAMICS.map((_, k) => k)).slice(0, 2);
        out.push(quiz(`Laquelle est la plus forte ?`, [DYNAMICS[a][0], DYNAMICS[b][0]], DYNAMICS[Math.max(a, b)][0], 'Du plus doux au plus fort : pp, p, mp, mf, f, ff.'));
      }
      out.push(vel('Jouez Do central piano (doucement).', { max: 55 }));
      out.push(vel('Jouez Do central forte (fort, sans crispation).', { min: 85 }));
      return out;
    },
    practice: [],
  },
  {
    id: 'sy-02', title: 'Crescendo et decrescendo', level: 1, minutes: 5,
    objective: 'Reconnaître les soufflets et les indications de changement progressif de nuance.',
    explain: `<p>Un <strong>crescendo</strong> (cresc., soufflet ouvrant <strong>&lt;</strong>) : en augmentant progressivement le son. Un <strong>decrescendo</strong> ou <strong>diminuendo</strong> (decresc., dim., soufflet fermant <strong>&gt;</strong>) : en diminuant. Un <strong>subito</strong> (sub. p) demande un changement soudain.</p>
      <p>Au piano, le volume dépend de la <strong>vitesse</strong> à laquelle la touche est enfoncée (pas de la force qu'on garde ensuite) : un crescendo se prépare en enfonçant chaque touche un peu plus vite. Les trois paliers de la leçon (doux, moyen, fort) sont mesurés par un clavier MIDI sensible à la vélocité ; sans lui, ces étapes peuvent être passées sans pénalité.</p>`,
    demo: [{ label: 'Crescendo puis decrescendo', notes: [30, 45, 60, 75, 90, 105, 90, 75, 60, 45, 30].map((v, i) => [64, i * 0.4, 0.38, v]), bpm: 80 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz('Le soufflet qui s\'ouvre (<) signifie…', ['crescendo : de plus en plus fort', 'decrescendo : de plus en plus doux', 'accent', 'ralentir'], 'crescendo : de plus en plus fort', 'Le soufflet s\'ouvre comme le son qui grandit.'),
      quiz('« dim. » signifie…', ['diminuendo : de plus en plus doux', 'diminué (accord)', 'plus lent', 'plus court'], 'diminuendo : de plus en plus doux', 'Diminuendo = decrescendo.'),
      quiz('« sub. p » signifie…', ['soudain piano', 'progressivement piano', 'très fort', 'pédale'], 'soudain piano', 'Subito : immédiatement.'),
      quiz('Pendant un crescendo de quatre mesures, le son…', ['augmente progressivement', 'devient fort dès la première note', 'reste égal', 'diminue'], 'augmente progressivement', 'Doser la progression jusqu\'au point culminant.'),
      quiz('Le soufflet qui se referme (>) sous plusieurs notes signifie…', ['decrescendo', 'crescendo', 'accent', 'staccato'], 'decrescendo', 'Sous une seule note, > est un accent ; sous plusieurs notes, c\'est un decrescendo.'),
    ]).slice(0, 4).concat([
      // crescendo en trois paliers mesurés (clavier MIDI sensible à la vélocité ; étapes non comptées sans lui)
      vel('Crescendo, palier 1 : jouez Do central piano (doux).', { max: 55 }),
      vel('Palier 2 : un peu plus fort, mezzo forte.', { min: 56, max: 89 }),
      vel('Palier 3 : forte (fort), au sommet du crescendo.', { min: 90 }),
    ]),
    practice: [],
  },
  {
    id: 'sy-03', title: 'Articulations : legato, staccato, accent, tenuto', level: 1, minutes: 7,
    objective: 'Lire et jouer les principales articulations.',
    explain: `<p><strong>Legato</strong> (lié, souvent indiqué par une liaison) : on enchaîne les notes sans silence, la touche suivante s'enfonce quand la précédente se relève. <strong>Staccato</strong> (point au-dessus ou au-dessous de la note) : détaché, court. <strong>Accent</strong> (&gt;) : la note est plus appuyée. <strong>Tenuto</strong> (petit trait) : tenir toute la valeur, avec un léger poids. <strong>Marcato</strong> (^) : très marqué.</p>`,
    demo: [{ label: 'Legato puis staccato', notes: [[60, 0, 0.98], [62, 1, 0.98], [64, 2, 0.98], [60, 4, 0.3], [62, 5, 0.3], [64, 6, 0.3]], bpm: 100 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => {
      const bank = [['un point au-dessus de la note', 'staccato : détaché, court'], ['un petit trait horizontal au-dessus de la note', 'tenuto : tenir toute la valeur'], ['le signe > au-dessus d\'une note', 'accent : note appuyée'], ['une liaison courbe entre des notes différentes', 'legato : jouer lié'], ['le signe ^ au-dessus d\'une note', 'marcato : très marqué']];
      return shuffle(r, bank).slice(0, 4).map(([sign, meaning]) => quiz(`Que demande ${sign} ?`, choicesWith(r, meaning, bank.map((b) => b[1])), meaning, meaning.charAt(0).toUpperCase() + meaning.slice(1) + '.'))
        .concat([quiz('Jouer legato, c\'est…', ['enfoncer la touche suivante au moment où l\'on relève la précédente', 'lever la main entre chaque note', 'jouer très fort', 'utiliser seulement le pouce'], 'enfoncer la touche suivante au moment où l\'on relève la précédente', 'Le son est continu, sans trou.')]);
    },
    practice: [],
  },
  {
    id: 'sy-04', title: 'Reprises et 1re / 2e fois', level: 2, minutes: 8,
    objective: 'Suivre correctement les barres de reprise et les fins différentes.',
    explain: `<p>Les <strong>barres de reprise</strong> 𝄆 … 𝄇 encadrent un passage à jouer deux fois. S'il n'y a pas de barre ouvrante, on reprend depuis le début. Les <strong>cases de 1re et 2e fois</strong> ([1. et [2.) donnent deux fins différentes : la première fois on joue la case 1, puis on reprend ; la seconde fois on <strong>saute</strong> la case 1 et on joue la case 2.</p>`,
    demo: [], range: [55, 72], pass: 0.7,
    steps: (r) => [repeatQuestion(r, 'simple'), repeatQuestion(r, 'volta'), repeatQuestion(r, 'simple'), repeatQuestion(r, 'volta'),
      quiz('Une barre de reprise 𝄇 sans barre ouvrante avant elle : on reprend…', ['depuis le début', 'depuis la mesure précédente', 'jamais', 'à la fin'], 'depuis le début', 'Sans 𝄆, la reprise part du début du morceau.')],
    practice: [],
  },
  {
    id: 'sy-11', title: 'La forme d\'une pièce : motifs, phrases, AB, ABA', level: 2, minutes: 9,
    objective: 'Repérer motifs et phrases, et reconnaître à l\'écoute les formes AB, ABA, AAB et AABA.',
    explain: `<p>Une pièce se construit comme un texte. Le <strong>motif</strong> est la plus petite idée reconnaissable (quelques notes) ; la <strong>phrase</strong> est une idée complète, souvent de 4 mesures, qui se termine par une respiration ; les phrases s'assemblent en <strong>sections</strong>.</p>
      <p>On nomme les sections par des lettres : une section nouvelle reçoit une nouvelle lettre, une section qui revient garde la sienne. <strong>AB</strong> (forme binaire) : deux parties différentes. <strong>ABA</strong> (forme ternaire) : une idée, un contraste, le retour de l'idée — très fréquent dans les menuets et les chansons. <strong>AABA</strong> : forme de nombreuses chansons. Le <strong>rondo</strong> fait revenir un refrain entre des couplets : ABACA…</p>
      <p>Pourquoi c'est utile : repérer ce qui revient divise le travail (une section A apprise sert plusieurs fois) et aide à mémoriser. Dans les écoutes, chaque phrase dure quatre notes et un court silence sépare les phrases.</p>`,
    demo: [{ label: 'Forme ABA : montée, descente, montée', notes: formNotes('ABA', PHRASES[0], PHRASES[1]).map((p, i) => [p, i * 0.6, 0.55]).filter(([p]) => p != null), bpm: 80 }],
    range: [55, 76], pass: 0.6,
    steps: (r) => {
      const [ia, ib] = shuffle(r, PHRASES.map((_, k) => k)).slice(0, 2);
      const [a, b] = [PHRASES[ia], PHRASES[ib]];
      const [f1, f2] = shuffle(r, Object.keys(FORMS)).slice(0, 2);
      const same = r() < 0.5;
      const c = PHRASES[(ib + 1) % PHRASES.length];
      return [
        quiz('La plus petite idée musicale reconnaissable s\'appelle…', ['un motif', 'une section', 'une coda', 'une mesure'], 'un motif', 'Le motif : quelques notes qu\'on reconnaît quand elles reviennent.'),
        quiz('Dans la forme ABA, la troisième partie…', ['reprend la première', 'est toujours nouvelle', 'est un silence', 'est plus lente obligatoirement'], 'reprend la première', 'A revient après le contraste B.'),
        quiz('Un rondo fait alterner…', ['un refrain qui revient et des couplets différents', 'deux tempos', 'deux mains', 'deux nuances'], 'un refrain qui revient et des couplets différents', 'Forme ABACA… : le refrain A revient entre les couplets.'),
        quiz('Écoutez ces deux phrases : sont-elles identiques ?', ['Identiques', 'Différentes'], same ? 'Identiques' : 'Différentes',
          same ? 'Les deux phrases ont les mêmes notes.' : 'Une seule note change, la troisième : écoutez le milieu de la phrase.', { listen: [...a, null, ...(same ? a : nearPhrase(a))], melodic: true }),
        quiz('Écoutez : quelle est la forme de ce passage ?', Object.keys(FORMS), f1, `Forme ${f1} : ${FORMS[f1].join(' puis ')}. Repérez si la première phrase revient.`, { listen: formNotes(f1, a, b), melodic: true }),
        quiz('Et celui-ci ?', Object.keys(FORMS), f2, `Forme ${f2} : ${FORMS[f2].join(' puis ')}.`, { listen: formNotes(f2, b, c), melodic: true }),
        { type: 'seq', notes: a, listen: a, melodic: true, show: [a[0]], prompt: 'Rejouez de mémoire la phrase A (sa première note est marquée).' },
      ];
    },
    practice: [],
  },
  {
    id: 'sy-05', title: 'Da capo, dal segno, Fine et Coda', level: 3, minutes: 9,
    objective: 'Suivre les renvois D.C., D.S., Fine et Coda.',
    explain: `<p><strong>D.C. al Fine</strong> (da capo) : revenir au <strong>début</strong> et s'arrêter au mot <strong>Fine</strong>. <strong>D.S. al Coda</strong> (dal segno) : revenir au <strong>signe 𝄋</strong>, jouer jusqu'au renvoi « vers la Coda », puis sauter à la <strong>Coda</strong> (⊕), la conclusion. Lors du retour, on ne refait pas les reprises (usage courant).</p>`,
    demo: [], range: [55, 72], pass: 0.7,
    steps: (r) => [repeatQuestion(r, 'dcFine'), repeatQuestion(r, 'dsCoda'), repeatQuestion(r, 'dcFine'), repeatQuestion(r, 'dsCoda'),
      quiz('« Fine » signifie…', ['fin (après le retour)', 'finement, délicatement', 'plus vite', 'reprendre'], 'fin (après le retour)', 'On s\'y arrête lors du retour demandé par D.C. ou D.S.')],
    practice: [],
  },
  {
    id: 'sy-06', title: 'Les termes de tempo', level: 1, minutes: 6,
    objective: 'Connaître les principaux termes de tempo et les classer du plus lent au plus rapide.',
    explain: `<p>Les compositeurs indiquent le caractère et la vitesse avec des mots italiens, du plus lent au plus rapide : <strong>Largo</strong> (large), <strong>Adagio</strong> (lent), <strong>Andante</strong> (allant, au pas), <strong>Moderato</strong> (modéré), <strong>Allegro</strong> (rapide, joyeux), <strong>Presto</strong> (très rapide). Ce sont des caractères plus que des vitesses exactes : un métronome (bpm) peut les préciser.</p>`,
    demo: [], range: [55, 72], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (const [t, fr] of shuffle(r, TEMPI).slice(0, 3)) out.push(quiz(`Que signifie « ${t} » ?`, choicesWith(r, fr, TEMPI.map((x) => x[1])), fr, `${t} : ${fr}.`));
      for (let i = 0; i < 2; i++) {
        const [a, b] = shuffle(r, TEMPI.map((_, k) => k)).slice(0, 2);
        out.push(quiz('Lequel est le plus rapide ?', [TEMPI[a][0], TEMPI[b][0]], TEMPI[Math.max(a, b)][0], `Du plus lent au plus rapide : ${TEMPI.map((x) => x[0]).join(', ')}.`));
      }
      // ressentir deux caractères : un Andante et un Allegro au métronome (valeurs indicatives courantes)
      out.push({ type: 'rhythm', pattern: [1, 1, 1, 1, 1, 1, 1, 1], bpm: 76, prompt: 'Andante (environ 76 bpm) : tapez huit pulsations, d\'un pas tranquille.' });
      out.push({ type: 'rhythm', pattern: [1, 1, 1, 1, 1, 1, 1, 1], bpm: 120, prompt: 'Allegro (environ 120 bpm) : huit pulsations, rapides et régulières.' });
      return out;
    },
    practice: [{ title: 'Rythme : noires et blanches', spec: { type: 'rhythm', key: 0, hands: 'R', level: 0, bpm: 76, seed: 61 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'sy-07', title: 'Pédale, octaves et point d\'orgue', level: 2, minutes: 6,
    objective: 'Lire les signes de pédale, 8va et le point d\'orgue.',
    explain: `<p><strong>Ped.</strong> : enfoncer la pédale de droite (pédale de prolongation) ; <strong>*</strong> ou un crochet : la relever. On change de pédale à chaque changement d'harmonie, sinon les sons se mélangent. <strong>8va</strong> au-dessus des notes : jouer une octave plus haut ; <strong>8vb</strong> en dessous : une octave plus bas. Le <strong>point d'orgue</strong> 𝄐 : prolonger la note (ou le silence) au-delà de sa valeur, librement.</p>`,
    demo: [{ label: 'Do central, puis le même Do « 8va » (une octave plus haut)', notes: [[60, 0, 1], [72, 1.5, 1]], bpm: 70 }],
    range: [43, 84], pass: 0.7,
    // au clavier : lire 8va / 8vb (la pédale et le point d'orgue ne sont pas mesurés par l'exercice : questions)
    steps: (r) => [
      exactStep(72, 'Sur la partition, Do central est écrit avec « 8va » au-dessus : jouez la note qui doit sonner.', { staff: { clef: 'treble', notes: [{ pitch: 60, dur: 'w', label: '8va' }] } }),
      exactStep(48, 'Do central écrit avec « 8vb » au-dessous : jouez la note qui doit sonner.', { staff: { clef: 'treble', notes: [{ pitch: 60, dur: 'w', label: '8vb' }] } }),
    ].concat(shuffle(r, [
      quiz('« Ped. » sous la portée demande…', ['d\'enfoncer la pédale de droite', 'de relever la pédale', 'de jouer plus doucement', 'de ralentir'], 'd\'enfoncer la pédale de droite', 'Le signe * (ou la fin du crochet) indique de la relever.'),
      quiz('« 8va » au-dessus d\'un passage signifie…', ['une octave plus haut', 'une octave plus bas', '8 fois', '8 temps'], 'une octave plus haut', '8vb ou 8va bassa : une octave plus bas.'),
      quiz('Le point d\'orgue 𝄐 sur une note…', ['la prolonge au-delà de sa valeur', 'la rend staccato', 'la supprime', 'la double à l\'octave'], 'la prolonge au-delà de sa valeur', 'Sa durée exacte est laissée à l\'interprète.'),
      quiz('Quand change-t-on la pédale de prolongation ?', ['À chaque changement d\'harmonie', 'Jamais', 'À chaque note', 'Une fois par morceau'], 'À chaque changement d\'harmonie', 'Sinon les accords successifs se mélangent.'),
      quiz('La pédale de droite…', ['laisse résonner les cordes après le relâchement des touches', 'joue plus fort', 'coupe le son', 'transpose'], 'laisse résonner les cordes après le relâchement des touches', 'Elle lève les étouffoirs.'),
    ]).slice(0, 4)),
    practice: [],
  },
  {
    id: 'sy-08', title: 'Les ornements', level: 3, minutes: 6,
    objective: 'Reconnaître trille, mordant, appoggiature et grupetto.',
    explain: `<p>Les <strong>ornements</strong> embellissent une note. <strong>Trille</strong> (tr) : alternance rapide entre la note et sa voisine supérieure. <strong>Mordant</strong> : la note, sa voisine (inférieure ou supérieure selon le signe), puis la note, très vite. <strong>Appoggiature</strong> (petite note) : note d'ornement jouée avant la note principale, sur le temps ou juste avant selon l'époque. <strong>Grupetto</strong> (∞) : enroulement de quatre notes autour de la note principale. Leur exécution exacte dépend du style et de l'époque.</p>`,
    demo: [{ label: 'Un trille sur Mi', notes: Array.from({ length: 12 }, (_, i) => [i % 2 ? 65 : 64, i * 0.125, 0.12]), bpm: 60 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => {
      const bank = [['tr', 'trille : alternance rapide avec la note supérieure'], ['une petite note barrée avant la note', 'appoggiature brève (acciaccature) : ornement très bref'], ['∞ (signe couché)', 'grupetto : enroulement autour de la note'], ['un zigzag court au-dessus de la note', 'mordant : note, voisine, note, très vite']];
      return shuffle(r, bank).map(([s, m]) => quiz(`Que désigne ${s} ?`, choicesWith(r, m, bank.map((b) => b[1])), m, m.charAt(0).toUpperCase() + m.slice(1) + '.')).concat([
        // deux ornements à la réalisation sans ambiguïté (le trille dépend de l'époque : note supérieure ou principale)
        { type: 'seq', notes: [62, 60, 59, 60], prompt: 'Grupetto (∞) sur Do : note supérieure, note, note inférieure, note — Ré, Do, Si, Do.' },
        { type: 'seq', notes: [62, 60], prompt: 'Appoggiature brève (petite note Ré barrée) avant Do : Ré très bref, puis Do.' },
      ]);
    },
    practice: [],
  },
  {
    id: 'sy-09', title: 'Phrasé et interprétation', level: 3, minutes: 8,
    objective: 'Donner forme à une phrase musicale : respiration, sommet, nuances et tempo au service de la musique.',
    explain: `<p>Une <strong>phrase</strong> musicale est comme une phrase parlée : elle a un début, un <strong>sommet</strong> (souvent la note la plus haute ou la plus tendue) et une fin qui se pose. On la façonne avec de légères nuances (un peu plus de son vers le sommet, moins à la fin) et une <strong>respiration</strong> entre deux phrases.</p>
      <p>Interpréter, c'est respecter la partition (notes, rythme, nuances, articulations) <em>et</em> lui donner vie : régularité du tempo, chant de la mélodie au-dessus de l'accompagnement, équilibre entre les mains.</p>`,
    demo: [{ label: 'Une phrase qui monte vers son sommet et se pose', notes: [[60, 0, 1, 60], [62, 1, 1, 68], [64, 2, 1, 76], [67, 3, 1, 88], [65, 4, 1, 74], [64, 5, 1, 64], [62, 6, 1, 56], [60, 7, 2, 48]], bpm: 80 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz('Dans une mélodie accompagnée, on fait en général ressortir…', ['la mélodie, au-dessus de l\'accompagnement', 'l\'accompagnement', 'les deux également forts', 'aucune voix'], 'la mélodie, au-dessus de l\'accompagnement', 'La main de la mélodie joue un peu plus fort que celle de l\'accompagnement.'),
      quiz('La fin d\'une phrase se joue souvent…', ['en se posant, un peu plus doucement', 'plus fort que le sommet', 'en accélérant', 'staccato'], 'en se posant, un peu plus doucement', 'Comme une phrase parlée qui se termine.'),
      quiz('Entre deux phrases, on…', ['respire (léger relâchement)', 'accélère', 'joue plus fort', 'ajoute des notes'], 'respire (léger relâchement)', 'La respiration sépare les idées sans casser la pulsation.'),
      quiz('Interpréter une partition, c\'est…', ['la respecter et lui donner vie', 'changer les notes', 'jouer le plus vite possible', 'ignorer les nuances'], 'la respecter et lui donner vie', 'Fidélité au texte et expression vont ensemble.'),
      quiz('Le sommet d\'une phrase est souvent…', ['sa note la plus haute ou la plus tendue', 'sa première note', 'un silence', 'sa note la plus grave'], 'sa note la plus haute ou la plus tendue', 'On le prépare par un léger crescendo.'),
    ]).slice(0, 4).concat([vel('Jouez Do central mezzo forte (ni trop doux, ni trop fort).', { min: 55, max: 95 })]),
    practice: [{ title: 'Morceau au choix en mode Jeu (bibliothèque)', library: true, goal: 85 }],
  },
  {
    id: 'sy-10', title: 'Le caractère d\'une pièce', level: 2, minutes: 7,
    objective: 'Réunir tempo, nuance et articulation pour comprendre et rendre le caractère d\'un passage.',
    explain: `<p>Les indications d'une partition se lisent <strong>ensemble</strong> : le terme de <strong>tempo</strong> (Adagio, Allegro…) donne l'allure, la <strong>nuance</strong> (p, f…) la quantité de son, l'<strong>articulation</strong> (legato, staccato, accents) la manière d'enchaîner les notes. Leur combinaison crée un <strong>caractère</strong> : « Adagio, p, legato » appelle un jeu calme et chantant ; « Allegro, f, staccato » un jeu vif et joyeux.</p>
      <p>Avant de jouer, lisez toutes ces indications et demandez-vous quel caractère elles décrivent : c'est lui que vous cherchez à rendre, plus qu'une vitesse exacte.</p>`,
    demo: [
      { label: 'Adagio, piano, legato', notes: [[64, 0, 1, 50], [62, 1, 1, 48], [60, 2, 2, 45]], bpm: 60 },
      { label: 'Allegro, forte, staccato', notes: [[60, 0, 0.25, 100], [64, 0.5, 0.25, 100], [67, 1, 0.25, 100], [72, 1.5, 0.25, 105]], bpm: 120 },
    ],
    range: [55, 72], pass: 0.7,
    steps: (r) => {
      const CHAR = [
        ['Adagio, p, legato', 'calme et chantant, notes liées'],
        ['Allegro, f, staccato', 'vif et joyeux, notes détachées'],
        ['Andante, mf, legato', 'allant et chantant, sans hâte'],
        ['Presto, ff, accents', 'très rapide et énergique, appuyé'],
        ['Largo, pp, tenuto', 'très lent et très doux, notes tenues'],
      ];
      const out = shuffle(r, CHAR).slice(0, 3).map(([marks, ch]) => quiz(`Indications : ${marks}. Quel caractère décrivent-elles ?`, choicesWith(r, ch, CHAR.map((c) => c[1])), ch, `${marks} → ${ch}.`));
      out.push(quiz('Dans « Allegro, f, staccato », quel mot indique la manière d\'enchaîner les notes ?', ['staccato', 'Allegro', 'f', 'aucun'], 'staccato', 'Allegro = tempo ; f = nuance ; staccato = articulation.'));
      out.push(vel('Caractère « calme et doux » : jouez Do central piano.', { max: 55 }));
      out.push(vel('Caractère « énergique » : jouez Do central forte.', { min: 90 }));
      out.push({ type: 'rhythm', pattern: [1, 1, 1, 1], bpm: 60, prompt: 'Adagio : quatre pulsations calmes (60 bpm).' });
      out.push({ type: 'rhythm', pattern: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], bpm: 112, prompt: 'Allegro : ce rythme vif et léger (112 bpm).' });
      return out;
    },
    practice: [{ title: 'Morceau au choix en mode Jeu (bibliothèque)', library: true, goal: 80 }],
  },
];
