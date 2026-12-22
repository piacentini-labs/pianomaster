// Tests d'interprétation MIDI : durées, silences, accords, tempo, format 0, SMPTE, pédale, cas limites.
// Les fichiers sont construits octet par octet : les valeurs attendues sont connues exactement.

import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMidi } from '../../src/MIDI/Parser/midi-parser.js';
import { applyHands, analyzeSong, onsetGroups } from '../../src/MIDI/Library/analysis.js';
import { Evaluator } from '../../src/Learning/Evaluation/evaluator.js';
import { detectChord } from '../../src/Piano/Chords/chords.js';

const vlq = (v) => { const o = [v & 0x7f]; v >>= 7; while (v) { o.unshift((v & 0x7f) | 0x80); v >>= 7; } return o; };
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const tempo = (bpm) => { const us = Math.round(60e6 / bpm); return [0xff, 0x51, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255]; };

/** events : [[tick absolu, [octets]]] ; renvoie un fichier complet. */
function smf({ format = 0, division = 96, tracks }) {
  const chunks = tracks.map((events) => {
    const sorted = [...events].sort((a, b) => a[0] - b[0]);
    const data = [];
    let last = 0;
    for (const [tick, bytes] of sorted) { data.push(...vlq(tick - last), ...bytes); last = tick; }
    data.push(0, 0xff, 0x2f, 0);
    return [0x4d, 0x54, 0x72, 0x6b, ...u32(data.length), ...data];
  });
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, ...u32(6), 0, format, 0, tracks.length, (division >> 8) & 255, division & 255, ...chunks.flat()]);
}
const on = (p, v = 90, ch = 0) => [0x90 | ch, p, v];
const off = (p, ch = 0) => [0x80 | ch, p, 0];
const close = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

test('format 0 : durées, silence, accord et changement de tempo', () => {
  // PPQ 96. Tempo 120 (0,5 s par noire) puis 60 au temps 4 (1 s par noire).
  // Do4 temps 0 (1 noire) · silence temps 1 · accord Do-Mi-Sol temps 2 (2 noires) · Ré4 temps 4 (1 noire, à 60 bpm)
  const bytes = smf({ tracks: [[
    [0, tempo(120)], [0, [0xff, 0x58, 4, 4, 2, 24, 8]],
    [0, on(60)], [96, off(60)],
    [192, on(60)], [192, on(64)], [192, on(67)], [384, off(60)], [384, off(64)], [384, off(67)],
    [384, tempo(60)], [384, on(62)], [480, off(62)],
  ]] });
  const song = parseMidi(bytes);
  const t = song.notes.map((n) => [n.pitch, +n.time.toFixed(6), +n.duration.toFixed(6)]);
  assert.deepEqual(t, [[60, 0, 0.5], [60, 1, 1], [64, 1, 1], [67, 1, 1], [62, 2, 1]]);
  assert.ok(close(song.duration, 3));
  assert.equal(song.format, 0);
  assert.deepEqual(song.tempos.map((x) => Math.round(x.bpm)), [120, 60]);
  // silence : aucune note ne sonne entre 0,5 s et 1 s
  assert.ok(!song.notes.some((n) => n.time < 0.99 && n.time + n.duration > 0.51));
  // mesures : 4/4, la mesure 2 commence au temps 4 = 2 s (après le changement de tempo)
  assert.ok(close(song.measures[1].time, 2));
  // l'accord forme un seul groupe d'attaques et est reconnu
  const groups = onsetGroups(song.notes);
  assert.equal(groups.length, 3);
  assert.equal(detectChord(groups[1].notes.map((n) => n.pitch)).name, 'Do majeur');
  const a = analyzeSong(applyHands(song));
  assert.equal(a.chordCount, 1);
  assert.equal(a.maxPolyphony, 3);
});

test('division SMPTE (25 i/s × 40) : temps en secondes exact', () => {
  const bytes = smf({ division: 0xe728, tracks: [[[500, on(69)], [1500, off(69)]]] });
  const song = parseMidi(bytes);
  assert.ok(close(song.notes[0].time, 0.5));
  assert.ok(close(song.notes[0].duration, 1));
});

test('notes superposées sur la même hauteur, note sans fin, vélocité nulle = relâchement', () => {
  const bytes = smf({ tracks: [[
    [0, on(60)], [48, on(60)], [96, off(60)], [144, off(60)],
    [192, on(62)], [240, [0x90, 62, 0]],
    [288, on(64)],
  ]] });
  const song = parseMidi(bytes);
  const c = song.notes.filter((n) => n.pitch === 60);
  assert.equal(c.length, 2);
  assert.ok(close(c[0].duration, 0.5), 'premier Do fermé par le premier relâchement (ordre d\'arrivée)');
  assert.ok(close(c[1].duration, 0.5));
  assert.ok(close(song.notes.find((n) => n.pitch === 62).duration, 0.25));
  assert.ok(song.notes.find((n) => n.pitch === 64), 'une note jamais relâchée est conservée');
});

test('pédale de sustain : durée écrite conservée, durée sonore prolongée', () => {
  const bytes = smf({ tracks: [[[0, [0xb0, 64, 127]], [0, on(60)], [96, off(60)], [384, [0xb0, 64, 0]]]] });
  const song = parseMidi(bytes);
  assert.ok(close(song.notes[0].duration, 0.5));
  assert.ok(close(song.notes[0].soundDuration, 2));
  assert.equal(song.pedals.length, 1);
});

test('format 1 multi-pistes, piste de batterie ignorée pour l\'élève', () => {
  const bytes = smf({ format: 1, tracks: [
    [[0, tempo(100)]],
    [[0, [0xff, 0x03, 2, 0x52, 0x48]], [0, on(72)], [96, off(72)]],
    [[0, on(48, 80, 1)], [96, off(48, 1)]],
    [[0, on(36, 100, 9)], [24, off(36, 9)]],
  ] });
  const song = parseMidi(bytes);
  applyHands(song);
  assert.equal(song.notes.find((n) => n.pitch === 72).hand, 'R');
  assert.equal(song.notes.find((n) => n.pitch === 48).hand, 'L');
  assert.equal(song.notes.find((n) => n.pitch === 36).hand, 'M');
  assert.ok(close(song.notes.find((n) => n.pitch === 72).duration, 0.6), '96 ticks à 100 bpm = 0,6 s');
  assert.ok(close(song.notes.find((n) => n.pitch === 36).duration, 0.15));
});

test('mode attente sur un accord : les trois notes sont exigées, dans n\'importe quel ordre', () => {
  const bytes = smf({ tracks: [[[0, on(60)], [0, on(64)], [0, on(67)], [96, off(60)], [96, off(64)], [96, off(67)]]] });
  const song = applyHands(parseMidi(bytes));
  const ev = new Evaluator(song, { mode: 'wait', hands: ['R', 'L'] });
  ev.reset(0);
  ev.noteOn(67, 0);
  ev.noteOn(60, 0);
  assert.equal(ev.gate(0, 0.1), 0, 'accord incomplet');
  ev.noteOn(64, 0);
  assert.equal(ev.gate(0, 0.1), null);
  assert.equal(ev.summary().hits, 3);
});
