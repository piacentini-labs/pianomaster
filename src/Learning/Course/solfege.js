// PianoMaster — Moteur pédagogique › Espace solfège (11 notions + 7 leçons « clés » de la 2.0)
// Même structure que le cours (course.js) : objectif, explication, démonstration sonore, étapes interactives corrigées,
// seuil de réussite, suivi des acquis (lesson_progress). Les étapes peuvent porter une portée (`staff`) dessinée par
// l'interface. Les questions sont générées (graine) : « Recommencer » propose d'autres notes.
// On peut apprendre les notes sans jouer de morceau : réponses par choix multiple ou en jouant la note.
//
// 2.0 — Parcours progressif des clés (identifiants `cle-0x`, insérés dans l'ordre pédagogique ; les leçons `solf-0x`
// existantes et leur progression enregistrée sont conservées telles quelles) :
//   cle-01 portée sans clé (lignes, interlignes, plus haut = plus aigu) → solf-01 clé de sol → cle-02 repères en clé
//   de sol (main droite) → solf-02 clé de fa → cle-03 repères en clé de fa (main gauche) → solf-03 lignes
//   supplémentaires → cle-04 du clavier à la portée → cle-05 noms français et internationaux → cle-06 lire et
//   entendre → … → cle-07 une main puis l'autre sur la grande portée → solf-11 les deux mains ensemble.

import { quiz, exactStep, shuffle, pick, choicesWith, noteLabel, pitchLabel, currentNotation, FR, EN } from './course.js';
import { chordName } from '../../Piano/Chords/chords.js';
import { keyName } from '../../Piano/Scales/scales.js';
import { staffPosition, positionName, clefFor } from '../../Piano/Notation/staff.js';
import { octaveNumber } from '../../Piano/Notes/notes.js';

const TREBLE_NATURALS = [64, 65, 67, 69, 71, 72, 74, 76, 77]; // Mi4 → Fa5 (sur la portée)
const BASS_NATURALS = [43, 45, 47, 48, 50, 52, 53, 55, 57]; // Sol2 → La3
const NAT = [0, 2, 4, 5, 7, 9, 11];
const names = () => NAT.map((pc) => pitchLabel(pc));
const one = (pitch, clef, dur = 'w', extra = {}) => ({ clef, notes: [{ pitch, dur, ...extra }] });

// ——— Briques des leçons « clés » (2.0) ———
// Notes lues dans chaque clé : la portée et une position de part et d'autre (Do4 → Sol5 ; Fa2 → Do4)
const TREBLE_READ = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79];
const BASS_READ = [41, 43, 45, 47, 48, 50, 52, 53, 55, 57, 59, 60];
const READ = { treble: TREBLE_READ, bass: BASS_READ };
const CLEF_NAME = { treble: 'clé de sol', bass: 'clé de fa' };
/** Lettre (0 = Do … 6 = Si) d'une note naturelle. */
const letterOf = (p) => NAT.indexOf(((p % 12) + 12) % 12);
const nameOf = (p) => pitchLabel(((p % 12) + 12) % 12);
/** « sur la 2e ligne », « dans le 3e interligne », « sous la portée », « sur la 1re ligne supplémentaire au-dessous »… */
const where = (pitch, clef) => {
  const pos = staffPosition(pitch, clef);
  const n = positionName(pos);
  return /^(sous|au-dessus)/.test(n) ? n : `${pos % 2 === 0 ? 'sur la' : 'dans le'} ${n}`;
};
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ordinal = (k) => (k === 1 ? '1re' : `${k}e`);
/** Portée sans clé (positions seulement), notes éventuellement étiquetées, numéros des lignes à droite. */
const bare = (pitches, { labels = null, numbers = false } = {}) => ({ clef: 'none', ...(numbers ? { lineNumbers: true } : {}), notes: pitches.map((pitch, i) => ({ pitch, dur: 'w', ...(labels ? { label: labels[i] } : {}) })) });
/** Portée d'une clé avec plusieurs notes (étiquettes facultatives). */
const written = (pitches, clef, { labels = null, dur = 'q' } = {}) => ({ clef, notes: pitches.map((pitch, i) => ({ pitch, dur, ...(labels ? { label: labels[i] } : {}) })) });
/** Noms des notes naturelles parcourues de `a` à `b` (inclus), dans l'ordre du parcours. */
const walkNames = (a, b, pool) => {
  const i = pool.indexOf(a);
  const j = pool.indexOf(b);
  const seg = i <= j ? pool.slice(i, j + 1) : pool.slice(j, i + 1).reverse();
  return seg.map(nameOf).join(', ');
};
/** Petite mélodie de `n` notes par mouvements d'une à deux positions, dans la liste de notes donnée. */
const walk = (r, pool, n = 4) => {
  const out = [Math.floor(r() * pool.length)];
  while (out.length < n) {
    const last = out[out.length - 1];
    const moves = [-2, -1, 1, 2].filter((d) => last + d >= 0 && last + d < pool.length && pool[last + d] !== pool[out[out.length - 2]]);
    out.push(last + pick(r, moves));
  }
  return out.map((i) => pool[i]);
};

/** Repères d'une clé : quelle note se trouve où, et pourquoi on la retient. */
const MARKS = {
  treble: [[60, 'le Do central, le Do du milieu du clavier'], [64, 'le bord inférieur de la portée'], [67, 'la clé de sol s\'enroule autour de cette ligne'], [72, 'le Do aigu, une octave au-dessus du Do central'], [77, 'le bord supérieur de la portée']],
  bass: [[43, 'le bord inférieur de la portée'], [48, 'le Do grave, une octave sous le Do central'], [53, 'les deux points de la clé de fa encadrent cette ligne'], [57, 'le bord supérieur de la portée'], [60, 'le Do central, le même qu\'en clé de sol']],
};

/** Étapes communes aux leçons « repères » (cle-02 en clé de sol, cle-03 en clé de fa). */
function markSteps(r, clef) {
  const pool = READ[clef];
  const hand = clef === 'treble' ? 'main droite' : 'main gauche';
  const out = [];
  // 1. reconnaître les repères
  for (const [p, why] of shuffle(r, MARKS[clef]).slice(0, 2)) {
    out.push(quiz('Quelle est cette note repère ?', choicesWith(r, nameOf(p), names()), nameOf(p), `${capital(noteLabel(p, true))}, ${where(p, clef)} : ${why}.`, { staff: one(p, clef) }));
  }
  // 2. lire à partir d'un repère, en comptant les positions voisines (une ligne → l'interligne voisin = une note)
  const anchors = MARKS[clef].map(([p]) => p).filter((p) => pool.includes(p));
  for (const m of shuffle(r, anchors).slice(0, 2)) {
    const i = pool.indexOf(m);
    const targets = pool.filter((_, k) => k !== i && Math.abs(k - i) <= 3);
    const t = pick(r, targets);
    const d = Math.abs(pool.indexOf(t) - i);
    out.push(quiz('Le repère est nommé. Quelle est la note marquée « ? » ?', choicesWith(r, nameOf(t), names()), nameOf(t),
      `Depuis le repère ${nameOf(m)}, on ${t > m ? 'monte' : 'descend'} de ${d} position${d > 1 ? 's' : ''} : ${walkNames(m, t, pool)}.`,
      { staff: written([m, t], clef, { labels: [nameOf(m), '?'], dur: 'w' }) }));
  }
  // 3. à l'oreille : la mélodie entendue est-elle celle qui est écrite ? (dessin bien audible : écarts de 2 positions)
  const i0 = Math.floor(r() * (pool.length - 6));
  const melody = [pool[i0], pool[i0 + 2 + Math.floor(r() * 2)], pool[i0 + 5 + Math.floor(r() * 2)]];
  const up = r() < 0.5;
  const shown = up ? melody : [...melody].reverse();
  const same = r() < 0.5;
  const heard = same ? shown : [...shown].reverse();
  out.push(quiz('Écoutez : la mélodie entendue est-elle celle qui est écrite ?', ['Oui, la même', 'Non, elle est différente'], same ? 'Oui, la même' : 'Non, elle est différente',
    same ? `Écrite et entendue, la mélodie ${up ? 'monte' : 'descend'} : ${shown.map(nameOf).join(', ')}.`
      : `Écrite, la mélodie ${up ? 'monte' : 'descend'} (${shown.map(nameOf).join(', ')}) ; entendue, elle ${up ? 'descend' : 'monte'} : c'est l'inverse.`,
    { staff: written(shown, clef), listen: heard, melodic: true, keepOrder: true }));
  // 4. de la portée au clavier : jouer la note écrite, à la bonne octave, de la bonne main
  for (const p of shuffle(r, pool).slice(0, 3)) out.push(exactStep(p, `Jouez la note écrite, ${hand} (à la bonne octave).`, { staff: one(p, clef) }));
  // 5. du clavier à la portée : où s'écrit la touche marquée ?
  const k = pick(r, pool);
  const place = positionName(staffPosition(k, clef));
  out.push(quiz(`La touche marquée sur le clavier : où s'écrit-elle en ${CLEF_NAME[clef]} ?`, choicesWith(r, place, pool.map((p) => positionName(staffPosition(p, clef)))), place,
    `${capital(noteLabel(k, true))} s'écrit ${where(k, clef)}.`, { staff: { clef, notes: [] }, show: [k] }));
  return out;
}

