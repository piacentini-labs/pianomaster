// Tests unitaires — Nouveautés de la version 1.1 : périphériques MIDI, plage de notes, vitesse 0–200 %, analyse des
// erreurs, tempo adaptatif, cours, théorie des gammes, nouveaux exercices, MusicXML, partition, enregistrement WAV.
// Lancement : node --test "tests/**/*.test.mjs"

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MidiDevices, SoundRouter, describeMidiMessage } from '../../src/MIDI/Devices/devices.js';
import { computeViewRange, followRange, snapWhite, outOfRange, octaveWindow } from '../../src/Piano/Visualisation/view-range.js';
import { Player } from '../../src/MIDI/Player/player.js';
import { Evaluator } from '../../src/Learning/Evaluation/evaluator.js';
import { songFromBeats } from '../../src/MIDI/Library/midi-writer.js';
import { AdaptiveTempo, nameFadeLevel, nameVisible } from '../../src/AI/adaptive.js';
import { adviceAfterSession } from '../../src/AI/coach.js';
import { COURSE, lessonSteps, lessonScore, checkNote, checkSeq, checkChord, checkRhythm, rhythmOnsets, explainNote } from '../../src/Learning/Course/course.js';
import { spelledScale, keySignature, degreeChords, scaleSheet, allScales, scaleCoverage, MAJOR_KEYS } from '../../src/Piano/Scales/theory.js';
import { generateExercise } from '../../src/Learning/Exercises/generator.js';
import { parseMusicXml, readMusicXml } from '../../src/MIDI/Parser/musicxml.js';
import { spellPitch, noteValue } from '../../src/Piano/Visualisation/score.js';
import { RecordingFile, readWavInfo, uniqueFile } from '../../src/Recording/wav-file.js';
import { pickVideoType } from '../../src/Recording/recorder.js';

// ——— Périphérique MIDI simulé (même interface que Web MIDI) ———
function fakePort(id, name, type = 'input') {
  return { id, name, type, manufacturer: 'Test', version: '1', state: 'connected', connection: 'open', onmidimessage: null, async open() { this.connection = 'open'; }, async close() { this.connection = 'closed'; } };
}
function fakeAccess(inputs = [], outputs = []) {
  const access = { inputs: new Map(inputs.map((p) => [p.id, p])), outputs: new Map(outputs.map((p) => [p.id, p])), onstatechange: null };
  return access;
}
const send = (port, data, t = 1000) => port.onmidimessage?.({ data: Uint8Array.from(data), timeStamp: t });

test('MIDI : notes, vélocité, canal et périphérique d\'origine ; messages d\'horloge ignorés', async () => {
  const kb = fakePort('k1', 'Clavier A');
  const devices = new MidiDevices({ requestMIDIAccess: async () => fakeAccess([kb]), now: () => 1000 });
  await devices.init();
  const events = [];
  devices.on('noteon', (e) => events.push(['on', e.pitch, e.velocity, e.channel, e.deviceId]));
  devices.on('noteoff', (e) => events.push(['off', e.pitch, e.deviceId]));
  send(kb, [0xf8]);
  send(kb, [0x92, 60, 100]);
  send(kb, [0x82, 60, 0]);
  send(kb, [0x90, 64, 0]); // note-on de vélocité nulle = relâchement d'une note non tenue : ignoré
  assert.deepEqual(events, [['on', 60, 100, 3, 'k1'], ['off', 60, 'k1']]);
  assert.equal(devices.log.length, 3, 'l\'horloge n\'encombre pas le journal');
  assert.equal(describeMidiMessage([0xb0, 64, 127]).kind, 'pedal');
  // le journal suit la notation choisie (1.2) : Do central = Do4 en numérotation internationale, Do3 en usage français
  assert.match(describeMidiMessage([0x90, 60, 64]).text, /Do4.*n° 60.*vélocité 64/);
  assert.match(describeMidiMessage([0x90, 60, 64], { octaveStyle: 'fr' }).text, /Do3.*n° 60/);
});

