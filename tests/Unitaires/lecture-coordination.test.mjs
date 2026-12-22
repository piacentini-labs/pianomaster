// Modules H (lecture), I (coordination), M (entraînement avancé) : exactitude musicale des questions générées,
// vérifiée indépendamment (intervalles comptés sur les noms de notes, portée de la main gauche, motifs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { READING_COURSE, COORDINATION_COURSE, TRAINING_COURSE, FIGURE } from '../../src/Learning/Course/reading-course.js';
import { lessonSteps, setNotation, rhythmStaff } from '../../src/Learning/Course/course.js';
import { RHYTHM_BANKS } from '../../src/Learning/Course/rhythm-course.js';
import { staffSvg } from '../../src/UI/Components/staff.js';
import { MODULES } from '../../src/Learning/Course/registry.js';

const lesson = (id) => [...READING_COURSE, ...COORDINATION_COURSE, ...TRAINING_COURSE].find((l) => l.id === id);
const LETTER = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // Do Do# Ré Ré# Mi Fa Fa# Sol Sol# La La# Si
const degree = (p) => LETTER[p % 12] + 7 * Math.floor(p / 12);
const NAME = { 2: 'Seconde', 3: 'Tierce', 4: 'Quarte', 5: 'Quinte' };
const FR = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];

test('lecture rythmique : chaque mesure des banques s\'écrit sur la portée, durées et silences exacts', () => {
  const BEATS = { w: 4, hd: 3, h: 2, qd: 1.5, q: 1, e: 0.5, s: 0.25 };
  for (const [bank, list] of Object.entries(RHYTHM_BANKS)) {
    for (const p of list) {
      const st = rhythmStaff(p);
      assert.ok(st, `${bank} ${p} : figure manquante`);
      assert.equal(st.notes.length, p.length);
      st.notes.forEach((n, i) => {
        // 1.4 : une croche de triolet s'écrit comme une croche (marquée « tuplet: 3 ») et vaut ⅓ de temps
        if (n.tuplet) return assert.ok(n.dur === 'e' && Math.abs(p[i] - 1 / 3) < 1e-9, `${bank} ${p}`);
        assert.equal(BEATS[n.dur] * (n.rest ? -1 : 1), p[i], `${bank} ${p}`);
        assert.equal(Boolean(n.rest), p[i] < 0);
      });
    }
  }
  const two = rhythmStaff([2, 1, 1, 1.5, 0.5, 2], { barBeats: 4 });
  assert.deepEqual(two.notes.map((n) => (n.bar ? '|' : n.dur)), ['h', 'q', 'q', '|', 'qd', 'e', 'h'], 'barre entre les mesures, pas à la fin');
  assert.deepEqual(two.time, [4, 4]);
  assert.ok(!rhythmStaff([1, 1, 1, 1, 1]).notes.some((n) => n.bar), 'sans mesure connue : pas de barre');
  assert.equal(rhythmStaff([-1.5, 1]), null, 'silence pointé : pas de figure simple');
  assert.equal(rhythmStaff([0.75]), null);
  // rendu : double croche avec deux crochets, quart de soupir
  const svg = staffSvg(rhythmStaff([0.25, -0.25, 1]));
  assert.equal((svg.match(/<path /g) || []).length, 2);
  assert.ok(svg.includes('\u{1D13F}'));
});

test('lire le rythme sur la portée : nombre de frappes et figures correctes, rythmes à taper sans aide textuelle', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  const BEATS = { w: 4, hd: 3, h: 2, qd: 1.5, q: 1, e: 0.5, s: 0.25 };
  for (let seed = 1; seed <= 40; seed++) {
    const steps = lessonSteps(lesson('le-07'), seed);
    for (const st of steps) {
      if (st.type === 'rhythm') {
        const staff = rhythmStaff(st.pattern, { barBeats: st.barBeats });
        assert.ok(st.notationOnly && staff, 'notation seule');
        assert.equal(staff.notes.filter((n) => n.bar).length, 1, 'deux mesures de 4 temps : une barre');
        continue;
      }
      const notes = st.staff.notes;
      if (/frappes/.test(st.prompt)) assert.equal(st.answer, String(notes.filter((n) => !n.rest).length));
      else {
        const v = BEATS[notes[0].dur] * (notes[0].rest ? -1 : 1);
        assert.equal(st.answer, FIGURE[v]);
      }
      assert.equal(new Set(st.choices).size, st.choices.length);
    }
    assert.equal(steps.filter((s) => s.type === 'rhythm').length, 3);
  }
});

