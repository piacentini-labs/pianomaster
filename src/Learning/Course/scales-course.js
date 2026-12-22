// PianoMaster — Module F : construire et reconnaître les gammes (8 leçons)
// Toutes les réponses viennent de Piano/Scales/theory.js (gammes orthographiées : Fa♯ et non Sol♭ en Ré majeur,
// armures, relatives), déjà testé. Les noms suivent la notation choisie (solfège, internationale ou combinée).

import { quiz, exactStep, shuffle, pick, choicesWith, noteLabel, pitchLabel, currentNotation } from './course.js';
import { scaleSheet, MAJOR_KEYS, MINOR_KEYS } from '../../Piano/Scales/theory.js';

const nameOf = (n) => { const { lang } = currentNotation(); return lang === 'en' ? n.en : lang === 'both' ? `${n.en}/${n.fr}` : n.fr; };
const keyTitle = (sheet) => { const { lang } = currentNotation(); return lang === 'en' ? sheet.nameEn : sheet.name; };
/** « La mineur » / « A minor » selon la notation. */
const minorName = (n) => (currentNotation().lang === 'en' ? `${n.en} minor` : `${nameOf(n)} mineur`);
const formName = (sheet, form) => (currentNotation().lang === 'en' ? `${sheet.nameEn} (${form === 'harmonique' ? 'harmonic' : 'melodic'})` : `${sheet.name} ${form}`);
const ORD = ['1re', '2e', '3e', '4e', '5e', '6e', '7e'];
const SHARPS_ORDER = ['Fa', 'Do', 'Sol', 'Ré', 'La', 'Mi', 'Si'];
const FLATS_ORDER = ['Si', 'Mi', 'La', 'Ré', 'Sol', 'Do', 'Fa'];
// tonalités utilisées : jusqu'à 4 altérations (lecture courante)
const EASY_MAJOR = MAJOR_KEYS.map(([l, a]) => scaleSheet(l, a, 'major')).filter((s) => s.signature.count <= 4);
const EASY_MINOR = MINOR_KEYS.map(([l, a]) => [l, a]).filter(([l, a]) => scaleSheet(l, a, 'minor').signature.count <= 4);
// ordre des altérations de l'armure, en classes de hauteur (Fa♯ Do♯ Sol♯ Ré♯ La♯ Mi♯ Si♯ / Si♭ Mi♭ La♭ Ré♭ Sol♭ Do♭ Fa♭)
const SHARP_PCS = [6, 1, 8, 3, 10, 5, 0];
const FLAT_PCS = [10, 3, 8, 1, 6, 11, 4];

/** Hauteurs MIDI d'une gamme en montant, tonique entre Do4 et Si4, octave de la tonique comprise (8 notes). */
export function ascendingPitches(sheet, base = 60) {
  let p = base + sheet.notes[0].pc;
  const out = [p];
  for (const n of sheet.notes.slice(1)) {
    p += (n.pc - (p % 12) + 12) % 12;
    out.push(p);
  }
  out.push(out[0] + 12);
  return out;
}
/** Étape jouée : la gamme en montant (notes rappelées seulement si `reveal`, sinon à construire soi-même). */
const playScale = (sheet, title, { reveal = false, ...extra } = {}) => ({
  type: 'seq', notes: ascendingPitches(sheet),
  prompt: `Jouez la gamme de ${title} en montant, de la tonique à son octave (8 notes)${reveal ? ` : ${sheet.notes.map(nameOf).join(' – ')} – ${nameOf(sheet.notes[0])}` : ', en appliquant la formule'}.`,
  ...extra,
});

