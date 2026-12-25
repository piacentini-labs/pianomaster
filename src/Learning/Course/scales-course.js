// PianoMaster — Module F : construire et reconnaître les gammes (8 leçons)
// Toutes les réponses viennent de Piano/Scales/theory.js (gammes orthographiées : Fa♯ et non Sol♭ en Ré majeur,
// armures, relatives), déjà testé. Les noms suivent la notation choisie (solfège, internationale ou combinée).

import { tx, txc, COLON, ordinal } from '../../Core/I18n/i18n.js';
import { quiz, formula, exactStep, shuffle, pick, choicesWith, noteLabel, pitchLabel, currentNotation } from './course.js';
import { alterations, scaleSheet, spell, MAJOR_KEYS, MINOR_KEYS } from '../../Piano/Scales/theory.js';
import { TEXT_NOTATION, modalName, spelledName } from '../../Piano/Notes/notes.js';

const nameOf = (n) => { const { lang } = currentNotation(); return spelledName(n, lang); };
const keyTitle = (sheet) => { const { lang } = currentNotation(); return lang === 'en' ? sheet.nameEn : sheet.name; };
/** « La mineur » / « A minor » selon la notation. */
const minorName = (n) => modalName(nameOf(n), true, currentNotation().lang);
const formName = (sheet, form) => {
  const word = form === 'harmonic' ? tx('harmonique') : tx('mélodique');
  return currentNotation().lang === 'en' ? `${sheet.nameEn} (${TEXT_NOTATION === 'en' ? word : form})` : `${sheet.name} ${word}`;
};
const ORD = [1, 2, 3, 4, 5, 6, 7].map((n) => ordinal(n, { feminine: true }));
const SHARPS_ORDER = TEXT_NOTATION === 'de' ? [3, 0, 4, 1, 5, 2, 6].map((l) => spell(l, 1, 'de')) : [tx('Fa'), tx('Do'), tx('Sol'), tx('Ré'), tx('La'), tx('Mi'), tx('Si')];
const FLATS_ORDER = TEXT_NOTATION === 'de' ? [6, 2, 5, 1, 4, 0, 3].map((l) => spell(l, -1, 'de')) : [tx('Si'), tx('Mi'), tx('La'), tx('Ré'), tx('Sol'), tx('Do'), tx('Fa')];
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
  prompt: tx`Jouez la gamme de ${title} en montant, de la tonique à son octave (8 notes)${reveal ? `${COLON}${sheet.notes.map(nameOf).join(' – ')} – ${nameOf(sheet.notes[0])}` : tx(', en appliquant la formule')}.`,
  ...extra,
});

const pair = (a, b) => tx`${nameOf(a)} et ${nameOf(b)}`;

