// PianoMaster — Module K : oreille musicale (11 leçons)
// Questions générées (graine) à partir de règles vérifiées : chaque réponse se déduit des hauteurs jouées. Le son est
// produit par le synthétiseur de PianoMaster (« Réécouter » à volonté). `melodic: true` : notes l'une après l'autre ;
// sinon ensemble (accord). Les étapes « seq » avec écoute sont des dictées : écouter, puis rejouer.

import { tx, COLON, lower } from '../../Core/I18n/i18n.js';
import { chordTitle } from '../../Piano/Notes/notes.js';
import { quiz, shuffle, pick, choicesWith, noteLabel, pitchLabel } from './course.js';

const listenQ = (prompt, choices, answer, explain, notes, melodic = true, extra = {}) => quiz(prompt, choices, answer, explain, { listen: notes, melodic, ...extra });
const dictation = (notes, prompt, extra = {}) => ({ type: 'seq', notes, prompt, listen: notes, melodic: true, ...extra });

const INTERVAL_NAMES = { 1: tx('Seconde mineure'), 2: tx('Seconde majeure'), 3: tx('Tierce mineure'), 4: tx('Tierce majeure'), 5: tx('Quarte juste'), 7: tx('Quinte juste'), 8: tx('Sixte mineure'), 9: tx('Sixte majeure'), 10: tx('Septième mineure'), 11: tx('Septième majeure'), 12: tx('Octave') };
const SIMPLE = { 2: tx('Seconde'), 4: tx('Tierce'), 7: tx('Quinte'), 12: tx('Octave') };
const CHORD = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8] };
const CHORD_NAME = { maj: tx('Majeur'), min: tx('Mineur'), dim: tx('Diminué'), aug: tx('Augmenté') };
const C_POS = [60, 62, 64, 65, 67];