/** cle-01 : la portée sans clé — positions seulement, aucun nom de note. */
function staffSteps(r) {
  const pool = TREBLE_NATURALS; // positions 0 (1re ligne) à 8 (5e ligne)
  const places = pool.map((p) => positionName(staffPosition(p, 'none')));
  const out = [
    quiz('Combien d\'interlignes compte une portée ?', ['4', '5', '3', '6'], '4', 'Les 5 lignes délimitent 4 interlignes.'),
    quiz('Dans quel sens numérote-t-on les lignes de la portée ?', ['De bas en haut', 'De haut en bas'], 'De bas en haut', 'La 1re ligne est celle du bas, la 5e celle du haut. Les interlignes se comptent de la même façon.', { keepOrder: true }),
  ];
  // les numéros des lignes sont affichés à la première question seulement (aide retirée ensuite)
  shuffle(r, pool).slice(0, 3).forEach((p, n) => {
    const place = positionName(staffPosition(p, 'none'));
    out.push(quiz('Où est placée cette note ?', choicesWith(r, place, places), place, `En comptant de bas en haut, la note est ${where(p, 'none')}.`, { staff: bare([p], { numbers: n === 0 }) }));
  });
  const p2 = pick(r, pool);
  const line = staffPosition(p2, 'none') % 2 === 0;
  out.push(quiz('Cette note est-elle sur une ligne ou dans un interligne ?', ['Sur une ligne', 'Dans un interligne'], line ? 'Sur une ligne' : 'Dans un interligne',
    line ? 'La ligne traverse la note en son milieu.' : 'La note est posée entre deux lignes, sans être traversée.', { staff: bare([p2]), keepOrder: true }));
  for (let k = 0; k < 2; k++) {
    const [a, b] = shuffle(r, pool).slice(0, 2);
    const ans = b > a ? 'La 2e note' : 'La 1re note';
    out.push(quiz('Laquelle de ces deux notes est la plus aiguë ?', ['La 1re note', 'La 2e note'], ans,
      `La plus haute sur la portée est la plus aiguë : ${ans.toLowerCase()}, ${where(Math.max(a, b), 'none')}.`, { staff: bare([a, b], { labels: ['1', '2'] }), keepOrder: true }));
  }
  // à l'oreille : la 2e note entendue s'écrit-elle plus haut ou plus bas que la 1re (écrite) ? Écart d'au moins 2 positions
  const i = Math.floor(r() * pool.length);
  const j = pick(r, pool.map((_, k) => k).filter((k) => Math.abs(k - i) >= 2));
  const higher = pool[j] > pool[i];
  out.push(quiz('Écoutez : la 1re note est écrite. La 2e note entendue s\'écrit-elle plus haut ou plus bas ?', ['Plus haut (plus aiguë)', 'Plus bas (plus grave)'], higher ? 'Plus haut (plus aiguë)' : 'Plus bas (plus grave)',
    `La 2e note est ${higher ? 'plus aiguë : elle s\'écrit plus haut' : 'plus grave : elle s\'écrit plus bas'}, ${where(pool[j], 'none')}.`, { staff: bare([pool[i]]), listen: [pool[i], pool[j]], melodic: true, keepOrder: true }));
  // pas et sauts : note voisine, une note sautée, ou plus loin
  const a = Math.floor(r() * pool.length);
  const d = pick(r, [1, 2, 3, 4]);
  const b = a + d < pool.length && (a - d < 0 || r() < 0.5) ? a + d : a - d;
  const STEPS = ['Voisines (une ligne et l\'interligne d\'à côté)', 'Une note sautée (deux lignes ou deux interlignes voisins)', 'Plus éloignées'];
  const ans = STEPS[Math.min(d, 3) - 1];
  out.push(quiz('De la 1re à la 2e note, quel est l\'écart ?', STEPS, ans,
    `${capital(positionName(staffPosition(pool[a], 'none')))} → ${positionName(staffPosition(pool[b], 'none'))} : ${d} position${d > 1 ? 's' : ''} d'écart (une ligne et l'interligne voisin = 1 position).`,
    { staff: bare([pool[a], pool[b]], { labels: ['1', '2'] }), keepOrder: true }));
  return out;
}

/** cle-03 : même place, autre clé (en clé de fa, chaque place porte le nom situé deux notes plus loin qu'en clé de sol). */
function sameplaceStep(r) {
  const k = Math.floor(r() * BASS_NATURALS.length);
  const t = TREBLE_NATURALS[k];
  const b = BASS_NATURALS[k];
  return quiz(`À cette place, la clé de sol ferait lire ${nameOf(t)}. Que lit-on en clé de fa ?`, choicesWith(r, nameOf(b), names()), nameOf(b),
    `Même place (${positionName(staffPosition(b, 'bass'))}), autre clé : en clé de fa, on lit deux notes plus loin, ${nameOf(t)} → ${nameOf(b)}. Et le son est bien plus grave.`,
    { staff: one(b, 'bass') });
}

/** cle-04 : du clavier à la portée et retour, autour du Do central (là où les deux clés se rejoignent). */
function keyboardSteps(r) {
  const out = [quiz('Pour écrire une note grave, jouée par la main gauche sous le Do central, on utilise plutôt…', ['La clé de fa', 'La clé de sol'], 'La clé de fa',
    'Au-dessus du Do central : clé de sol (main droite) ; au-dessous : clé de fa (main gauche).', { keepOrder: true })];
  // touche → place, dans chaque clé
  for (const clef of shuffle(r, ['treble', 'bass'])) {
    const pool = READ[clef];
    const k = pick(r, pool);
    const place = positionName(staffPosition(k, clef));
    out.push(quiz(`Où s'écrit la touche marquée, en ${CLEF_NAME[clef]} ?`, choicesWith(r, place, pool.map((p) => positionName(staffPosition(p, clef)))), place,
      `${capital(noteLabel(k, true))} s'écrit ${where(k, clef)}.`, { staff: { clef, notes: [] }, show: [k] }));
  }
  // quelle clé convient le mieux (hors Do central, qui s'écrit dans les deux)
  const k = pick(r, [48, 50, 52, 53, 55, 65, 67, 69, 71, 72]);
  const best = clefFor(k) === 'treble' ? 'La clé de sol' : 'La clé de fa';
  out.push(quiz('Quelle clé convient le mieux pour écrire la touche marquée ?', ['La clé de sol', 'La clé de fa'], best,
    `${capital(noteLabel(k, true))} est ${k > 60 ? 'au-dessus' : 'au-dessous'} du Do central : ${best.toLowerCase()}.`, { show: [k], keepOrder: true }));
  // portée → touche, autour du Do central, dans les deux clés (lignes supplémentaires)
  const AROUND = [[57, 'treble'], [59, 'treble'], [60, 'treble'], [62, 'treble'], [59, 'bass'], [60, 'bass'], [62, 'bass'], [64, 'bass']];
  for (const [p, clef] of shuffle(r, AROUND).slice(0, 4)) out.push(exactStep(p, `Jouez la note écrite en ${CLEF_NAME[clef]} (à la bonne octave).`, { staff: one(p, clef) }));
  return out;
}