test('MIDI : débranchement à chaud — toutes les notes et la pédale du clavier sont relâchées, notification', async () => {
  const kb = fakePort('k1', 'Clavier A');
  const access = fakeAccess([kb]);
  const devices = new MidiDevices({ requestMIDIAccess: async () => access, now: () => 0 });
  await devices.init();
  const offs = [];
  const notices = [];
  let pedal = null;
  devices.on('noteoff', (e) => offs.push(e.pitch));
  devices.on('pedal', (e) => { pedal = e.down; });
  devices.on('notice', (n) => notices.push(n.kind));
  send(kb, [0x90, 60, 90]);
  send(kb, [0x90, 64, 90]);
  send(kb, [0xb0, 64, 127]);
  assert.equal(pedal, true);
  kb.state = 'disconnected';
  access.onstatechange({ port: kb });
  assert.deepEqual(offs.sort(), [60, 64]);
  assert.equal(pedal, false);
  assert.deepEqual(notices, ['disconnect']);
  kb.state = 'connected';
  access.onstatechange({ port: kb });
  assert.deepEqual(notices, ['disconnect', 'connect']);
  assert.ok(devices.list().listening.some((d) => d.id === 'k1'), 'rebranché : de nouveau écouté');
});

test('MIDI : plusieurs claviers sans confusion, doublons d\'un autre port ignorés, choix et déconnexion d\'un clavier', async () => {
  const a = fakePort('a', 'Clavier A');
  const b = fakePort('b', 'Clavier B');
  let now = 1000;
  const devices = new MidiDevices({ requestMIDIAccess: async () => fakeAccess([a, b]), now: () => now });
  await devices.init();
  const on = [];
  const off = [];
  devices.on('noteon', (e) => on.push(`${e.deviceId}:${e.pitch}`));
  devices.on('noteoff', (e) => off.push(`${e.deviceId}:${e.pitch}`));
  send(a, [0x90, 60, 80], 1000);
  send(b, [0x90, 60, 80], 1003); // même note, même vélocité, 3 ms plus tard sur un autre port : doublon
  send(b, [0x90, 62, 70], 1100);
  assert.deepEqual(on, ['a:60', 'b:62']);
  // même hauteur tenue sur deux claviers : un seul relâchement, quand le dernier relâche
  now = 2000;
  send(b, [0x90, 64, 50], 2000);
  send(a, [0x90, 64, 90], 2100);
  send(a, [0x80, 64, 0], 2200);
  assert.ok(!off.includes('a:64'), 'encore tenue sur B');
  send(b, [0x80, 64, 0], 2300);
  assert.ok(off.includes('b:64'));
  // n'écouter que A
  devices.setInput('a');
  assert.equal(b.onmidimessage, null);
  assert.ok(off.includes('b:62'), 'la note tenue sur B est relâchée quand B n\'est plus écouté');
  // déconnexion logicielle de A
  await devices.disconnectInput('a');
  assert.equal(a.onmidimessage, null);
  assert.ok(off.includes('a:60'));
  await devices.connectInput('a');
  assert.equal(typeof a.onmidimessage, 'function');
});

test('MIDI : accès refusé ou indisponible — message compréhensible, aucune exception', async () => {
  const refused = new MidiDevices({ requestMIDIAccess: async () => { throw new Error('denied'); } });
  await refused.init();
  assert.equal(refused.list().status, 'denied');
  assert.match(refused.list().error, /refusé/);
  const none = new MidiDevices({ requestMIDIAccess: null });
  none.available = false;
  await none.init();
  assert.equal(none.list().available, false);
});

