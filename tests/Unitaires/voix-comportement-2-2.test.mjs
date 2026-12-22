// Voix du professeur : son coupé respecté ; Piper en échec → message, puis repli sur la voix du système.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const wait = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const spoken = [];
globalThis.window = {
  speechSynthesis: { getVoices: () => [{ name: 'Système FR', lang: 'fr-FR', voiceURI: 'sys', localService: true }], speak: (u) => { spoken.push(`system:${u.text}`); }, cancel() {} },
  SpeechSynthesisUtterance: function U(t) { this.text = t; },
  pm: { call: async (ch) => { if (ch === 'voice:piperStatus') return { available: true, voice: 'fr_FR-essai' }; if (ch === 'voice:piperSpeak') throw new Error('Piper a échoué (code 3)'); return null; } },
};
globalThis.AudioContext = class { decodeAudioData() { return Promise.resolve({}); } };
globalThis.atob = (s) => Buffer.from(s, 'base64').toString('binary');
const { createNarrator } = await import('../../src/UI/Components/voice.js');

test('son coupé : la voix ne parle pas et le dit', async () => {
  const errors = [];
  const n = createNarrator(() => ({ audio: { muted: true }, learning: { narrator: 'system' } }), { onError: (e) => errors.push(e) });
  n.play(['Bonjour.']);
  await wait();
  assert.equal(n.state, 'idle');
  assert.match(errors[0], /son est coupé/);
  assert.deepEqual(spoken, []);
});

test('Piper en échec : erreur signalée, la lecture suivante utilise la voix du système', async () => {
  const errors = [];
  const settings = { audio: { muted: false }, learning: { narrator: 'piper', voiceRate: 1 } };
  const n = createNarrator(() => settings, { onError: (e) => errors.push(e) });
  n.play(['Première phrase.']);
  await wait(30);
  assert.match(errors.join(' '), /code 3.*voix du système/);
  n.play(['Deuxième phrase.']);
  await wait(30);
  assert.deepEqual(spoken, ['system:Deuxième phrase.']);
  assert.match(errors.join(' '), /non installée|indisponible|code 3/);
});