export const SCALES_COURSE = [
  {
    id: 'ga-01', title: tx('Tons et demi-tons'), level: 1, minutes: 7,
    objective: tx('Mesurer la distance entre deux touches voisines : demi-ton ou ton.'),
    explain: `<p>${tx`Le <strong>demi-ton</strong> est la plus petite distance au piano : d'une touche à la touche <strong>immédiatement voisine</strong>, noire ou blanche (Mi–Fa, Si–Do, Do–Do♯). Le <strong>ton</strong> vaut deux demi-tons (Do–Ré, en sautant le Do♯).`}</p>
      <p>${tx`Repère : entre deux touches blanches voisines, il y a un ton, <strong>sauf</strong> entre <strong>Mi–Fa</strong> et <strong>Si–Do</strong> (pas de touche noire entre elles) : un demi-ton.`}</p>`,
    demo: [{ label: tx('Demi-ton Mi–Fa, ton Fa–Sol'), notes: [[64, 0, 1], [65, 1, 1], [65, 2.5, 1], [67, 3.5, 1]], bpm: 70 }],
    range: [55, 79], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 5; i++) {
        const a = pick(r, [60, 62, 64, 65, 67, 69, 71, 61, 63, 66]);
        const d = pick(r, [1, 2]);
        out.push(quiz(tx`De ${noteLabel(a)} à ${noteLabel(a + d)} (en montant) : ton ou demi-ton ?`, [tx('Demi-ton'), tx('Ton')], d === 1 ? tx('Demi-ton') : tx('Ton'), d === 1 ? tx('Touches immédiatement voisines : un demi-ton.') : tx('Une touche entre les deux : un ton (deux demi-tons).'), { show: [a, a + d] }));
      }
      const b = pick(r, [60, 62, 65, 67, 69]);
      out.push(exactStep(b + 1, tx`Jouez la note un demi-ton au-dessus de ${noteLabel(b, true)}.`, { show: [b] }));
      const c = pick(r, [62, 64, 67, 69, 71]);
      out.push(exactStep(c - 2, tx`Jouez la note un ton au-dessous de ${noteLabel(c, true)}.`, { show: [c] }));
      return out;
    },
    practice: [],
  },
  {
    id: 'ga-02', title: tx('Construire une gamme majeure'), level: 2, minutes: 9,
    objective: tx('Construire une gamme majeure avec la formule ton – ton – demi-ton – ton – ton – ton – demi-ton.'),
    explain: `<p>${tx`Toute gamme majeure suit la même formule : <strong>T – T – ½ – T – T – T – ½</strong>. Sur Do, elle ne donne que des touches blanches. Sur une autre tonique, il faut des altérations pour respecter la formule : en Sol majeur, Fa devient <strong>Fa♯</strong> ; en Fa majeur, Si devient <strong>Si♭</strong>.`}</p>
      <p>${tx`Chaque nom de note apparaît une seule fois dans la gamme (on écrit Fa♯ et non Sol♭ en Ré majeur).`}</p>`,
    demo: [{ label: tx('Sol majeur (avec Fa♯)'), notes: [67, 69, 71, 72, 74, 76, 78, 79].map((p, i) => [p - 12, i * 0.5, 0.5]), bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz(tx('Quelle est la formule de la gamme majeure ?'), ['T T ½ T T T ½', 'T ½ T T ½ T T', 'T T T ½ T T ½', '½ T T T ½ T T'].map(formula), formula('T T ½ T T T ½'), tx('Les demi-tons sont entre les degrés 3–4 et 7–8.'))];
      for (const s of shuffle(r, EASY_MAJOR.filter((x) => x.tonicPc !== 0)).slice(0, 4)) {
        const i = pick(r, [2, 3, 5, 6]);
        const ans = nameOf(s.notes[i]);
        const pool = [...new Set([ans, ...s.notes.map(nameOf), nameOf(Object.fromEntries(['fr', 'en', 'de'].map((x) => [x, spell(s.notes[i].letter, 0, x)])))])];
        out.push(quiz(tx`Quelle est la ${ORD[i]} note de la gamme de ${keyTitle(s)} ?`, choicesWith(r, ans, pool), ans, `${keyTitle(s)}${COLON}${s.notes.map(nameOf).join(' – ')}.`));
      }
      // construire au clavier : une gamme guidée (notes rappelées), puis une gamme à construire seul
      const [g1, g2] = shuffle(r, EASY_MAJOR.filter((x) => x.tonicPc !== 0 && x.signature.count <= 2));
      out.push(playScale(g1, keyTitle(g1), { reveal: true }));
      out.push(playScale(g2, keyTitle(g2)));
      return out;
    },
    practice: [{ title: tx('Gamme de Ré majeur, main droite'), spec: { type: 'scale', key: 2, scale: 'major', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-03', title: tx('Les armures'), level: 2, minutes: 9,
    objective: tx('Connaître l\'ordre des dièses et des bémols et le nombre d\'altérations des tonalités courantes.'),
    explain: `<p>${tx`L'<strong>armure</strong>, au début de chaque portée, regroupe les altérations de la tonalité : elles valent pour tout le morceau. Les dièses apparaissent toujours dans l'ordre <strong>Fa Do Sol Ré La Mi Si</strong>, les bémols dans l'ordre inverse : <strong>Si Mi La Ré Sol Do Fa</strong>.`}</p>
      <p>${tx`Astuces : en majeur avec des dièses, la tonique est un demi-ton au-dessus du dernier dièse (dernier dièse Fa♯ → Sol majeur) ; avec des bémols, la tonique est l'avant-dernier bémol (Si♭ Mi♭ → Si♭ majeur), sauf Fa majeur (un seul bémol).`}</p>`,
    demo: [], range: [55, 79], pass: 0.7,
    steps: (r) => {
      const out = [
        quiz(tx('Quel est le premier dièse de l\'armure ?'), [tx('Fa♯'), tx('Do♯'), tx('Si♯'), tx('Sol♯')], tx('Fa♯'), tx`Ordre des dièses : ${SHARPS_ORDER.join(' ')}.`),
        quiz(tx('Quel est le premier bémol de l\'armure ?'), [tx('Si♭'), tx('Mi♭'), tx('Fa♭'), tx('La♭')], tx('Si♭'), tx`Ordre des bémols : ${FLATS_ORDER.join(' ')}.`),
      ];
      for (const s of shuffle(r, EASY_MAJOR).slice(0, 4)) {
        const n = s.signature.count;
        const ans = n === 0 ? tx('Aucune altération') : alterations(n, s.signature.kind);
        const pool = [ans, tx('Aucune altération'), tx('1 dièse'), tx('2 dièses'), tx('3 dièses'), tx('1 bémol'), tx('2 bémols'), tx('3 bémols'), tx('4 dièses'), tx('4 bémols')];
        out.push(quiz(tx`Combien d'altérations à l'armure de ${keyTitle(s)} ?`, choicesWith(r, ans, pool), ans, `${keyTitle(s)}${COLON}${s.signature.text}.`));
      }
      // jouer l'armure : les altérations dans l'ordre (n'importe quelle octave)
      const k = pick(r, EASY_MAJOR.filter((x) => x.signature.count >= 2));
      const pcs = (k.signature.kind === 'sharp' ? SHARP_PCS : FLAT_PCS).slice(0, k.signature.count);
      out.push({ type: 'seq', notes: pcs.map((pc) => 60 + pc), anyOctave: true, prompt: tx`Jouez, dans l'ordre de l'armure, les ${alterations(k.signature.count, k.signature.kind)} de ${keyTitle(k)} (n'importe quelle octave).` });
      return out;
    },
    practice: [{ title: tx('Gamme de Sol majeur (un dièse), main droite'), spec: { type: 'scale', key: 7, scale: 'major', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-04', title: tx('Gamme mineure naturelle et tonalités relatives'), level: 2, minutes: 8,
    objective: tx('Construire une gamme mineure naturelle et trouver la relative d\'une tonalité.'),
    explain: `<p>${tx`La gamme <strong>mineure naturelle</strong> suit la formule <strong>T – ½ – T – T – ½ – T – T</strong> : sa tierce est mineure (La–Do). Chaque tonalité majeure a une <strong>relative mineure</strong> avec la <strong>même armure</strong>, dont la tonique est la <strong>6e note</strong> de la gamme majeure (une tierce mineure plus bas) : Do majeur → La mineur ; Sol majeur → Mi mineur ; Fa majeur → Ré mineur.`}</p>`,
    demo: [{ label: tx('La mineur naturel'), notes: [57, 59, 60, 62, 64, 65, 67, 69].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz(tx('Formule de la gamme mineure naturelle ?'), ['T ½ T T ½ T T', 'T T ½ T T T ½', 'T ½ T T T ½ T', '½ T T ½ T T T'].map(formula), formula('T ½ T T ½ T T'), tx('Les demi-tons sont entre 2–3 et 5–6.'))];
      for (const s of shuffle(r, EASY_MAJOR).slice(0, 4)) {
        const rel = s.relative;
        const ans = minorName(rel);
        const pool = [ans, ...shuffle(r, s.notes).slice(0, 4).map(minorName)];
        out.push(quiz(tx`Quelle est la relative mineure de ${keyTitle(s)} ?`, choicesWith(r, ans, [...new Set(pool)]), ans, tx`6e note de ${keyTitle(s)} : ${nameOf(rel)} ; même armure (${s.signature.text}).`));
      }
      const [l, a] = pick(r, EASY_MINOR.filter(([x, y]) => scaleSheet(x, y, 'minor').signature.count <= 2));
      const m = scaleSheet(l, a, 'minor');
      out.push(playScale(m, minorName(m.notes[0])));
      return out;
    },
    practice: [{ title: tx('Gamme de La mineur, main droite'), spec: { type: 'scale', key: 9, scale: 'minor', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-05', title: tx('Gamme mineure harmonique'), level: 3, minutes: 8,
    objective: tx('Construire la mineure harmonique en haussant la 7e note.'),
    explain: `<p>${tx`La mineure <strong>harmonique</strong> hausse la <strong>7e note</strong> d'un demi-ton (La mineur : Sol devient <strong>Sol♯</strong>). Cette « sensible », un demi-ton sous la tonique, donne l'accord de dominante majeur (Mi–Sol♯–Si) : c'est la gamme des harmonies mineures. Entre la 6e et la 7e note, on entend un écart d'un ton et demi.`}</p>`,
    demo: [{ label: tx('La mineur harmonique'), notes: [57, 59, 60, 62, 64, 65, 68, 69].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz(tx('Dans la mineure harmonique, quelle note est haussée ?'), [tx('La 7e'), tx('La 3e'), tx('La 6e'), tx('La 2e')], tx('La 7e'), tx('La 7e note devient sensible, un demi-ton sous la tonique.'))];
      for (const [l, a] of shuffle(r, EASY_MINOR).slice(0, 4)) {
        const s = scaleSheet(l, a, 'harmonic');
        const ans = nameOf(s.notes[6]);
        const pool = [ans, nameOf(scaleSheet(l, a, 'minor').notes[6]), ...s.notes.slice(0, 6).map(nameOf)];
        out.push(quiz(tx`Quelle est la 7e note de ${formName(s, 'harmonic')} ?`, choicesWith(r, ans, [...new Set(pool)]), ans, `${s.notes.map(nameOf).join(' – ')}.`));
      }
      const [l, a] = pick(r, EASY_MINOR.filter(([x, y]) => scaleSheet(x, y, 'minor').signature.count <= 2));
      const h = scaleSheet(l, a, 'harmonic');
      out.push(playScale(h, formName(h, 'harmonic')));
      return out;
    },
    practice: [{ title: tx('La mineur harmonique, main droite'), spec: { type: 'scale', key: 9, scale: 'harmonic', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-06', title: tx('Gamme mineure mélodique'), level: 3, minutes: 7,
    objective: tx('Jouer la mineure mélodique, différente en montant et en descendant.'),
    explain: `<p>${tx`La mineure <strong>mélodique</strong> hausse la <strong>6e et la 7e note en montant</strong> (La mineur : Fa♯ et Sol♯), pour une ligne plus chantante ; <strong>en descendant</strong>, on reprend traditionnellement la mineure <strong>naturelle</strong> (Sol, Fa).`}</p>
      <p>${tx`Pourquoi ? En montant, la 6e haussée évite l'écart d'un ton et demi de la mineure harmonique entre la 6e et la 7e (Fa–Sol♯ en La mineur) : la ligne devient plus chantante. En descendant, la sensible n'a plus besoin de « monter » vers la tonique, d'où le retour aux notes naturelles. La dernière étape fait monter puis redescendre la gamme : attention à changer les notes au sommet.`}</p>`,
    demo: [{ label: tx('La mineur mélodique, montée et descente'), notes: [57, 59, 60, 62, 64, 66, 68, 69, 67, 65, 64, 62, 60, 59, 57].map((p, i) => [p, i * 0.45, 0.45]), bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [quiz(tx('En mineur mélodique, en montant, on hausse…'), [tx('la 6e et la 7e'), tx('seulement la 7e'), tx('la 3e'), tx('aucune note')], tx('la 6e et la 7e'), tx('En descendant, on revient à la mineure naturelle.')),
        quiz(tx('En descendant, la mineure mélodique (usage traditionnel) est…'), [tx('la mineure naturelle'), tx('la mineure harmonique'), tx('la majeure'), txc('gamme', 'chromatique')], tx('la mineure naturelle'), tx('Les notes haussées redescendent.'))];
      for (const [l, a] of shuffle(r, EASY_MINOR).slice(0, 3)) {
        const s = scaleSheet(l, a, 'melodic');
        const ans = pair(s.notes[5], s.notes[6]);
        const nat = scaleSheet(l, a, 'minor');
        const pool = [ans, pair(nat.notes[5], nat.notes[6]), pair(nat.notes[5], s.notes[6]), pair(s.notes[2], s.notes[6])];
        out.push(quiz(tx`${formName(s, 'melodic')} en montant : quelles sont la 6e et la 7e note ?`, choicesWith(r, ans, [...new Set(pool)]), ans, tx`Montée : ${s.notes.map(nameOf).join(' – ')}.`));
      }
      // montée mélodique puis descente naturelle (sans répéter l'octave)
      const [l, a] = pick(r, EASY_MINOR.filter(([x, y]) => scaleSheet(x, y, 'minor').signature.count <= 1));
      const up = ascendingPitches(scaleSheet(l, a, 'melodic'));
      const down = ascendingPitches(scaleSheet(l, a, 'minor')).reverse().slice(1);
      out.push({ type: 'seq', notes: [...up, ...down], prompt: tx`${formName(scaleSheet(l, a, 'melodic'), 'melodic')} : montez (6e et 7e haussées) puis redescendez en mineure naturelle (15 notes).` });
      return out;
    },
    practice: [{ title: tx('La mineur mélodique, main droite'), spec: { type: 'scale', key: 9, scale: 'melodic', hands: 'R', bpm: 56 }, goal: 85 }],
  },
  {
    id: 'ga-07', title: tx('Trouver la tonalité d\'après l\'armure'), level: 3, minutes: 8,
    objective: tx('Déduire la tonalité majeure (et sa relative mineure) d\'une armure.'),
    explain: `<p>${tx`Une armure correspond à <strong>deux tonalités</strong> : une majeure et sa relative mineure. Avec des dièses : la tonique majeure est un demi-ton au-dessus du <strong>dernier dièse</strong>. Avec des bémols : c'est l'<strong>avant-dernier bémol</strong> (un seul bémol : Fa majeur). Pour choisir entre majeur et mineur, on regarde la dernière note de la basse et la présence de la sensible (7e haussée) dans le morceau.`}</p>`,
    demo: [], range: [55, 79], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (const s of shuffle(r, EASY_MAJOR.filter((x) => x.signature.count > 0)).slice(0, 4)) {
        const ans = keyTitle(s);
        const pool = [ans, ...shuffle(r, EASY_MAJOR).map(keyTitle)].filter((x, i, arr) => arr.indexOf(x) === i);
        out.push(quiz(tx`Armure : ${s.signature.text}. Quelle est la tonalité majeure ?`, choicesWith(r, ans, pool), ans, tx`${s.signature.text} → ${ans} (relative : ${minorName(s.relative)}).`));
      }
      out.push(quiz(tx('Une armure sans altération correspond à…'), [tx('Do majeur ou La mineur'), tx('Sol majeur ou Mi mineur'), tx('Fa majeur ou Ré mineur'), tx('aucune tonalité')], tx('Do majeur ou La mineur'), tx('Do majeur et sa relative La mineur.')));
      // au clavier : la tonique majeure, puis la tonique de la relative mineure
      const t = pick(r, EASY_MAJOR.filter((x) => x.signature.count > 0));
      out.push({ type: 'note', pc: t.tonicPc, prompt: tx`Armure : ${t.signature.text}. Jouez la tonique de la tonalité MAJEURE (n'importe quelle octave).` });
      out.push({ type: 'note', pc: t.relative.pc, prompt: tx`Même armure (${t.signature.text}) : jouez la tonique de la relative MINEURE.` });
      return out;
    },
    practice: [{ title: tx('Gamme de Fa majeur (un bémol), main droite'), spec: { type: 'scale', key: 5, scale: 'major', hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'ga-08', title: tx('Gammes pentatonique et chromatique'), level: 2, minutes: 6,
    objective: tx('Connaître deux gammes très utilisées : la pentatonique (5 notes) et la chromatique (12 demi-tons).'),
    explain: `<p>${tx`La <strong>pentatonique majeure</strong> a <strong>cinq notes</strong> : la gamme majeure sans la 4e ni la 7e (Do Ré Mi Sol La). Les cinq <strong>touches noires</strong> forment une pentatonique (Fa♯ Sol♯ La♯ Do♯ Ré♯) : idéal pour improviser sans fausse note. La gamme <strong>chromatique</strong> monte par <strong>demi-tons</strong> : les douze touches de l'octave.`}</p>`,
    demo: [{ label: tx('Pentatonique sur les touches noires'), notes: [66, 68, 70, 73, 75, 78].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [55, 79], pass: 0.7,
    steps: (r) => shuffle(r, [
      quiz(tx('Combien de notes dans une gamme pentatonique ?'), ['5', '7', '12', '8'], '5', tx('Penta = cinq.')),
      quiz(tx('La pentatonique majeure de Do contient…'), [tx('Do Ré Mi Sol La'), tx('Do Ré Mi Fa Sol'), tx('Do Mi Sol Si'), tx('Do Ré Fa Sol Si')], tx('Do Ré Mi Sol La'), tx('La gamme de Do majeur sans Fa (4e) ni Si (7e).')),
      quiz(tx('Combien de notes différentes dans la gamme chromatique (une octave) ?'), ['12', '7', '8', '5'], '12', tx('Tous les demi-tons : 7 touches blanches et 5 noires.')),
      quiz(tx('Les cinq touches noires forment…'), [tx('une gamme pentatonique'), tx('une gamme majeure'), tx('un accord majeur'), tx('une gamme chromatique')], tx('une gamme pentatonique'), tx('Fa♯ Sol♯ La♯ Do♯ Ré♯ : pentatonique de Fa♯ majeur.')),
    ]).concat([{ type: 'note', accept: { kind: 'black', why: tx('Il fallait une touche noire.'), hint: tx('Les touches noires sont les touches courtes, en groupes de deux et trois.') }, prompt: tx('Jouez une note de la pentatonique des touches noires.') }]),
    practice: [],
  },
];