test('Sortie MIDI : aucune note bloquée sur l\'instrument externe (arrêt général)', async () => {
  const out = fakePort('o', 'Synthé', 'output');
  out.sent = [];
  out.send = (m) => out.sent.push(m);
  const devices = new MidiDevices({ requestMIDIAccess: async () => fakeAccess([], [out]) });
  await devices.init();
  devices.setOutput('o');
  const synth = { noteOn() {}, noteOff() {}, setSustain() {}, allOff() {}, sourceGain: (s) => (s === 'user' ? 0.5 : 1), isMuted: () => false };
  const router = new SoundRouter(synth, devices);
  router.mode = 'both';
  router.noteOn(60, 100, null, 'user');
  router.noteOn(67, 100, null, 'music');
  assert.deepEqual(out.sent[0], [0x90, 60, 50], 'volume « mon jeu » appliqué à la vélocité');
  router.allOff();
  assert.ok(out.sent.some((m) => m[0] === 0x80 && m[1] === 60) && out.sent.some((m) => m[0] === 0x80 && m[1] === 67));
  assert.ok(out.sent.some((m) => m[0] === 0xb0 && m[1] === 123));
});

test('Plage de notes : modes, bords sur touches blanches, décalage, recentrage, notes hors plage', () => {
  const song = songFromBeats({ title: 's', bpm: 60, notes: [{ pitch: 60, beat: 0, beats: 1, hand: 'R' }, { pitch: 64, beat: 1, beats: 1, hand: 'R' }, { pitch: 67, beat: 2, beats: 1, hand: 'R' }] });
  for (const n of song.notes) n.hand = 'R';
  assert.deepEqual(computeViewRange({ keyboardRange: '88' }, song), [21, 108]);
  assert.deepEqual(computeViewRange({ keyboardRange: 'midi' }, song), [0, 127]);
  const one = computeViewRange({ keyboardRange: 'oct1' }, song);
  assert.equal(one[1] - one[0], 12);
  assert.ok(one[0] <= 60 && one[1] >= 67);
  const fit = computeViewRange({ keyboardRange: 'fit' }, song);
  assert.ok(fit[0] <= 60 && fit[1] >= 67 && fit[1] - fit[0] <= 12, `ajustée : ${fit}`);
  assert.deepEqual(computeViewRange({ keyboardRange: 'custom', rangeLow: 61, rangeHigh: 70 }, song), [60, 71], 'bords ramenés sur des touches blanches');
  const shifted = computeViewRange({ keyboardRange: 'oct2', rangeShift: -12 }, song);
  const base = computeViewRange({ keyboardRange: 'oct2' }, song);
  assert.equal(shifted[0], base[0] - 12);
  assert.deepEqual(snapWhite(61, 66), [60, 67]);
  assert.deepEqual(octaveWindow(66, 1), [60, 72]);
  assert.deepEqual(octaveWindow(66, 1, 62, 71), [60, 72], 'les notes tiennent dans l\'octave commençant au Do inférieur');
  const moved = followRange([48, 60], [72, 76]);
  assert.ok(moved[0] <= 72 && moved[1] >= 76 && moved[1] - moved[0] === 12, `recentrée : ${moved}`);
  assert.deepEqual(followRange([60, 72], [62, 64]), [60, 72], 'notes visibles : la plage ne bouge pas');
  assert.deepEqual(outOfRange([{ pitch: 40 }, { pitch: 65 }, { pitch: 90 }, { pitch: 91 }], [48, 84]), { below: 1, above: 2 });
});