export const SCALES_COURSE = [
  {
    id: 'ga-01', title: 'Tons et demi-tons', level: 1, minutes: 7,
    objective: 'Mesurer la distance entre deux touches voisines : demi-ton ou ton.',
    explain: `<p>Le <strong>demi-ton</strong> est la plus petite distance au piano : d'une touche à la touche <strong>immédiatement voisine</strong>, noire ou blanche (Mi–Fa, Si–Do, Do–Do♯). Le <strong>ton</strong> vaut deux demi-tons (Do–Ré, en sautant le Do♯).</p>
      <p>Repère : entre deux touches blanches voisines, il y a un ton, <strong>sauf</strong> entre <strong>Mi–Fa</strong> et <strong>Si–Do</strong> (pas de touche noire entre elles) : un demi-ton.</p>`,
    demo: [{ label: 'Demi-ton Mi–Fa, ton Fa–Sol', notes: [[64, 0, 1], [65, 1, 1], [65, 2.5, 1], [67, 3.5, 1]], bpm: 70 }],
    range: [55, 79], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 5; i++) {
        const a = pick(r, [60, 62, 64, 65, 67, 69, 71, 61, 63, 66]);
        const d = pick(r, [1, 2]);
        out.push(quiz(`De ${noteLabel(a)} à ${noteLabel(a + d)} (en montant) : ton ou demi-ton ?`, ['Demi-ton', 'Ton'], d === 1 ? 'Demi-ton' : 'Ton', d === 1 ? 'Touches immédiatement voisines : un demi-ton.' : 'Une touche entre les deux : un ton (deux demi-tons).', { show: [a, a + d] }));
      }
      const b = pick(r, [60, 62, 65, 67, 69]);
      out.push(exactStep(b + 1, `Jouez la note un demi-ton au-dessus de ${noteLabel(b, true)}.`, { show: [b] }));
      const c = pick(r, [62, 64, 67, 69, 71]);
      out.push(exactStep(c - 2, `Jouez la note un ton au-dessous de ${noteLabel(c, true)}.`, { show: [c] }));
      return out;
    },
    practice: [],
  },
  {
    id: 'ga-02', title: 'Construire une gamme majeure', level: 2, minutes: 9,
    objective: 'Construire une gamme majeure avec la formule ton – ton – demi-ton – ton – ton – ton – demi-ton.',
    explain: `<p>Toute gamme majeure suit la même formule : <strong>T – T – ½ – T – T – T – ½</strong>. Sur Do, elle ne donne que des touches blanches. Sur une autre tonique, il faut des altérations pour respecter la formule : en Sol majeur, Fa devient <strong>Fa♯</strong> ; en Fa majeur, Si devient <strong>Si♭</strong>.</p>
      <p>Chaque nom de note apparaît une seule fois dans la gamme (on écrit Fa♯ et non Sol♭ en Ré majeur).</p>`,
    demo: [{ label: 'Sol majeur (avec Fa♯)', notes: [67, 69, 71, 72, 74, 76, 78, 79].map((p, i) => [p - 12, i * 0.5, 0.5]), bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz('Quelle est la formule de la gamme majeure ?', ['T T ½ T T T ½', 'T ½ T T ½ T T', 'T T T ½ T T ½', '½ T T T ½ T T'], 'T T ½ T T T ½', 'Les demi-tons sont entre les degrés 3–4 et 7–8.')];
      for (const s of shuffle(r, EASY_MAJOR.filter((x) => x.tonicPc !== 0)).slice(0, 4)) {
        const i = pick(r, [2, 3, 5, 6]);
        const ans = nameOf(s.notes[i]);
        const pool = [...new Set([ans, ...s.notes.map(nameOf), nameOf({ fr: s.notes[i].fr.replace(/[♯♭]/, ''), en: s.notes[i].en.replace(/[♯♭]/, '') })])];
        out.push(quiz(`Quelle est la ${ORD[i]} note de la gamme de ${keyTitle(s)} ?`, choicesWith(r, ans, pool), ans, `${keyTitle(s)} : ${s.notes.map(nameOf).join(' – ')}.`));
      }
      // construire au clavier : une gamme guidée (notes rappelées), puis une gamme à construire seul
      const [g1, g2] = shuffle(r, EASY_MAJOR.filter((x) => x.tonicPc !== 0 && x.signature.count <= 2));
      out.push(playScale(g1, keyTitle(g1), { reveal: true }));
      out.push(playScale(g2, keyTitle(g2)));
      return out;
    },
    practice: [{ title: 'Gamme de Ré majeur, main droite', spec: { type: 'scale', key: 2, scale: 'major', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-03', title: 'Les armures', level: 2, minutes: 9,
    objective: 'Connaître l\'ordre des dièses et des bémols et le nombre d\'altérations des tonalités courantes.',
    explain: `<p>L'<strong>armure</strong>, au début de chaque portée, regroupe les altérations de la tonalité : elles valent pour tout le morceau. Les dièses apparaissent toujours dans l'ordre <strong>Fa Do Sol Ré La Mi Si</strong>, les bémols dans l'ordre inverse : <strong>Si Mi La Ré Sol Do Fa</strong>.</p>
      <p>Astuces : en majeur avec des dièses, la tonique est un demi-ton au-dessus du dernier dièse (dernier dièse Fa♯ → Sol majeur) ; avec des bémols, la tonique est l'avant-dernier bémol (Si♭ Mi♭ → Si♭ majeur), sauf Fa majeur (un seul bémol).</p>`,
    demo: [], range: [55, 79], pass: 0.7,
    steps: (r) => {
      const out = [
        quiz('Quel est le premier dièse de l\'armure ?', ['Fa♯', 'Do♯', 'Si♯', 'Sol♯'], 'Fa♯', `Ordre des dièses : ${SHARPS_ORDER.join(' ')}.`),
        quiz('Quel est le premier bémol de l\'armure ?', ['Si♭', 'Mi♭', 'Fa♭', 'La♭'], 'Si♭', `Ordre des bémols : ${FLATS_ORDER.join(' ')}.`),
      ];
      for (const s of shuffle(r, EASY_MAJOR).slice(0, 4)) {
        const n = s.signature.count;
        const ans = n === 0 ? 'Aucune altération' : `${n} ${s.signature.kind}${n > 1 ? 's' : ''}`;
        const pool = [ans, 'Aucune altération', '1 dièse', '2 dièses', '3 dièses', '1 bémol', '2 bémols', '3 bémols', '4 dièses', '4 bémols'];
        out.push(quiz(`Combien d'altérations à l'armure de ${keyTitle(s)} ?`, choicesWith(r, ans, pool), ans, `${keyTitle(s)} : ${s.signature.text}.`));
      }
      // jouer l'armure : les altérations dans l'ordre (n'importe quelle octave)
      const k = pick(r, EASY_MAJOR.filter((x) => x.signature.count >= 2));
      const pcs = (k.signature.kind === 'dièse' ? SHARP_PCS : FLAT_PCS).slice(0, k.signature.count);
      out.push({ type: 'seq', notes: pcs.map((pc) => 60 + pc), anyOctave: true, prompt: `Jouez, dans l'ordre de l'armure, les ${k.signature.count} ${k.signature.kind}s de ${keyTitle(k)} (n'importe quelle octave).` });
      return out;
    },
    practice: [{ title: 'Gamme de Sol majeur (un dièse), main droite', spec: { type: 'scale', key: 7, scale: 'major', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-04', title: 'Gamme mineure naturelle et tonalités relatives', level: 2, minutes: 8,
    objective: 'Construire une gamme mineure naturelle et trouver la relative d\'une tonalité.',
    explain: `<p>La gamme <strong>mineure naturelle</strong> suit la formule <strong>T – ½ – T – T – ½ – T – T</strong> : sa tierce est mineure (La–Do). Chaque tonalité majeure a une <strong>relative mineure</strong> avec la <strong>même armure</strong>, dont la tonique est la <strong>6e note</strong> de la gamme majeure (une tierce mineure plus bas) : Do majeur → La mineur ; Sol majeur → Mi mineur ; Fa majeur → Ré mineur.</p>`,
    demo: [{ label: 'La mineur naturel', notes: [57, 59, 60, 62, 64, 65, 67, 69].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz('Formule de la gamme mineure naturelle ?', ['T ½ T T ½ T T', 'T T ½ T T T ½', 'T ½ T T T ½ T', '½ T T ½ T T T'], 'T ½ T T ½ T T', 'Les demi-tons sont entre 2–3 et 5–6.')];
      for (const s of shuffle(r, EASY_MAJOR).slice(0, 4)) {
        const rel = s.relative;
        const ans = minorName(rel);
        const pool = [ans, ...shuffle(r, s.notes).slice(0, 4).map(minorName)];
        out.push(quiz(`Quelle est la relative mineure de ${keyTitle(s)} ?`, choicesWith(r, ans, [...new Set(pool)]), ans, `6e note de ${keyTitle(s)} : ${nameOf(rel)} ; même armure (${s.signature.text}).`));
      }
      const [l, a] = pick(r, EASY_MINOR.filter(([x, y]) => scaleSheet(x, y, 'minor').signature.count <= 2));
      const m = scaleSheet(l, a, 'minor');
      out.push(playScale(m, minorName(m.notes[0])));
      return out;
    },
    practice: [{ title: 'Gamme de La mineur, main droite', spec: { type: 'scale', key: 9, scale: 'minor', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-05', title: 'Gamme mineure harmonique', level: 3, minutes: 8,
    objective: 'Construire la mineure harmonique en haussant la 7e note.',
    explain: `<p>La mineure <strong>harmonique</strong> hausse la <strong>7e note</strong> d'un demi-ton (La mineur : Sol devient <strong>Sol♯</strong>). Cette « sensible », un demi-ton sous la tonique, donne l'accord de dominante majeur (Mi–Sol♯–Si) : c'est la gamme des harmonies mineures. Entre la 6e et la 7e note, on entend un écart d'un ton et demi.</p>`,
    demo: [{ label: 'La mineur harmonique', notes: [57, 59, 60, 62, 64, 65, 68, 69].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz('Dans la mineure harmonique, quelle note est haussée ?', ['La 7e', 'La 3e', 'La 6e', 'La 2e'], 'La 7e', 'La 7e note devient sensible, un demi-ton sous la tonique.')];
      for (const [l, a] of shuffle(r, EASY_MINOR).slice(0, 4)) {
        const s = scaleSheet(l, a, 'harmonic');
        const ans = nameOf(s.notes[6]);
        const pool = [ans, nameOf(scaleSheet(l, a, 'minor').notes[6]), ...s.notes.slice(0, 6).map(nameOf)];
        out.push(quiz(`Quelle est la 7e note de ${formName(s, 'harmonique')} ?`, choicesWith(r, ans, [...new Set(pool)]), ans, `${s.notes.map(nameOf).join(' – ')}.`));
      }
      const [l, a] = pick(r, EASY_MINOR.filter(([x, y]) => scaleSheet(x, y, 'minor').signature.count <= 2));
      const h = scaleSheet(l, a, 'harmonic');
      out.push(playScale(h, formName(h, 'harmonique')));
      return out;
    },
    practice: [{ title: 'La mineur harmonique, main droite', spec: { type: 'scale', key: 9, scale: 'harmonic', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-06', title: 'Gamme mineure mélodique', level: 3, minutes: 7,
    objective: 'Jouer la mineure mélodique, différente en montant et en descendant.',
    explain: `<p>La mineure <strong>mélodique</strong> hausse la <strong>6e et la 7e note en montant</strong> (La mineur : Fa♯ et Sol♯), pour une ligne plus chantante ; <strong>en descendant</strong>, on reprend traditionnellement la mineure <strong>naturelle</strong> (Sol, Fa).</p>
      <p>Pourquoi ? En montant, la 6e haussée évite l'écart d'un ton et demi de la mineure harmonique entre la 6e et la 7e (Fa–Sol♯ en La mineur) : la ligne devient plus chantante. En descendant, la sensible n'a plus besoin de « monter » vers la tonique, d'où le retour aux notes naturelles. La dernière étape fait monter puis redescendre la gamme : attention à changer les notes au sommet.</p>`,
    demo: [{ label: 'La mineur mélodique, montée et descente', notes: [57, 59, 60, 62, 64, 66, 68, 69, 67, 65, 64, 62, 60, 59, 57].map((p, i) => [p, i * 0.45, 0.45]), bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz('En mineur mélodique, en montant, on hausse…', ['la 6e et la 7e', 'seulement la 7e', 'la 3e', 'aucune note'], 'la 6e et la 7e', 'En descendant, on revient à la mineure naturelle.'),
        quiz('En descendant, la mineure mélodique (usage traditionnel) est…', ['la mineure naturelle', 'la mineure harmonique', 'la majeure', 'chromatique'], 'la mineure naturelle', 'Les notes haussées redescendent.')];
      for (const [l, a] of shuffle(r, EASY_MINOR).slice(0, 3)) {
        const s = scaleSheet(l, a, 'melodic');
        const ans = `${nameOf(s.notes[5])} et ${nameOf(s.notes[6])}`;
        const nat = scaleSheet(l, a, 'minor');
        const pool = [ans, `${nameOf(nat.notes[5])} et ${nameOf(nat.notes[6])}`, `${nameOf(nat.notes[5])} et ${nameOf(s.notes[6])}`, `${nameOf(s.notes[2])} et ${nameOf(s.notes[6])}`];
        out.push(quiz(`${formName(s, 'mélodique')} en montant : quelles sont la 6e et la 7e note ?`, choicesWith(r, ans, [...new Set(pool)]), ans, `Montée : ${s.notes.map(nameOf).join(' – ')}.`));
      }
      // montée mélodique puis descente naturelle (sans répéter l'octave)
      const [l, a] = pick(r, EASY_MINOR.filter(([x, y]) => scaleSheet(x, y, 'minor').signature.count <= 1));
      const up = ascendingPitches(scaleSheet(l, a, 'melodic'));
      const down = ascendingPitches(scaleSheet(l, a, 'minor')).reverse().slice(1);
      out.push({ type: 'seq', notes: [...up, ...down], prompt: `${formName(scaleSheet(l, a, 'melodic'), 'mélodique')} : montez (6e et 7e haussées) puis redescendez en mineure naturelle (15 notes).` });
      return out;
    },
    practice: [{ title: 'La mineur mélodique, main droite', spec: { type: 'scale', key: 9, scale: 'melodic', hands: 'R', bpm: 56 }, goal: 85 }],
  },
  {
    id: 'ga-07', title: 'Trouver la tonalité d\'après l\'armure', level: 3, minutes: 8,
    objective: 'Déduire la tonalité majeure (et sa relative mineure) d\'une armure.',
    explain: `<p>Une armure correspond à <strong>deux tonalités</strong> : une majeure et sa relative mineure. Avec des dièses : la tonique majeure est un demi-ton au-dessus du <strong>dernier dièse</strong>. Avec des bémols : c'est l'<strong>avant-dernier bémol</strong> (un seul bémol : Fa majeur). Pour choisir entre majeur et mineur, on regarde la dernière note de la basse et la présence de la sensible (7e haussée) dans le morceau.</p>`,
    demo: [], range: [55, 79], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (const s of shuffle(r, EASY_MAJOR.filter((x) => x.signature.count > 0)).slice(0, 4)) {
        const ans = keyTitle(s);
        const pool = [ans, ...shuffle(r, EASY_MAJOR).map(keyTitle)].filter((x, i, arr) => arr.indexOf(x) === i);
        out.push(quiz(`Armure : ${s.signature.text}. Quelle est la tonalité majeure ?`, choicesWith(r, ans, pool), ans, `${s.signature.text} → ${ans} (relative : ${minorName(s.relative)}).`));
      }
      out.push(quiz('Une armure sans altération correspond à…', ['Do majeur ou La mineur', 'Sol majeur ou Mi mineur', 'Fa majeur ou Ré mineur', 'aucune tonalité'], 'Do majeur ou La mineur', 'Do majeur et sa relative La mineur.'));
      // au clavier : la tonique majeure, puis la tonique de la relative mineure
      const t = pick(r, EASY_MAJOR.filter((x) => x.signature.count > 0));
      out.push({ type: 'note', pc: t.tonicPc, prompt: `Armure : ${t.signature.text}. Jouez la tonique de la tonalité MAJEURE (n'importe quelle octave).` });
      out.push({ type: 'note', pc: t.relative.pc, prompt: `Même armure (${t.signature.text}) : jouez la tonique de la relative MINEURE.` });
      return out;
    },
    practice: [{ title: 'Gamme de Fa majeur (un bémol), main droite', spec: { type: 'scale', key: 5, scale: 'major', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-08', title: 'Gammes pentatonique et chromatique', level: 2, minutes: 6,
    objective: 'Connaître deux gammes très utilisées : la pentatonique (5 notes) et la chromatique (12 demi-tons).',
    explain: `<p>La <strong>pentatonique majeure</strong> a <strong>cinq notes</strong> : la gamme majeure sans la 4e ni la 7e (Do Ré Mi Sol La). Les cinq <strong>touches noires</strong> forment une pentatonique (Fa♯ Sol♯ La♯ Do♯ Ré♯) : idéal pour improviser sans fausse note. La gamme <strong>chromatique</strong> monte par <strong>demi-tons</strong> : les douze touches de l'octave.</p>`,
    demo: [{ label: 'Pentatonique sur les touches noires', notes: [66, 68, 70, 73, 75, 78].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [55, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz('Combien de notes dans une gamme pentatonique ?', ['5', '7', '12', '8'], '5', 'Penta = cinq.'),
      quiz('La pentatonique majeure de Do contient…', ['Do Ré Mi Sol La', 'Do Ré Mi Fa Sol', 'Do Mi Sol Si', 'Do Ré Fa Sol Si'], 'Do Ré Mi Sol La', 'La gamme de Do majeur sans Fa (4e) ni Si (7e).'),
      quiz('Combien de notes différentes dans la gamme chromatique (une octave) ?', ['12', '7', '8', '5'], '12', 'Tous les demi-tons : 7 touches blanches et 5 noires.'),
      quiz('Les cinq touches noires forment…', ['une gamme pentatonique', 'une gamme majeure', 'un accord majeur', 'une gamme chromatique'], 'une gamme pentatonique', 'Fa♯ Sol♯ La♯ Do♯ Ré♯ : pentatonique de Fa♯ majeur.'),
    ]).concat([{ type: 'note', accept: { kind: 'black', why: 'Il fallait une touche noire.', hint: 'Les touches noires sont les touches courtes, en groupes de deux et trois.' }, prompt: 'Jouez une note de la pentatonique des touches noires.' }]),
    practice: [],
  },
];
