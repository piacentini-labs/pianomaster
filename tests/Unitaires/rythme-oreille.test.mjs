// Rythme : compétences distinctes et vérifiables — reconnaître à l'écoute (le rythme joué est la bonne réponse, écrite
// en toutes lettres, parmi trois rythmes de la même mesure), reproduire d'oreille (aucune notation montrée), lire
// (barres de mesure exactement aux fins de mesure, chiffrage conforme, 6/8 compris).
import test from 'node:test';
import assert from 'node:assert/strict';
import { RHYTHM_COURSE, RHYTHM_BANKS, BANK_BEATS, patternWords } from '../../src/Learning/Course/rhythm-course.js';
import { lessonSteps, rhythmStaff, setNotation } from '../../src/Learning/Course/course.js';

const lesson = (id) => RHYTHM_COURSE.find((l) => l.id === id);
// arrondi : une croche de triolet (⅓ de temps) n'est pas représentable exactement en binaire
const beatsOf = (p) => Math.round(p.reduce((s, d) => s + Math.abs(d), 0) * 1e6) / 1e6;

// 1.4 : deux nouvelles questions d'écoute ne demandent pas « quel rythme est écrit » (trois choix d'une banque) ;
// elles sont vérifiées à part, sur la même propriété : le son joué correspond à la réponse acceptée.
const LEVEE = /la mélodie commence/;
const TRIOLET = /triolet ou seulement des croches/;

test('anacrouse et triolets à l\'écoute : la réponse acceptée correspond au rythme réellement joué', () => {
  let levee = 0;
  let triolet = 0;
  for (let seed = 1; seed <= 60; seed++) {
    for (const st of lessonSteps(lesson('ry-12'), seed).filter((s) => LEVEE.test(s.prompt))) {
      levee++;
      const startsWithRest = st.listenRhythm.pattern[0] < 0;
      assert.equal(st.answer, startsWithRest ? 'par une levée, avant le premier temps fort' : 'sur le premier temps fort');
      assert.equal(beatsOf(st.listenRhythm.pattern) % 4, 0, 'mesures complètes, le métronome reste juste');
      assert.ok(st.listenRhythm.withClicks, 'le métronome continue pendant l\'écoute');
    }
    for (const st of lessonSteps(lesson('ry-13'), seed).filter((s) => TRIOLET.test(s.prompt))) {
      triolet++;
      assert.equal(st.answer, patternWords(st.listenRhythm.pattern));
      assert.equal(st.choices.length, 2);
      // les deux choix ont la même durée et ne diffèrent que par le triolet
      const [a, b] = [RHYTHM_BANKS.triplets, RHYTHM_BANKS.tripletsVs].map((bank) => bank.find((p) => st.choices.includes(patternWords(p))));
      assert.ok(a && b && beatsOf(a) === beatsOf(b), st.choices.join(' / '));
      assert.equal(st.choices.some((c) => c.includes('triolet')), true);
    }
  }
  assert.equal(levee, 60);
  assert.equal(triolet, 60);
});

test('reconnaître à l\'écoute : le rythme entendu est la réponse ; trois choix distincts de la même banque', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  let n = 0;
  for (const l of RHYTHM_COURSE) {
    for (let seed = 1; seed <= 20; seed++) {
      for (const st of lessonSteps(l, seed).filter((s) => s.listenRhythm && !LEVEE.test(s.prompt) && !TRIOLET.test(s.prompt))) {
        n++;
        assert.equal(st.answer, patternWords(st.listenRhythm.pattern), `${l.id} : entendu = réponse`);
        assert.equal(new Set(st.choices).size, 3);
        // une même banque (donc une même mesure) contient les trois choix
        const same = Object.values(RHYTHM_BANKS).some((list) => st.choices.every((c) => list.some((p) => patternWords(p) === c)));
        assert.ok(same, `${l.id} : choix de mesures différentes (${st.choices.join(' / ')})`);
        assert.ok(st.listenRhythm.bpm >= 40 && st.listenRhythm.bpm <= 120);
      }
    }
  }
  assert.ok(n >= 100, `${n} questions d'écoute rythmique`);
});

test('reproduire d\'oreille : étapes marquées « byEar », sans portée ni valeurs affichées, frappes vérifiables', () => {
  let n = 0;
  for (const id of ['ry-02', 'ry-03', 'ry-05', 'ry-06']) {
    const ear = lessonSteps(lesson(id), 4).filter((s) => s.byEar);
    assert.equal(ear.length, 1, id);
    for (const st of ear) { n++; assert.equal(st.type, 'rhythm'); assert.ok(!st.staff && !st.notationOnly); assert.ok(st.pattern.some((d) => d > 0)); }
  }
  assert.equal(n, 4);
});

test('lire : barres de mesure aux fins exactes de mesure, chiffrage écrit (4/4, 3/4, 2/4, 6/8)', () => {
  for (const l of RHYTHM_COURSE) {
    for (let seed = 1; seed <= 10; seed++) {
      for (const st of lessonSteps(l, seed).filter((s) => s.type === 'rhythm' && !s.byEar && (s.barBeats || s.timeSignature))) {
        const barBeats = st.timeSignature ? (st.timeSignature[0] * 4) / st.timeSignature[1] : st.barBeats;
        const total = beatsOf(st.pattern);
        assert.equal(total % barBeats, 0, `${l.id} : ${st.pattern} n'est pas fait de mesures complètes`);
        const staff = rhythmStaff(st.pattern, { barBeats, time: st.timeSignature || null, hideLeadingRests: Boolean(st.anacrusis) });
        assert.equal(staff.notes.filter((x) => x.bar).length, total / barBeats - 1, `${l.id} : barres`);
        // anacrouse : la levée est écrite seule avant la première barre (silences du début non écrits)
        if (st.anacrusis) assert.ok(!staff.notes[0].rest && staff.notes.findIndex((x) => x.bar) <= 2, `${l.id} : levée`);
        assert.deepEqual(staff.time, st.timeSignature || [barBeats, 4]);
      }
    }
  }
  // chaque mesure des banques a la bonne durée (prérequis des barres)
  for (const [bank, list] of Object.entries(RHYTHM_BANKS)) for (const p of list) assert.equal(beatsOf(p), BANK_BEATS[bank] || 4, `${bank} : ${p}`);
});