test('Vitesse 0–200 % : 0 % met en pause, pas de dérive, métronome et notes synchronisés', () => {
  let now = 0;
  const played = [];
  const clicks = [];
  const sound = { noteOn: (p, v, d) => played.push({ p, at: now, d }), noteOff() {}, allOff() {}, setSustain() {} };
  const synth = { ensure() {}, click: () => clicks.push(now) };
  const player = new Player(sound, synth, { now: () => now });
  const song = songFromBeats({ title: 'x', bpm: 120, notes: [0, 1, 2, 3, 4, 5, 6, 7].map((b) => ({ pitch: 60 + b, beat: b, beats: 1, hand: 'R' })) });
  player.load(song);
  player.seek(0);
  player.setSpeed(0);
  let blocked = 0;
  player.on('blocked', () => blocked++);
  assert.equal(player.play(), false);
  assert.equal(blocked, 1);
  player.setSpeed(3);
  assert.equal(player.speed, 2, 'plafonnée à 200 %');
  player.setSpeed(0.5);
  player.metronome = true;
  player.play();
  // 4 s réelles par images irrégulières de 7 à 23 ms
  let k = 0;
  while (now < 4000) { now += 7 + (k++ % 17); player.update(now); }
  assert.ok(Math.abs(player.time - 2) < 0.03, `à 50 %, 4 s réelles = 2 s de morceau (${player.time})`);
  assert.deepEqual(played.slice(0, 4).map((x) => x.p), [60, 61, 62, 63]);
  const gaps = played.slice(1, 4).map((x, i) => x.at - played[i].at);
  for (const g of gaps) assert.ok(Math.abs(g - 1000) <= 25, `une noire à 120 bpm et 50 % = 1 s (${g})`);
  assert.ok(Math.abs(played[0].d - song.notes[0].soundDuration / 0.5) < 1e-6, 'durée sonore étirée par la vitesse');
  const cgaps = clicks.slice(1).map((c, i) => c - clicks[i]);
  for (const g of cgaps) assert.ok(Math.abs(g - 1000) <= 25, `métronome à 50 % (${g})`);
  // pause / reprise : position conservée ; changement de vitesse en cours : aucun saut
  player.pause();
  const t = player.time;
  now += 5000;
  player.update(now);
  assert.equal(player.time, t);
  player.play();
  now += 16; player.update(now);
  player.setSpeed(2);
  const before = player.time;
  for (let i = 0; i < 25; i++) { now += 20; player.update(now); }
  assert.ok(Math.abs(player.time - before - 1) < 0.02, `200 % : 0,5 s réelle = 1 s (${player.time - before})`);
  // image gelée (fenêtre bloquée 2 s) : pas de saut en avant
  const frozen = player.time;
  now += 2000; player.update(now);
  assert.ok(player.time - frozen < 0.1, 'aucun saut après un gel de l\'affichage');
  // position musicale
  player.seek(1.25);
  assert.deepEqual(player.position(), { measure: 1, beat: 3, beats: 4, total: 2 });
  player.seekBy(-5);
  assert.equal(player.time, player.startTime());
});

test('Répétition du morceau et horodatage des notes jouées (timeAt)', () => {
  let now = 0;
  const player = new Player({ noteOn() {}, allOff() {} }, { ensure() {}, click() {} }, { now: () => now });
  const song = songFromBeats({ title: 'x', bpm: 120, notes: [{ pitch: 60, beat: 0, beats: 1, hand: 'R' }] });
  player.load(song);
  player.setRepeat(true);
  let ends = 0;
  player.on('end', (e) => { if (e.repeat) ends++; });
  player.play();
  for (let i = 0; i < 200; i++) { now += 16; player.update(now); }
  assert.ok(ends >= 1 && player.playing, 'le morceau recommence');
  player.seek(0);
  now += 16; player.update(now);
  const tNow = player.time;
  assert.ok(player.timeAt(now - 8) < tNow && player.timeAt(now - 8) >= tNow - 0.01);
});

