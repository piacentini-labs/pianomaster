// Refonte R7 à R9 : pratique pas à pas, explorateur d'accords, cours guidé en étapes, narrateur.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSequenceTrainer, starsFor } from '../../src/Learning/Exercises/sequence-trainer.js';
import { chordTones, chordLabel, chordVoicing, chordRecipe, inversionCount, EXPLORER_ROOTS, EXPLORER_TYPES } from '../../src/Piano/Chords/explorer.js';
import { lessonSlides, lessonBlocks, plainText, speechText, sentences } from '../../src/Learning/Course/slides.js';
import { ILLUSTRATIONS } from '../../src/Learning/Course/illustrations.js';
import { COURSES, findLesson } from '../../src/Learning/Course/registry.js';
import { mistakesOf } from '../../src/Learning/Course/mistakes.js';

test('pas à pas : une fausse note est comptée sans avancer, le bilan distingue les issues', () => {
  const t = createSequenceTrainer([60, 62, 64]);
  assert.equal(t.press(60).result, 'hit');
  const w = t.press(61);
  assert.equal(w.result, 'wrong');
  assert.deepEqual(w.expected, [62]);
  assert.equal(t.index, 1, 'n\'avance pas');
  assert.equal(t.press(61).needHint, true, 'indice proposé après deux erreurs sur la même étape');
  assert.equal(t.press(62).result, 'hit');
  assert.equal(t.press(64).result, 'done');
  const sum = t.summary();
  assert.deepEqual([sum.errors, sum.hints, sum.outcome, sum.completed, sum.firstTry], [2, 0, 'corrected', true, 2]);
  assert.equal(t.press(65).result, 'ignored');
  t.reset();
  for (const p of [60, 62, 64]) t.press(p);
  assert.equal(t.summary().outcome, 'immediate');
});

test('pas à pas : indice demandé, non terminé, octave libre', () => {
  const t = createSequenceTrainer([60, 62]);
  assert.deepEqual(t.hint(), [60]);
  t.press(60);
  assert.equal(t.summary().outcome, 'failed', 'non terminé');
  t.press(62);
  assert.equal(t.summary().outcome, 'hint');
  const o = createSequenceTrainer([60], { anyOctave: true });
  assert.equal(o.press(72).result, 'done');
  const exact = createSequenceTrainer([60]);
  assert.equal(exact.press(72).result, 'wrong', 'octave exigée par défaut');
});

test('pas à pas : accord tenu ensemble, note étrangère, note la plus grave d\'un renversement', () => {
  const t = createSequenceTrainer([{ pitches: [60, 64, 67] }], { anyOctave: true });
  assert.equal(t.press(60).result, 'partial');
  assert.equal(t.press(62).result, 'wrong');
  assert.equal(t.press(64).result, 'partial');
  assert.equal(t.press(79).result, 'done', 'Sol à une autre octave accepté');
  const inv = createSequenceTrainer([{ pitches: [64, 67, 72], bass: 4 }], { anyOctave: true });
  inv.press(60); inv.press(64);
  const r = inv.press(67);
  assert.equal(r.result, 'wrong');
  assert.equal(r.reason, 'bass', 'Do à la basse au lieu de Mi');
  for (const p of [64, 67, 72]) inv.press(p);
  assert.equal(inv.done, true);
  assert.deepEqual(inv.pending(), []);
});

test('étoiles : jamais zéro pour un essai terminé, trois sans faute', () => {
  assert.equal(starsFor({ completed: true, errors: 0, hints: 0, total: 8 }), 3);
  assert.equal(starsFor({ completed: true, errors: 2, hints: 0, total: 8 }), 2);
  assert.equal(starsFor({ completed: true, errors: 6, hints: 1, total: 8 }), 1);
  assert.equal(starsFor({ completed: false, errors: 0, total: 8 }), 0);
});