/** cle-05 : noms français (solfège) et internationaux (lettres), numéros d'octave des deux usages. */
function namesSteps(r) {
  const i = Math.floor(r() * 7);
  const j = (i + 1 + Math.floor(r() * 6)) % 7;
  const out = [
    quiz(`Quelle lettre correspond à ${FR[i]} ?`, choicesWith(r, EN[i], EN), EN[i], `${FR[i]} = ${EN[i]}. Repère : La = A (le « la » du diapason).`),
    quiz(`Quel nom en solfège correspond à la lettre ${EN[j]} ?`, choicesWith(r, FR[j], FR), FR[j], `${EN[j]} = ${FR[j]}. Les lettres commencent à A = La : A B C D E F G = La Si Do Ré Mi Fa Sol.`),
  ];
  // lettre d'une note lue sur la portée (une en clé de sol, une en clé de fa)
  for (const clef of ['treble', 'bass']) {
    const p = pick(r, clef === 'treble' ? TREBLE_NATURALS : BASS_NATURALS);
    const l = letterOf(p);
    out.push(quiz('Quel est le nom international (lettre) de cette note ?', choicesWith(r, EN[l], EN), EN[l], `C'est ${FR[l]}, ${where(p, clef)} en ${CLEF_NAME[clef]} : ${FR[l]} = ${EN[l]}.`, { staff: one(p, clef) }));
  }
  // numéros d'octave : international (Do central = C4 = Do4) et usage français traditionnel (Do central = Do3)
  const [pi, pf] = shuffle(r, [60, 64, 67, 72, 48, 53, 57, 55, 62, 65]).slice(0, 2);
  const li = letterOf(pi);
  const oi = octaveNumber(pi, 'intl');
  out.push(quiz('En numérotation internationale, cette note s\'appelle…', [-1, 0, 1, 2].map((d) => `${EN[li]}${oi + d}`), `${EN[li]}${oi}`,
    `${EN[li]}${oi} (soit ${FR[li]}${oi}) : le Do central est C4 et le numéro change à chaque Do. Dans l'usage français traditionnel : ${FR[li]}${oi - 1}.`, { staff: one(pi, clefFor(pi)) }));
  const lf = letterOf(pf);
  const of = octaveNumber(pf, 'fr');
  out.push(quiz('Dans l\'usage français traditionnel, cette note s\'appelle…', [-1, 0, 1, 2].map((d) => `${FR[lf]}${of + d}`), `${FR[lf]}${of}`,
    `${FR[lf]}${of} : en France, le Do central s'appelle traditionnellement Do3, et le numéro change à chaque Do. En numérotation internationale, cette note est ${EN[lf]}${of + 1}.`, { staff: one(pf, clefFor(pf)) }));
  // jouer une note nommée dans chacun des deux usages
  const pa = pick(r, [60, 62, 64, 65, 67, 69, 71, 72]);
  out.push(exactStep(pa, `Jouez ${EN[letterOf(pa)]}${octaveNumber(pa, 'intl')} (numérotation internationale).`));
  const pb = pick(r, [60, 62, 64, 65, 67, 69, 71, 72].filter((p) => p !== pa));
  out.push(exactStep(pb, `Jouez ${FR[letterOf(pb)]}${octaveNumber(pb, 'fr')} (numérotation française traditionnelle : Do3 = Do central).`));
  return out;
}

/** cle-06 : relier ce qu'on entend à ce qui est écrit, dans les deux clés ; puis jouer la mélodie lue. */
function earSteps(r) {
  const out = [];
  for (const clef of shuffle(r, ['treble', 'bass'])) {
    const shown = walk(r, READ[clef], 4);
    const same = r() < 0.5;
    const heard = same ? shown : [...shown].reverse();
    out.push(quiz('Écoutez : la mélodie entendue est-elle celle qui est écrite ?', ['Oui, la même', 'Non, elle est différente'], same ? 'Oui, la même' : 'Non, elle est différente',
      same ? `Mêmes notes, dans le même ordre : ${shown.map(nameOf).join(', ')}.` : `La mélodie entendue est la mélodie écrite jouée à l'envers : ${heard.map(nameOf).join(', ')}.`,
      { staff: written(shown, clef), listen: heard, melodic: true, keepOrder: true }));
  }
  // une note entendue diffère de la partition : laquelle ? (changement de 3 à 4 positions, bien audible)
  for (const clef of shuffle(r, ['treble', 'bass'])) {
    const pool = READ[clef];
    const shown = walk(r, pool, 4);
    const k = Math.floor(r() * 4);
    const at = pool.indexOf(shown[k]);
    const away = (ds) => ds.map((d) => at + d).filter((x) => x >= 0 && x < pool.length).map((x) => pool[x]).filter((p) => !shown.includes(p));
    // de préférence 3 ou 4 positions d'écart ; sinon la note libre la plus proche à au moins 2 positions
    let moved = away([-4, -3, 3, 4]);
    if (!moved.length) moved = away([-5, 5, -6, 6, -2, 2, -7, 7]).slice(0, 1);
    const heard = shown.map((p, x) => (x === k ? pick(r, moved) : p));
    out.push(quiz('Écoutez : une note entendue n\'est pas celle qui est écrite. Laquelle ?', ['1', '2', '3', '4'], String(k + 1),
      `La ${ordinal(k + 1)} note entendue était ${nameOf(heard[k])} au lieu de ${nameOf(shown[k])} (${heard[k] > shown[k] ? 'plus aiguë' : 'plus grave'}).`,
      { staff: written(shown, clef, { labels: ['1', '2', '3', '4'] }), listen: heard, melodic: true }));
  }
  // lire puis jouer : courte mélodie en position de Do, main droite
  for (let n = 0; n < 2; n++) {
    const notes = walk(r, [60, 62, 64, 65, 67], 4);
    out.push({ type: 'seq', notes, anyOctave: false, prompt: 'Jouez la mélodie écrite, main droite (position de Do).', staff: written(notes, 'treble') });
  }
  return out;
}

/** cle-07 : une main puis l'autre sur la grande portée (l'étape avant les deux mains ensemble, solf-11). */
function alternateSteps(r) {
  const LH = [48, 50, 52, 53, 55]; // position de Do, main gauche (portée du bas)
  const RH = [60, 62, 64, 65, 67]; // position de Do, main droite (portée du haut)
  const grand = (pitches) => ({ clef: 'grand', notes: pitches.map((pitch) => ({ pitch, dur: 'q' })) });
  const out = [
    quiz('Sur la grande portée, la portée du haut (clé de sol) est lue par…', ['La main droite', 'La main gauche'], 'La main droite', 'En haut : clé de sol, main droite ; en bas : clé de fa, main gauche.', { keepOrder: true }),
  ];
  const l = pick(r, LH);
  const h = pick(r, RH);
  out.push(exactStep(l, 'Jouez cette note de la main gauche (portée du bas).', { staff: grand([l]) }));
  out.push(exactStep(h, 'Jouez cette note de la main droite (portée du haut).', { staff: grand([h]) }));
  for (const order of shuffle(r, ['LRLR', 'RLRL', 'LLRR', 'RRLL', 'LRRL']).slice(0, 3)) {
    const notes = [];
    for (const x of order) notes.push(pick(r, (x === 'L' ? LH : RH).filter((p) => p !== notes[notes.length - 1]))); // jamais deux fois la même touche de suite
    out.push({ type: 'seq', notes, anyOctave: false, prompt: 'Jouez les notes de gauche à droite, une main après l\'autre : main gauche pour la portée du bas, main droite pour celle du haut.', staff: grand(notes) });
  }
  out.push(quiz('Deux notes alignées verticalement sur la grande portée se jouent…', ['En même temps', 'L\'une après l\'autre'], 'En même temps', 'Ce qui est aligné verticalement se joue ensemble : c\'est la leçon suivante, les deux mains ensemble.', { keepOrder: true }));
  return out;
}