test('Évaluation : tolérance en temps réel quelle que soit la vitesse, nature des erreurs, mesures non jouées exclues', () => {
  const song = songFromBeats({ title: 'x', bpm: 60, timeSignature: [4, 4], notes: [
    { pitch: 60, beat: 0, beats: 1, hand: 'R' }, { pitch: 64, beat: 0, beats: 1, hand: 'R' }, { pitch: 62, beat: 1, beats: 1, hand: 'R' },
    { pitch: 65, beat: 4, beats: 1, hand: 'R' }, { pitch: 67, beat: 5, beats: 1, hand: 'R' }, { pitch: 69, beat: 8, beats: 1, hand: 'R' },
  ] });
  const ev = new Evaluator(song, { mode: 'play', hands: ['R'], tolerance: { early: 0.15, late: 0.2 }, speed: 0.5 });
  ev.reset(-1);
  // à 50 % : 0,2 s réelle de retard = 0,1 s de morceau : acceptée ; 0,3 s réelle (0,15 s) : refusée
  assert.equal(ev.noteOn(60, 0.09), 'hit');
  assert.equal(ev.noteOn(64, 0.16), 'wrong');
  assert.equal(ev.stats.types.pitch, 0);
  assert.equal(ev.stats.types.extra, 1, 'plus aucune note attendue proche : note en trop');
  assert.equal(ev.noteOn(63, 1.0), 'wrong');
  assert.equal(ev.stats.types.pitch, 1, 'Ré attendu : fausse note');
  ev.update(4.05); // Mi (accord incomplet) et Ré manqués ; mesure 2 commencée
  assert.equal(ev.stats.types.chord, 1);
  assert.equal(ev.noteOn(65, 4.0), 'hit');
  ev.update(20); // mesure 2 : Sol manqué ; mesure 3 : rien joué du tout
  const s = ev.summary();
  assert.deepEqual(s.idle_measures, [3]);
  assert.equal(s.misses, 3, 'la note de la mesure 3, jamais jouée, ne compte pas');
  assert.ok(!(3 in s.errors_by_measure));
  assert.deepEqual(s.played_measures, [1, 2]);
  assert.ok(Math.abs(ev.stats.offsets[0] - 180) < 1, 'écart mesuré en temps réel : 0,09 s de morceau à 50 % = 180 ms');
});

test('Coach : tempo adaptatif configurable et conseils motivés', () => {
  const a = new AdaptiveTempo({ adaptRaiseAfter: 2, adaptLowerAfter: 2, adaptStep: 10, adaptMin: 50, adaptMax: 100, adaptThreshold: 90, adaptFailBelow: 70 });
  assert.equal(a.record({ accuracy: 100, played: 0 }, 0.6).action, null, 'passage non joué : ni réussite ni échec');
  assert.equal(a.record({ accuracy: 95, played: 10 }, 0.6).action, null);
  const up = a.record({ accuracy: 92, played: 10 }, 0.6);
  assert.equal(up.action, 'raise');
  assert.equal(up.speed, 0.7);
  assert.match(up.reason, /2 passages réussis/);
  a.record({ accuracy: 40, played: 10 }, 0.7);
  const down = a.record({ accuracy: 50, played: 10 }, 0.7);
  assert.equal(down.action, 'lower');
  assert.ok(Math.abs(down.speed - 0.6) < 1e-9);
  assert.equal(a.record({ accuracy: 95, played: 5 }, 1).action, null);
  assert.equal(nameFadeLevel(10), 0);
  assert.equal(nameFadeLevel(80), 1);
  const visible = Array.from({ length: 1000 }, (_, id) => nameVisible({ id }, 0.5)).filter(Boolean).length;
  assert.ok(visible > 400 && visible < 600);
  const adv = adviceAfterSession({ mode: 'play', hits: 20, wrong: 3, misses: 12, accuracy: 57, speed: 1, error_types: { missing: 12, pitch: 3 } }, { hard: [4, 5] });
  assert.equal(adv[0].action, 'loop');
  assert.ok(adv.some((x) => x.action === 'slower' && /12 notes/.test(x.reason)));
  assert.equal(adviceAfterSession({ hits: 1, wrong: 0, misses: 0 })[0].id, 'short');
});

