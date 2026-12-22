// 2.0 — Parcours progressif des clés (cle-01 à cle-07) : exactitude musicale de chaque question générée (la réponse se
// déduit de ce qui est écrit ou entendu), progression (portée → clé de sol → clé de fa → lignes supplémentaires →
// clavier ↔ portée → noms des deux usages → oreille → une main puis l'autre → deux mains), compétences rattachées.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findLesson, MODULES, prerequisitesOf, COURSES } from '../../src/Learning/Course/registry.js';
import { lessonSteps, setNotation, FR, EN } from '../../src/Learning/Course/course.js';
import { staffPosition, positionName } from '../../src/Piano/Notation/staff.js';
import { octaveNumber, pitchClassName } from '../../src/Piano/Notes/notes.js';
import { stepCapacity, competenciesFor, competencyOf } from '../../src/Learning/Progression/competencies.js';
import { staffSvg } from '../../src/UI/Components/staff.js';
import { variantStep } from '../../src/Learning/Course/correction.js';

const IDS = ['cle-01', 'cle-02', 'cle-03', 'cle-04', 'cle-05', 'cle-06', 'cle-07'];
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const lesson = (id) => findLesson(id).lesson;
const NAT = [0, 2, 4, 5, 7, 9, 11];
const letter = (p) => NAT.indexOf(((p % 12) + 12) % 12);
const pitchesOf = (st) => st.staff.notes.flatMap((n) => n.pitches || (n.pitch != null ? [n.pitch] : []));

test('emplacements en toutes lettres : lignes, interlignes, hors portée, lignes supplémentaires', () => {
  assert.deepEqual([0, 1, 2, 7, 8].map(positionName), ['1re ligne', '1er interligne', '2e ligne', '4e interligne', '5e ligne']);
  assert.equal(positionName(-1), 'sous la portée');
  assert.equal(positionName(9), 'au-dessus de la portée');
  assert.equal(positionName(-2), '1re ligne supplémentaire au-dessous');
  assert.equal(positionName(-3), 'sous la 1re ligne supplémentaire');
  assert.equal(positionName(-4), '2e ligne supplémentaire au-dessous');
  assert.equal(positionName(10), '1re ligne supplémentaire au-dessus');
  assert.equal(positionName(11), 'au-dessus de la 1re ligne supplémentaire');
  assert.equal(positionName(12), '2e ligne supplémentaire au-dessus');
  // repères : Do central sous la clé de sol et au-dessus de la clé de fa ; Sol (2e ligne), Fa (4e ligne de la clé de fa)
  assert.equal(positionName(staffPosition(60, 'treble')), '1re ligne supplémentaire au-dessous');
  assert.equal(positionName(staffPosition(60, 'bass')), '1re ligne supplémentaire au-dessus');
  assert.equal(positionName(staffPosition(67, 'treble')), '2e ligne');
  assert.equal(positionName(staffPosition(53, 'bass')), '4e ligne');
  assert.equal(positionName(staffPosition(72, 'treble')), '3e interligne');
  assert.equal(positionName(staffPosition(48, 'bass')), '2e interligne');
  // portée sans clé : mêmes positions que la clé de sol (aucun nom n'en est déduit)
  for (let p = 55; p <= 84; p++) assert.equal(staffPosition(p, 'none'), staffPosition(p, 'treble'));
});

test('portée sans clé : aucune clé dessinée, numéros des lignes à la demande', () => {
  const bare = staffSvg({ clef: 'none', notes: [{ pitch: 67, dur: 'w' }] });
  const sol = staffSvg({ clef: 'treble', notes: [{ pitch: 67, dur: 'w' }] });
  assert.ok(sol.includes('\u{1D11E}') && !bare.includes('\u{1D11E}') && !bare.includes('\u{1D122}'), 'pas de glyphe de clé');
  assert.equal((bare.match(/class="st-line"/g) || []).length, (sol.match(/class="st-line"/g) || []).length, 'mêmes 5 lignes');
  const numbered = staffSvg({ clef: 'none', lineNumbers: true, notes: [{ pitch: 67, dur: 'w' }] });
  for (const n of ['1', '2', '3', '4', '5']) assert.ok(numbered.includes(`text-anchor="middle">${n}</text>`), `numéro ${n}`);
  assert.ok(!bare.includes('text-anchor="middle">1</text>'));
});