test('modules H, I, M : 7 + 5 + 4 nouvelles leçons rangées dans leur module', () => {
  const ids = (m) => MODULES.find((x) => x.id === m).items.map(([, id]) => id);
  for (const l of READING_COURSE) assert.ok(ids('H').includes(l.id), l.id);
  for (const l of COORDINATION_COURSE) assert.ok(ids('I').includes(l.id), l.id);
  for (const l of TRAINING_COURSE) assert.ok(ids('M').includes(l.id), l.id);
  assert.equal(READING_COURSE.length + COORDINATION_COURSE.length + TRAINING_COURSE.length, 16);
});

test('lire par intervalles : la réponse est le nombre de noms de notes entre les deux notes affichées', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  let n = 0;
  for (let seed = 1; seed <= 40; seed++) {
    for (const st of lessonSteps(lesson('le-02'), seed)) {
      if (!st.staff) continue;
      const [a, b] = st.staff.notes.map((x) => x.pitch);
      // étape jouée : les notes à jouer sont exactement celles de la portée
      if (st.type === 'seq') { assert.deepEqual(st.notes, [a, b]); assert.ok(degree(b) - degree(a) >= 2); continue; }
      assert.equal(st.answer, NAME[degree(b) - degree(a) + 1], `${a} → ${b}`);
      assert.ok(st.choices.includes(st.answer));
      n++;
    }
  }
  assert.ok(n >= 200);
});

test('deux clés : la note demandée est celle de la portée du bas, sous le Do central', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  for (let seed = 1; seed <= 30; seed++) {
    for (const st of lessonSteps(lesson('le-03'), seed)) {
      const [rh, lh] = st.staff.notes[0].pitches;
      assert.ok(lh < 60 && rh >= 60, `${lh} / ${rh}`);
      if (st.type === 'choice') assert.equal(st.answer, FR[lh % 12]);
      else assert.deepEqual([...st.notes].sort((x, y) => x - y), [lh, rh]);
    }
  }
});

test('motifs : gamme, arpège et note répétée correspondent aux notes écrites', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  for (let seed = 1; seed <= 30; seed++) {
    for (const st of lessonSteps(lesson('le-04'), seed)) {
      const d = st.staff.notes.map((x) => degree(x.pitch));
      const steps = d.slice(1).map((x, i) => x - d[i]);
      const SHAPES = { 'Gamme montante': [1, 1, 1], 'Gamme descendante': [-1, -1, -1], 'Arpège': [2, 2, 3], 'Note répétée': [0, 0, 0] };
      if (st.type === 'seq') {
        // motif à jouer : notes = portée, et forme annoncée dans la consigne
        assert.deepEqual(st.notes, st.staff.notes.map((x) => x.pitch));
        const kind = Object.keys(SHAPES).find((k) => st.prompt.includes(k.toLowerCase()));
        assert.deepEqual(steps, SHAPES[kind], st.prompt);
        continue;
      }
      assert.deepEqual(steps, SHAPES[st.answer], `${st.answer} : ${d}`);
    }
  }
});

test('coordination et entraînement : séquences jouables, accords à deux mains, explications présentes', () => {
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  for (const l of [...READING_COURSE, ...COORDINATION_COURSE, ...TRAINING_COURSE]) {
    assert.ok(l.objective && l.explain.length > 100, l.id);
    for (const st of lessonSteps(l, 7)) {
      if (st.type === 'choice') assert.ok(st.explain, `${l.id} : explication`);
      // en coordination, chaque accord engage les deux mains (au moins une note de part et d'autre du Do central)
      if (st.type === 'chord' && COORDINATION_COURSE.includes(l)) assert.ok(Math.min(...st.notes) < 60 && Math.max(...st.notes) >= 60, `${l.id} : une note par main`);
      if (st.type === 'seq' || st.type === 'note' || st.type === 'chord') for (const p of st.notes || [st.pitch].filter((x) => x != null)) assert.ok(p >= l.range[0] && p <= l.range[1], `${l.id} : ${p} hors plage`);
    }
  }
  const alt = lessonSteps(lesson('co-01'), 1).filter((s) => s.type === 'seq');
  const hand = (p) => (p >= 60 ? 'D' : 'G');
  assert.deepEqual(alt.map((s) => s.notes.map(hand).join('')), ['DDDGGG', 'DDDGGG', 'GGGDDD', 'DGDGDG'], 'alternances annoncées');
  // passages d'entraînement : le doigté annoncé de la gamme de Do (Ré Mi Fa Sol = 2 3 1 2) correspond aux notes
  const en02 = lessonSteps(lesson('en-02'), 1).filter((s) => s.type === 'seq');
  assert.deepEqual(en02[0].notes, [62, 64, 65, 67]);
  assert.deepEqual(en02[2].notes, [60, 62, 64, 65, 67, 69, 71, 72]);
});
