// PianoMaster 2.2 — Cycle de vie des voix du synthétiseur (sans périphérique audio).
// Le graphe Web Audio est remplacé par une voix factice (méthode build) : on vérifie la libération des ressources
// (oscillateurs arrêtés, gain déconnecté, voix retirée), l'idempotence du relâchement, la pédale et la polyphonie.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Synth } from '../../src/MIDI/Player/synth.js';

const fakeVoice = () => {
  const param = { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, setTargetAtTime() {} };
  const v = {
    gain: { gain: param, disconnected: false, disconnect() { this.disconnected = true; } },
    oscs: [{ stops: 0, stop() { this.stops++; } }],
  };
  return v;
};

const makeSynth = () => {
  const synth = new Synth();
  synth.ctx = { currentTime: 0, state: 'running' };
  synth.buses = { music: {}, user: {} };
  synth.build = () => fakeVoice();
  return synth;
};

test('kill : retire la voix, déconnecte son gain et arrête ses oscillateurs', () => {
  const synth = makeSynth();
  const v = synth.noteOn(60, 90);
  assert.equal(synth.voices.length, 1);
  synth.kill(v);
  assert.equal(synth.voices.length, 0);
  assert.equal(v.gain.disconnected, true);
  assert.equal(v.oscs[0].stops, 1);
});

test('relâchement idempotent : un second release n\'arrête pas à nouveau les oscillateurs', () => {
  const synth = makeSynth();
  const v = synth.noteOn(62, 90);
  synth.release(v);
  synth.release(v);
  assert.equal(v.released, true);
  assert.equal(v.oscs[0].stops, 1);
});

test('note-off : sans pédale, la voix est relâchée ; avec pédale, elle reste tenue jusqu\'au relâchement de la pédale', () => {
  const synth = makeSynth();
  const a = synth.noteOn(64, 90);
  synth.noteOff(64);
  assert.equal(a.released, true);

  synth.setSustain(true);
  const b = synth.noteOn(65, 90);
  synth.noteOff(65);
  assert.ok(!b.released, 'tenue par la pédale');
  assert.equal(b.held, true);
  synth.setSustain(false);
  assert.equal(b.released, true, 'relâchée à la fin de la pédale');
});

test('note avec durée : une note-off manuelle ne laisse aucune voix active', () => {
  const synth = makeSynth();
  const v = synth.noteOn(67, 90, 5);
  assert.equal(v.autoRelease, true);
  synth.release(v);
  assert.equal(v.released, true);
  synth.kill(v);
  assert.equal(synth.voices.includes(v), false);
});

test('polyphonie bornée : au-delà de 72 voix, les plus anciennes sont libérées', () => {
  const synth = makeSynth();
  const first = synth.noteOn(20, 90);
  for (let i = 0; i < 80; i++) synth.noteOn(30 + (i % 50), 90);
  assert.ok(synth.voices.length <= 72, `voix actives : ${synth.voices.length}`);
  assert.equal(synth.voices.includes(first), false);
  assert.equal(first.oscs[0].stops >= 1, true, 'la voix la plus ancienne est arrêtée');
});

test('allOff : toutes les voix sont relâchées et la pédale désactivée', () => {
  const synth = makeSynth();
  synth.setSustain(true);
  const voices = [synth.noteOn(60, 90), synth.noteOn(64, 90), synth.noteOn(67, 90)];
  for (const v of voices) synth.noteOff(v.pitch);
  synth.allOff();
  assert.equal(synth.sustain, false);
  assert.ok(voices.every((v) => v.released));
});
