// PianoMaster — Modules C et J : symboles de la partition, forme et interprétation (11 leçons)
// Nuances, soufflets, articulations, liaisons, reprises (calculées), D.C. / D.S. / Coda (calculés), termes de tempo,
// pédale et ornements, phrasé. Les étapes « vélocité » (jouer doucement / fort) demandent un clavier MIDI sensible à la
// force de frappe : sans lui, elles peuvent être passées sans être comptées.

import { tx, txc, COLON } from '../../Core/I18n/i18n.js';
import { quiz, exactStep, shuffle, pick, choicesWith } from './course.js';

export const DYNAMICS = [
  ['pp', 'pianissimo', tx('très doux')], ['p', 'piano', tx('doux')], ['mp', 'mezzo piano', tx('moyennement doux')],
  ['mf', 'mezzo forte', tx('moyennement fort')], ['f', 'forte', tx('fort')], ['ff', 'fortissimo', tx('très fort')],
];
// du plus lent au plus rapide (ordre usuel)
export const TEMPI = [[tx('Largo'), tx('large, très lent')], [tx('Adagio'), tx('lent')], [tx('Andante'), tx('allant, d\'un pas tranquille')], [tx('Moderato'), tx('modéré')], [tx('Allegro'), tx('rapide, joyeux')], [tx('Presto'), tx('très rapide')]];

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
    if (it.dc) return tx('D.C. al Fine');
    if (it.segno) return '𝄋';
    if (it.toCoda) return tx('(vers la Coda ⊕)');
    if (it.ds) return tx('D.S. al Coda');
    if (it.coda) return tx('⊕ Coda');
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
  return quiz(tx`Dans quel ordre joue-t-on : ${structureText(items)} ?`, choicesWith(r, answer, [answer, ...new Set(variants)]), answer,
    { simple: tx('Les barres de reprise font rejouer une fois le passage encadré.'), volta: tx('Au second passage, on saute la 1re fois et on joue la 2e fois.'), dcFine: tx('D.C. (da capo) : retour au début, puis arrêt au mot Fine.'), dsCoda: tx('D.S. (dal segno) : retour au signe 𝄋, puis au renvoi « vers la Coda » on saute à la Coda.') }[kind]);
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
    id: 'sy-01', title: tx('Les nuances'), level: 1, minutes: 7,
    objective: tx('Lire les nuances de pianissimo à fortissimo et les jouer.'),
    explain: `<p>${tx`Les <strong>nuances</strong> indiquent la force du son, en italien : <strong>pp</strong> pianissimo (très doux), <strong>p</strong> piano (doux), <strong>mp</strong> mezzo piano (moyennement doux), <strong>mf</strong> mezzo forte (moyennement fort), <strong>f</strong> forte (fort), <strong>ff</strong> fortissimo (très fort).`}</p>
      <p>${tx`Au piano, la force dépend de la <strong>vitesse</strong> de la touche, pas de la pression : pour jouer fort, on laisse tomber le poids du bras ; pour jouer doux, on accompagne la touche lentement. Sans crispation.`}</p>`,
    demo: [{ label: tx('Le même Do, de pp à ff'), notes: [[60, 0, 0.8, 25], [60, 1, 0.8, 45], [60, 2, 0.8, 62], [60, 3, 0.8, 80], [60, 4, 0.8, 100], [60, 5, 0.8, 120]], bpm: 70 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (const [sym, it, fr] of shuffle(r, DYNAMICS).slice(0, 3)) out.push(quiz(tx`Que signifie « ${sym} » ?`, choicesWith(r, fr, DYNAMICS.map((d) => d[2])), fr, `${sym} = ${it}${COLON}${fr}.`));
      for (let i = 0; i < 2; i++) {
        const [a, b] = shuffle(r, DYNAMICS.map((_, k) => k)).slice(0, 2);
        out.push(quiz(tx`Laquelle est la plus forte ?`, [DYNAMICS[a][0], DYNAMICS[b][0]], DYNAMICS[Math.max(a, b)][0], tx('Du plus doux au plus fort : pp, p, mp, mf, f, ff.')));
      }
      out.push(vel(tx('Jouez Do central piano (doucement).'), { max: 55 }));
      out.push(vel(tx('Jouez Do central forte (fort, sans crispation).'), { min: 85 }));
      return out;
    },
    practice: [],
  },
  {
    id: 'sy-02', title: tx('Crescendo et decrescendo'), level: 1, minutes: 5,
    objective: tx('Reconnaître les soufflets et les indications de changement progressif de nuance.'),
    explain: `<p>${tx`Un <strong>crescendo</strong> (cresc., soufflet ouvrant <strong>&lt;</strong>) : en augmentant progressivement le son. Un <strong>decrescendo</strong> ou <strong>diminuendo</strong> (decresc., dim., soufflet fermant <strong>&gt;</strong>) : en diminuant. Un <strong>subito</strong> (sub. p) demande un changement soudain.`}</p>
      <p>${tx`Au piano, le volume dépend de la <strong>vitesse</strong> à laquelle la touche est enfoncée (pas de la force qu'on garde ensuite) : un crescendo se prépare en enfonçant chaque touche un peu plus vite. Les trois paliers de la leçon (doux, moyen, fort) sont mesurés par un clavier MIDI sensible à la vélocité ; sans lui, ces étapes peuvent être passées sans pénalité.`}</p>`,
    demo: [{ label: tx('Crescendo puis decrescendo'), notes: [30, 45, 60, 75, 90, 105, 90, 75, 60, 45, 30].map((v, i) => [64, i * 0.4, 0.38, v]), bpm: 80 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Le soufflet qui s\'ouvre (<) signifie…'), [tx('crescendo : de plus en plus fort'), tx('decrescendo : de plus en plus doux'), tx('accent'), tx('ralentir')], tx('crescendo : de plus en plus fort'), tx('Le soufflet s\'ouvre comme le son qui grandit.')),
      quiz(tx('« dim. » signifie…'), [tx('diminuendo : de plus en plus doux'), tx('diminué (accord)'), tx('plus lent'), tx('plus court')], tx('diminuendo : de plus en plus doux'), tx('Diminuendo = decrescendo.')),
      quiz(tx('« sub. p » signifie…'), [tx('soudain piano'), tx('progressivement piano'), tx('très fort'), tx('pédale')], tx('soudain piano'), tx('Subito : immédiatement.')),
      quiz(tx('Pendant un crescendo de quatre mesures, le son…'), [tx('augmente progressivement'), tx('devient fort dès la première note'), tx('reste égal'), tx('diminue')], tx('augmente progressivement'), tx('Doser la progression jusqu\'au point culminant.')),
      quiz(tx('Le soufflet qui se referme (>) sous plusieurs notes signifie…'), [tx('decrescendo'), tx('crescendo'), tx('accent'), tx('staccato')], tx('decrescendo'), tx('Sous une seule note, > est un accent ; sous plusieurs notes, c\'est un decrescendo.')),
    ]).slice(0, 4).concat([
      // crescendo en trois paliers mesurés (clavier MIDI sensible à la vélocité ; étapes non comptées sans lui)
      vel(tx('Crescendo, palier 1 : jouez Do central piano (doux).'), { max: 55 }),
      vel(tx('Palier 2 : un peu plus fort, mezzo forte.'), { min: 56, max: 89 }),
      vel(tx('Palier 3 : forte (fort), au sommet du crescendo.'), { min: 90 }),
    ]),
    practice: [],
  },
  {
    id: 'sy-03', title: tx('Articulations : legato, staccato, accent, tenuto'), level: 1, minutes: 7,
    objective: tx('Lire et jouer les principales articulations.'),
    explain: `<p>${tx`<strong>Legato</strong> (lié, souvent indiqué par une liaison) : on enchaîne les notes sans silence, la touche suivante s'enfonce quand la précédente se relève. <strong>Staccato</strong> (point au-dessus ou au-dessous de la note) : détaché, court. <strong>Accent</strong> (&gt;) : la note est plus appuyée. <strong>Tenuto</strong> (petit trait) : tenir toute la valeur, avec un léger poids. <strong>Marcato</strong> (^) : très marqué.`}</p>`,
    demo: [{ label: tx('Legato puis staccato'), notes: [[60, 0, 0.98], [62, 1, 0.98], [64, 2, 0.98], [60, 4, 0.3], [62, 5, 0.3], [64, 6, 0.3]], bpm: 100 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => {
      const bank = [[tx('un point au-dessus de la note'), tx('staccato : détaché, court')], [tx('un petit trait horizontal au-dessus de la note'), tx('tenuto : tenir toute la valeur')], [tx('le signe > au-dessus d\'une note'), tx('accent : note appuyée')], [tx('une liaison courbe entre des notes différentes'), tx('legato : jouer lié')], [tx('le signe ^ au-dessus d\'une note'), tx('marcato : très marqué')]];
      return shuffle(r, bank).slice(0, 4).map(([sign, meaning]) => quiz(tx`Que demande ${sign} ?`, choicesWith(r, meaning, bank.map((b) => b[1])), meaning, meaning.charAt(0).toUpperCase() + meaning.slice(1) + '.'))
        .concat([quiz(tx('Jouer legato, c\'est…'), [tx('enfoncer la touche suivante au moment où l\'on relève la précédente'), tx('lever la main entre chaque note'), tx('jouer très fort'), tx('utiliser seulement le pouce')], tx('enfoncer la touche suivante au moment où l\'on relève la précédente'), tx('Le son est continu, sans trou.'))]);
    },
    practice: [],
  },
  {
    id: 'sy-04', title: tx('Reprises et 1re / 2e fois'), level: 2, minutes: 8,
    objective: tx('Suivre correctement les barres de reprise et les fins différentes.'),
    explain: `<p>${tx`Les <strong>barres de reprise</strong> 𝄆 … 𝄇 encadrent un passage à jouer deux fois. S'il n'y a pas de barre ouvrante, on reprend depuis le début. Les <strong>cases de 1re et 2e fois</strong> ([1. et [2.) donnent deux fins différentes : la première fois on joue la case 1, puis on reprend ; la seconde fois on <strong>saute</strong> la case 1 et on joue la case 2.`}</p>`,
    demo: [], range: [55, 72], pass: 0.7,
    steps: (r) => [repeatQuestion(r, 'simple'), repeatQuestion(r, 'volta'), repeatQuestion(r, 'simple'), repeatQuestion(r, 'volta'),
      quiz(tx('Une barre de reprise 𝄇 sans barre ouvrante avant elle : on reprend…'), [tx('depuis le début'), tx('depuis la mesure précédente'), tx('jamais'), tx('à la fin')], tx('depuis le début'), tx('Sans 𝄆, la reprise part du début du morceau.'))],
    practice: [],
  },
  {
    id: 'sy-11', title: tx('La forme d\'une pièce : motifs, phrases, AB, ABA'), level: 2, minutes: 9,
    objective: tx('Repérer motifs et phrases, et reconnaître à l\'écoute les formes AB, ABA, AAB et AABA.'),
    explain: `<p>${tx`Une pièce se construit comme un texte. Le <strong>motif</strong> est la plus petite idée reconnaissable (quelques notes) ; la <strong>phrase</strong> est une idée complète, souvent de 4 mesures, qui se termine par une respiration ; les phrases s'assemblent en <strong>sections</strong>.`}</p>
      <p>${tx`On nomme les sections par des lettres : une section nouvelle reçoit une nouvelle lettre, une section qui revient garde la sienne. <strong>AB</strong> (forme binaire) : deux parties différentes. <strong>ABA</strong> (forme ternaire) : une idée, un contraste, le retour de l'idée — très fréquent dans les menuets et les chansons. <strong>AABA</strong> : forme de nombreuses chansons. Le <strong>rondo</strong> fait revenir un refrain entre des couplets : ABACA…`}</p>
      <p>${tx`Pourquoi c'est utile : repérer ce qui revient divise le travail (une section A apprise sert plusieurs fois) et aide à mémoriser. Dans les écoutes, chaque phrase dure quatre notes et un court silence sépare les phrases.`}</p>`,
    demo: [{ label: tx('Forme ABA : montée, descente, montée'), notes: formNotes('ABA', PHRASES[0], PHRASES[1]).map((p, i) => [p, i * 0.6, 0.55]).filter(([p]) => p != null), bpm: 80 }],
    range: [55, 76], pass: 0.6,
    steps: (r) => {
      const [ia, ib] = shuffle(r, PHRASES.map((_, k) => k)).slice(0, 2);
      const [a, b] = [PHRASES[ia], PHRASES[ib]];
      const [f1, f2] = shuffle(r, Object.keys(FORMS)).slice(0, 2);
      const same = r() < 0.5;
      const c = PHRASES[(ib + 1) % PHRASES.length];
      return [
        quiz(tx('La plus petite idée musicale reconnaissable s\'appelle…'), [tx('un motif'), tx('une section'), tx('une coda'), tx('une mesure')], tx('un motif'), tx('Le motif : quelques notes qu\'on reconnaît quand elles reviennent.')),
        quiz(tx('Dans la forme ABA, la troisième partie…'), [tx('reprend la première'), tx('est toujours nouvelle'), tx('est un silence'), tx('est plus lente obligatoirement')], tx('reprend la première'), tx('A revient après le contraste B.')),
        quiz(tx('Un rondo fait alterner…'), [tx('un refrain qui revient et des couplets différents'), tx('deux tempos'), tx('deux mains'), tx('deux nuances')], tx('un refrain qui revient et des couplets différents'), tx('Forme ABACA… : le refrain A revient entre les couplets.')),
        quiz(tx('Écoutez ces deux phrases : sont-elles identiques ?'), [tx('Identiques'), tx('Différentes')], same ? tx('Identiques') : tx('Différentes'),
          same ? tx('Les deux phrases ont les mêmes notes.') : tx('Une seule note change, la troisième : écoutez le milieu de la phrase.'), { listen: [...a, null, ...(same ? a : nearPhrase(a))], melodic: true }),
        quiz(tx('Écoutez : quelle est la forme de ce passage ?'), Object.keys(FORMS), f1, tx`Forme ${f1} : ${FORMS[f1].join(` ${tx('puis')} `)}. Repérez si la première phrase revient.`, { listen: formNotes(f1, a, b), melodic: true }),
        quiz(tx('Et celui-ci ?'), Object.keys(FORMS), f2, tx`Forme ${f2} : ${FORMS[f2].join(` ${tx('puis')} `)}.`, { listen: formNotes(f2, b, c), melodic: true }),
        { type: 'seq', notes: a, listen: a, melodic: true, show: [a[0]], prompt: tx('Rejouez de mémoire la phrase A (sa première note est marquée).') },
      ];
    },
    practice: [],
  },
  {
    id: 'sy-05', title: tx('Da capo, dal segno, Fine et Coda'), level: 3, minutes: 9,
    objective: tx('Suivre les renvois D.C., D.S., Fine et Coda.'),
    explain: `<p>${tx`<strong>D.C. al Fine</strong> (da capo) : revenir au <strong>début</strong> et s'arrêter au mot <strong>Fine</strong>. <strong>D.S. al Coda</strong> (dal segno) : revenir au <strong>signe 𝄋</strong>, jouer jusqu'au renvoi « vers la Coda », puis sauter à la <strong>Coda</strong> (⊕), la conclusion. Lors du retour, on ne refait pas les reprises (usage courant).`}</p>`,
    demo: [], range: [55, 72], pass: 0.7,
    steps: (r) => [repeatQuestion(r, 'dcFine'), repeatQuestion(r, 'dsCoda'), repeatQuestion(r, 'dcFine'), repeatQuestion(r, 'dsCoda'),
      quiz(tx('« Fine » signifie…'), [tx('fin (après le retour)'), tx('finement, délicatement'), tx('plus vite'), tx('reprendre')], tx('fin (après le retour)'), tx('On s\'y arrête lors du retour demandé par D.C. ou D.S.'))],
    practice: [],
  },
  {
    id: 'sy-06', title: tx('Les termes de tempo'), level: 1, minutes: 6,
    objective: tx('Connaître les principaux termes de tempo et les classer du plus lent au plus rapide.'),
    explain: `<p>${tx`Les compositeurs indiquent le caractère et la vitesse avec des mots italiens, du plus lent au plus rapide : <strong>Largo</strong> (large), <strong>Adagio</strong> (lent), <strong>Andante</strong> (allant, au pas), <strong>Moderato</strong> (modéré), <strong>Allegro</strong> (rapide, joyeux), <strong>Presto</strong> (très rapide). Ce sont des caractères plus que des vitesses exactes : un métronome (bpm) peut les préciser.`}</p>`,
    demo: [], range: [55, 72], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (const [t, fr] of shuffle(r, TEMPI).slice(0, 3)) out.push(quiz(tx`Que signifie « ${t} » ?`, choicesWith(r, fr, TEMPI.map((x) => x[1])), fr, `${t}${COLON}${fr}.`));
      for (let i = 0; i < 2; i++) {
        const [a, b] = shuffle(r, TEMPI.map((_, k) => k)).slice(0, 2);
        out.push(quiz(tx('Lequel est le plus rapide ?'), [TEMPI[a][0], TEMPI[b][0]], TEMPI[Math.max(a, b)][0], tx`Du plus lent au plus rapide : ${TEMPI.map((x) => x[0]).join(', ')}.`));
      }
      // ressentir deux caractères : un Andante et un Allegro au métronome (valeurs indicatives courantes)
      out.push({ type: 'rhythm', pattern: [1, 1, 1, 1, 1, 1, 1, 1], bpm: 76, prompt: tx('Andante (environ 76 bpm) : tapez huit pulsations, d\'un pas tranquille.') });
      out.push({ type: 'rhythm', pattern: [1, 1, 1, 1, 1, 1, 1, 1], bpm: 120, prompt: tx('Allegro (environ 120 bpm) : huit pulsations, rapides et régulières.') });
      return out;
    },
    practice: [{ title: tx('Rythme : noires et blanches'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 0, bpm: 76, seed: 61 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'sy-07', title: tx('Pédale, octaves et point d\'orgue'), level: 2, minutes: 6,
    objective: tx('Lire les signes de pédale, 8va et le point d\'orgue.'),
    explain: `<p>${tx`<strong>Ped.</strong> : enfoncer la pédale de droite (pédale de prolongation) ; <strong>*</strong> ou un crochet : la relever. On change de pédale à chaque changement d'harmonie, sinon les sons se mélangent. <strong>8va</strong> au-dessus des notes : jouer une octave plus haut ; <strong>8vb</strong> en dessous : une octave plus bas. Le <strong>point d'orgue</strong> 𝄐 : prolonger la note (ou le silence) au-delà de sa valeur, librement.`}</p>`,
    demo: [{ label: tx('Do central, puis le même Do « 8va » (une octave plus haut)'), notes: [[60, 0, 1], [72, 1.5, 1]], bpm: 70 }],
    range: [43, 84], pass: 0.7,
    // au clavier : lire 8va / 8vb (la pédale et le point d'orgue ne sont pas mesurés par l'exercice : questions)
    steps: (r) => [
      exactStep(72, tx('Sur la partition, Do central est écrit avec « 8va » au-dessus : jouez la note qui doit sonner.'), { staff: { clef: 'treble', notes: [{ pitch: 60, dur: 'w', label: '8va' }] } }),
      exactStep(48, tx('Do central écrit avec « 8vb » au-dessous : jouez la note qui doit sonner.'), { staff: { clef: 'treble', notes: [{ pitch: 60, dur: 'w', label: '8vb' }] } }),
    ].concat(shuffle(r, [
      quiz(tx('« Ped. » sous la portée demande…'), [tx('d\'enfoncer la pédale de droite'), tx('de relever la pédale'), tx('de jouer plus doucement'), tx('de ralentir')], tx('d\'enfoncer la pédale de droite'), tx('Le signe * (ou la fin du crochet) indique de la relever.')),
      quiz(tx('« 8va » au-dessus d\'un passage signifie…'), [tx('une octave plus haut'), tx('une octave plus bas'), tx('8 fois'), tx('8 temps')], tx('une octave plus haut'), tx('8vb ou 8va bassa : une octave plus bas.')),
      quiz(tx('Le point d\'orgue 𝄐 sur une note…'), [tx('la prolonge au-delà de sa valeur'), tx('la rend staccato'), tx('la supprime'), tx('la double à l\'octave')], tx('la prolonge au-delà de sa valeur'), tx('Sa durée exacte est laissée à l\'interprète.')),
      quiz(tx('Quand change-t-on la pédale de prolongation ?'), [tx('À chaque changement d\'harmonie'), tx('Jamais'), tx('À chaque note'), tx('Une fois par morceau')], tx('À chaque changement d\'harmonie'), tx('Sinon les accords successifs se mélangent.')),
      quiz(tx('La pédale de droite…'), [tx('laisse résonner les cordes après le relâchement des touches'), tx('joue plus fort'), tx('coupe le son'), tx('transpose')], tx('laisse résonner les cordes après le relâchement des touches'), tx('Elle lève les étouffoirs.')),
    ]).slice(0, 4)),
    practice: [],
  },
  {
    id: 'sy-08', title: tx('Les ornements'), level: 3, minutes: 6,
    objective: tx('Reconnaître trille, mordant, appoggiature et grupetto.'),
    explain: `<p>${tx`Les <strong>ornements</strong> embellissent une note. <strong>Trille</strong> (tr) : alternance rapide entre la note et sa voisine supérieure. <strong>Mordant</strong> : la note, sa voisine (inférieure ou supérieure selon le signe), puis la note, très vite. <strong>Appoggiature</strong> (petite note) : note d'ornement jouée avant la note principale, sur le temps ou juste avant selon l'époque. <strong>Grupetto</strong> (∞) : enroulement de quatre notes autour de la note principale. Leur exécution exacte dépend du style et de l'époque.`}</p>`,
    demo: [{ label: tx('Un trille sur Mi'), notes: Array.from({ length: 12 }, (_, i) => [i % 2 ? 65 : 64, i * 0.125, 0.12]), bpm: 60 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => {
      const bank = [['tr', tx('trille : alternance rapide avec la note supérieure')], [tx('une petite note barrée avant la note'), tx('appoggiature brève (acciaccature) : ornement très bref')], [tx('∞ (signe couché)'), tx('grupetto : enroulement autour de la note')], [tx('un zigzag court au-dessus de la note'), tx('mordant : note, voisine, note, très vite')]];
      return shuffle(r, bank).map(([s, m]) => quiz(tx`Que désigne ${s} ?`, choicesWith(r, m, bank.map((b) => b[1])), m, m.charAt(0).toUpperCase() + m.slice(1) + '.')).concat([
        // deux ornements à la réalisation sans ambiguïté (le trille dépend de l'époque : note supérieure ou principale)
        { type: 'seq', notes: [62, 60, 59, 60], prompt: tx('Grupetto (∞) sur Do : note supérieure, note, note inférieure, note — Ré, Do, Si, Do.') },
        { type: 'seq', notes: [62, 60], prompt: tx('Appoggiature brève (petite note Ré barrée) avant Do : Ré très bref, puis Do.') },
      ]);
    },
    practice: [],
  },
  {
    id: 'sy-09', title: tx('Phrasé et interprétation'), level: 3, minutes: 8,
    objective: tx('Donner forme à une phrase musicale : respiration, sommet, nuances et tempo au service de la musique.'),
    explain: `<p>${tx`Une <strong>phrase</strong> musicale est comme une phrase parlée : elle a un début, un <strong>sommet</strong> (souvent la note la plus haute ou la plus tendue) et une fin qui se pose. On la façonne avec de légères nuances (un peu plus de son vers le sommet, moins à la fin) et une <strong>respiration</strong> entre deux phrases.`}</p>
      <p>${tx`Interpréter, c'est respecter la partition (notes, rythme, nuances, articulations) <em>et</em> lui donner vie : régularité du tempo, chant de la mélodie au-dessus de l'accompagnement, équilibre entre les mains.`}</p>`,
    demo: [{ label: tx('Une phrase qui monte vers son sommet et se pose'), notes: [[60, 0, 1, 60], [62, 1, 1, 68], [64, 2, 1, 76], [67, 3, 1, 88], [65, 4, 1, 74], [64, 5, 1, 64], [62, 6, 1, 56], [60, 7, 2, 48]], bpm: 80 }],
    range: [55, 72], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Dans une mélodie accompagnée, on fait en général ressortir…'), [tx('la mélodie, au-dessus de l\'accompagnement'), tx('l\'accompagnement'), tx('les deux également forts'), tx('aucune voix')], tx('la mélodie, au-dessus de l\'accompagnement'), tx('La main de la mélodie joue un peu plus fort que celle de l\'accompagnement.')),
      quiz(tx('La fin d\'une phrase se joue souvent…'), [tx('en se posant, un peu plus doucement'), tx('plus fort que le sommet'), tx('en accélérant'), tx('staccato')], tx('en se posant, un peu plus doucement'), tx('Comme une phrase parlée qui se termine.')),
      quiz(tx('Entre deux phrases, on…'), [tx('respire (léger relâchement)'), tx('accélère'), txc('on', 'joue plus fort'), tx('ajoute des notes')], tx('respire (léger relâchement)'), tx('La respiration sépare les idées sans casser la pulsation.')),
      quiz(tx('Interpréter une partition, c\'est…'), [tx('la respecter et lui donner vie'), tx('changer les notes'), tx('jouer le plus vite possible'), tx('ignorer les nuances')], tx('la respecter et lui donner vie'), tx('Fidélité au texte et expression vont ensemble.')),
      quiz(tx('Le sommet d\'une phrase est souvent…'), [tx('sa note la plus haute ou la plus tendue'), tx('sa première note'), tx('un silence'), tx('sa note la plus grave')], tx('sa note la plus haute ou la plus tendue'), tx('On le prépare par un léger crescendo.')),
    ]).slice(0, 4).concat([vel(tx('Jouez Do central mezzo forte (ni trop doux, ni trop fort).'), { min: 55, max: 95 })]),
    practice: [{ title: tx('Morceau au choix en mode Jeu (bibliothèque)'), library: true, goal: 85 }],
  },
  {
    id: 'sy-10', title: tx('Le caractère d\'une pièce'), level: 2, minutes: 7,
    objective: tx('Réunir tempo, nuance et articulation pour comprendre et rendre le caractère d\'un passage.'),
    explain: `<p>${tx`Les indications d'une partition se lisent <strong>ensemble</strong> : le terme de <strong>tempo</strong> (Adagio, Allegro…) donne l'allure, la <strong>nuance</strong> (p, f…) la quantité de son, l'<strong>articulation</strong> (legato, staccato, accents) la manière d'enchaîner les notes. Leur combinaison crée un <strong>caractère</strong> : « Adagio, p, legato » appelle un jeu calme et chantant ; « Allegro, f, staccato » un jeu vif et joyeux.`}</p>
      <p>${tx`Avant de jouer, lisez toutes ces indications et demandez-vous quel caractère elles décrivent : c'est lui que vous cherchez à rendre, plus qu'une vitesse exacte.`}</p>`,
    demo: [
      { label: tx('Adagio, piano, legato'), notes: [[64, 0, 1, 50], [62, 1, 1, 48], [60, 2, 2, 45]], bpm: 60 },
      { label: tx('Allegro, forte, staccato'), notes: [[60, 0, 0.25, 100], [64, 0.5, 0.25, 100], [67, 1, 0.25, 100], [72, 1.5, 0.25, 105]], bpm: 120 },
    ],
    range: [55, 72], pass: 0.7,
    steps: (r) => {
      const CHAR = [
        [tx('Adagio, p, legato'), tx('calme et chantant, notes liées')],
        [tx('Allegro, f, staccato'), tx('vif et joyeux, notes détachées')],
        [tx('Andante, mf, legato'), tx('allant et chantant, sans hâte')],
        [tx('Presto, ff, accents'), tx('très rapide et énergique, appuyé')],
        [tx('Largo, pp, tenuto'), tx('très lent et très doux, notes tenues')],
      ];
      const out = shuffle(r, CHAR).slice(0, 3).map(([marks, ch]) => quiz(tx`Indications : ${marks}. Quel caractère décrivent-elles ?`, choicesWith(r, ch, CHAR.map((c) => c[1])), ch, `${marks} → ${ch}.`));
      out.push(quiz(tx('Dans « Allegro, f, staccato », quel mot indique la manière d\'enchaîner les notes ?'), [tx('staccato'), tx('Allegro'), 'f', tx('aucun')], tx('staccato'), tx('Allegro = tempo ; f = nuance ; staccato = articulation.')));
      out.push(vel(tx('Caractère « calme et doux » : jouez Do central piano.'), { max: 55 }));
      out.push(vel(tx('Caractère « énergique » : jouez Do central forte.'), { min: 90 }));
      out.push({ type: 'rhythm', pattern: [1, 1, 1, 1], bpm: 60, prompt: tx('Adagio : quatre pulsations calmes (60 bpm).') });
      out.push({ type: 'rhythm', pattern: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1], bpm: 112, prompt: tx('Allegro : ce rythme vif et léger (112 bpm).') });
      return out;
    },
    practice: [{ title: tx('Morceau au choix en mode Jeu (bibliothèque)'), library: true, goal: 80 }],
  },
];