test('Cours : 20 leçons complètes, étapes générées et validées, erreurs expliquées', () => {
  assert.equal(COURSE.length, 20);
  assert.equal(new Set(COURSE.map((l) => l.id)).size, 20);
  for (const l of COURSE) {
    for (const seed of [1, 2, 3]) {
      const steps = lessonSteps(l, seed);
      assert.ok(steps.length >= 2, `${l.id} : étapes`);
      for (const st of steps) {
        assert.ok(['note', 'seq', 'chord', 'choice', 'rhythm', 'velocity'].includes(st.type), `${l.id} : type ${st.type}`);
        if (st.type === 'choice') assert.ok(st.choices.includes(st.answer), `${l.id} : réponse parmi les choix`);
      }
    }
    assert.ok(l.objective && l.explain && l.pass > 0);
  }
  assert.notDeepEqual(lessonSteps(COURSE[3], 1).map((s) => s.prompt), lessonSteps(COURSE[3], 2).map((s) => s.prompt), 'recommencer : d\'autres questions');
  assert.equal(checkNote({ pc: 0 }, 72).ok, true);
  const bad = checkNote({ pc: 0 }, 62);
  assert.equal(bad.ok, false);
  assert.match(bad.message, /Ré au lieu de Do.*2 demi-tons plus à gauche.*groupe de deux/);
  assert.match(explainNote(60, 72, { exact: true }), /une octave trop haut/);
  assert.equal(checkNote({ accept: { kind: 'group3' } }, 66).ok, true);
  let st = {};
  for (const p of [60, 62]) st = { ...st, ...checkSeq({ notes: [60, 62, 64] }, st, p) };
  assert.equal(checkSeq({ notes: [60, 62, 64] }, st, 64).done, true);
  assert.equal(checkSeq({ notes: [60, 62, 64] }, st, 65).ok, false);
  assert.equal(checkChord({ notes: [60, 64, 67] }, new Set([60, 64, 67])).ok, true);
  assert.deepEqual(checkChord({ notes: [60, 64, 67] }, new Set([60, 63, 67])).missing, [64]);
  const { onsets } = rhythmOnsets([1, -1, 0.5, 0.5]);
  assert.deepEqual(onsets, [0, 2, 2.5]);
  assert.equal(checkRhythm(onsets, [0.02, 2.05, 2.45]).score, 1);
  assert.ok(checkRhythm(onsets, [0.02, 1.0, 2.05]).score < 0.75);
  assert.equal(lessonScore([{ firstTry: true }, { firstTry: false }, { skipped: true }]), 0.5);
});