test('accords : orthographe exacte (chaque note prend la lettre de son degré)', () => {
  const names = (r, t) => chordTones(r, t).map((x) => x.fr).join('-');
  assert.equal(names(0, 'maj'), 'Do-Mi-Sol');
  assert.equal(names(0, '7'), 'Do-Mi-Sol-Si♭', 'jamais La♯');
  assert.equal(names(0, 'dim'), 'Do-Mi♭-Sol♭');
  assert.equal(names(0, 'aug'), 'Do-Mi-Sol♯');
  assert.equal(names(6, 'maj'), 'Fa♯-La♯-Do♯');
  assert.equal(names(5, 'min'), 'Fa-La♭-Do');
  assert.equal(names(11, 'maj'), 'Si-Ré♯-Fa♯');
  assert.equal(chordLabel(0, 'min').symbol, 'Cm');
  assert.equal(chordLabel(1, 'maj7').symbol, 'D♭maj7');
});

test('accords : renversements = mêmes notes, autre note à la basse ; recette en demi-tons', () => {
  for (let r = 0; r < EXPLORER_ROOTS.length; r++) {
    for (const t of EXPLORER_TYPES) {
      const base = chordVoicing(r, t.id, 0);
      assert.deepEqual(base.map((p) => p - base[0]), t.intervals, `${r} ${t.id}`);
      for (let i = 1; i <= inversionCount(t.id); i++) {
        const v = chordVoicing(r, t.id, i);
        assert.deepEqual(new Set(v.map((p) => p % 12)), new Set(base.map((p) => p % 12)));
        assert.ok(v.every((p, k) => k === 0 || p > v[k - 1]), 'ascendant');
        assert.equal(v[0] % 12, chordTones(r, t.id)[i].pc, 'la basse est la note suivante de l\'accord');
      }
    }
  }
  const rec = chordRecipe(0, 'maj');
  assert.match(rec.steps[1], /4 demi-tons.*Mi.*tierce majeure/);
  assert.match(rec.steps[2], /3 demi-tons.*Sol.*quinte/);
});

test('cours guidé : chaque leçon de tous les parcours donne des étapes complètes et lisibles', () => {
  let count = 0;
  for (const c of Object.values(COURSES)) {
    for (const l of c.list) {
      const slides = lessonSlides(l, { mistakes: mistakesOf(l) });
      const kinds = slides.map((x) => x.kind);
      assert.equal(kinds[0], 'intro', l.id);
      assert.ok(kinds.includes('explain'), `${l.id} : au moins une explication`);
      assert.equal(kinds.filter((k) => k === 'demo').length, (l.demo || []).length, `${l.id} : une étape par démonstration`);
      assert.deepEqual(kinds.slice(-2), ['practice', 'recap'], l.id);
      assert.equal(new Set(slides.map((x) => x.id)).size, slides.length, `${l.id} : identifiants uniques`);
      for (const s of slides) {
        assert.ok(s.speech && !/[<>]/.test(s.speech), `${l.id}/${s.id} : narration sans balise`);
        assert.ok(!/[♯♭≈]/.test(s.speech), `${l.id}/${s.id} : symboles dits en mots`);
      }
      count++;
    }
  }
  assert.ok(count >= 100, `${count} leçons`);
});

test('cours guidé : illustrations écrites alignées sur les paragraphes, touches dans la plage', () => {
  for (const [id, ill] of Object.entries(ILLUSTRATIONS)) {
    const found = findLesson(id);
    assert.ok(found, id);
    const blocks = lessonBlocks(found.lesson.explain);
    assert.ok(ill.explain.length <= blocks.length, `${id} : ${ill.explain.length} illustrations pour ${blocks.length} paragraphes`);
    for (const spec of ill.explain) {
      if (spec === undefined) continue; // paragraphe sans illustration dédiée : clavier de la démonstration
      assert.ok(['keyboard', 'staff'].includes(spec.type), `${id} : type ${spec.type}`);
      assert.ok(spec.caption, `${id} : légende`);
      if (spec.type === 'staff') { assert.ok(spec.notes.length && ['treble', 'bass', 'grand', 'none'].includes(spec.clef), id); continue; }
      const pitches = [...Object.keys(spec.marks || {}), ...Object.keys(spec.texts || {}), ...(spec.names || []), ...(spec.octaveNames || []), ...(spec.bilingual || [])].map(Number);
      assert.ok(pitches.every((p) => p >= spec.low - 1 && p <= spec.high + 1), `${id} : touche hors du clavier dessiné`);
    }
  }
});

