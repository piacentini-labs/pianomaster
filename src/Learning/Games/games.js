// PianoMaster — Jeux musicaux : moteur commun (fonctions pures, testées)
// Chaque jeu = un générateur de manches. Une manche est une étape au format des leçons (choice, note, seq, chord,
// rhythm, free) : même vérification (Learning/Course/course.js), même clavier, mêmes noms de notes. Le moteur commun
// gère les manches, le score, les niveaux (1 à 5, débloqués à 80 %), le chronomètre facultatif et l'enregistrement.
// Modes particuliers : « simon » (séquence qui s'allonge jusqu'à l'erreur), « maze » (avancer d'une case par bonne
// réponse, reculer d'une case sinon).
// 1.5 : séries générées SANS question en double (dans la limite des combinaisons possibles), longueur choisie,
// graine contrôlée (même série rejouable, tests reproductibles), notes ciblées pour les jeux de notes (révision des
// confusions), origine de chaque manche (labyrinthe, grand défi, quiz) pour la carte des compétences, et règle
// explicite après une erreur dans une suite de notes (`seqRule`) : reprendre à la note fausse, recommencer toute la
// suite, ou fin de partie (Simon).

import { tx, txc, ordinal, lower } from '../../Core/I18n/i18n.js';
import { chordTitle } from '../../Piano/Notes/notes.js';
import { rng, noteLabel, pitchLabel, shuffle, pick, choicesWith, LANDMARKS } from '../Course/course.js';
import { scaleFingering } from '../../Piano/Scales/scales.js';
import { RHYTHM_BANKS } from '../Course/rhythm-course.js';
import { RESERVES } from '../Course/reserves.js';

const NAT = [0, 2, 4, 5, 7, 9, 11];
const ALL12 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const C_SCALE = [60, 62, 64, 65, 67, 69, 71, 72];
const quiz = (prompt, choices, answer, explain, extra = {}) => ({ type: 'choice', prompt, choices, answer, explain, ...extra });
const INTERVALS = { 1: tx('Seconde mineure'), 2: tx('Seconde majeure'), 3: tx('Tierce mineure'), 4: tx('Tierce majeure'), 5: tx('Quarte'), 7: tx('Quinte'), 9: tx('Sixte majeure'), 12: tx('Octave') };
const CHORDS = { [tx('Majeur')]: [0, 4, 7], [tx('Mineur')]: [0, 3, 7], [tx('Diminué')]: [0, 3, 6], [tx('Augmenté')]: [0, 4, 8] };
const FINGER = ['', txc('doigt', 'pouce'), txc('doigt', 'index'), txc('doigt', 'majeur'), txc('doigt', 'annulaire'), txc('doigt', 'auriculaire')];

/** Niveau 1 → 5 : paramètres croissants. */
const by = (level, values) => values[Math.max(0, Math.min(values.length - 1, level - 1))];