export const EAR_COURSE = [
  {
    id: 'or-01', title: tx('Grave ou aigu'), level: 0, minutes: 5,
    objective: tx('Distinguer un son grave d\'un son aigu et le retrouver sur le clavier.'),
    explain: `<p>${tx`Un son <strong>grave</strong> est « bas » (une voix d'homme, une contrebasse) ; un son <strong>aigu</strong> est « haut » (un sifflet, une flûte). Sur le piano, les sons graves sont <strong>à gauche</strong>, les aigus <strong>à droite</strong>.`}</p>
      <p>${tx`Écoutez sans regarder le clavier, puis vérifiez. Vous pouvez réécouter autant que vous le voulez : l'oreille progresse en comparant.`}</p>`,
    demo: [{ label: tx('Du grave à l\'aigu'), notes: [36, 48, 60, 72, 84].map((p, i) => [p, i * 0.8, 0.8]), bpm: 70 }],
    range: [36, 96], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 5; i++) {
        const low = r() < 0.5;
        const p = low ? pick(r, [33, 36, 38, 41, 43, 45, 47]) : pick(r, [81, 84, 86, 88, 91, 93]);
        out.push(listenQ(tx('Ce son est-il grave ou aigu ?'), [tx('Grave'), tx('Aigu')], low ? tx('Grave') : tx('Aigu'), low ? tx`Grave : ${noteLabel(p, true)}, à gauche du clavier.` : tx`Aigu : ${noteLabel(p, true)}, à droite du clavier.`, [p]));
      }
      const ref = pick(r, [55, 60, 64]);
      out.push({ type: 'note', accept: { kind: 'above', pitch: ref, why: tx`Il fallait jouer à droite de ${noteLabel(ref, true)} (plus aigu).`, hint: tx('Plus aigu = plus à droite sur le clavier.') }, prompt: tx`Jouez une note plus aiguë que ${noteLabel(ref, true)}.`, show: [ref] });
      out.push({ type: 'note', accept: { kind: 'below', pitch: ref, why: tx`Il fallait jouer à gauche de ${noteLabel(ref, true)} (plus grave).`, hint: tx('Plus grave = plus à gauche sur le clavier.') }, prompt: tx`Jouez une note plus grave que ${noteLabel(ref, true)}.`, show: [ref] });
      return out;
    },
    practice: [],
  },
  {
    id: 'or-02', title: tx('Comparer deux notes'), level: 0, minutes: 6,
    objective: tx('Dire si la seconde note est plus aiguë, plus grave ou identique à la première.'),
    explain: `<p>${tx`Deux notes se suivent. La seconde peut être <strong>plus aiguë</strong> (la mélodie monte), <strong>plus grave</strong> (elle descend) ou <strong>identique</strong>. Plus l'écart est petit, plus il faut d'attention : commencez par chanter intérieurement les deux notes.`}</p>
      <p>${tx`Comment s'entraîner : réécoutez autant que nécessaire, imaginez une ligne qui monte ou qui descend, puis vérifiez sur le clavier. Les premières questions comparent des notes éloignées (facile), les suivantes des notes voisines (plus fin). La leçon se termine par deux notes à retrouver vous-même au clavier.`}</p>`,
    demo: [{ label: tx('Monte, descend, identique'), notes: [[60, 0, 0.8], [67, 0.8, 0.8], [67, 2, 0.8], [62, 2.8, 0.8], [64, 4, 0.8], [64, 4.8, 0.8]], bpm: 70 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 7; i++) {
        const a = pick(r, [55, 57, 59, 60, 62, 64, 65, 67, 69]);
        const kind = pick(r, ['up', 'down', 'same', 'up', 'down']);
        const d = pick(r, i < 3 ? [5, 7, 12] : [1, 2, 3, 4]);
        const b = kind === 'same' ? a : kind === 'up' ? a + d : a - d;
        const ans = kind === 'same' ? tx('Identique') : kind === 'up' ? tx('Plus aiguë') : tx('Plus grave');
        out.push(listenQ(tx('La seconde note est…'), [tx('Plus aiguë'), tx('Plus grave'), tx('Identique')], ans, tx`${noteLabel(a, true)} puis ${noteLabel(b, true)}${kind === 'same' ? tx(' : la même note.') : tx` : ${d} demi-ton${d > 1 ? 's' : ''} plus ${kind === 'up' ? tx('haut') : tx('bas')}.`}`, [a, b]));
      }
      // reproduire : la première note est montrée, la seconde (proche, touche blanche) se retrouve à l'oreille
      for (let i = 0; i < 2; i++) {
        const a = pick(r, [60, 62, 64, 65, 67]);
        const b = pick(r, [a - 3, a - 2, a + 2, a + 3, a + 4].filter((p) => [55, 57, 59, 60, 62, 64, 65, 67, 69, 71].includes(p)));
        out.push(dictation([a, b], tx`Écoutez, puis rejouez les deux notes : la première (${noteLabel(a, true)}) est montrée, trouvez la seconde à l'oreille.`, { show: [a] }));
      }
      return out;
    },
    practice: [],
  },
  {
    id: 'or-03', title: tx('Le dessin d\'une mélodie'), level: 1, minutes: 6,
    objective: tx('Reconnaître si une courte mélodie monte, descend, monte puis descend, ou descend puis remonte.'),
    explain: `<p>${tx`Le <strong>contour</strong> d'une mélodie est son dessin général : elle peut <strong>monter</strong>, <strong>descendre</strong>, former une <strong>colline</strong> (monter puis descendre) ou une <strong>vallée</strong> (descendre puis remonter). Reconnaître le contour aide à mémoriser et à déchiffrer.`}</p>
      <p>${tx`Comment s'entraîner : ne cherchez pas encore le nom des notes, suivez seulement la direction (dessinez-la du doigt en l'air). Comparez la première et la dernière note : plus haute, plus basse ou identique ? Puis repérez s'il y a un « sommet » ou un « creux » au milieu.`}</p>`,
    demo: [{ label: tx('Une colline : Do Mi Sol Mi Do'), notes: [60, 64, 67, 64, 60].map((p, i) => [p, i * 0.6, 0.6]), bpm: 80 }],
    range: [52, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      const shapes = {
        [tx('Monte')]: (s) => [s, s + 2, s + 4, s + 5, s + 7],
        [tx('Descend')]: (s) => [s + 7, s + 5, s + 4, s + 2, s],
        [tx('Monte puis descend')]: (s) => [s, s + 4, s + 7, s + 4, s],
        [tx('Descend puis remonte')]: (s) => [s + 7, s + 4, s, s + 4, s + 7],
      };
      for (const name of shuffle(r, [...Object.keys(shapes), ...Object.keys(shapes)]).slice(0, 6)) {
        const s = pick(r, [55, 57, 60, 62, 65]);
        out.push(listenQ(tx('Quel est le dessin de cette mélodie ?'), Object.keys(shapes), name, `${shapes[name](s).map((p) => pitchLabel(p % 12)).join(' – ')}${COLON}${lower(name)}.`, shapes[name](s)));
      }
      // du contour à la mélodie : rejouer une « colline » ou une « vallée » à partir de Do
      const shape = pick(r, [tx('Monte puis descend'), tx('Descend puis remonte')]);
      const melody = shapes[shape](60);
      out.push(dictation(melody, tx`Écoutez cette mélodie (${lower(shape)}), puis rejouez-la. Première note : ${noteLabel(melody[0], true)}.`, { show: [melody[0]] }));
      return out;
    },
    practice: [],
  },
  {
    id: 'or-04', title: tx('Par pas ou par sauts'), level: 1, minutes: 6,
    objective: tx('Entendre si une mélodie avance par notes voisines (conjointe) ou par sauts (disjointe).'),
    explain: `<p>${tx`Une mélodie <strong>conjointe</strong> avance de note voisine en note voisine (Do Ré Mi…) : elle est facile à chanter. Une mélodie <strong>disjointe</strong> fait des <strong>sauts</strong> (Do Sol Mi…). La plupart des mélodies mêlent les deux.`}</p>
      <p>${tx`Comment s'entraîner : chantez la mélodie entendue ; si votre voix « glisse » facilement de note en note, elle est conjointe ; si elle doit « sauter », elle est disjointe. Au clavier, une mélodie conjointe se joue avec des doigts voisins.`}</p>`,
    demo: [{ label: tx('Conjointe puis disjointe'), notes: [[60, 0, 0.5], [62, 0.5, 0.5], [64, 1, 0.5], [65, 1.5, 0.5], [60, 3, 0.5], [67, 3.5, 0.5], [64, 4, 0.5], [72, 4.5, 0.5]], bpm: 80 }],
    range: [52, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 6; i++) {
        const conj = r() < 0.5;
        const s = pick(r, [57, 60, 62, 64]);
        const notes = conj ? shuffle(r, [[0, 2, 4, 5], [4, 2, 0, 2], [0, 2, 0, -1], [5, 4, 2, 0]])[0].map((d) => s + d) : shuffle(r, [[0, 7, 4, 12], [12, 5, 9, 0], [0, 5, 0, 7], [7, 0, 9, 4]])[0].map((d) => s + d);
        out.push(listenQ(tx('Cette mélodie est…'), [tx('Conjointe (pas)'), tx('Disjointe (sauts)')], conj ? tx('Conjointe (pas)') : tx('Disjointe (sauts)'), `${notes.map((p) => pitchLabel(p % 12)).join(' – ')}.`, notes));
      }
      // une mélodie conjointe se retrouve note après note : chaque note est voisine de la précédente
      const steps4 = pick(r, [[60, 62, 64, 62], [64, 62, 60, 62], [60, 62, 64, 65], [65, 64, 62, 60]]);
      out.push(dictation(steps4, tx`Mélodie conjointe : écoutez, puis rejouez-la (chaque note est voisine de la précédente). Départ : ${noteLabel(steps4[0], true)}.`, { show: [steps4[0]] }));
      return out;
    },
    practice: [],
  },
  {
    id: 'or-05', title: tx('Intervalles : seconde, tierce, quinte, octave'), level: 2, minutes: 8,
    objective: tx('Reconnaître à l\'oreille quatre intervalles de référence.'),
    explain: `<p>${tx`Un <strong>intervalle</strong> est la distance entre deux notes. Des repères aident à les reconnaître : la <strong>seconde</strong> sonne comme le début d'une gamme (Do–Ré) ; la <strong>tierce</strong> comme le début de « When the Saints » (Do–Mi, puis Fa Sol) ; la <strong>quinte</strong> est large et « vide » (Do–Sol, début de « Ah ! vous dirai-je, maman » : Do Do Sol Sol) ; l'<strong>octave</strong> donne la même note plus haut.`}</p>`,
    demo: [{ label: tx('Seconde, tierce, quinte, octave'), notes: [[60, 0, 0.6], [62, 0.6, 0.6], [60, 1.6, 0.6], [64, 2.2, 0.6], [60, 3.2, 0.6], [67, 3.8, 0.6], [60, 4.8, 0.6], [72, 5.4, 0.6]], bpm: 70 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (const d of shuffle(r, [2, 4, 7, 12, 2, 4, 7, 12]).slice(0, 7)) {
        const a = pick(r, [55, 57, 60, 62, 65]);
        out.push(listenQ(tx('Quel intervalle entendez-vous ?'), Object.values(SIMPLE), SIMPLE[d], tx`${noteLabel(a)} – ${noteLabel(a + d)} : ${lower(SIMPLE[d])} (${d} demi-tons).`, [a, a + d]));
      }
      // de l'oreille au clavier : rejouer l'intervalle entendu à partir de la note montrée
      for (const d of shuffle(r, [4, 7, 12]).slice(0, 2)) {
        const a = pick(r, [60, 62, 65]);
        out.push(dictation([a, a + d], tx`Écoutez l'intervalle, puis rejouez-le : première note ${noteLabel(a, true)} (montrée).`, { show: [a] }));
      }
      return out;
    },
    practice: [],
  },
  {
    id: 'or-06', title: tx('Tierces majeures et mineures, quartes et sixtes'), level: 3, minutes: 9,
    objective: tx('Affiner l\'écoute des intervalles : couleur majeure ou mineure, quarte, sixte.'),
    explain: `<p>${tx`La <strong>tierce majeure</strong> (4 demi-tons, Do–Mi) est lumineuse ; la <strong>tierce mineure</strong> (3 demi-tons, Do–Mi♭) est plus sombre. La <strong>quarte juste</strong> (Do–Fa) rappelle le début de « La Marseillaise » ; la <strong>sixte majeure</strong> (Do–La) est ample et chantante.`}</p>
      <p>${tx`Comment s'entraîner : comparez d'abord deux intervalles proches (tierce majeure / tierce mineure) joués l'un après l'autre, puis ensemble. Associez chacun à un début de chanson que vous connaissez : le repère le plus fiable est celui que l'on se choisit. La leçon finit par un intervalle à retrouver au clavier.`}</p>`,
    demo: [{ label: tx('Tierce majeure, tierce mineure'), notes: [[60, 0, 0.7], [64, 0.7, 0.7], [60, 2, 0.7], [63, 2.7, 0.7]], bpm: 70 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      const pool = [3, 4, 5, 9];
      for (const d of shuffle(r, [...pool, ...pool]).slice(0, 7)) {
        const a = pick(r, [55, 57, 60, 62, 64]);
        out.push(listenQ(tx('Quel intervalle entendez-vous ?'), pool.map((x) => INTERVAL_NAMES[x]), INTERVAL_NAMES[d], tx`${noteLabel(a)} – ${noteLabel(a + d)} : ${lower(INTERVAL_NAMES[d])} (${d} demi-tons).`, [a, a + d], r() < 0.7));
      }
      // retrouver au clavier une tierce entendue : majeure (4 demi-tons) ou mineure (3)
      const d3 = pick(r, [3, 4]);
      const a3 = pick(r, [60, 62, 65, 67]);
      out.push(dictation([a3, a3 + d3], tx`Écoutez cette tierce, puis rejouez-la à partir de ${noteLabel(a3, true)} (montrée) : majeure ou mineure ?`, { show: [a3] }));
      return out;
    },
    practice: [],
  },
  {
    id: 'or-07', title: tx('Entendre un accord majeur ou mineur'), level: 2, minutes: 7,
    objective: tx('Reconnaître la couleur majeure ou mineure d\'un accord joué ou arpégé.'),
    explain: `<p>${tx`Un accord <strong>majeur</strong> (Do Mi Sol) sonne clair, stable ; un accord <strong>mineur</strong> (Do Mi♭ Sol) sonne plus sombre, plus mélancolique. Seule la note du milieu (la tierce) change, d'un demi-ton.`}</p>
      <p>${tx`Comment s'entraîner : écoutez l'accord plaqué, puis arpégé (note par note) : la couleur s'entend mieux en arpège. Chantez la note du milieu. La dernière étape vous fait rejouer l'accord entendu à partir de sa fondamentale.`}</p>`,
    demo: [{ label: tx('Do majeur puis Do mineur'), notes: [[60, 0, 1.5], [64, 0, 1.5], [67, 0, 1.5], [60, 2, 1.5], [63, 2, 1.5], [67, 2, 1.5]], bpm: 70 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 7; i++) {
        const q = pick(r, ['maj', 'min']);
        const root = pick(r, [53, 55, 57, 60, 62, 64]);
        const notes = CHORD[q].map((x) => root + x);
        out.push(listenQ(i % 2 ? tx('Accord arpégé : majeur ou mineur ?') : tx('Accord : majeur ou mineur ?'), [tx('Majeur'), tx('Mineur')], CHORD_NAME[q], `${chordTitle(pitchLabel(root % 12), CHORD_NAME[q])}${COLON}${notes.map((p) => pitchLabel(p % 12)).join(' – ')}.`, notes, Boolean(i % 2)));
      }
      // rejouer l'accord entendu : la fondamentale est montrée, la tierce (majeure ou mineure) se trouve à l'oreille
      const q = pick(r, ['maj', 'min']);
      const root = pick(r, [60, 62, 65, 67]);
      out.push({ type: 'chord', notes: CHORD[q].map((x) => root + x), listen: CHORD[q].map((x) => root + x), melodic: false, show: [root], prompt: tx`Écoutez l'accord, puis jouez-le (fondamentale ${noteLabel(root, true)} montrée) : la note du milieu est-elle majeure ou mineure ?` });
      return out;
    },
    practice: [],
  },
  {
    id: 'or-08', title: tx('Accords diminués et augmentés'), level: 3, minutes: 8,
    objective: tx('Distinguer les quatre couleurs d\'accords de trois sons.'),
    explain: `<p>${tx`Aux accords majeurs et mineurs s'ajoutent l'accord <strong>diminué</strong> (deux tierces mineures, Si–Ré–Fa : tendu, instable) et l'accord <strong>augmenté</strong> (deux tierces majeures, Do–Mi–Sol♯ : flottant, mystérieux).`}</p>
      <p>${tx`Comment s'entraîner : l'accord diminué semble « vouloir bouger » (tendu), l'augmenté semble « en suspens ». Comparez-les toujours aux accords majeur et mineur sur la même fondamentale : c'est la quinte qui change (plus basse pour le diminué, plus haute pour l'augmenté).`}</p>`,
    demo: [{ label: tx('Diminué puis augmenté'), notes: [[59, 0, 1.5], [62, 0, 1.5], [65, 0, 1.5], [60, 2, 1.5], [64, 2, 1.5], [68, 2, 1.5]], bpm: 70 }],
    range: [48, 84], pass: 0.65,
    steps: (r) => {
      const out = [];
      for (const q of shuffle(r, ['maj', 'min', 'dim', 'aug', 'dim', 'aug', 'maj', 'min']).slice(0, 7)) {
        const root = pick(r, [55, 57, 59, 60, 62]);
        const notes = CHORD[q].map((x) => root + x);
        out.push(listenQ(tx('Quelle est la couleur de cet accord ?'), Object.values(CHORD_NAME), CHORD_NAME[q], tx`${notes.map((p) => pitchLabel(p % 12)).join(' – ')} : accord ${lower(CHORD_NAME[q])}.`, notes, false));
      }
      return out;
    },
    practice: [],
  },
  {
    id: 'or-09', title: tx('Gamme majeure ou mineure'), level: 2, minutes: 7,
    objective: tx('Reconnaître une gamme majeure, mineure naturelle ou mineure harmonique.'),
    explain: `<p>${tx`La gamme <strong>majeure</strong> sonne joyeuse et franche. La <strong>mineure naturelle</strong> a une tierce mineure : plus sombre. La <strong>mineure harmonique</strong> hausse la 7e note : on entend un grand écart (un ton et demi) entre la 6e et la 7e note, souvent qualifié d'« oriental ».`}</p>
      <p>${tx`Comment s'entraîner : écoutez la 3e note (majeure ou mineure ?), puis la fin de la gamme (la 7e est-elle à un demi-ton de l'octave ?). Majeure : 3e majeure ; mineure naturelle : 3e mineure et 7e éloignée de l'octave ; mineure harmonique : 3e mineure et 7e collée à l'octave.`}</p>`,
    demo: [{ label: tx('Do majeur, Do mineur harmonique'), notes: [...[0, 2, 4, 5, 7, 9, 11, 12].map((x, i) => [60 + x, i * 0.4, 0.4]), ...[0, 2, 3, 5, 7, 8, 11, 12].map((x, i) => [60 + x, 4 + i * 0.4, 0.4])], bpm: 80 }],
    range: [48, 84], pass: 0.7,
    steps: (r) => {
      const out = [];
      const types = { [tx('Majeure')]: [0, 2, 4, 5, 7, 9, 11, 12], [tx('Mineure naturelle')]: [0, 2, 3, 5, 7, 8, 10, 12], [tx('Mineure harmonique')]: [0, 2, 3, 5, 7, 8, 11, 12] };
      for (const t of shuffle(r, [...Object.keys(types), ...Object.keys(types)]).slice(0, 6)) {
        const root = pick(r, [55, 57, 60, 62]);
        out.push(listenQ(tx('Quelle gamme entendez-vous ?'), Object.keys(types), t, tx`Gamme ${lower(t)} sur ${pitchLabel(root % 12)}.`, types[t].map((x) => root + x)));
      }
      return out;
    },
    practice: [],
  },
  {
    id: 'or-10', title: tx('Mémoire auditive : rejouer ce qu\'on entend'), level: 1, minutes: 8,
    objective: tx('Écouter une courte mélodie en position de Do et la rejouer de mémoire.'),
    explain: `<p>${tx`Écoutez la mélodie (trois à cinq notes, entre Do et Sol au-dessus du Do central), chantez-la intérieurement, puis rejouez-la. La première note est toujours Do : elle sert de repère. Réécoutez si besoin.`}</p>
      <p>${tx`La mémoire auditive se travaille par petits morceaux : retenez d'abord les deux premières notes, puis ajoutez les suivantes. Si vous vous trompez, la note jouée et la note attendue sont indiquées et vous pouvez réécouter.`}</p>`,
    demo: [{ label: tx('Exemple : Do Ré Mi Do'), notes: [60, 62, 64, 60].map((p, i) => [p, i * 0.6, 0.6]), bpm: 80 }],
    range: [55, 72], pass: 0.6,
    steps: (r) => {
      const out = [];
      for (let i = 0; i < 5; i++) {
        const len = 3 + Math.min(2, Math.floor(i / 2));
        const notes = [60];
        while (notes.length < len) {
          const prev = notes[notes.length - 1];
          const options = C_POS.filter((p) => p !== prev && Math.abs(p - prev) <= 4);
          notes.push(pick(r, options));
        }
        out.push(dictation(notes, tx`Écoutez puis rejouez ces ${len} notes (la première est ${noteLabel(60, true)}).`, { show: [60] }));
      }
      return out;
    },
    practice: [],
  },
  {
    id: 'or-11', title: tx('Dictée musicale progressive'), level: 3, minutes: 10,
    objective: tx('Retrouver au clavier une mélodie de cinq à six notes dans la gamme de Do, avec des sauts.'),
    explain: `<p>${tx`La dictée demande d'entendre les <strong>directions</strong> (monte / descend), les <strong>distances</strong> (pas ou saut) et de les traduire en notes. Méthode : 1) repérer le contour ; 2) chanter ; 3) trouver note après note en partant du repère donné (Do).`}</p>
      <p>${tx`Les mélodies restent dans la gamme de Do (touches blanches, du Do central au Do aigu) et peuvent sauter jusqu'à une quinte. Réécoutez par fragments : les deux premières notes, puis les suivantes. En cas d'erreur, la note jouée et la note attendue sont indiquées.`}</p>`,
    demo: [{ label: tx('Exemple de dictée : Do Mi Ré Sol Do'), notes: [60, 64, 62, 67, 72].map((p, i) => [p, i * 0.8, 0.75]), bpm: 70 }],
    range: [55, 79], pass: 0.6,
    steps: (r) => {
      const out = [];
      const SCALE = [60, 62, 64, 65, 67, 69, 71, 72];
      for (let i = 0; i < 4; i++) {
        const len = 5 + (i >= 2 ? 1 : 0);
        const notes = [60];
        while (notes.length < len) {
          const prev = notes[notes.length - 1];
          const options = SCALE.filter((p) => p !== prev && Math.abs(p - prev) <= 7);
          notes.push(pick(r, options));
        }
        out.push(dictation(notes, tx`Dictée de ${len} notes : écoutez, puis rejouez-les (départ : ${noteLabel(60, true)}).`, { show: [60] }));
      }
      // question de méthode : aucun son (une écoute sans rapport avec la question serait trompeuse)
      out.push(quiz(tx('Dans une dictée, que repérer en premier ?'), [tx('Le contour (monte / descend)'), tx('Le nom de la dernière note'), tx('Le tempo exact'), tx('L\'instrument')], tx('Le contour (monte / descend)'), tx('Le contour donne la direction ; on précise ensuite les distances.')));
      return out;
    },
    practice: [],
  },
];
