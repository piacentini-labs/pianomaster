// PianoMaster — Moteur pédagogique › Parcours « Doigtés » (8 leçons)
// Même structure que le cours et le solfège (objectif, explication, démonstration, étapes corrigées, seuil, pratique).
// Les doigtés des gammes viennent de la table sourcée de Piano/Scales/scales.js (doigtés d'usage, ABRSM / Hanon) ;
// celui de « Lettre à Élise » est un doigté RECOMMANDÉ pour l'apprentissage (un parmi d'autres), présenté comme tel,
// avec ses alternatives. Les questions sont générées (graine) : une erreur est suivie d'une autre question de la même
// notion (correction.js).

import { tx, txc, ordinal } from '../../Core/I18n/i18n.js';
import { modalName } from '../../Piano/Notes/notes.js';
import { quiz, exactStep, shuffle, pick, choicesWith, noteLabel, pitchLabel } from './course.js';
import { scaleFingering } from '../../Piano/Scales/scales.js';
import { ELISE_FINGERING } from '../../MIDI/Library/demo-pieces.js';

const FINGER = ['', txc('doigt', 'pouce'), txc('doigt', 'index'), txc('doigt', 'majeur'), txc('doigt', 'annulaire'), txc('doigt', 'auriculaire')];
const FINGERS = ['1', '2', '3', '4', '5'];
const HAND = { R: tx('main droite'), L: tx('main gauche') };
const MAJOR = [0, 2, 4, 5, 7];
const MINOR = [0, 2, 3, 5, 7];
/** Position de cinq doigts : hauteur jouée par le doigt f (main droite : pouce sur la tonique ; gauche : auriculaire). */
export const positionPitch = (root, f, hand, minor = false) => root + (minor ? MINOR : MAJOR)[hand === 'R' ? f - 1 : 5 - f];
const seqStep = (notes, prompt, extra = {}) => ({ type: 'seq', notes, prompt, ...extra });
const fingerTexts = (notes, fingers) => Object.fromEntries(notes.map((p, i) => [p, String(fingers[i])]));