export const GAMES = [
  {
    id: 'detective', title: tx('Le détective des notes'), icon: 'search', skill: tx('Repérage sur le clavier'),
    text: tx('Une note est annoncée : trouvez-la sur le clavier.'), rules: tx('Niveau 1 : notes naturelles, n\'importe quelle octave. Niveaux suivants : dièses et bémols, puis octave exacte autour du Do central.'),
    range: [48, 84], rounds: 10, focusable: true,
    round: (level, r, k, o = {}) => {
      if (level >= 4) { const p = pick(r, focusPool(Array.from({ length: by(level, [0, 0, 0, 13, 25]) }, (_, i) => 54 + i), o.focus)); return { type: 'note', pitch: p, prompt: tx`Trouvez ${noteLabel(p, true)} (à la bonne octave).` }; }
      const pc = pick(r, focusPool(level === 1 ? NAT : ALL12, o.focus));
      return { type: 'note', pc, prompt: tx`Trouvez un ${pitchLabel(pc)}.` };
    },
  },
  {
    id: 'course', title: tx('La course aux notes'), icon: 'bolt', skill: tx('Lecture rapide des noms'),
    text: tx('Jouez la suite de notes dans l\'ordre, le plus vite possible.'), rules: tx('Les notes sont annoncées par leur nom ; n\'importe quelle octave. La suite s\'allonge avec le niveau. Chronomètre conseillé.'),
    range: [48, 84], rounds: 8, timedDefault: true, focusable: true, seqRule: 'resume',
    round: (level, r, k, o = {}) => {
      const len = by(level, [3, 4, 5, 6, 7]);
      const pool = focusPool(level <= 2 ? NAT : ALL12, o.focus);
      const pcs = Array.from({ length: len }, () => pick(r, pool));
      return { type: 'seq', anyOctave: true, notes: pcs.map((pc) => 60 + pc), prompt: tx`Jouez dans l'ordre : ${pcs.map((pc) => pitchLabel(pc)).join(' – ')}.` };
    },
  },
  {
    id: 'puzzle', title: tx('Le puzzle du clavier'), icon: 'grid', skill: tx('Noms des touches'),
    text: tx('Une touche est marquée : quel est son nom ?'), rules: tx('Choisissez le nom de la touche marquée. Niveaux supérieurs : touches noires et noms enharmoniques.'),
    range: [48, 84], rounds: 10, focusable: true,
    round: (level, r, k, o = {}) => {
      const pool = level === 1 ? NAT : ALL12;
      const pc = pick(r, focusPool(pool, o.focus));
      const p = 60 + pc + (level >= 3 ? pick(r, [-12, 0, 12]) : 0);
      const ans = pitchLabel(pc);
      return quiz(tx('Quel est le nom de la touche marquée ?'), choicesWith(r, ans, pool.map((x) => pitchLabel(x))), ans, LANDMARKS[pc], { show: [p] });
    },
  },
  {
    id: 'rythme', title: tx('Le rythme mystère'), icon: 'metronome', skill: tx('Rythme'),
    text: tx('Écoutez le modèle, puis reproduisez le rythme.'), rules: tx('Tapez sur n\'importe quelle touche (ou Espace) après le décompte. Le rythme se complexifie : croches, silences, pointées, syncopes.'),
    range: [55, 72], rounds: 5,
    round: (level, r) => {
      // 1.5 : chaque niveau puise aussi dans la banque du niveau précédent (révision) et, aux niveaux 4–5, enchaîne deux
      // mesures (chaque motif de banque fait exactement une mesure à 4 temps) : bien plus de rythmes différents
      const bank = by(level, ['long', 'eighths', 'rests', 'dotted', 'syncope']);
      const prev = by(level, [null, 'long', 'eighths', 'rests', 'dotted']);
      const pool = [...RHYTHM_BANKS[bank], ...(prev ? RHYTHM_BANKS[prev] : [])];
      const first = pick(r, RHYTHM_BANKS[bank]);
      const pattern = level >= 4 ? [...first, ...pick(r, pool)] : level >= 2 && r() < 0.4 ? pick(r, pool) : first;
      return { type: 'rhythm', pattern, bpm: by(level, [72, 72, 76, 72, 66]), prompt: tx`Écoutez le modèle (bouton), puis reproduisez ce rythme${level >= 4 ? tx(' de deux mesures') : ''}.` };
    },
  },
  {
    id: 'oreille', title: tx('L\'oreille musicale'), icon: 'volume', skill: tx('Écoute'),
    text: tx('Deux notes : la seconde est-elle plus aiguë, plus grave ou identique ?'), rules: tx('L\'écart diminue avec le niveau : quinte et octave au début, demi-ton à la fin.'),
    range: [48, 84], rounds: 10,
    round: (level, r) => {
      const a = pick(r, [55, 57, 59, 60, 62, 64, 65, 67]);
      const kind = pick(r, ['up', 'down', 'same', 'up', 'down']);
      const d = pick(r, by(level, [[7, 12], [4, 5, 7], [3, 4], [2, 3], [1, 2]]));
      const b = kind === 'same' ? a : kind === 'up' ? a + d : a - d;
      return quiz(tx('La seconde note est…'), [tx('Plus aiguë'), tx('Plus grave'), tx('Identique')], kind === 'same' ? tx('Identique') : kind === 'up' ? tx('Plus aiguë') : tx('Plus grave'), tx`${noteLabel(a, true)} puis ${noteLabel(b, true)}.`, { listen: [a, b], melodic: true });
    },
  },
  {
    id: 'accords', title: tx('Le défi des accords'), icon: 'chord', skill: tx('Accords'),
    text: tx('Reconnaissez la couleur d\'un accord, ou construisez-le sur le clavier.'), rules: tx('Niveaux 1–2 : majeur ou mineur à l\'oreille ; 3 : quatre couleurs ; 4–5 : construisez l\'accord demandé.'),
    range: [48, 84], rounds: 8,
    round: (level, r) => {
      const root = pick(r, [53, 55, 57, 60, 62]);
      if (level >= 4) {
        const q = pick(r, level === 4 ? [tx('Majeur'), tx('Mineur')] : Object.keys(CHORDS));
        const notes = CHORDS[q].map((x) => root + x);
        return { type: 'chord', notes, anyOctave: true, prompt: tx`Jouez l'accord de ${chordTitle(pitchLabel(root % 12), q)} (notes : à vous de les trouver).`, explain: notes.map((p) => pitchLabel(p % 12)).join(' – ') };
      }
      const pool = level <= 2 ? [tx('Majeur'), tx('Mineur')] : Object.keys(CHORDS);
      const q = pick(r, pool);
      const notes = CHORDS[q].map((x) => root + x);
      return quiz(tx('Quelle est la couleur de cet accord ?'), pool, q, notes.map((p) => pitchLabel(p % 12)).join(' – '), { listen: notes, melodic: level === 1 && r() < 0.5 });
    },
  },
  {
    id: 'erreurs', title: tx('La chasse aux erreurs'), icon: 'alert', skill: tx('Écoute attentive'),
    text: tx('La mélodie est jouée deux fois ; la seconde contient une erreur. Où est-elle ?'), rules: tx('Écoutez les deux versions (bouton « Réécouter ») et trouvez la note qui a changé.'),
    range: [55, 79], rounds: 6,
    round: (level, r) => {
      const len = by(level, [4, 4, 5, 6, 6]);
      const mel = [60];
      while (mel.length < len) mel.push(pick(r, C_SCALE.filter((p) => p !== mel[mel.length - 1] && Math.abs(p - mel[mel.length - 1]) <= 4)));
      const i = 1 + Math.floor(r() * (len - 1));
      const changed = [...mel];
      const shift = pick(r, by(level, [[4, -4, 5], [3, -3, 4], [2, -2, 3], [2, -2], [1, -1, 2, -2]]));
      changed[i] = mel[i] + shift;
      const ord = [1, 2, 3, 4, 5, 6].map((n) => ordinal(n, { feminine: true }));
      return quiz(tx`Quelle note diffère dans la seconde version (${len} notes) ?`, ord.slice(0, len).map((x) => tx`${x} note`), tx`${ord[i]} note`, tx`${ord[i]} note : ${noteLabel(mel[i])} est devenue ${noteLabel(changed[i])}.`, { listen: [...mel, ...changed], melodic: true, listenGap: len });
    },
  },
  {
    id: 'chef', title: tx('Le chef d\'orchestre'), icon: 'metronome', skill: tx('Pulsation'),
    text: tx('Battez la pulsation avec le métronome, à des tempos variés.'), rules: tx('Huit pulsations régulières, tapées avec le clic ; le tempo change à chaque manche.'),
    range: [55, 72], rounds: 4,
    round: (level, r) => ({ type: 'rhythm', pattern: Array(8).fill(1), bpm: pick(r, by(level, [[60, 66], [72, 80], [88, 96], [100, 108], [116, 126]])), prompt: tx('Battez huit pulsations régulières, avec le clic.') }),
  },
  {
    id: 'memoire', title: tx('Mémoire musicale'), icon: 'layers', skill: tx('Mémoire auditive'),
    text: tx('Écoutez une courte mélodie et rejouez-la de mémoire.'), rules: tx('La première note est toujours Do (marqué). La mélodie s\'allonge avec le niveau.'),
    range: [55, 79], rounds: 6, seqRule: 'restart',
    round: (level, r) => {
      const len = by(level, [3, 4, 5, 6, 7]);
      const pool = level <= 2 ? [60, 62, 64, 65, 67] : C_SCALE;
      const notes = [60];
      while (notes.length < len) notes.push(pick(r, pool.filter((p) => p !== notes[notes.length - 1] && Math.abs(p - notes[notes.length - 1]) <= (level <= 2 ? 4 : 7))));
      return { type: 'seq', notes, listen: notes, melodic: true, show: [60], prompt: tx`Écoutez, puis rejouez ces ${len} notes.` };
    },
  },
  {
    id: 'simon', title: tx('Simon musical'), icon: 'repeat', skill: tx('Mémoire et concentration'),
    text: tx('La séquence s\'allonge d\'une note à chaque manche réussie : jusqu\'où irez-vous ?'), rules: tx('Écoutez la séquence (les touches s\'allument), puis rejouez-la. Une erreur termine la partie ; votre score est la longueur atteinte.'),
    range: [60, 72], rounds: 99, mode: 'simon', seqRule: 'gameover',
    simonPool: (level) => by(level, [[60, 64, 67, 72], [60, 62, 64, 67, 69], [60, 62, 64, 65, 67, 69, 71, 72], [60, 61, 62, 63, 64, 65, 66, 67], [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72]]),
  },
  {
    id: 'motif', title: tx('Le motif manquant'), icon: 'edit', skill: tx('Logique musicale'),
    text: tx('Une suite logique de notes : laquelle manque ?'), rules: tx('Gamme montante ou descendante, tierces, motif répété, puis motifs transposés.'),
    range: [55, 84], rounds: 8,
    round: (level, r) => {
      const start = pick(r, [0, 1, 2]);
      const pats = {
        gamme: () => C_SCALE.slice(start, start + 5),
        descente: () => [...C_SCALE].reverse().slice(start, start + 5),
        tierces: () => [60, 64, 62, 65, 64, 67, 65, 69].slice(0, 6),
        motif: () => [60, 62, 64, 60, 62, 64],
        transpose: () => [60, 62, 64, 62, 64, 65, 64, 65, 67].slice(0, 9),
      };
      const kinds = by(level, [['gamme', 'descente'], ['gamme', 'descente', 'motif'], ['tierces', 'motif', 'gamme'], ['tierces', 'transpose'], ['transpose', 'tierces', 'motif']]);
      const seq = pats[pick(r, kinds)]();
      const i = 1 + Math.floor(r() * (seq.length - 2));
      const ans = pitchLabel(seq[i] % 12);
      const shown = seq.map((p, k) => (k === i ? '?' : pitchLabel(p % 12))).join(' – ');
      return quiz(tx`Complétez : ${shown}`, choicesWith(r, ans, NAT.map((x) => pitchLabel(x))), ans, tx`La suite complète : ${seq.map((p) => pitchLabel(p % 12)).join(' – ')}.`);
    },
  },
  {
    id: 'fugitives', title: tx('Les notes fugitives'), icon: 'eye', skill: tx('Lecture rapide sur la portée'),
    text: tx('Une note apparaît sur la portée : nommez-la avant qu\'elle disparaisse.'), rules: tx('La note s\'efface après un court instant (plus court aux niveaux élevés). Clé de sol, puis clé de fa.'),
    range: [36, 84], rounds: 10, timedDefault: true, focusable: true,
    round: (level, r, k, o = {}) => {
      // clé imposée (entraînement ciblé sur la clé de fa) ou tirée au sort à partir du niveau 3
      const drawn = level >= 3 && r() < 0.5 ? 'bass' : 'treble';
      const clef = o.clef && level >= 3 ? o.clef : drawn;
      const pool = clef === 'treble' ? [64, 65, 67, 69, 71, 72, 74, 76, 77] : [43, 45, 47, 48, 50, 52, 53, 55, 57];
      const p = pick(r, focusPool(level >= 4 ? [...pool, clef === 'treble' ? 60 : 62, clef === 'treble' ? 81 : 40] : pool, o.focus));
      const ans = pitchLabel(p % 12);
      return quiz(tx('Quelle est cette note ?'), choicesWith(r, ans, NAT.map((x) => pitchLabel(x))), ans, `${noteLabel(p, true)}.`, { staff: { clef, notes: [{ pitch: p, dur: 'w' }] }, flash: by(level, [3000, 2200, 1600, 1200, 900]) });
    },
  },
  {
    id: 'doigtes', title: tx('Le défi des doigtés'), icon: 'hand', skill: tx('Doigtés'),
    text: tx('Quel doigt joue cette note dans cette position ou cette gamme ?'), rules: tx('Positions de cinq doigts (Do, Sol, Ré, Fa) puis gammes majeures (doigtés d\'usage).'),
    range: [48, 84], rounds: 8,
    round: (level, r) => {
      if (level <= 2) {
        const [root, name] = pick(r, [[60, tx('Do')], [67, tx('Sol')], [62, tx('Ré')], [65, tx('Fa')]].slice(0, level === 1 ? 1 : 4));
        const f = pick(r, [1, 2, 3, 4, 5]);
        const p = root + [0, 2, 4, 5, 7][f - 1];
        return quiz(tx`Main droite, position de ${name} (pouce sur ${name}) : quel doigt joue ${pitchLabel(p % 12)} ?`, ['1', '2', '3', '4', '5'], String(f), tx`${pitchLabel(p % 12)} : doigt ${f} (${FINGER[f]}).`);
      }
      const pc = pick(r, level === 3 ? [0, 7, 2] : [0, 7, 2, 9, 4, 5]);
      const hand = level === 5 && r() < 0.5 ? 'L' : 'R';
      const fingers = scaleFingering(pc, 'major', hand);
      const notes = [0, 2, 4, 5, 7, 9, 11, 12].map((x) => (pc + x) % 12);
      const i = pick(r, [1, 2, 3, 4, 5, 6]);
      return quiz(tx`Gamme de ${pitchLabel(pc)} majeur, ${hand === 'R' ? tx('main droite') : tx('main gauche')}, en montant : quel doigt joue ${pitchLabel(notes[i])} (${ordinal(i + 1, { feminine: true })} note) ?`, ['1', '2', '3', '4', '5'], String(fingers[i]), tx`Doigté : ${fingers.join(' ')}.`);
    },
  },
  {
    id: 'gammes', title: tx('Les gammes en action'), icon: 'scale', skill: tx('Gammes'),
    text: tx('Reconnaissez une gamme à l\'oreille, ou jouez-la.'), rules: tx('Niveaux 1–2 : majeure ou mineure ; 3 : trois formes ; 4–5 : jouez la gamme demandée (une octave).'),
    range: [55, 84], rounds: 6, seqRule: 'resume',
    round: (level, r) => {
      const types = { [tx('Majeure')]: [0, 2, 4, 5, 7, 9, 11, 12], [tx('Mineure naturelle')]: [0, 2, 3, 5, 7, 8, 10, 12], [tx('Mineure harmonique')]: [0, 2, 3, 5, 7, 8, 11, 12] };
      if (level >= 4) {
        // 1.5 : en montant ou en descendant (le niveau 4 n'offrait que deux questions pour six manches)
        const [pc, name] = pick(r, [[0, tx('Do')], [7, tx('Sol')], [2, tx('Ré')], [5, tx('Fa')], [9, tx('La')]].slice(0, level === 4 ? 3 : 5));
        const root = 60 + pc - (pc > 6 ? 12 : 0);
        const down = r() < 0.5;
        const notes = types[tx('Majeure')].map((x) => root + x);
        const start = down ? root + 12 : root;
        return { type: 'seq', notes: down ? notes.reverse() : notes, prompt: tx`Jouez la gamme de ${name} majeur en ${down ? tx('descendant') : tx('montant')} (une octave, depuis ${noteLabel(start, true)}).`, show: [start] };
      }
      const pool = level <= 2 ? [tx('Majeure'), tx('Mineure naturelle')] : Object.keys(types);
      const t = pick(r, pool);
      const root = pick(r, [55, 57, 60, 62]);
      return quiz(tx('Quelle gamme entendez-vous ?'), pool, t, tx`Gamme ${lower(t)}.`, { listen: types[t].map((x) => root + x), melodic: true });
    },
  },
  {
    id: 'atelier', title: tx('L\'atelier du compositeur'), icon: 'music', skill: tx('Création'),
    text: tx('Inventez une petite phrase dans une gamme donnée, puis écoutez-la.'), rules: tx('Toutes les notes de la gamme sont justes ; une note hors gamme est signalée. Terminez sur la tonique (Do) pour un bonus.'),
    range: [55, 84], rounds: 3,
    round: (level, r) => {
      const sets = { [tx('pentatonique de Do (Do Ré Mi Sol La)')]: [0, 2, 4, 7, 9], [tx('gamme de Do (touches blanches)')]: NAT, [tx('gamme blues de Do')]: [0, 3, 5, 6, 7, 10] };
      const [name, set] = pick(r, Object.entries(sets).slice(0, by(level, [1, 2, 2, 3, 3])));
      return { type: 'free', count: by(level, [6, 8, 8, 10, 12]), accept: { kind: 'inSet', set, why: tx`Restez dans la ${name}.` }, prompt: tx`Inventez ${by(level, [6, 8, 8, 10, 12])} notes avec la ${name} ; finissez sur Do.`, show: Array.from({ length: 30 }, (_, i) => 55 + i).filter((p) => set.includes(p % 12)), endOn: 0, playback: true };
    },
  },
  {
    id: 'tempo', title: tx('Le maître du tempo'), icon: 'clock', skill: tx('Pulsation intérieure'),
    text: tx('Après quatre clics, le métronome se tait : gardez la pulsation tout seul.'), rules: tx('Tapez huit pulsations régulières ; seul le décompte est audible. La précision mesure votre régularité.'),
    range: [55, 72], rounds: 4,
    round: (level, r) => ({ type: 'rhythm', pattern: Array(by(level, [4, 6, 8, 8, 12])).fill(1), bpm: pick(r, by(level, [[66], [72, 80], [80, 92], [96, 108], [60, 120]])), silent: true, prompt: tx('Après le décompte, continuez seul : la pulsation doit rester régulière.') }),
  },
  {
    id: 'intervalles', title: tx('Les intervalles mystères'), icon: 'stairs', skill: tx('Intervalles'),
    text: tx('Quelle distance sépare ces deux notes ?'), rules: tx('À l\'oreille (niveaux 1–3) puis sur le clavier (niveaux 4–5 : touches marquées, comptez les demi-tons).'),
    range: [48, 84], rounds: 8,
    round: (level, r) => {
      const pool = by(level, [[2, 4, 7, 12], [3, 4, 5, 7], [1, 2, 3, 4, 5, 7, 9, 12], [2, 3, 4, 5, 7], [1, 2, 3, 4, 5, 7, 9, 12]]);
      const d = pick(r, pool);
      const a = pick(r, [55, 57, 60, 62, 64]);
      const names = pool.map((x) => INTERVALS[x]);
      const extra = level >= 4 ? { show: [a, a + d] } : { listen: [a, a + d], melodic: r() < 0.7 };
      return quiz(level >= 4 ? tx('Quel intervalle forment les touches marquées ?') : tx('Quel intervalle entendez-vous ?'), names, INTERVALS[d], tx`${noteLabel(a)} – ${noteLabel(a + d)} : ${d} demi-ton${d > 1 ? 's' : ''}.`, extra);
    },
  },
  {
    id: 'labyrinthe', title: tx('Le labyrinthe musical'), icon: 'path', skill: tx('Révision variée'),
    text: tx('Chaque bonne réponse vous fait avancer d\'une case ; une erreur vous fait reculer. Atteignez la sortie !'), rules: tx('10 cases ; les questions mélangent notes, écoute, rythme et théorie. La partie s\'arrête après 25 questions au plus.'),
    range: [48, 84], rounds: 25, mode: 'maze', mazeLength: 10,
    round: (level, r, k) => {
      const sources = ['detective', 'puzzle', 'oreille', 'motif', 'intervalles', 'doigtes'];
      const id = sources[(k + Math.floor(r() * 3)) % sources.length]; // tirage unique (pas dans le find)
      const g = GAMES.find((x) => x.id === id);
      return { ...g.round(Math.min(level, 3), r, k), from: g.title, fromId: g.id, fromLevel: Math.min(level, 3) };
    },
  },
  {
    id: 'quiz', title: tx('Le quiz du pianiste'), icon: 'help', skill: tx('Théorie et pratique'),
    text: tx('Questions de théorie et de pratique tirées des leçons.'), rules: tx('Questions de vérification des leçons (notes, rythme, accords, symboles, gammes, posture). Dix questions par partie, jamais deux fois la même.'),
    range: [48, 84], rounds: 10,
    round: (level, r) => {
      // la leçon d'origine accompagne la question (compétence démontrée, 1.5)
      const all = Object.entries(RESERVES).flatMap(([lessonId, list]) => list.map((q) => ({ ...q, lessonId })));
      const q = pick(r, all);
      return { ...q, choices: shuffle(r, q.choices) };
    },
  },
  {
    id: 'semaine', title: tx('Le grand défi'), icon: 'trophy', skill: tx('Compétences combinées'),
    text: tx('Un parcours qui enchaîne les jeux : notes, oreille, rythme, accords, mémoire.'), rules: tx('Huit épreuves de jeux différents, au niveau choisi. Pour le défi officiel de la semaine (récompensé), voir la page Défis.'),
    range: [48, 84], rounds: 8,
    round: (level, r, k) => {
      const order = ['detective', 'oreille', 'rythme', 'puzzle', 'accords', 'memoire', 'intervalles', 'motif'];
      const g = GAMES.find((x) => x.id === order[k % order.length]);
      return { ...g.round(level, r, k), from: g.title, fromId: g.id, fromLevel: level, seqRule: g.seqRule };
    },
  },
];