test('texte prononcé : tableaux, symboles et phrases', () => {
  assert.equal(plainText('<p>Les <strong>notes</strong> :</p>'), 'Les notes :');
  assert.equal(plainText('<table><tr><td>Do</td><td>C</td></tr></table>'), 'Do, C.');
  assert.equal(speechText('Do♯ – Mi♭ ≈ 3'), 'Do dièse, Mi bémol environ 3');
  assert.deepEqual(sentences('Une phrase. Une autre ! Et 3 temps.'), ['Une phrase.', 'Une autre !', 'Et 3 temps.']);
  const blocks = lessonBlocks('<p>Dans une mesure :</p><table><tr><td>Ronde</td></tr></table><p>Fin.</p>');
  assert.equal(blocks.length, 2, 'l\'annonce « : » est jointe au tableau qui suit');
});

test('narrateur : phrase par phrase, pause, reprise, relecture, absence de voix signalée', async () => {
  const spoken = [];
  const pending = [];
  globalThis.window = {
    speechSynthesis: { getVoices: () => [{ name: 'Test FR', lang: 'fr-FR', voiceURI: 'test-fr', localService: true }], speak: (u) => { spoken.push(u.text); pending.push(u); }, cancel: () => { pending.length = 0; } },
    SpeechSynthesisUtterance: function U(text) { this.text = text; },
  };
  const { createNarrator } = await import('../../src/UI/Components/voice.js');
  const states = [];
  let ended = 0;
  const n = createNarrator(() => ({ learning: { narrator: 'system', voice: '', voiceRate: 1 } }), { onState: (s) => states.push(s.state), onEnd: () => ended++ });
  n.play(['Un.', 'Deux.', 'Trois.']);
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(spoken, ['Un.']);
  pending.shift().onend();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(spoken, ['Un.', 'Deux.']);
  n.pause();
  assert.equal(n.state, 'paused');
  n.resume();
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(spoken, ['Un.', 'Deux.', 'Deux.'], 'reprise au début de la phrase interrompue');
  pending.shift().onend();
  await new Promise((r) => setTimeout(r, 5));
  pending.shift().onend();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(ended, 1);
  assert.equal(n.state, 'idle');
  // aucune voix installée : état « indisponible » et message, aucune lecture
  window.speechSynthesis.getVoices = () => [];
  let error = '';
  const m = createNarrator(() => ({ learning: { narrator: 'system' } }), { onError: (e) => { error = e; } });
  spoken.length = 0;
  m.play(['Bonjour.']);
  await new Promise((r) => setTimeout(r, 1300));
  assert.equal(m.state, 'unavailable');
  assert.match(error, /Aucune voix/);
  assert.deepEqual(spoken, []);
  delete globalThis.window;
});

test('textes oraux : chaque texte vise une étape existante et remplace la lecture de l\'écran', async () => {
  const { ORAL } = await import('../../src/Learning/Course/oral.js');
  for (const [id, o] of Object.entries(ORAL)) {
    const slides = lessonSlides(findLesson(id).lesson);
    for (const [k, text] of Object.entries(o)) {
      const sl = slides.find((x) => x.id === k);
      assert.ok(sl, `${id} : étape ${k}`);
      assert.ok(sl.speech.startsWith(text.slice(0, 20)), `${id}/${k} : texte oral utilisé`);
    }
  }
  assert.ok(Object.keys(ORAL).length >= 20);
});