test('chaque question générée a la bonne réponse, déduite de la portée ou de l\'écoute (40 graines, 3 notations)', () => {
  for (const lang of ['fr', 'en', 'both']) {
    setNotation({ lang, octaveStyle: 'intl' });
    const name = (p) => pitchClassName(p % 12, { lang });
    for (const id of IDS) {
      const l = lesson(id);
      for (const seed of SEEDS) {
        const steps = lessonSteps(l, seed);
        assert.ok(steps.length >= 6, `${id} : ${steps.length} étapes`);
        for (const st of steps) {
          const where = `${id} graine ${seed} (${lang}) : « ${st.prompt} »`;
          if (st.type === 'choice') {
            assert.ok(st.choices.includes(st.answer) && new Set(st.choices).size === st.choices.length, where);
            const ps = st.staff ? pitchesOf(st) : [];
            const clef = st.staff?.clef;
            if (/^Où est placée cette note/.test(st.prompt)) assert.equal(st.answer, positionName(staffPosition(ps[0], 'none')), where);
            if (/^Cette note est-elle sur une ligne/.test(st.prompt)) assert.equal(st.answer, staffPosition(ps[0], 'none') % 2 === 0 ? 'Sur une ligne' : 'Dans un interligne', where);
            if (/plus aiguë \?$/.test(st.prompt)) assert.equal(st.answer, ps[1] > ps[0] ? 'La 2e note' : 'La 1re note', where);
            if (/^Écoutez : la 1re note est écrite/.test(st.prompt)) {
              assert.equal(st.listen[0], ps[0], where);
              assert.equal(st.answer, st.listen[1] > st.listen[0] ? 'Plus haut (plus aiguë)' : 'Plus bas (plus grave)', where);
              assert.ok(Math.abs(staffPosition(st.listen[1], 'none') - staffPosition(st.listen[0], 'none')) >= 2, `${where} : écart audible`);
            }
            if (/quel est l'écart/.test(st.prompt)) {
              const d = Math.abs(staffPosition(ps[1], 'none') - staffPosition(ps[0], 'none'));
              assert.equal(st.answer, st.choices[Math.min(d, 3) - 1], where);
            }
            if (/^Quelle est cette note repère/.test(st.prompt)) assert.equal(st.answer, name(ps[0]), where);
            if (/^Le repère est nommé/.test(st.prompt)) {
              assert.equal(st.staff.notes[0].label, name(ps[0]), `${where} : repère nommé`);
              assert.equal(st.answer, name(ps[1]), where);
            }
            if (/mélodie entendue est-elle celle qui est écrite/.test(st.prompt)) {
              assert.equal(st.answer, JSON.stringify(st.listen) === JSON.stringify(ps) ? 'Oui, la même' : 'Non, elle est différente', where);
              assert.deepEqual([...st.listen].sort(), [...ps].sort(), `${where} : mêmes notes (ordre éventuellement inversé)`);
            }
            if (/une note entendue n'est pas celle qui est écrite/.test(st.prompt)) {
              const diff = ps.map((p, i) => (p !== st.listen[i] ? i : -1)).filter((i) => i >= 0);
              assert.equal(diff.length, 1, `${where} : une seule note change`);
              assert.equal(st.answer, String(diff[0] + 1), where);
              assert.ok(Math.abs(staffPosition(st.listen[diff[0]], clef) - staffPosition(ps[diff[0]], clef)) >= 2, `${where} : changement audible`);
            }
            if (/où s'écrit-elle en clé|Où s'écrit la touche marquée/.test(st.prompt)) assert.equal(st.answer, positionName(staffPosition(st.show[0], clef)), where);
            if (/Quelle clé convient le mieux/.test(st.prompt)) assert.equal(st.answer, st.show[0] > 60 ? 'La clé de sol' : 'La clé de fa', where);
            if (/la clé de sol ferait lire/.test(st.prompt)) {
              const k = staffPosition(ps[0], 'bass');
              const treble = [64, 65, 67, 69, 71, 72, 74, 76, 77][k];
              assert.ok(st.prompt.includes(` ${name(treble)}. `), where);
              assert.equal(st.answer, name(ps[0]), where);
              assert.equal((letter(treble) + 2) % 7, letter(ps[0]), `${where} : deux noms plus loin`);
            }
            // noms des deux usages : indépendants de la notation choisie dans les paramètres
            if (/nom international \(lettre\)/.test(st.prompt)) assert.equal(st.answer, EN[letter(ps[0])], where);
            if (/^Quelle lettre correspond à/.test(st.prompt)) assert.equal(st.answer, EN[FR.indexOf(st.prompt.match(/à (.+) \?$/)[1])], where);
            if (/^Quel nom en solfège correspond à la lettre/.test(st.prompt)) assert.equal(st.answer, FR[EN.indexOf(st.prompt.match(/lettre (.) \?$/)[1])], where);
            if (/En numérotation internationale, cette note/.test(st.prompt)) assert.equal(st.answer, `${EN[letter(ps[0])]}${octaveNumber(ps[0], 'intl')}`, where);
            if (/usage français traditionnel, cette note/.test(st.prompt)) assert.equal(st.answer, `${FR[letter(ps[0])]}${octaveNumber(ps[0], 'fr')}`, where);
          }
          if (st.type === 'note') {
            assert.ok(st.pitch >= l.range[0] && st.pitch <= l.range[1], `${where} : dans la plage`);
            if (st.staff) assert.deepEqual(pitchesOf(st), [st.pitch], `${where} : la note jouée est la note écrite`);
            const m = st.prompt.match(/^Jouez ([A-G]|Do|Ré|Mi|Fa|Sol|La|Si)(\d) \((numérotation (internationale|française))/);
            if (m) {
              const intl = m[4] === 'internationale';
              const names = intl ? EN : FR;
              assert.equal(names[letter(st.pitch)], m[1], where);
              assert.equal(octaveNumber(st.pitch, intl ? 'intl' : 'fr'), Number(m[2]), where);
            }
          }
          if (st.type === 'seq') {
            assert.deepEqual(pitchesOf(st), st.notes, `${where} : on joue exactement ce qui est écrit`);
            for (let i = 1; i < st.notes.length; i++) assert.notEqual(st.notes[i], st.notes[i - 1], `${where} : pas deux fois la même touche de suite`);
          }
        }
      }
    }
  }
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
});

test('une main, puis l\'autre, puis les deux : chaque leçon fait jouer la bonne main', () => {
  for (const seed of SEEDS) {
    // clé de sol : main droite, notes à partir du Do central ; clé de fa : main gauche, jusqu'au Do central
    for (const st of lessonSteps(lesson('cle-02'), seed).filter((s) => s.type === 'note')) assert.ok(/main droite/.test(st.prompt) && st.staff.clef === 'treble' && st.pitch >= 60);
    for (const st of lessonSteps(lesson('cle-03'), seed).filter((s) => s.type === 'note')) assert.ok(/main gauche/.test(st.prompt) && st.staff.clef === 'bass' && st.pitch <= 60);
    // grande portée, l'une après l'autre : main gauche sous le Do central (portée du bas), main droite au-dessus
    const alt = lessonSteps(lesson('cle-07'), seed);
    assert.ok(alt.every((s) => s.type !== 'chord'), 'cle-07 : jamais deux mains ensemble');
    const seqs = alt.filter((s) => s.type === 'seq');
    assert.equal(seqs.length, 3);
    for (const st of seqs) assert.ok(st.notes.some((p) => p < 60) && st.notes.some((p) => p >= 60) && st.staff.clef === 'grand', `graine ${seed} : alternance des deux portées`);
    for (const st of alt.filter((s) => s.type === 'note')) assert.equal(/main gauche/.test(st.prompt), st.pitch < 60);
  }
  // les deux mains ensemble viennent ensuite (solf-11, le-03) et supposent l'alternance
  assert.ok(lessonSteps(lesson('solf-11'), 1).some((s) => s.type === 'chord'));
  assert.ok(prerequisitesOf('le-03').includes('cle-07'), 'le-03 (deux clés ensemble) après cle-07');
});

test('progression du programme : portée → clé de sol → repères → clé de fa → repères → lignes supplémentaires → clavier ↔ portée → noms → oreille', () => {
  const C = MODULES.find((m) => m.id === 'C').items.map(([, id]) => id);
  const order = ['cle-01', 'solf-01', 'cle-02', 'solf-02', 'cle-03', 'solf-03', 'cle-04', 'cle-05', 'cle-06', 'solf-04'];
  assert.deepEqual(C.slice(0, order.length), order);
  // chaque leçon des clés s'appuie sur la précédente, jamais sur une leçon plus difficile
  assert.ok(prerequisitesOf('solf-01').includes('cle-01'));
  assert.ok(prerequisitesOf('cle-02').includes('solf-01'));
  assert.ok(prerequisitesOf('solf-02').includes('cle-02'));
  assert.ok(prerequisitesOf('cle-03').includes('solf-02'));
  assert.ok(prerequisitesOf('solf-03').includes('cle-03'));
  assert.ok(prerequisitesOf('cle-05').includes('cours-05'));
  assert.ok(prerequisitesOf('cle-07').includes('cours-11'), 'main gauche en position de Do avant l\'alternance');
  for (const id of IDS) for (const p of prerequisitesOf(id)) assert.ok(findLesson(p).lesson.level <= lesson(id).level, `${id} ← ${p}`);
  // la page Solfège présente la portée avant la clé de sol, et l'alternance juste avant les deux mains ensemble
  const page = COURSES.solfege.list.map((l) => l.id);
  assert.equal(page[0], 'cle-01');
  assert.equal(page[page.indexOf('solf-11') - 1], 'cle-07');
});

test('compétences : chaque capacité exercée par les leçons des clés a sa compétence, du bon domaine', () => {
  const expected = {
    'cle-01': ['know', 'read', 'hear'], 'cle-02': ['read', 'hear', 'decode'], 'cle-03': ['read', 'hear', 'decode'],
    'cle-04': ['know', 'read', 'decode'], 'cle-05': ['know', 'read', 'play'], 'cle-06': ['hear', 'decode'], 'cle-07': ['know', 'decode'],
  };
  for (const [id, caps] of Object.entries(expected)) {
    const seen = new Set();
    for (const seed of SEEDS) for (const st of lessonSteps(lesson(id), seed)) seen.add(stepCapacity(st));
    assert.deepEqual([...seen].sort(), [...caps].sort(), id);
    for (const c of caps) assert.ok(competenciesFor(id, c).length >= 1, `${id}:${c}`);
  }
  assert.equal(competenciesFor('cle-01', 'read')[0].id, 'portee-lire');
  assert.equal(competenciesFor('cle-06', 'hear')[0].id, 'lecture-oreille');
  assert.equal(competenciesFor('cle-04', 'read')[0].id, 'touche-portee');
  assert.equal(competenciesFor('cle-05', 'read')[0].id, 'noms-portee');
  assert.equal(competenciesFor('cle-07', 'decode')[0].id, 'alterner-cles');
  assert.equal(competencyOf('lecture-oreille').domain, 'solfege');
});

test('après une erreur, une nouvelle question (autres notes) existe pour les questions générées des clés', () => {
  let total = 0;
  let ok = 0;
  for (const id of IDS) {
    const steps = lessonSteps(lesson(id), 17);
    steps.forEach((st, i) => {
      total++;
      if (variantStep(lesson(id), 17, i, 1, st, steps)) ok++;
    });
  }
  assert.ok(ok / total >= 0.9, `${ok} / ${total}`);
});

test('les leçons des clés ont des erreurs fréquentes documentées et une démonstration sonore', () => {
  for (const id of IDS) {
    const l = lesson(id);
    assert.ok(l.mistakes?.length >= 2, id);
    assert.ok(l.demo?.[0]?.notes?.length >= 3, id);
    for (const [p] of l.demo[0].notes) assert.ok(p >= l.range[0] && p <= l.range[1], `${id} : démonstration dans la plage`);
  }
});