/** Notes ciblées (classes de hauteur) : le tirage se limite aux notes du jeu qui en font partie, s'il y en a. */
function focusPool(pool, focus) {
  if (!focus?.length) return pool;
  const set = new Set(focus.map((x) => ((x % 12) + 12) % 12));
  const kept = pool.filter((p) => set.has(((p % 12) + 12) % 12));
  return kept.length ? kept : pool;
}

export const gameById = (id) => GAMES.find((g) => g.id === id) || null;
export const gameTitle = (id) => gameById(id)?.title || id;

/** Empreinte d'une manche : deux manches de même empreinte posent exactement la même question. */
export function roundKey(st) {
  return JSON.stringify([st.type, st.prompt, st.answer ?? null, st.pc ?? null, st.pitch ?? null, st.notes ?? null, st.listen ?? null, st.show ?? null, st.pattern ?? null, st.bpm ?? null, st.staff?.notes?.map((n) => n.pitch) ?? null]);
}

/**
 * Manches d'une partie (graine) ; Simon : la manche k rejoue les k+3 premières notes de la séquence.
 * Options (1.5) : `count` (longueur de la série, sinon celle du jeu), `focus` (classes de hauteur ciblées, jeux de
 * notes), `unique` (par défaut : aucune question en double tant que d'autres combinaisons existent).
 */
