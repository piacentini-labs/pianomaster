// PianoMaster — Moteur MIDI › Écriture
// Écrit des fichiers Standard MIDI File type 1 et construit des morceaux à partir de notes exprimées en temps (noires).

import { parseMidi } from '../Parser/midi-parser.js';

const PPQ = 480;
/** Noms de pistes écrits dans les fichiers MIDI : ils identifient la main à la relecture, à ne jamais traduire. */
const HAND_TRACKS = { R: 'Main droite', L: 'Main gauche' };

function vlq(value) {
  const out = [value & 0x7f];
  value >>= 7;
  while (value > 0) {
    out.unshift((value & 0x7f) | 0x80);
    value >>= 7;
  }
  return out;
}

function textBytes(text) {
  return [...new TextEncoder().encode(text)];
}

function chunk(id, data) {
  const len = data.length;
  return [...id].map((c) => c.charCodeAt(0)).concat([(len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff], data);
}

function encodeTrack(events) {
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const data = [];
  let last = 0;
  for (const e of events) {
    data.push(...vlq(Math.max(0, Math.round(e.tick - last))), ...e.bytes);
    last = Math.round(e.tick);
  }
  data.push(0x00, 0xff, 0x2f, 0x00);
  return chunk('MTrk', data);
}

/**
 * Écrit un fichier MIDI.
 * @param {object} song { title, bpm, timeSignature:[n,d], keySignature:{sf,minor}, tracks:[{ name, channel, program, notes:[{ pitch, beat, beats, velocity }] }] }
 * @returns {Uint8Array}
 */
export function writeMidi(song) {
  const ppq = song.ppq || PPQ;
  const bpm = song.bpm || 120;
  const [num, den] = song.timeSignature || [4, 4];
  const us = Math.round(60e6 / bpm);
  const conductor = [
    { tick: 0, order: 0, bytes: [0xff, 0x03, ...vlq(textBytes(song.title || 'PianoMaster').length), ...textBytes(song.title || 'PianoMaster')] },
    { tick: 0, order: 1, bytes: [0xff, 0x51, 0x03, (us >> 16) & 0xff, (us >> 8) & 0xff, us & 0xff] },
    { tick: 0, order: 2, bytes: [0xff, 0x58, 0x04, num, Math.round(Math.log2(den)), 24, 8] },
  ];
  if (song.keySignature) conductor.push({ tick: 0, order: 3, bytes: [0xff, 0x59, 0x02, song.keySignature.sf & 0xff, song.keySignature.minor ? 1 : 0] });
  for (const t of song.tempoChanges || []) {
    const u = Math.round(60e6 / t.bpm);
    conductor.push({ tick: t.beat * ppq, order: 4, bytes: [0xff, 0x51, 0x03, (u >> 16) & 0xff, (u >> 8) & 0xff, u & 0xff] });
  }
  const chunks = [encodeTrack(conductor)];
  for (const track of song.tracks) {
    const ch = (track.channel ?? 0) & 0x0f;
    const name = textBytes(track.name || '');
    const events = [{ tick: 0, order: 0, bytes: [0xff, 0x03, ...vlq(name.length), ...name] }];
    if (track.program != null) events.push({ tick: 0, order: 1, bytes: [0xc0 | ch, track.program & 0x7f] });
    for (const n of track.notes) {
      const start = Math.round(n.beat * ppq);
      const end = Math.max(start + 1, Math.round((n.beat + n.beats) * ppq));
      events.push({ tick: start, order: 3, bytes: [0x90 | ch, n.pitch & 0x7f, Math.max(1, Math.min(127, n.velocity ?? 80))] });
      events.push({ tick: end, order: 2, bytes: [0x80 | ch, n.pitch & 0x7f, 0] });
    }
    for (const p of track.pedals || []) {
      events.push({ tick: Math.round(p.beat * ppq), order: 4, bytes: [0xb0 | ch, 64, 127] });
      events.push({ tick: Math.round((p.beat + p.beats) * ppq), order: 1, bytes: [0xb0 | ch, 64, 0] });
    }
    chunks.push(encodeTrack(events));
  }
  const header = chunk('MThd', [0x00, 0x01, (chunks.length >> 8) & 0xff, chunks.length & 0xff, (ppq >> 8) & 0xff, ppq & 0xff]);
  return new Uint8Array(header.concat(...chunks));
}

/**
 * Construit directement un morceau jouable (même structure que parseMidi) à partir de notes en temps.
 * Les notes peuvent porter `hand` ('R' | 'L') et `finger` (1-5) : ils sont conservés pour l'affichage.
 */
export function songFromBeats(spec) {
  const byHand = { R: [], L: [] };
  for (const n of spec.notes) (n.hand === 'L' ? byHand.L : byHand.R).push(n);
  const tracks = [];
  if (byHand.R.length) tracks.push({ name: HAND_TRACKS.R, channel: 0, program: 0, notes: byHand.R });
  if (byHand.L.length) tracks.push({ name: HAND_TRACKS.L, channel: 1, program: 0, notes: byHand.L });
  const bytes = writeMidi({ ...spec, tracks });
  const song = parseMidi(bytes);
  // Report des doigtés et des mains (le format MIDI standard ne les transporte pas).
  const lookup = new Map();
  for (const n of spec.notes) lookup.set(`${Math.round(n.beat * PPQ)}:${n.pitch}:${n.hand === 'L' ? 'L' : 'R'}`, n);
  for (const n of song.notes) {
    const hand = song.tracks.find((t) => t.index === n.track)?.name === HAND_TRACKS.L ? 'L' : 'R';
    const src = lookup.get(`${n.tick}:${n.pitch}:${hand}`);
    n.hand = hand;
    if (src?.finger) n.finger = src.finger;
  }
  song.title = spec.title || song.title;
  song.bytes = bytes;
  return song;
}