test('Gammes : orthographe exacte, armures des 12 tonalités majeures, mineures, accords des degrés', () => {
  assert.deepEqual(spelledScale(3, 1, 'major').map((n) => n.fr), ['Fa♯', 'Sol♯', 'La♯', 'Si', 'Do♯', 'Ré♯', 'Mi♯']);
  assert.deepEqual(spelledScale(5, 0, 'harmonic').map((n) => n.fr), ['La', 'Si', 'Do', 'Ré', 'Mi', 'Fa', 'Sol♯']);
  assert.deepEqual(spelledScale(5, 0, 'melodic').map((n) => n.en), ['A', 'B', 'C', 'D', 'E', 'F♯', 'G♯']);
  const sigs = MAJOR_KEYS.map(([l, a]) => keySignature(l, a).count * (keySignature(l, a).kind === 'bémol' ? -1 : 1));
  assert.deepEqual(sigs, [0, 1, 2, 3, 4, 5, 6, -5, -4, -3, -2, -1]);
  assert.equal(keySignature(6, -1).text, '2 bémols : Si♭, Mi♭');
  assert.deepEqual(degreeChords(0, 0).map((c) => c.roman), ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
  assert.equal(degreeChords(5, 0, 'harmonic')[4].fr, 'Mi majeur', 'V majeur en mineur harmonique');
  const all = allScales();
  assert.equal(all.length, 12 + 36);
  const sheet = scaleSheet(6, -1, 'major');
  assert.deepEqual(sheet.fingering.R, [4, 1, 2, 3, 1, 2, 3, 4]);
  assert.ok(sheet.fingering.source.includes('ABRSM'));
  assert.equal(scaleSheet(0, 1, 'minor').fingering, null, 'Do♯ mineur : aucun doigté inventé');
  const hist = new Array(12).fill(0);
  hist[0] = 3; hist[4] = 2; hist[7] = 2; hist[6] = 1;
  assert.equal(scaleCoverage(hist, 0, 'major'), 7 / 8);
});

test('Nouveaux exercices : lecture à vue, intervalles, coordination — reproductibles et jouables', () => {
  for (const type of ['sight', 'intervals', 'contrary']) {
    const a = generateExercise({ type, key: 7, hands: type === 'contrary' ? 'both' : 'R', level: 2, seed: 5 });
    const b = generateExercise({ type, key: 7, hands: type === 'contrary' ? 'both' : 'R', level: 2, seed: 5 });
    assert.ok(a.notes.length >= 8, type);
    assert.deepEqual(a.notes, b.notes, `${type} : même graine, même exercice`);
    assert.ok(a.notes.every((n) => n.pitch >= 21 && n.pitch <= 108));
  }
  const sight = generateExercise({ type: 'sight', key: 0, hands: 'R', level: 0, seed: 9 });
  const scale = new Set([0, 2, 4, 5, 7, 9, 11]);
  assert.ok(sight.notes.every((n) => scale.has(n.pitch % 12)), 'lecture à vue en Do : notes de la gamme');
  assert.equal(sight.notes[sight.notes.length - 1].pitch % 12, 0, 'finit sur la tonique');
  const contrary = generateExercise({ type: 'contrary', key: 0, hands: 'both' });
  assert.ok(contrary.notes.some((n) => n.hand === 'L') && contrary.notes.some((n) => n.hand === 'R'));
});

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>Essai &amp; test</work-title></work>
  <identification><creator type="composer">Moi</creator></identification>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><key><fifths>1</fifths></key><time><beats>3</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>
      <direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>60</per-minute></metronome></direction-type><sound tempo="60"/></direction>
      <note><pitch><step>F</step><alter>1</alter><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff><notations><technical><fingering>3</fingering></technical></notations></note>
      <note><chord/><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>4</duration><tie type="start"/><voice>1</voice><type>half</type><staff>1</staff></note>
      <backup><duration>6</duration></backup>
      <note><pitch><step>G</step><octave>2</octave></pitch><duration>6</duration><voice>2</voice><type>half</type><dot/><staff>2</staff></note>
    </measure>
    <measure number="2">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><tie type="stop"/><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <note><rest/><duration>4</duration><voice>1</voice><staff>1</staff></note>
    </measure>
  </part>
</score-partwise>`;

test('MusicXML : notes, accords, liaisons, portées → mains, doigtés et orthographe conservés', () => {
  const song = parseMusicXml(XML);
  assert.equal(song.title, 'Essai & test');
  assert.equal(song.composer, 'Moi');
  assert.equal(song.notes.length, 4, 'la note liée n\'est pas doublée');
  const fs4 = song.notes.find((n) => n.pitch === 66);
  assert.equal(fs4.finger, '3');
  assert.deepEqual(fs4.spell, { step: 3, alter: 1, octave: 4 });
  const g4 = song.notes.find((n) => n.pitch === 67);
  assert.ok(Math.abs(g4.time - 1) < 1e-6 && Math.abs(g4.duration - 3) < 1e-6, 'blanche liée à une noire = 3 temps à 60 bpm');
  const bass = song.notes.find((n) => n.pitch === 43);
  assert.equal(bass.staff, 2);
  assert.equal(song.tracks.length, 2);
  assert.match(song.tracks[0].name, /portée 1 \(main droite\)/);
  assert.match(song.tracks[1].name, /portée 2 \(main gauche\)/);
  assert.equal(song.measures.length, 2);
  assert.ok(Math.abs(song.measures[1].time - 3) < 1e-6);
  assert.equal(song.keySignatures[0].sf, 1);
  assert.equal(song.timeSignatures[0].numerator, 3);
  assert.equal(noteValue(bass, song.ppq), 3, 'blanche pointée');
  assert.throws(() => parseMusicXml('<score-timewise/>'), /timewise/);
});

test('MusicXML compressé (.mxl) : archive zip lue sans dépendance', async () => {
  // archive zip « stockée » (sans compression) construite à la main : conteneur + partition
  const enc = new TextEncoder();
  const files = [['META-INF/container.xml', '<container><rootfiles><rootfile full-path="score.xml"/></rootfiles></container>'], ['score.xml', XML]];
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const [name, text] of files) {
    const data = enc.encode(text);
    const nameB = enc.encode(name);
    const local = new Uint8Array(30 + nameB.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true); dv.setUint16(26, nameB.length, true);
    local.set(nameB, 30);
    const c = new Uint8Array(46 + nameB.length);
    const cv = new DataView(c.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nameB.length, true); cv.setUint32(42, offset, true);
    c.set(nameB, 46);
    chunks.push(local, data);
    central.push(c);
    offset += local.length + data.length;
  }
  const cdSize = central.reduce((a, c) => a + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const all = new Uint8Array(offset + cdSize + 22);
  let p = 0;
  for (const c of [...chunks, ...central, end]) { all.set(c, p); p += c.length; }
  const song = await readMusicXml(all);
  assert.equal(song.notes.length, 4);
});

test('Partition : orthographe selon l\'armure, valeurs rythmiques arrondies', () => {
  assert.deepEqual([spellPitch(61, 2).letter, spellPitch(61, 2).alter], [0, 1], 'Do♯ en Ré majeur');
  assert.deepEqual([spellPitch(61, -4).letter, spellPitch(61, -4).alter], [1, -1], 'Ré♭ en La♭ majeur');
  assert.equal(spellPitch(60).index, 4 * 7);
  assert.equal(noteValue({ durationTicks: 470 }, 480), 1);
  assert.equal(noteValue({ durationTicks: 700 }, 480), 1.5);
  assert.equal(noteValue({ type: 'eighth', dots: 1 }, 480), 0.75);
});

test('Enregistrement WAV : en-tête toujours valide, données écrites au fil de l\'eau, fichier vide supprimé', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-rec-'));
  const f = uniqueFile(dir, 'séance : essai', '.wav');
  assert.equal(path.basename(f), 'séance   essai.wav'.replace(/\s+/g, ' '));
  const rec = new RecordingFile(f, { kind: 'wav', sampleRate: 48000, channels: 2 });
  rec.append(new Uint8Array(48000 * 4)); // 1 s
  const mid = readWavInfo(f);
  assert.equal(mid.seconds, 1, 'lisible pendant l\'enregistrement (coupure brutale : rien n\'est perdu)');
  rec.append(new Uint8Array(48000 * 2));
  const r = rec.close();
  assert.equal(r.seconds, 1.5);
  assert.equal(readWavInfo(f).dataBytes, 48000 * 6);
  assert.equal(uniqueFile(dir, 'séance : essai', '.wav').endsWith('(2).wav'), true);
  const empty = new RecordingFile(path.join(dir, 'vide.wav'), { kind: 'wav' });
  assert.equal(empty.close().empty, true);
  assert.equal(fs.existsSync(path.join(dir, 'vide.wav')), false);
  assert.deepEqual(pickVideoType((t) => t.startsWith('video/webm')), { mime: 'video/webm;codecs=vp9,opus', ext: '.webm' });
  assert.equal(pickVideoType(() => false), null);
});