export function gameRounds(game, level, seed, { count = null, focus = null, unique = true, clef = null } = {}) {
  const r = rng(seed);
  if (game.mode === 'simon') {
    const pool = game.simonPool(level);
    const seq = Array.from({ length: 40 }, () => pick(r, pool));
    return Array.from({ length: 30 }, (_, k) => ({ type: 'seq', notes: seq.slice(0, k + 3), listen: seq.slice(0, k + 3), melodic: true, lightUp: true, seqRule: 'gameover', prompt: tx`Rejouez la séquence (${k + 3} notes).` }));
  }
  const n = Math.max(1, Math.min(200, count || game.rounds));
  const seen = new Set();
  const out = [];
  for (let k = 0; k < n; k++) {
    let st = game.round(level, r, k, { focus, clef });
    // jamais deux fois la même question dans une série, dans la limite des combinaisons du niveau (30 essais)
    for (let tries = 0; unique && seen.has(roundKey(st)) && tries < 30; tries++) st = game.round(level, r, k, { focus, clef });
    seen.add(roundKey(st));
    out.push(game.seqRule && !st.seqRule ? { ...st, seqRule: game.seqRule } : st);
  }
  return out;
}

/**
 * Niveau proposé en entraînement : « réviser » = le plus haut niveau déjà réussi (au moins 80 %), sinon 1 ;
 * « découvrir » = le premier niveau pas encore réussi (s'il est ouvert). Retourne { level, label }.
 */
