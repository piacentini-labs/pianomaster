// PianoMaster 1.2 — Espace solfège et position des notes sur la portée (PM-020)
import test from 'node:test';
import assert from 'node:assert/strict';
import { staffPosition, spell, ledgerLines, keySignaturePositions, onLine, clefFor } from '../../src/Piano/Notation/staff.js';
import { SOLFEGE } from '../../src/Learning/Course/solfege.js';
import { lessonSteps, checkNote, checkChord, setNotation } from '../../src/Learning/Course/course.js';

test('portée : positions exactes en clé de sol et en clé de fa', () => {
  assert.equal(staffPosition(64, 'treble'), 0, 'Mi4 sur la 1re ligne');
  assert.equal(staffPosition(67, 'treble'), 2, 'Sol4 sur la 2e ligne (clé de sol)');
  assert.equal(staffPosition(77, 'treble'), 8, 'Fa5 sur la 5e ligne');
  assert.equal(staffPosition(60, 'treble'), -2, 'Do central : 1re ligne supplémentaire en dessous');
  assert.equal(staffPosition(43, 'bass'), 0, 'Sol2 sur la 1re ligne en clé de fa');
  assert.equal(staffPosition(53, 'bass'), 6, 'Fa3 sur la 4e ligne (clé de fa)');
  assert.equal(staffPosition(60, 'bass'), 10, 'Do central : 1re ligne supplémentaire au-dessus');
  assert.equal(staffPosition(66, 'treble', 'sharp'), 1, 'Fa♯4 dans le 1er interligne');
  assert.equal(staffPosition(70, 'treble', 'flat'), 4, 'Si♭4 sur la 3e ligne');
  assert.deepEqual(spell(70, 'flat'), { letter: 6, octave: 4, alter: -1 });
  assert.deepEqual(ledgerLines(-2), [-2]);
  assert.deepEqual(ledgerLines(-5), [-2, -4]);
  assert.deepEqual(ledgerLines(12), [10, 12]);
  assert.equal(onLine(2), true);
  assert.equal(clefFor(59), 'bass');
});

test('armures : ordre et positions des dièses et des bémols', () => {
  assert.deepEqual(keySignaturePositions(1, 'treble'), [{ position: 8, sign: 'sharp' }], 'Fa♯ sur la 5e ligne');
  assert.deepEqual(keySignaturePositions(-2, 'treble').map((k) => k.position), [4, 7], 'Si♭ puis Mi♭');
  assert.deepEqual(keySignaturePositions(2, 'bass').map((k) => k.position), [6, 3], 'Fa♯ puis Do♯ en clé de fa');
});

// 2.0 : mise à jour documentée. Le parcours progressif des clés ajoute 7 leçons (cle-01 à cle-07, testées en détail
// dans solfege-cles-2-0.test.mjs) aux 11 notions d'origine, qui restent toutes présentes. Les leçons sont désormais
// désignées par leur identifiant et non plus par leur rang (le rang a changé, pas la leçon vérifiée) ; la portée sans
// clé (`none`, leçon cle-01) s'ajoute aux clés couvertes.
const byId = (id) => SOLFEGE.find((l) => l.id === id);

test('solfège : 11 notions complètes (objectif, explication, étapes corrigées, seuil), toutes les clés couvertes', () => {
  for (let i = 1; i <= 11; i++) assert.ok(byId(`solf-${String(i).padStart(2, '0')}`), `solf-${i} présente`);
  assert.equal(SOLFEGE.length, 18);
  assert.equal(new Set(SOLFEGE.map((l) => l.id)).size, 18);
  for (const l of SOLFEGE) {
    assert.ok(l.objective && l.explain && l.pass > 0, l.id);
    for (const seed of [1, 2, 3]) {
      const steps = lessonSteps(l, seed);
      assert.ok(steps.length >= 4, `${l.id} : ${steps.length} étapes`);
      for (const st of steps) {
        assert.ok(['choice', 'note', 'seq', 'chord', 'rhythm'].includes(st.type), `${l.id} type ${st.type}`);
        if (st.type === 'choice') assert.ok(st.choices.includes(st.answer), `${l.id} : la bonne réponse figure parmi les choix (${st.prompt})`);
      }
    }
  }
  const clefs = new Set(SOLFEGE.flatMap((l) => lessonSteps(l, 1).map((s) => s.staff?.clef).filter(Boolean)));
  assert.deepEqual([...clefs].sort(), ['bass', 'grand', 'none', 'treble']);
});

test('solfège : correction des notes jouées et des accords écrits', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  const play = lessonSteps(byId('solf-01'), 4).find((s) => s.type === 'note');
  assert.equal(checkNote(play, play.pitch).ok, true);
  assert.equal(checkNote(play, play.pitch + 12).ok, false, 'la bonne octave est exigée');
  const chord = lessonSteps(byId('solf-10'), 2).find((s) => s.type === 'chord');
  assert.equal(checkChord(chord, new Set(chord.notes)).ok, true);
  const quizKeys = lessonSteps(byId('solf-09'), 5).filter((s) => s.type === 'choice').map((s) => s.answer);
  assert.ok(quizKeys.every((a) => !/♯ majeur$/.test(a) || /^(Fa♯|Do♯)/.test(a)), `tonalités bien orthographiées : ${quizKeys}`);
});