/** « Quelle est cette note ? » : réponse par choix (nom selon la notation choisie). */
const nameQuiz = (r, pitch, clef, extra = {}) => quiz('Quelle est cette note ?', choicesWith(r, pitchLabel(pitch % 12), names()), pitchLabel(pitch % 12),
  `C'est ${noteLabel(pitch, true)}, ${staffPosition(pitch, clef) % 2 === 0 ? 'sur une ligne' : 'dans un interligne'}.`, { staff: one(pitch, clef), ...extra });

const playStaff = (pitch, clef, prompt = 'Jouez la note écrite (à la bonne octave).', extra = {}) => exactStep(pitch, prompt, { staff: one(pitch, clef), ...extra });

const INTERVALS = ['Seconde', 'Tierce', 'Quarte', 'Quinte', 'Sixte', 'Septième', 'Octave'];

export const SOLFEGE = [
  {
    id: 'cle-01', title: 'La portée : lignes et interlignes', level: 0, minutes: 6,
    objective: 'Situer une note sur la portée (ligne ou interligne, comptés de bas en haut) et savoir que plus haut veut dire plus aigu.',
    explain: `<p>La musique s'écrit sur une <strong>portée</strong> : <strong>5 lignes</strong> et les <strong>4 interlignes</strong> (espaces) qui les séparent. On les compte toujours <strong>de bas en haut</strong> : la 1re ligne est en bas, la 5e en haut.</p>
      <p>Une note est posée soit <strong>sur une ligne</strong> (la ligne la traverse en son milieu), soit <strong>dans un interligne</strong> (entre deux lignes). Plus une note est <strong>haute</strong> sur la portée, plus elle est <strong>aiguë</strong> ; plus elle est basse, plus elle est grave.</p>
      <p>D'une ligne à l'interligne voisin, on passe à la note <strong>voisine</strong> ; d'une ligne à la ligne suivante, on <strong>saute</strong> une note. Sans clé, on sait <em>où</em> est la note, mais pas encore son <em>nom</em> : c'est la <strong>clé</strong>, placée au début de la portée, qui donne les noms (leçons suivantes).</p>`,
    demo: [{ label: 'De la 1re à la 5e ligne : chaque position un peu plus aiguë', notes: TREBLE_NATURALS.map((p, i) => [p, i * 0.6, 0.6]), bpm: 90 }],
    range: [57, 81], pass: 0.75,
    mistakes: ['Compter les lignes de haut en bas : on part toujours de la ligne du bas.', 'Prendre une note posée sur une ligne pour une note d\'interligne : regardez si la ligne la traverse en son milieu.', 'Croire qu\'une note écrite plus haut sonne plus fort : plus haut veut dire plus aigu, pas plus fort.'],
    steps: staffSteps,
    practice: [],
  },
  {
    id: 'solf-01', title: 'La portée et la clé de sol', level: 0, minutes: 8,
    objective: 'Lire les notes de la main droite sur la portée en clé de sol.',
    explain: `<p>La musique s'écrit sur une <strong>portée</strong> : <strong>5 lignes</strong> et <strong>4 interlignes</strong>, comptés de bas en haut. Plus une note est haute sur la portée, plus elle est aiguë.</p>
      <p>La <strong>clé de sol</strong> s'enroule autour de la 2e ligne : la note posée sur cette ligne s'appelle <strong>Sol</strong> (le Sol juste au-dessus du Do central). De là, on trouve toutes les autres : chaque ligne ou interligne monte d'une note (Sol, La, Si, Do…).</p>
      <p>Repère : notes sur les lignes, de bas en haut : <strong>Mi, Sol, Si, Ré, Fa</strong> ; dans les interlignes : <strong>Fa, La, Do, Mi</strong>.</p>`,
    demo: [{ label: 'De Mi à Fa sur la portée', notes: TREBLE_NATURALS.map((p, i) => [p, i * 0.6, 0.6]), bpm: 90 }],
    range: [57, 81], pass: 0.75,
    steps: (r) => {
      const out = [quiz('Combien de lignes compte une portée ?', ['5', '4', '6', '7'], '5', '5 lignes et 4 interlignes, comptés de bas en haut.')];
      out.push(quiz('Autour de quelle ligne s\'enroule la clé de sol ?', ['La 2e ligne', 'La 1re ligne', 'La 3e ligne', 'La 4e ligne'], 'La 2e ligne', 'La clé de sol donne son nom à la note de la 2e ligne : Sol.', { staff: one(67, 'treble') }));
      for (const p of shuffle(r, TREBLE_NATURALS).slice(0, 4)) out.push(nameQuiz(r, p, 'treble'));
      const p2 = pick(r, TREBLE_NATURALS);
      out.push(quiz('Cette note est-elle sur une ligne ou dans un interligne ?', ['Sur une ligne', 'Dans un interligne'], staffPosition(p2, 'treble') % 2 === 0 ? 'Sur une ligne' : 'Dans un interligne', 'Une note sur une ligne est traversée par celle-ci ; dans un interligne, elle est entre deux lignes.', { staff: one(p2, 'treble') }));
      for (const p of shuffle(r, TREBLE_NATURALS).slice(0, 3)) out.push(playStaff(p, 'treble'));
      return out;
    },
    practice: [{ title: 'Lecture de notes : position de Do (main droite)', spec: { type: 'reading', key: 0, hands: 'R', level: 1, length: 12, bpm: 60, seed: 301 }, goal: 85 }],
  },
  {
    id: 'cle-02', title: 'Repères en clé de sol (main droite)', level: 1, minutes: 8,
    objective: 'Lire vite en clé de sol grâce à des notes repères, puis passer de la note écrite à la touche (et inversement).',
    explain: `<p>Plutôt que de compter depuis la 1re ligne, on retient quelques <strong>notes repères</strong> et on lit les autres par voisinage :</p>
      <ul><li><strong>Sol</strong>, sur la <strong>2e ligne</strong> : la clé de sol s'enroule autour d'elle ;</li>
      <li>le <strong>Do central</strong>, sur une petite <strong>ligne supplémentaire sous la portée</strong> : c'est le Do du milieu du clavier ;</li>
      <li>le <strong>Do aigu</strong> (une octave plus haut), dans le <strong>3e interligne</strong> ;</li>
      <li><strong>Mi</strong> sur la 1re ligne et <strong>Fa</strong> sur la 5e ligne : les deux bords de la portée.</li></ul>
      <p>Depuis un repère, chaque position voisine (ligne → interligne → ligne) est la note suivante : Sol, La, Si, Do… Chaque position correspond à <strong>une seule touche</strong> du clavier, à une octave précise : jouez-la de la <strong>main droite</strong>.</p>`,
    demo: [{ label: 'Les repères : Do central, Sol, Do aigu', notes: [[60, 0, 1], [67, 1.2, 1], [72, 2.4, 1.4]], bpm: 80 }],
    range: [55, 84], pass: 0.75,
    mistakes: ['Recompter depuis la 1re ligne à chaque note : partez du repère le plus proche (Sol, Do central, Do aigu).', 'Jouer la bonne note à la mauvaise octave : le Do central écrit sous la portée est le Do du milieu du clavier.', 'Sauter une position en comptant : ligne, puis interligne, puis ligne — chaque position compte.'],
    steps: (r) => markSteps(r, 'treble'),
    practice: [{ title: 'Lecture par motifs en clé de sol (main droite)', spec: { type: 'reading', key: 0, hands: 'R', level: 1, length: 12, bpm: 60, seed: 312, motifs: true }, goal: 85 }],
  },
  {
    id: 'solf-02', title: 'La clé de fa', level: 1, minutes: 8,
    objective: 'Lire les notes de la main gauche en clé de fa.',
    explain: `<p>La main gauche lit le plus souvent en <strong>clé de fa</strong>. Ses deux points encadrent la <strong>4e ligne</strong> : la note de cette ligne s'appelle <strong>Fa</strong> (le Fa sous le Do central).</p>
      <p>Repère : notes sur les lignes, de bas en haut : <strong>Sol, Si, Ré, Fa, La</strong> ; dans les interlignes : <strong>La, Do, Mi, Sol</strong>. Attention : les mêmes positions qu'en clé de sol ne donnent pas les mêmes notes !</p>`,
    demo: [{ label: 'De Sol à La en clé de fa', notes: BASS_NATURALS.map((p, i) => [p, i * 0.6, 0.6]), bpm: 90 }],
    range: [36, 64], pass: 0.75,
    steps: (r) => {
      const out = [quiz('Quelle ligne la clé de fa désigne-t-elle ?', ['La 4e ligne', 'La 2e ligne', 'La 1re ligne', 'La 5e ligne'], 'La 4e ligne', 'Les deux points de la clé de fa encadrent la 4e ligne : Fa.', { staff: one(53, 'bass') })];
      for (const p of shuffle(r, BASS_NATURALS).slice(0, 5)) out.push(nameQuiz(r, p, 'bass'));
      for (const p of shuffle(r, BASS_NATURALS).slice(0, 3)) out.push(playStaff(p, 'bass', 'Jouez cette note de la main gauche (à la bonne octave).'));
      return out;
    },
    practice: [{ title: 'Lecture de notes : main gauche', spec: { type: 'reading', key: 0, hands: 'L', level: 1, length: 12, bpm: 60, seed: 302 }, goal: 85 }],
  },
  {
    id: 'cle-03', title: 'Repères en clé de fa (main gauche)', level: 1, minutes: 8,
    objective: 'Lire vite en clé de fa grâce à des notes repères, ne plus la confondre avec la clé de sol, et jouer de la main gauche.',
    explain: `<p>En clé de fa, les repères sont :</p>
      <ul><li><strong>Fa</strong>, sur la <strong>4e ligne</strong>, entre les deux points de la clé ;</li>
      <li>le <strong>Do grave</strong> (une octave sous le Do central), dans le <strong>2e interligne</strong> ;</li>
      <li>le <strong>Do central</strong>, sur une petite <strong>ligne supplémentaire au-dessus</strong> de la portée ;</li>
      <li><strong>Sol</strong> sur la 1re ligne et <strong>La</strong> sur la 5e ligne : les deux bords de la portée.</li></ul>
      <p>Attention au piège : une même place ne porte <strong>pas le même nom</strong> qu'en clé de sol. En clé de fa, on lit <strong>deux notes plus loin</strong> (1re ligne : Mi en clé de sol, Sol en clé de fa), et le son est beaucoup plus grave. Ces notes se jouent de la <strong>main gauche</strong>.</p>`,
    demo: [{ label: 'Les repères : Do grave, Fa, Do central', notes: [[48, 0, 1], [53, 1.2, 1], [60, 2.4, 1.4]], bpm: 80 }],
    range: [36, 64], pass: 0.75,
    mistakes: ['Lire la clé de fa comme une clé de sol : sur la même ligne, le nom est deux notes plus loin.', 'Jouer la bonne note, mais une ou deux octaves trop haut :la clé de fa est la clé des graves, à gauche du Do central.', 'Oublier le repère de la clé : le Fa est sur la 4e ligne, entre les deux points.'],
    steps: (r) => [...markSteps(r, 'bass'), sameplaceStep(r)],
    practice: [{ title: 'Lecture par motifs en clé de fa (main gauche)', spec: { type: 'reading', key: 0, hands: 'L', level: 1, length: 12, bpm: 60, seed: 313, motifs: true }, goal: 85 }],
  },
  {
    id: 'solf-03', title: 'Lignes supplémentaires et Do central', level: 1, minutes: 8,
    objective: 'Lire les notes au-delà de la portée et relier les deux clés par le Do central.',
    explain: `<p>Quand une note dépasse la portée, on ajoute de petites <strong>lignes supplémentaires</strong>. Le <strong>Do central</strong> s'écrit sur une ligne supplémentaire <strong>sous</strong> la portée de clé de sol… et <strong>au-dessus</strong> de la portée de clé de fa : c'est la même touche.</p>
      <p>La <strong>grande portée</strong> (deux portées reliées) réunit les deux mains : clé de sol en haut pour la main droite, clé de fa en bas pour la main gauche.</p>`,
    demo: [{ label: 'Autour du Do central', notes: [[57, 0, 1], [59, 1, 1], [60, 2, 1.5], [62, 3.5, 1], [64, 4.5, 1]], bpm: 80 }],
    range: [36, 84], pass: 0.75, // jusqu'à Do2 : la question peut demander Mi2 en clé de fa
    steps: (r) => {
      const out = [
        quiz('Quelle est cette note ?', choicesWith(r, pitchLabel(0), names()), pitchLabel(0), `Une ligne supplémentaire sous la clé de sol : ${noteLabel(60, true)}, le Do central.`, { staff: one(60, 'treble') }),
        quiz('Et celle-ci, en clé de fa ?', choicesWith(r, pitchLabel(0), names()), pitchLabel(0), `Une ligne supplémentaire au-dessus de la clé de fa : encore ${noteLabel(60, true)}, la même touche.`, { staff: one(60, 'bass') }),
      ];
      for (const [p, clef] of shuffle(r, [[62, 'treble'], [81, 'treble'], [84, 'treble'], [59, 'bass'], [62, 'bass'], [40, 'bass']]).slice(0, 4)) out.push(nameQuiz(r, p, clef));
      for (const [p, clef] of shuffle(r, [[60, 'treble'], [60, 'bass'], [81, 'treble'], [40, 'bass']]).slice(0, 3)) out.push(playStaff(p, clef));
      return out;
    },
    practice: [],
  },
  {
    id: 'cle-04', title: 'Du clavier à la portée, de la portée au clavier', level: 1, minutes: 8,
    objective: 'Écrire une touche à la bonne place dans la bonne clé, et jouer les notes écrites autour du Do central dans les deux clés.',
    explain: `<p>Chaque touche blanche a <strong>une place précise</strong> sur la portée, et chaque note écrite désigne <strong>une touche précise</strong> (à son octave). Pour choisir la clé : <strong>au-dessus du Do central</strong>, la clé de sol (main droite) ; <strong>au-dessous</strong>, la clé de fa (main gauche).</p>
      <p>Autour du Do central, les deux portées se rejoignent par des <strong>lignes supplémentaires</strong> : en clé de sol, Ré est juste sous la portée, Do central sur la 1re ligne supplémentaire, Si sous cette ligne, La sur la 2e ligne supplémentaire. En clé de fa, c'est le miroir : Si juste au-dessus de la portée, Do central sur la 1re ligne supplémentaire au-dessus, Ré au-dessus d'elle, Mi sur la 2e.</p>
      <p>La même touche peut donc s'écrire dans les deux clés : c'est la place sur la portée qui change, pas le son.</p>`,
    demo: [{ label: 'La, Si, Do central, Ré, Mi : le passage d\'une clé à l\'autre', notes: [[57, 0, 0.8], [59, 0.8, 0.8], [60, 1.6, 1], [62, 2.6, 0.8], [64, 3.4, 1.2]], bpm: 80 }],
    range: [36, 84], pass: 0.75,
    mistakes: ['Choisir la clé au hasard : au-dessus du Do central, clé de sol ; au-dessous, clé de fa.', 'Compter les lignes supplémentaires sans compter les espaces entre elles : chaque ligne et chaque espace est une note.', 'Penser que le Do central n\'est pas le même dans les deux clés : c\'est la même touche, écrite à deux places.'],
    steps: keyboardSteps,
    practice: [],
  },
  {
    id: 'cle-05', title: 'Noms français et internationaux', level: 1, minutes: 7,
    objective: 'Passer des noms du solfège (Do, Ré, Mi) aux lettres (C, D, E) et lire les numéros d\'octave dans les deux usages.',
    explain: `<p>Deux systèmes de noms coexistent : le <strong>solfège</strong> (Do, Ré, Mi, Fa, Sol, La, Si), utilisé en France, en Italie, en Espagne…, et les <strong>lettres</strong> (C, D, E, F, G, A, B), utilisées dans les pays anglophones et germaniques, les logiciels et les grilles d'accords. Les lettres commencent à <strong>A = La</strong> : <strong>Do = C, Ré = D, Mi = E, Fa = F, Sol = G, La = A, Si = B</strong>.</p>
      <p>Pour distinguer les octaves, on ajoute un <strong>numéro</strong>, qui change à chaque Do (Si3, puis Do4). En <strong>numérotation internationale</strong>, le Do central est <strong>C4</strong> (Do4). Dans l'<strong>usage français traditionnel</strong>, le même Do central s'appelle <strong>Do3</strong> : le numéro français est inférieur d'une unité. PianoMaster affiche la notation choisie dans les Paramètres ; cette leçon vous apprend à lire les deux.</p>`,
    demo: [{ label: 'C4 (Do central), E4, G4, C5', notes: [[60, 0, 1], [64, 1, 1], [67, 2, 1], [72, 3, 1.4]], bpm: 80 }],
    range: [36, 84], pass: 0.75,
    mistakes: ['Faire commencer les lettres à Do : A est La, B est Si, C est Do.', 'Confondre les deux numérotations : le Do central est C4 (international) et Do3 (usage français).', 'Changer le numéro d\'octave sur La ou Si : il ne change qu\'en passant de Si à Do.'],
    steps: namesSteps,
    practice: [],
  },
  {
    id: 'cle-06', title: 'Lire et entendre', level: 1, minutes: 8,
    objective: 'Relier ce qu\'on entend à ce qui est écrit : vérifier une mélodie entendue, repérer la note qui diffère, puis jouer ce qu\'on lit.',
    explain: `<p>Lire, ce n'est pas seulement nommer des notes : c'est aussi <strong>entendre</strong> la mélodie écrite. Une mélodie qui <strong>monte</strong> sur la portée monte à l'oreille ; une note écrite <strong>bien plus haut</strong> que ses voisines sonne nettement plus aiguë.</p>
      <p>Méthode : avant d'écouter, suivez des yeux le <strong>dessin</strong> des notes (monte, descend, reste proche). Pendant l'écoute, suivez la portée note par note ; une surprise (un saut que vous n'aviez pas vu) signale une note différente. Vous pouvez réécouter autant que nécessaire.</p>`,
    demo: [{ label: 'Une mélodie qui monte puis redescend', notes: [[60, 0, 0.8], [64, 0.8, 0.8], [67, 1.6, 0.8], [65, 2.4, 0.8], [62, 3.2, 1.2]], bpm: 80 }],
    range: [36, 84], pass: 0.75,
    mistakes: ['Écouter sans regarder la portée : suivez chaque note des yeux pendant l\'écoute.', 'Répondre dès la première écoute : réécoutez en vous concentrant sur le dessin (monte, descend).', 'Confondre « plus aigu » et « plus fort » : la hauteur se lit sur la portée, la force dans les nuances.'],
    steps: earSteps,
    practice: [],
  },
  {
    id: 'solf-04', title: 'Les altérations : dièse, bémol, bécarre', level: 1, minutes: 8,
    objective: 'Lire et jouer les notes altérées.',
    explain: `<p>Une <strong>altération</strong> se place devant la note : le <strong>dièse ♯</strong> la hausse d'un demi-ton (touche immédiatement à droite), le <strong>bémol ♭</strong> la baisse d'un demi-ton (touche immédiatement à gauche), le <strong>bécarre ♮</strong> annule l'altération.</p>
      <p>Une altération écrite dans une mesure vaut pour toutes les notes de même hauteur jusqu'à la fin de la mesure.</p>`,
    demo: [{ label: 'Fa, Fa♯, Sol, Si♭, Si', notes: [[65, 0, 1], [66, 1, 1], [67, 2, 1], [70, 3, 1], [71, 4, 1]], bpm: 80 }],
    range: [57, 81], pass: 0.75,
    steps: (r) => {
      const out = [quiz('Le dièse…', ['hausse la note d\'un demi-ton', 'baisse la note d\'un demi-ton', 'annule une altération', 'double la durée'], 'hausse la note d\'un demi-ton', 'Dièse = un demi-ton plus haut ; bémol = un demi-ton plus bas ; bécarre = retour à la note naturelle.')];
      const items = shuffle(r, [[66, 'sharp'], [61, 'sharp'], [68, 'sharp'], [70, 'flat'], [63, 'flat'], [75, 'flat'], [73, 'sharp']]).slice(0, 5);
      for (const [p, acc] of items) out.push(exactStep(p, 'Jouez la note écrite, avec son altération.', { staff: { clef: 'treble', notes: [{ pitch: p, dur: 'w', acc, show: acc }] } }));
      out.push(quiz('Si♭ et La♯ sont…', ['la même touche', 'deux touches voisines', 'à une octave d\'écart'], 'la même touche', 'Deux noms pour une même touche : on parle de notes enharmoniques.'));
      return out;
    },
    practice: [],
  },
  {
    id: 'solf-05', title: 'Valeurs des notes', level: 1, minutes: 8,
    objective: 'Reconnaître ronde, blanche, noire, croche et notes pointées, et les jouer en mesure.',
    explain: `<p>La <strong>forme</strong> de la note indique sa durée : <strong>ronde</strong> (tête vide, sans hampe) = 4 temps ; <strong>blanche</strong> (tête vide, avec hampe) = 2 temps ; <strong>noire</strong> (tête pleine) = 1 temps ; <strong>croche</strong> (noire avec un crochet) = ½ temps.</p>
      <p>Un <strong>point</strong> après la note l'allonge de la moitié de sa valeur : blanche pointée = 3 temps, noire pointée = 1 temps ½.</p>`,
    demo: [{ label: 'Ronde, blanche, noire, croches', notes: [[67, 0, 4], [67, 4, 2], [67, 6, 1], [67, 7, 0.5], [67, 7.5, 0.5]], bpm: 90 }],
    range: [60, 79], pass: 0.75,
    steps: (r) => {
      const figs = [['w', '4 temps', 'Ronde'], ['h', '2 temps', 'Blanche'], ['q', '1 temps', 'Noire'], ['e', '½ temps', 'Croche'], ['hd', '3 temps', 'Blanche pointée'], ['qd', '1 temps ½', 'Noire pointée']];
      const out = [];
      for (const [dur, beats, label] of shuffle(r, figs).slice(0, 4)) out.push(quiz('Combien de temps dure cette note ?', choicesWith(r, beats, figs.map((f) => f[1])), beats, `${label} : ${beats}.`, { staff: one(71, 'treble', dur) }));
      out.push({ type: 'rhythm', prompt: 'Tapez ce rythme : noire, noire, blanche (70 bpm).', pattern: [1, 1, 2], bpm: 70, staff: { clef: 'treble', time: [4, 4], notes: [{ pitch: 71, dur: 'q' }, { pitch: 71, dur: 'q' }, { pitch: 71, dur: 'h' }] } });
      out.push({ type: 'rhythm', prompt: 'Tapez : blanche pointée, noire (70 bpm).', pattern: [3, 1], bpm: 70, staff: { clef: 'treble', time: [4, 4], notes: [{ pitch: 71, dur: 'hd' }, { pitch: 71, dur: 'q' }] } });
      return out;
    },
    practice: [{ title: 'Rythme : noires et blanches', spec: { type: 'rhythm', key: 0, hands: 'R', level: 0, bpm: 72, seed: 305 }, goal: 80, mode: 'play' }],
  },
  {
    id: 'solf-06', title: 'Les silences', level: 1, minutes: 6,
    objective: 'Reconnaître les silences et les respecter en jouant.',
    explain: `<p>Chaque valeur de note a son <strong>silence</strong> de même durée : <strong>pause</strong> (4 temps, suspendue sous la 4e ligne), <strong>demi-pause</strong> (2 temps, posée sur la 3e ligne), <strong>soupir</strong> (1 temps), <strong>demi-soupir</strong> (½ temps).</p>
      <p>Un silence se compte comme une note : on ne joue pas, mais on continue de compter les temps.</p>`,
    demo: [{ label: 'Noire, soupir, noire, demi-pause (on entend les « trous »)', notes: [[67, 0, 0.9], [67, 2, 0.9]], bpm: 72 }],
    range: [60, 79], pass: 0.75,
    steps: (r) => {
      const rests = [['w', 'Pause'], ['h', 'Demi-pause'], ['q', 'Soupir'], ['e', 'Demi-soupir']];
      const out = [];
      for (const [dur, label] of shuffle(r, rests)) out.push(quiz('Quel est ce silence ?', rests.map((x) => x[1]), label, `${label} : ${{ w: '4 temps', h: '2 temps', q: '1 temps', e: '½ temps' }[dur]}.`, { staff: { clef: 'treble', notes: [{ rest: true, dur }] } }));
      out.push({ type: 'rhythm', prompt: 'Tapez : noire, soupir, noire, noire (70 bpm) — ne tapez rien pendant le soupir.', pattern: [1, -1, 1, 1], bpm: 70, staff: { clef: 'treble', time: [4, 4], notes: [{ pitch: 71, dur: 'q' }, { rest: true, dur: 'q' }, { pitch: 71, dur: 'q' }, { pitch: 71, dur: 'q' }] } });
      return out;
    },
    practice: [],
  },
  {
    id: 'solf-07', title: 'Mesures et chiffrages', level: 2, minutes: 8,
    objective: 'Comprendre 2/4, 3/4 et 4/4 et compter les temps d\'une mesure.',
    explain: `<p>La musique est découpée en <strong>mesures</strong> séparées par des barres. Le <strong>chiffrage</strong> au début indique le nombre de temps par mesure (chiffre du haut) et la figure qui vaut un temps (chiffre du bas : 4 = la noire).</p>
      <p><strong>4/4</strong> : quatre noires par mesure (le plus courant). <strong>3/4</strong> : trois temps, comme une valse. <strong>2/4</strong> : deux temps, comme une marche. Le premier temps de chaque mesure est légèrement appuyé.</p>`,
    demo: [{ label: 'Une valse à 3/4', notes: [[48, 0, 1, 90], [64, 1, 1, 60], [67, 2, 1, 60], [43, 3, 1, 90], [62, 4, 1, 60], [65, 5, 1, 60]], bpm: 120 }],
    range: [48, 72], pass: 0.75,
    steps: (r) => [
      quiz('Combien de noires dans une mesure à 3/4 ?', ['3', '4', '2', '6'], '3', 'Chiffre du haut : 3 temps ; chiffre du bas 4 : chaque temps vaut une noire.', { staff: { clef: 'treble', time: [3, 4], notes: [{ pitch: 67, dur: 'q' }, { pitch: 67, dur: 'q' }, { pitch: 67, dur: 'q' }] } }),
      quiz('Dans une mesure à 4/4, une blanche et une noire font…', ['3 temps : il manque 1 temps', '4 temps : la mesure est complète', '5 temps : trop long'], '3 temps : il manque 1 temps', 'Blanche (2) + noire (1) = 3 temps sur 4.', { staff: { clef: 'treble', time: [4, 4], notes: [{ pitch: 67, dur: 'h' }, { pitch: 67, dur: 'q' }] } }),
      quiz('Quelle mesure ressemble à une valse ?', ['3/4', '4/4', '2/4'], '3/4', 'Un temps fort suivi de deux temps faibles : « boum-tchi-tchi ».'),
      quiz(pick(r, ['Combien de croches dans une mesure à 2/4 ?', 'Combien de croches dans une mesure à 2/4 (2 noires) ?']), ['4', '2', '8', '3'], '4', '2 noires = 4 croches.'),
      { type: 'rhythm', prompt: 'Tapez deux mesures à 3/4 : blanche, noire, puis noire, noire, noire (80 bpm).', pattern: [2, 1, 1, 1, 1], bpm: 80, staff: { clef: 'treble', time: [3, 4], notes: [{ pitch: 67, dur: 'h' }, { pitch: 67, dur: 'q' }, { pitch: 67, dur: 'q' }, { pitch: 67, dur: 'q' }, { pitch: 67, dur: 'q' }] } },
    ],
    practice: [{ title: 'Jouer en mesure avec le métronome', spec: { type: 'rhythm', key: 0, hands: 'R', level: 1, bpm: 66, seed: 307 }, goal: 80, mode: 'play', metronome: true }],
  },
  {
    id: 'solf-08', title: 'Les intervalles', level: 2, minutes: 10,
    objective: 'Nommer l\'écart entre deux notes écrites (seconde à octave).',
    explain: `<p>Un <strong>intervalle</strong> est la distance entre deux notes. On le nomme en comptant les noms de notes, la première et la dernière comprises : Do–Ré = <strong>seconde</strong>, Do–Mi = <strong>tierce</strong>, Do–Fa = <strong>quarte</strong>, Do–Sol = <strong>quinte</strong>, Do–La = <strong>sixte</strong>, Do–Si = <strong>septième</strong>, Do–Do = <strong>octave</strong>.</p>
      <p>Sur la portée : une seconde passe d'une ligne à l'interligne voisin ; une tierce, d'une ligne à la ligne suivante.</p>`,
    demo: [{ label: 'Do–Mi, Do–Sol, Do–Do', notes: [[60, 0, 1], [64, 1, 1], [60, 2.5, 1], [67, 3.5, 1], [60, 5, 1], [72, 6, 1]], bpm: 90 }],
    range: [57, 84], pass: 0.75,
    steps: (r) => {
      const out = [];
      for (const i of shuffle(r, [1, 2, 3, 4, 5, 6, 7]).slice(0, 5)) {
        const upper = 60 + [0, 2, 4, 5, 7, 9, 11, 12][i];
        out.push(quiz('Quel est cet intervalle ?', choicesWith(r, INTERVALS[i - 1], INTERVALS), INTERVALS[i - 1], `On compte ${pitchLabel(0)}…${pitchLabel(upper % 12)} : ${i + 1} noms de notes.`, { staff: { clef: 'treble', notes: [{ pitch: 60, dur: 'h' }, { pitch: upper, dur: 'h' }] }, listen: [60, upper] }));
      }
      for (const up of shuffle(r, [64, 67, 65]).slice(0, 2)) out.push(exactStep(up, `Jouez la note située ${{ 64: 'une tierce', 67: 'une quinte', 65: 'une quarte' }[up]} au-dessus du Do central.`, { staff: { clef: 'treble', notes: [{ pitch: 60, dur: 'h' }] }, show: [60] }));
      return out;
    },
    practice: [{ title: 'Intervalles depuis la tonique', spec: { type: 'intervals', key: 0, hands: 'R', level: 1, bpm: 60, seed: 308 }, goal: 85 }],
  },
  {
    id: 'solf-09', title: 'Gammes et armures', level: 2, minutes: 10,
    objective: 'Relier une armure à sa tonalité et jouer la gamme correspondante.',
    explain: `<p>L'<strong>armure</strong>, placée après la clé, regroupe les altérations valables pour tout le morceau. Les dièses apparaissent toujours dans l'ordre <strong>Fa, Do, Sol, Ré, La, Mi, Si</strong> ; les bémols dans l'ordre inverse <strong>Si, Mi, La, Ré, Sol, Do, Fa</strong>.</p>
      <p>Astuce : avec des dièses, la tonalité majeure est un demi-ton au-dessus du dernier dièse (Fa♯ → Sol majeur). Avec des bémols, c'est l'avant-dernier bémol (Si♭, Mi♭ → Mi♭ majeur) ; un seul bémol : Fa majeur.</p>`,
    demo: [{ label: 'Gamme de Sol majeur', notes: [67, 69, 71, 72, 74, 76, 78, 79].map((p, i) => [p, i * 0.5, 0.5]), bpm: 90 }],
    range: [60, 84], pass: 0.75,
    steps: (r) => {
      const keys = [[1, 7, 'Sol'], [2, 2, 'Ré'], [-1, 5, 'Fa'], [-2, 10, 'Si♭'], [3, 9, 'La'], [-3, 3, 'Mi♭']];
      const out = [];
      // orthographe exacte de la tonique (Si♭, Mi♭ et non La♯, Ré♯), dans la notation choisie
      const keyLabel = (pc) => keyName(pc, false, currentNotation().lang);
      for (const [sf, pc] of shuffle(r, keys).slice(0, 4)) {
        const ans = keyLabel(pc);
        out.push(quiz('Quelle tonalité majeure correspond à cette armure ?', choicesWith(r, ans, keys.map((k) => keyLabel(k[1]))), ans, `${Math.abs(sf)} ${sf > 0 ? 'dièse' : 'bémol'}${Math.abs(sf) > 1 ? 's' : ''} : ${ans}.`, { staff: { clef: 'treble', keySig: sf, notes: [] } }));
      }
      out.push({ type: 'seq', notes: [67, 69, 71, 72, 74, 76, 78, 79], anyOctave: false, prompt: 'Jouez la gamme de Sol majeur, en montant (avec Fa♯).', staff: { clef: 'treble', keySig: 1, notes: [67, 69, 71, 72, 74, 76, 78, 79].map((p) => ({ pitch: p, dur: 'q' })) } });
      return out;
    },
    practice: [{ title: 'Gamme de Sol majeur', spec: { type: 'scale', key: 7, scale: 'major', hands: 'R', bpm: 60 }, goal: 90 }],
  },
  {
    id: 'solf-10', title: 'Les accords sur la portée', level: 2, minutes: 10,
    objective: 'Reconnaître un accord écrit (notes empilées) et le jouer.',
    explain: `<p>Un <strong>accord</strong> s'écrit en <strong>empilant</strong> les notes sur la même verticale. L'accord parfait (trois sons) se forme de deux tierces superposées : les trois notes sont alors toutes sur des lignes, ou toutes dans des interlignes.</p>
      <p>Majeur : tierce majeure + tierce mineure (Do–Mi–Sol) ; mineur : tierce mineure + tierce majeure (La–Do–Mi).</p>`,
    demo: [{ label: 'Do majeur, Fa majeur, Sol majeur, Do majeur', notes: [[60, 0, 1], [64, 0, 1], [67, 0, 1], [60, 1, 1], [65, 1, 1], [69, 1, 1], [59, 2, 1], [62, 2, 1], [67, 2, 1], [60, 3, 2], [64, 3, 2], [67, 3, 2]], bpm: 70 }],
    range: [55, 79], pass: 0.75,
    steps: (r) => {
      const chords = [[60, 'maj'], [65, 'maj'], [67, 'maj'], [69, 'min'], [62, 'min'], [64, 'min']];
      const nameOf = ([root, type]) => chordName(root % 12, type, root % 12, currentNotation().lang);
      const out = [];
      for (const c of shuffle(r, chords).slice(0, 3)) {
        const [root, type] = c;
        const pitches = [root, root + (type === 'maj' ? 4 : 3), root + 7];
        out.push(quiz('Quel est cet accord ?', choicesWith(r, nameOf(c), chords.map(nameOf)), nameOf(c), `Notes : ${pitches.map((p) => pitchLabel(p % 12)).join(' – ')}.`, { staff: { clef: 'treble', notes: [{ pitches, dur: 'w' }] }, listen: pitches }));
      }
      for (const c of shuffle(r, chords).slice(0, 2)) {
        const [root, type] = c;
        const pitches = [root, root + (type === 'maj' ? 4 : 3), root + 7];
        out.push({ type: 'chord', notes: pitches, anyOctave: false, prompt: 'Jouez cet accord (les trois notes ensemble).', staff: { clef: 'treble', notes: [{ pitches, dur: 'w' }] } });
      }
      return out;
    },
    practice: [{ title: 'Cadence en Do majeur', spec: { type: 'chords', key: 0, hands: 'R', bpm: 60 }, goal: 90 }],
  },
  {
    id: 'cle-07', title: 'Une main puis l\'autre sur la grande portée', level: 2, minutes: 8,
    objective: 'Lire la grande portée en passant d\'une clé à l\'autre, et jouer chaque note de la bonne main, l\'une après l\'autre.',
    explain: `<p>La <strong>grande portée</strong> réunit deux portées reliées par une accolade : en haut la <strong>clé de sol</strong> pour la <strong>main droite</strong>, en bas la <strong>clé de fa</strong> pour la <strong>main gauche</strong>.</p>
      <p>Avant de jouer les deux mains <strong>ensemble</strong>, on apprend à <strong>passer de l'une à l'autre</strong> : on lit les notes de gauche à droite ; une note sur la portée du bas se joue de la main gauche, une note sur la portée du haut de la main droite. Placez les deux mains en position de Do (main gauche une octave sous le Do central, main droite à partir du Do central) : chaque main n'a plus qu'à lire sa portée.</p>`,
    demo: [{ label: 'Main gauche, main droite, en alternance', notes: [[48, 0, 0.9], [64, 1, 0.9], [52, 2, 0.9], [67, 3, 0.9], [55, 4, 0.9], [72, 5, 1.4]], bpm: 80 }],
    range: [43, 74], pass: 0.75,
    mistakes: ['Jouer de la main droite une note de la portée du bas : la clé de fa est pour la main gauche.', 'Lire une portée entière puis l\'autre : on lit de gauche à droite, en passant d\'une portée à l\'autre.', 'Lire la portée du bas comme une clé de sol : vérifiez la clé au début de chaque portée.'],
    steps: alternateSteps,
    practice: [],
  },
  {
    id: 'solf-11', title: 'Lire à deux mains sur la grande portée', level: 3, minutes: 10,
    objective: 'Lire simultanément une note en clé de sol et une note en clé de fa, et les jouer ensemble.',
    explain: `<p>Sur la <strong>grande portée</strong>, la main droite lit la portée du haut (clé de sol), la main gauche celle du bas (clé de fa). Les notes alignées verticalement se jouent <strong>en même temps</strong>.</p>
      <p>Méthode : lisez d'abord la note de la main gauche (souvent la plus lente), placez-la, puis ajoutez la main droite.</p>`,
    demo: [{ label: 'Deux mains ensemble', notes: [[48, 0, 1], [64, 0, 1], [53, 1, 1], [65, 1, 1], [55, 2, 1], [67, 2, 1], [48, 3, 2], [72, 3, 2]], bpm: 70 }],
    range: [43, 79], pass: 0.75,
    steps: (r) => {
      const pairs = shuffle(r, [[48, 64], [53, 65], [55, 67], [50, 62], [47, 67], [45, 72], [52, 60]]).slice(0, 4);
      const out = pairs.map(([lh, rh]) => ({ type: 'chord', notes: [lh, rh], anyOctave: false, prompt: 'Jouez ensemble la note de la main gauche et celle de la main droite.', staff: { clef: 'grand', notes: [{ pitches: [rh, lh], dur: 'w' }] } }));
      out.push(quiz('Sur la grande portée, la portée du bas est écrite en…', ['clé de fa', 'clé de sol', 'clé d\'ut'], 'clé de fa', 'En haut : clé de sol (main droite) ; en bas : clé de fa (main gauche).'));
      return out;
    },
    practice: [{ title: 'Coordination des mains', spec: { type: 'contrary', key: 0, hands: 'both', bpm: 56 }, goal: 85 }],
  },
];