export function trainingLevel(results, gameId, mode) {
  const passed = results.filter((g) => g.game === gameId && g.total > 0 && g.score / g.total >= 0.8).map((g) => g.level);
  const top = passed.length ? Math.max(...passed) : 0;
  if (mode === 'review') return top ? { level: top, label: tx`Réviser : niveau ${top}, déjà réussi` } : { level: 1, label: tx('Réviser : aucun niveau encore réussi, niveau 1') };
  const next = Math.min(5, top + 1);
  return { level: Math.min(next, unlockedLevel(results, gameId)), label: top >= 5 ? tx('Tous les niveaux sont réussis : niveau 5') : tx`Découvrir : niveau ${next}, pas encore réussi` };
}

/** Points d'une manche réussie : niveau × 10, bonus de rapidité (chronomètre facultatif) jusqu'à +50 %. */
export function roundPoints(level, { timed = false, seconds = null, par = 6 } = {}) {
  const base = 10 * level;
  if (!timed || seconds == null) return base;
  const bonus = Math.max(0, Math.min(0.5, (par - seconds) / (2 * par)));
  return Math.round(base * (1 + bonus));
}

/** Niveaux débloqués : le niveau n+1 s'ouvre quand une partie du niveau n est réussie à 80 % ou plus. */
export function unlockedLevel(results, gameId) {
  let top = 1;
  // une ligne au niveau non numérique (donnée ancienne mal formée) est ignorée : sinon le résultat valait NaN (2.2)
  const mine = (g) => g.game === gameId && Number.isFinite(g.level);
  for (const g of results) if (mine(g) && g.total > 0 && g.score / g.total >= 0.8) top = Math.max(top, Math.min(5, g.level + 1));
  if (gameById(gameId)?.mode === 'simon') for (const g of results) if (mine(g) && g.score >= 6 + g.level) top = Math.max(top, Math.min(5, g.level + 1));
  return top;
}

/** Meilleurs résultats par jeu et par niveau. */
export function bestResults(results) {
  const out = {};
  for (const g of results) {
    const k = `${g.game}:${g.level}`;
    if (!out[k] || g.score > out[k].score) out[k] = g;
  }
  return out;
}