export const FINGERING_COURSE = [
  {
    id: 'doig-01', title: tx('Les numéros des doigts'), level: 0, minutes: 5,
    objective: tx('Connaître le numéro de chaque doigt, aux deux mains, et jouer le doigt demandé.'),
    explain: `<p>${tx`Au piano, les doigts sont numérotés de la même façon aux deux mains : <strong>1 = pouce</strong>, <strong>2 = index</strong>, <strong>3 = majeur</strong>, <strong>4 = annulaire</strong>, <strong>5 = auriculaire</strong>.`}</p>
      <p>${tx`Les deux mains sont en miroir : à la main droite, le pouce est à gauche (vers le grave) ; à la main gauche, il est à droite (vers l'aigu). Sur une partition, le numéro est écrit au-dessus ou au-dessous de la note ; dans PianoMaster, il apparaît dans un petit cercle sur la note.`}</p>
      <p>${tx`Un doigté indique le doigt <em>conseillé</em> : il aide à jouer lié, sans se bloquer. Si vous ne pouvez pas utiliser un doigt, indiquez-le dans Paramètres › Apprentissage : les doigtés seront adaptés.`}</p>`,
    demo: [], range: [55, 72], pass: 0.75,
    fingers: { 60: '1', 62: '2', 64: '3', 65: '4', 67: '5' },
    steps: (r) => {
      const out = [];
      for (const f of shuffle(r, [1, 2, 3, 4, 5]).slice(0, 3)) out.push(quiz(tx`Quel doigt porte le numéro ${f} ?`, choicesWith(r, FINGER[f], FINGER.slice(1)), FINGER[f], tx`${f} = ${FINGER[f]}, aux deux mains.`));
      const g = pick(r, [1, 2, 3, 4, 5]);
      const art = /^[aeiou]/.test(FINGER[g]) ? 'l\'' : 'le ';
      out.push(quiz(tx`Quel numéro désigne ${art}${FINGER[g]} ?`, choicesWith(r, String(g), FINGERS), String(g), `${FINGER[g]} = ${g}.`));
      out.push(quiz(tx('À la main gauche, le pouce porte le numéro…'), ['1', '5', '3', '2'], '1', tx('La numérotation est la même aux deux mains : le pouce est toujours 1.')));
      const h = pick(r, ['R', 'L']);
      out.push(quiz(tx`${h === 'R' ? tx('Main droite') : tx('Main gauche')} posée sur cinq touches voisines : quel doigt est sur la touche la plus grave (à gauche) ?`, ['1', '5', '3', '2'], h === 'R' ? '1' : '5', h === 'R' ? tx('Main droite : le pouce (1) est à gauche.') : tx('Main gauche : l\'auriculaire (5) est à gauche, le pouce (1) à droite.')));
      // jouer : position de Do main droite (pouce sur Do4)
      for (const f of shuffle(r, [2, 3, 4, 5]).slice(0, 2)) out.push(exactStep(positionPitch(60, f, 'R'), tx`Main droite, pouce sur ${noteLabel(60, true)} : jouez la touche du doigt ${f} (${FINGER[f]}).`));
      return out;
    },
    practice: [{ title: tx('Cinq doigts réguliers, main droite (position de Do)'), spec: { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'doig-02', title: tx('La position de Do, aux deux mains'), level: 0, minutes: 7,
    objective: tx('Placer chaque main en position de cinq doigts et savoir quelle note joue chaque doigt.'),
    explain: `<p>${tx`Dans la <strong>position de Do</strong>, chaque doigt garde sa touche : main droite, pouce (1) sur Do (C) central, puis Ré, Mi, Fa, Sol sous 2, 3, 4, 5. Main gauche, l'auriculaire (5) sur le Do une octave plus bas, puis Ré, Mi, Fa, Sol sous 4, 3, 2, 1.`}</p>
      <p>${tx`Une main « en position » ne bouge pas : chaque note a son doigt, ce qui permet de jouer sans regarder. Gardez les doigts arrondis, le poignet souple, au niveau des touches.`}</p>`,
    demo: [{ label: tx('Do Ré Mi Fa Sol, main droite (1 2 3 4 5)'), notes: [60, 62, 64, 65, 67].map((p, i) => [p, i * 0.6, 0.6]), bpm: 80 }],
    range: [45, 72], pass: 0.75,
    steps: (r) => {
      const out = [];
      for (const [h, f] of shuffle(r, [['R', 2], ['R', 3], ['R', 4], ['R', 5], ['L', 1], ['L', 2], ['L', 4], ['L', 5]]).slice(0, 4)) {
        const root = h === 'R' ? 60 : 48;
        const p = positionPitch(root, f, h);
        out.push(quiz(tx`Position de Do, ${HAND[h]} (${h === 'R' ? tx`pouce sur ${noteLabel(60, true)}` : tx`auriculaire sur ${noteLabel(48, true)}`}) : quelle note joue le doigt ${f} ?`,
          choicesWith(r, pitchLabel(p % 12), [0, 2, 4, 5, 7].map((x) => pitchLabel(x))), pitchLabel(p % 12), tx`${HAND[h]} : doigt ${f} (${FINGER[f]}) sur ${noteLabel(p, true)}.`));
      }
      for (const [h, f] of shuffle(r, [['R', 3], ['R', 5], ['L', 1], ['L', 3], ['L', 5]]).slice(0, 2)) {
        out.push(exactStep(positionPitch(h === 'R' ? 60 : 48, f, h), tx`Position de Do, ${HAND[h]} : jouez la touche du doigt ${f} (${FINGER[f]}).`));
      }
      out.push(seqStep([60, 62, 64, 65, 67], tx('Main droite : Do Ré Mi Fa Sol avec 1 2 3 4 5, sans regarder vos doigts si possible.'), { fingers: fingerTexts([60, 62, 64, 65, 67], [1, 2, 3, 4, 5]) }));
      out.push(seqStep([48, 50, 52, 53, 55], tx('Main gauche : Do Ré Mi Fa Sol avec 5 4 3 2 1.'), { fingers: fingerTexts([48, 50, 52, 53, 55], [5, 4, 3, 2, 1]) }));
      return out;
    },
    practice: [{ title: tx('Cinq doigts, main gauche (position de Do)'), spec: { type: 'fiveFinger', key: 0, hands: 'L', bpm: 56 }, goal: 85 }],
  },
  {
    id: 'doig-03', title: tx('D\'autres positions de cinq doigts'), level: 1, minutes: 8,
    objective: tx('Transposer la position de cinq doigts sur Sol, Ré, Fa et La (mineur).'),
    explain: `<p>${tx`La position de cinq doigts se déplace : on pose le pouce de la main droite (ou l'auriculaire de la main gauche) sur une autre note, et chaque doigt reprend la note suivante de la gamme. En <strong>Sol</strong> : Sol La Si Do Ré ; en <strong>Ré</strong> : Ré Mi Fa♯ Sol La (le 3 sur une touche noire) ; en <strong>Fa</strong> : Fa Sol La Si♭ Do (le 4 sur une touche noire).`}</p>
      <p>${tx`En <strong>La mineur</strong> : La Si Do Ré Mi (la tierce est mineure : le 3 est un demi-ton plus bas qu'en majeur).`}</p>`,
    demo: [{ label: tx('Position de Ré : Ré Mi Fa♯ Sol La'), notes: [62, 64, 66, 67, 69].map((p, i) => [p, i * 0.6, 0.6]), bpm: 80 }],
    range: [52, 79], pass: 0.75,
    steps: (r) => {
      const out = [];
      const positions = [[67, false], [62, false], [65, false], [69, true]];
      for (const [root, minor] of shuffle(r, positions).slice(0, 3)) {
        const f = pick(r, [2, 3, 4, 5]);
        const p = positionPitch(root, f, 'R', minor);
        const pool = [...new Set([0, 1, 2, 3, 4].map((i) => (minor ? MINOR : MAJOR)[i]).map((o) => pitchLabel((root + o) % 12)).concat(pitchLabel((p + 1) % 12)))];
        out.push(quiz(tx`Position de ${minor ? modalName(pitchLabel(root % 12), true) : pitchLabel(root % 12)}, main droite (pouce sur ${noteLabel(root, true)}) : quelle note joue le doigt ${f} ?`,
          choicesWith(r, pitchLabel(p % 12), pool), pitchLabel(p % 12), tx`Le doigt ${f} joue la ${['', tx('tonique'), tx('deuxième'), tx('troisième'), tx('quatrième'), tx('cinquième')][f]} note de la position : ${noteLabel(p, true)}.`));
      }
      out.push(quiz(tx('En position de Ré majeur, quel doigt de la main droite est sur une touche noire ?'), ['3', '2', '4', '5'], '3', tx('Ré Mi Fa♯ Sol La : Fa♯, sous le 3, est une touche noire.')));
      out.push(quiz(tx('En position de Fa majeur, quel doigt de la main droite est sur une touche noire ?'), ['4', '3', '2', '5'], '4', tx('Fa Sol La Si♭ Do : Si♭, sous le 4, est une touche noire.')));
      const [root, minor] = pick(r, positions);
      out.push(exactStep(positionPitch(root, 3, 'R', minor), tx`Position de ${minor ? modalName(pitchLabel(root % 12), true) : pitchLabel(root % 12)}, main droite : jouez la note du doigt 3.`));
      return out;
    },
    practice: [{ title: tx('Cinq doigts en Sol majeur, main droite'), spec: { type: 'fiveFinger', key: 7, hands: 'R', bpm: 60 }, goal: 85 }, { title: tx('Cinq doigts en La mineur, main droite'), spec: { type: 'fiveFinger', key: 9, minor: true, hands: 'R', bpm: 60 }, goal: 85 }],
  },
  {
    id: 'doig-04', title: tx('Passage du pouce et croisement'), level: 1, minutes: 9,
    objective: tx('Dépasser cinq notes sans casser le legato : passer le pouce sous la main, ou un doigt par-dessus le pouce.'),
    explain: `<p>${tx`Une gamme compte huit notes pour cinq doigts : il faut <strong>changer de position sans s'arrêter</strong>.`}</p>
      <p>${tx`<strong>Main droite, en montant</strong> (Do majeur) : Do 1, Ré 2, Mi 3, puis le <strong>pouce passe sous</strong> la main pour jouer Fa (1), et l'on continue Sol 2, La 3, Si 4, Do 5. <strong>En descendant</strong>, c'est l'inverse : après Fa (1), le <strong>3 passe par-dessus</strong> le pouce pour jouer Mi.`}</p>
      <p>${tx`<strong>Main gauche, en montant</strong> : Do 5, Ré 4, Mi 3, Fa 2, Sol 1, puis le <strong>3 croise par-dessus</strong> le pouce pour La, Si 2, Do 1. En descendant, le pouce passe sous la main après La (3) pour jouer Sol.`}</p>
      <p>${tx`Le secret : préparer le passage pendant la note précédente (le pouce glisse déjà sous la main), et garder le poignet à la même hauteur.`}</p>`,
    demo: [{ label: tx('Gamme de Do, main droite (1 2 3 1 2 3 4 5)'), notes: [60, 62, 64, 65, 67, 69, 71, 72].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [45, 79], pass: 0.75,
    steps: (r) => {
      const C = [60, 62, 64, 65, 67, 69, 71, 72];
      const R = scaleFingering(0, 'major', 'R');
      const L = scaleFingering(0, 'major', 'L');
      const out = [];
      for (const i of shuffle(r, [2, 3, 4, 6]).slice(0, 2)) out.push(quiz(tx`Gamme de Do majeur, main droite, en montant : quel doigt joue ${pitchLabel(C[i] % 12)} ?`, choicesWith(r, String(R[i]), FINGERS), String(R[i]), tx`Do 1, Ré 2, Mi 3, (le pouce passe) Fa 1, Sol 2, La 3, Si 4, Do 5.`));
      for (const i of shuffle(r, [3, 4, 5, 6]).slice(0, 2)) out.push(quiz(tx`Gamme de Do majeur, main gauche, en montant : quel doigt joue ${pitchLabel(C[i] % 12)} ?`, choicesWith(r, String(L[i]), FINGERS), String(L[i]), tx`Do 5, Ré 4, Mi 3, Fa 2, Sol 1, (le 3 croise) La 3, Si 2, Do 1.`));
      out.push(quiz(tx('Main droite, en descendant, après Fa (pouce) : quel doigt passe par-dessus le pouce pour jouer Mi ?'), ['3', '2', '4', '5'], '3', tx('En descendant, le 3 croise par-dessus le pouce : Fa 1 → Mi 3.')));
      out.push(quiz(tx('Pendant le passage du pouce, le poignet…'), [tx('reste à la même hauteur et se déplace latéralement'), tx('se soulève brusquement'), tx('s\'appuie sur le bois du piano'), tx('tourne vers l\'extérieur')], tx('reste à la même hauteur et se déplace latéralement'), tx('Un poignet stable rend le passage inaudible.')));
      out.push(seqStep(C, tx('Main droite : gamme de Do en montant, avec le passage du pouce sur Fa.'), { fingers: fingerTexts(C, R) }));
      out.push(seqStep([...C].reverse(), tx('Main droite : gamme de Do en descendant, le 3 croise sur Mi.'), { fingers: fingerTexts(C, R) }));
      return out;
    },
    practice: [{ title: tx('Gamme de Do, main droite'), spec: { type: 'scale', key: 0, scale: 'major', hands: 'R', bpm: 60 }, goal: 85 }, { title: tx('Gamme de Do, main gauche'), spec: { type: 'scale', key: 0, scale: 'major', hands: 'L', bpm: 56 }, goal: 85 }],
  },
  {
    id: 'doig-05', title: tx('Doigtés des gammes majeures'), level: 2, minutes: 10,
    objective: tx('Comprendre la logique des doigtés de gammes et la retrouver dans plusieurs tonalités.'),
    explain: `<p>${tx`Deux règles expliquent la plupart des doigtés de gammes : <strong>le pouce évite les touches noires</strong> (il est court et se place mal entre elles), et <strong>le 4e doigt ne sert qu'une fois par octave</strong>, ce qui la découpe en deux groupes (1-2-3 et 1-2-3-4).`}</p>
      <p>${tx`Do, Sol, Ré, La et Mi majeur ont le même doigté de main droite (1 2 3 1 2 3 4 5). En Fa majeur, le Si♭ oblige le 4 à venir plus tôt : 1 2 3 4 1 2 3 4. Les gammes sur touches noires commencent souvent par un autre doigt que le pouce.`}</p>
      <p>${tx`Ces doigtés sont les doigtés d'usage des tables de gammes (ABRSM, Hanon) ; un professeur peut en conseiller d'autres.`}</p>`,
    demo: [{ label: tx('Fa majeur, main droite (1 2 3 4 1 2 3 4)'), notes: [65, 67, 69, 70, 72, 74, 76, 77].map((p, i) => [p, i * 0.5, 0.5]), bpm: 80 }],
    range: [52, 84], pass: 0.75,
    steps: (r) => {
      const out = [];
      const keys = [[7, tx('Sol')], [2, tx('Ré')], [9, tx('La')], [4, tx('Mi')], [5, tx('Fa')]];
      for (const [pc] of shuffle(r, keys).slice(0, 3)) {
        const fingers = scaleFingering(pc, 'major', 'R');
        const root = 60 + pc - (pc > 6 ? 12 : 0);
        const notes = [0, 2, 4, 5, 7, 9, 11, 12].map((o) => root + o);
        const i = pick(r, [2, 3, 4, 6]);
        out.push(quiz(tx`Gamme de ${pitchLabel(pc)} majeur, main droite, en montant : quel doigt joue la ${ordinal(i + 1, { feminine: true })} note (${noteLabel(notes[i])}) ?`, choicesWith(r, String(fingers[i]), FINGERS), String(fingers[i]),
          tx`Doigté : ${fingers.join(' ')}${pc === 5 ? tx(' (le Si♭ est joué par le 4)') : ''}.`));
      }
      out.push(quiz(tx('Pourquoi évite-t-on le pouce sur les touches noires dans les gammes ?'), [tx('Il est court : sur une touche noire, il déséquilibre la main'), tx('Il est trop fort'), tx('C\'est interdit'), tx('Il est trop long')], tx('Il est court : sur une touche noire, il déséquilibre la main'), tx('Le pouce joue sur les touches blanches ; les doigts longs (2, 3, 4) vont sur les noires.')));
      out.push(quiz(tx('Combien de fois utilise-t-on le 4e doigt de la main droite dans une octave de gamme majeure ?'), [tx('Une fois'), tx('Deux fois'), tx('Jamais'), tx('Trois fois')], tx('Une fois'), tx('L\'octave se découpe en deux groupes : 1-2-3 et 1-2-3-4.')));
      const fa = [65, 67, 69, 70, 72, 74, 76, 77];
      out.push(seqStep(fa, tx('Main droite : gamme de Fa majeur en montant (1 2 3 4 1 2 3 4), le 4 sur Si♭.'), { fingers: fingerTexts(fa, scaleFingering(5, 'major', 'R')) }));
      return out;
    },
    practice: [{ title: tx('Gamme de Fa majeur, main droite'), spec: { type: 'scale', key: 5, scale: 'major', hands: 'R', bpm: 60 }, goal: 85 }, { title: tx('Gamme de Sol majeur, deux mains'), spec: { type: 'scale', key: 7, scale: 'major', hands: 'both', bpm: 56 }, goal: 85 }],
  },
  {
    id: 'doig-06', title: tx('Choisir un bon doigté'), level: 2, minutes: 8,
    objective: tx('Savoir pourquoi un doigté est conseillé et en choisir un pour un passage simple.'),
    explain: `<p>${tx`Un bon doigté permet de jouer <strong>lié</strong> et <strong>sans déplacement inutile</strong>. Quelques principes :`}</p>
      <ul><li>${tx`rester <strong>en position</strong> tant que les notes tiennent dans la main ;`}</li>
      <li>${tx`prévoir le <strong>passage du pouce</strong> ou le <strong>croisement</strong> avant d'en manquer ;`}</li>
      <li>${tx`sur une note <strong>répétée rapidement</strong>, changer de doigt (3-2-1) aide à garder la régularité ;`}</li>
      <li>${tx`pour un <strong>saut</strong>, préparer la main pendant le silence ou la note longue qui précède ;`}</li>
      <li>${tx`choisir le même doigté à chaque répétition : la main l'apprend.`}</li></ul>
      <p>${tx`Il n'existe pas de doigté unique : la taille de la main et le tempo comptent. PianoMaster montre un doigté <em>recommandé</em> ; vous pouvez masquer les doigtés (Affichage › Doigtés).`}</p>`,
    demo: [], range: [55, 79], pass: 0.75,
    steps: (r) => {
      const bank = [
        quiz(tx('Pour jouer Do Ré Mi Fa Sol puis revenir, sans saut, il vaut mieux…'), [tx('rester en position de cinq doigts'), tx('jouer chaque note avec le pouce'), tx('changer de position à chaque note'), tx('utiliser seulement l\'index')], tx('rester en position de cinq doigts'), tx('Cinq notes voisines, cinq doigts : la main ne bouge pas.')),
        quiz(tx('Une même note répétée vite quatre fois : un doigté conseillé est…'), [tx('changer de doigt (par exemple 3-2-1-3)'), tx('toujours le pouce'), tx('toujours le 5'), tx('les deux mains ensemble')], tx('changer de doigt (par exemple 3-2-1-3)'), tx('Changer de doigt évite la crispation et garde le son égal.')),
        quiz(tx('Avant un grand saut vers l\'aigu, le plus utile est de…'), [tx('préparer la main pendant la note qui précède'), tx('regarder ailleurs'), tx('jouer plus fort'), tx('lever le poignet très haut')], tx('préparer la main pendant la note qui précède'), tx('Anticiper le déplacement le rend sûr et silencieux.')),
        quiz(tx('Un doigté indiqué dans PianoMaster est…'), [tx('un doigté recommandé, d\'autres sont possibles'), tx('le seul doigté autorisé'), tx('obligatoire pour réussir l\'exercice'), tx('toujours celui du compositeur')], tx('un doigté recommandé, d\'autres sont possibles'), tx('L\'évaluation porte sur les notes et le rythme, pas sur le doigt utilisé.')),
        quiz(tx('Sur une touche noire, dans un passage rapide, on préfère en général…'), [tx('un doigt long (2, 3 ou 4)'), tx('le pouce'), tx('aucun doigt'), tx('le poignet')], tx('un doigt long (2, 3 ou 4)'), tx('Les doigts longs atteignent naturellement les touches noires.')),
        quiz(tx('Pourquoi garder le même doigté à chaque répétition d\'un passage ?'), [tx('La main mémorise le geste'), tx('Pour aller plus vite dès le premier essai'), tx('Pour changer de son'), tx('Ce n\'est pas utile')], tx('La main mémorise le geste'), tx('Un doigté constant devient automatique : on peut alors penser à la musique.')),
        quiz(tx('Mi Fa Sol La Si Do en montant, main droite, à partir du pouce sur Mi : où passer le pouce ?'), [tx('Sur La, après Sol (3)'), tx('Jamais'), tx('Sur Fa'), tx('Sur Do')], tx('Sur La, après Sol (3)'), tx('Mi 1, Fa 2, Sol 3, (pouce) La 1, Si 2, Do 3 : six notes avec un seul passage.')),
      ];
      return shuffle(r, bank).slice(0, 5);
    },
    practice: [],
  },
  {
    id: 'doig-07', title: tx('Lettre à Élise : le doigté expliqué'), level: 3, minutes: 12,
    objective: tx('Comprendre et jouer le doigté recommandé de la mélodie de la main droite (début de Lettre à Élise).'),
    explain: `<p>${tx`Le célèbre motif <strong>Mi – Ré♯ – Mi – Ré♯ – Mi – Si – Ré – Do – La</strong> se joue sans déplacement si l'on part du <strong>5</strong> : Mi 5, Ré♯ 4, Mi 5, Ré♯ 4, Mi 5, puis Si 2, Ré 4, Do 3, et La avec le pouce (1). L'alternance <strong>5-4</strong> est souple et le pouce arrive naturellement sur La.`}</p>
      <p>${tx`Ensuite, pendant l'arpège de la main gauche, la main droite se replace : <strong>Do 1, Mi 2, La 3</strong>, puis <strong>Si 4</strong> ; puis <strong>Mi 1, Sol♯ 3, Si 4</strong> et <strong>Do 5</strong>. Pour revenir au motif : <strong>Mi 1</strong>, puis <strong>Mi aigu 5</strong> (extension d'une octave) et <strong>Ré♯ 4</strong>.`}</p>
      <p>${tx`À la fin de la phrase : Mi 1, Do 4, Si 3, La 2.`}</p>
      <p>${tx`<strong>Alternatives</strong> : avec une petite main, l'octave Mi–Mi (1 → 5) peut se jouer en déplaçant la main plutôt qu'en l'étendant ; certains jouent Do Mi La avec 1-2-4 ou Mi Sol♯ Si avec 1-2-3. Ce doigté est <em>recommandé pour apprendre</em>, ce n'est pas le doigté « officiel » d'une édition : gardez celui de votre professeur s'il diffère.`}</p>
      <p>${tx`Main gauche : chaque arpège (La Mi La, Mi Mi Sol♯) se joue 5-2-1.`}</p>`,
    demo: [{ label: tx('Le motif (5 4 5 4 5 2 4 3 1)'), notes: [76, 75, 76, 75, 76, 71, 74, 72, 69].map((p, i) => [p, i * 0.4, i === 8 ? 1.2 : 0.4]), bpm: 70 }],
    range: [57, 81], pass: 0.75,
    fingers: fingerTexts([76, 75, 71, 74, 72, 69], [5, 4, 2, 4, 3, 1]),
    steps: (r) => {
      const F = ELISE_FINGERING;
      const bank = [
        quiz(tx('Dans le motif Mi – Ré♯ répété, quels doigts alternent ?'), [tx('5 et 4'), tx('1 et 2'), tx('3 et 2'), tx('2 et 1')], tx('5 et 4'), tx`Doigté recommandé du motif : ${F.motif.join(' ')}, puis La avec le pouce.`),
        quiz(tx('Quel doigt joue le La qui termine le motif ?'), [tx('1 (pouce)'), '5', '3', '2'], tx('1 (pouce)'), tx('Après Si 2, Ré 4, Do 3, le pouce tombe naturellement sur La.')),
        quiz(tx('Après le La, la main se replace pour Do – Mi – La. Doigté recommandé ?'), [F.arpA.join('-'), '5-4-3', '3-2-1', '1-1-1'], F.arpA.join('-'), tx('Do 1, Mi 2, La 3 : la main se replace pendant l\'arpège de la main gauche.')),
        quiz(tx('Pourquoi commencer le motif par le 5 et non par le 3 ?'), [tx('Pour que le pouce arrive sur La sans changer de position'), tx('Parce que le 5 est le plus fort'), tx('C\'est imposé par la partition'), tx('Pour jouer plus fort')], tx('Pour que le pouce arrive sur La sans changer de position'), tx('Mi (5) jusqu\'à La (1) : le motif tient dans une seule position.')),
        quiz(tx('Mi grave (1) puis Mi aigu : quel doigt recommandé pour le Mi aigu ?'), ['5', '2', '1', '3'], '5', tx('Extension d\'une octave (1 → 5), puis Ré♯ 4 et le motif reprend. Petite main : déplacer la main plutôt que l\'étendre.')),
        quiz(tx('Ce doigté est…'), [tx('recommandé pour apprendre, d\'autres doigtés existent'), tx('le seul possible'), tx('celui de toutes les éditions'), tx('obligatoire pour l\'évaluation')], tx('recommandé pour apprendre, d\'autres doigtés existent'), tx('L\'évaluation porte sur les notes et le rythme, jamais sur le doigt utilisé.')),
      ];
      const motif = [76, 75, 76, 75, 76, 71, 74, 72, 69];
      return [...shuffle(r, bank).slice(0, 4), seqStep(motif, tx('Jouez le motif avec le doigté affiché : 5 4 5 4 5 2 4 3 1.'), { fingers: fingerTexts(motif, [...F.motif, 1]) }),
        seqStep([60, 64, 69, 71], tx('Puis : Do Mi La (1 2 3) et Si (4).'), { fingers: fingerTexts([60, 64, 69, 71], [...F.arpA, 4]) })];
    },
    practice: [{ title: tx('Lettre à Élise (début), main droite avec doigtés'), demoId: 'demo-lettre-a-elise', hands: 'R', goal: 85 }],
  },
  {
    id: 'doig-08', title: tx('Doigtés adaptés à vos mains'), level: 0, minutes: 5,
    objective: tx('Savoir adapter les doigtés si certains doigts ne sont pas utilisables, et connaître les limites de l\'adaptation.'),
    explain: `<p>${tx`Tout le monde ne joue pas avec cinq doigts à chaque main, et ce n'est pas un obstacle pour apprendre. Dans <strong>Paramètres › Apprentissage › Doigts utilisables</strong>, désélectionnez les doigts que vous ne pouvez pas utiliser (aucune justification n'est demandée).`}</p>
      <p>${tx`PianoMaster remplace alors chaque doigt indisponible par le doigt disponible le plus proche, en conservant l'ordre des doigts, et l'indique clairement (« doigté adapté ») : c'est une <strong>adaptation pédagogique</strong>, pas le doigté original. Certains passages demandent alors de déplacer la main : jouer plus lentement, ou détaché, est normal. Pour la position de cinq doigts, une <strong>version simplifiée</strong> (autant de notes que de doigts) est proposée.`}</p>
      <p>${tx`L'évaluation ne porte jamais sur le doigt utilisé : seules les notes et le rythme comptent. Une douleur n'est jamais normale : arrêtez-vous et demandez conseil.`}</p>`,
    demo: [], range: [55, 72], pass: 0.75,
    steps: (r) => shuffle(r, [
      quiz(tx('Où indiquer les doigts que vous pouvez utiliser ?'), [tx('Paramètres › Apprentissage'), tx('Bibliothèque'), tx('Statistiques'), tx('Ce n\'est pas possible')], tx('Paramètres › Apprentissage'), tx('Réglage « Doigts utilisables », pour chaque main.')),
      quiz(tx('Un doigté adapté est…'), [tx('une adaptation pédagogique, signalée comme telle'), tx('le doigté original du morceau'), tx('une erreur'), tx('interdit dans les examens')], tx('une adaptation pédagogique, signalée comme telle'), tx('PianoMaster distingue toujours le doigté adapté du doigté habituel.')),
      quiz(tx('L\'évaluation de vos séances tient-elle compte du doigt utilisé ?'), [tx('Non : seulement des notes et du rythme'), tx('Oui, chaque doigt est vérifié'), tx('Seulement en examen'), tx('Seulement à la main gauche')], tx('Non : seulement des notes et du rythme'), tx('Aucune pénalité pour un doigté différent ou adapté.')),
      quiz(tx('Avec trois doigts disponibles, la position de cinq doigts simplifiée compte…'), [tx('trois notes'), tx('cinq notes'), tx('une note'), tx('huit notes')], tx('trois notes'), tx('Autant de notes voisines que de doigts disponibles.')),
      quiz(tx('Une douleur en jouant est…'), [tx('un signal pour s\'arrêter et demander conseil'), tx('normale au début'), tx('à ignorer'), tx('un signe de progrès')], tx('un signal pour s\'arrêter et demander conseil'), tx('La douleur n\'est jamais normale.')),
    ]).slice(0, 4),
    practice: [],
  },
];
