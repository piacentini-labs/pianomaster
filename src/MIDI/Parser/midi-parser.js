// PianoMaster — Moteur MIDI › Parser
// Lecture des fichiers Standard MIDI File (SMF type 0, 1 et 2, RIFF RMID) sans dépendance.
// Module partagé : utilisé par le processus principal (import, analyse) et par l'interface (lecture).

import { tx } from '../../Core/I18n/i18n.js';

export class MidiParseError extends Error {
  constructor(message) {
    super(message);
    this.name = 'MidiParseError';
  }
}

const SUSTAIN_CC = 64;
const DRUM_CHANNEL = 9;
/** Limites de la grille : un fichier abîmé (chiffrage ou position absurdes) ne doit ni bloquer le logiciel, ni remplir la mémoire. */
const MAX_MEASURES = 20000;
const MAX_BEATS = 200000;
const MAX_DENOMINATOR_POWER = 6; // 64e de ronde : la plus petite unité de mesure en usage

/** Lit un fichier MIDI (ArrayBuffer | Uint8Array | Buffer) et retourne un objet « morceau » exprimé en secondes. */
export function parseMidi(input, options = {}) {
  const bytes = toBytes(input);
  const start = findHeader(bytes);
  const reader = new Reader(bytes, start);

  if (reader.ascii(4) !== 'MThd') throw new MidiParseError(tx('En-tête MIDI absent : ce fichier n\'est pas un fichier MIDI.'));
  const headerLength = reader.u32();
  if (headerLength < 6) throw new MidiParseError(tx('En-tête MIDI invalide.'));
  const format = reader.u16();
  const declaredTracks = reader.u16();
  const division = reader.u16();
  reader.skip(headerLength - 6);

  let ppq = 0;
  let ticksPerSecond = 0;
  if (division & 0x8000) {
    const fps = 256 - (division >> 8);
    ticksPerSecond = fps * (division & 0xff);
    if (!ticksPerSecond) throw new MidiParseError(tx('Division temporelle SMPTE invalide.'));
  } else {
    ppq = division;
    if (!ppq) throw new MidiParseError(tx('Résolution (PPQ) nulle.'));
  }

  const rawTracks = [];
  while (reader.remaining() >= 8) {
    const id = reader.ascii(4);
    let length = reader.u32();
    if (length > reader.remaining()) length = reader.remaining(); // fichier tronqué : on lit ce qui existe
    const end = reader.pos + length;
    if (id === 'MTrk') rawTracks.push(readTrack(bytes, reader.pos, end, rawTracks.length));
    reader.pos = end;
  }
  if (!rawTracks.length) throw new MidiParseError(tx('Aucune piste MIDI trouvée.'));

  return buildSong(rawTracks, { format, declaredTracks, ppq, ticksPerSecond, ...options });
}

/**
 * Inspection brute d'un fichier MIDI (contrôle qualité, sans rien corriger) : en-tête, pistes, marqueurs de fin,
 * appariement des notes (notes jamais relâchées, relâchements orphelins, notes de durée nulle), canaux, tempos,
 * chiffrages et armures, tels qu'ils sont écrits dans le fichier. `parseMidi` reste tolérant pour la lecture.
 */
export function inspectMidi(input) {
  const bytes = toBytes(input);
  const start = findHeader(bytes);
  const reader = new Reader(bytes, start);
  if (reader.ascii(4) !== 'MThd') throw new MidiParseError(tx('En-tête MIDI absent : ce fichier n\'est pas un fichier MIDI.'));
  const headerLength = reader.u32();
  const format = reader.u16();
  const declaredTracks = reader.u16();
  const division = reader.u16();
  reader.skip(headerLength - 6);
  const tracks = [];
  while (reader.remaining() >= 8) {
    const id = reader.ascii(4);
    let length = reader.u32();
    const cut = length > reader.remaining();
    if (cut) length = reader.remaining();
    const end = reader.pos + length;
    if (id === 'MTrk') {
      const t = readTrack(bytes, reader.pos, end, tracks.length);
      const open = new Map();
      let stuck = 0;
      let orphanOffs = 0;
      let zeroLength = 0;
      let notes = 0;
      const channels = new Set();
      for (const e of t.events) {
        const key = e.channel * 128 + e.pitch;
        if (e.kind === 'on') { (open.get(key) || open.set(key, []).get(key)).push(e.tick); channels.add(e.channel); notes++; }
        else if (e.kind === 'off') {
          const s = open.get(key);
          if (s && s.length) { if (e.tick - s.shift() <= 0) zeroLength++; } else orphanOffs++;
        }
      }
      for (const s of open.values()) stuck += s.length;
      tracks.push({ index: t.index, name: t.name, notes, channels: [...channels].sort((a, b) => a - b), stuck, orphanOffs, zeroLength,
        hasEnd: Boolean(t.hasEnd), truncated: Boolean(t.truncated) || cut, tempos: t.tempos.length, timeSignatures: t.timeSignatures, keySignatures: t.keySignatures, endTick: t.endTick });
    }
    reader.pos = end;
  }
  return { format, declaredTracks, division, smpte: Boolean(division & 0x8000), tracks, size: bytes.length };
}

function toBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  throw new MidiParseError(tx('Données MIDI illisibles.'));
}

function findHeader(bytes) {
  for (let i = 0; i + 4 <= Math.min(bytes.length, 4096); i++) {
    if (bytes[i] === 0x4d && bytes[i + 1] === 0x54 && bytes[i + 2] === 0x68 && bytes[i + 3] === 0x64) return i;
  }
  throw new MidiParseError(tx('En-tête MIDI absent : ce fichier n\'est pas un fichier MIDI.'));
}

class Reader {
  constructor(bytes, pos = 0, end = bytes.length) {
    this.bytes = bytes;
    this.pos = pos;
    this.end = end;
  }
  remaining() { return this.end - this.pos; }
  u8() {
    if (this.pos >= this.end) throw new MidiParseError(tx('Fin de piste inattendue.'));
    return this.bytes[this.pos++];
  }
  u16() { return (this.u8() << 8) | this.u8(); }
  u32() { return ((this.u8() << 24) >>> 0) + (this.u8() << 16) + (this.u8() << 8) + this.u8(); }
  ascii(n) {
    let s = '';
    for (let i = 0; i < n; i++) s += String.fromCharCode(this.u8());
    return s;
  }
  text(n) {
    const slice = this.bytes.subarray(this.pos, Math.min(this.pos + n, this.end));
    this.pos += n;
    return decodeText(slice);
  }
  skip(n) { this.pos = Math.min(this.pos + n, this.end); }
  vlq() {
    let value = 0;
    for (let i = 0; i < 4; i++) {
      const b = this.u8();
      value = (value << 7) | (b & 0x7f);
      if (!(b & 0x80)) return value;
    }
    return value;
  }
}

function decodeText(slice) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(slice).replace(/\0/g, '').trim();
  } catch {
    return new TextDecoder('latin1').decode(slice).replace(/\0/g, '').trim();
  }
}

function readTrack(bytes, start, end, index) {
  const r = new Reader(bytes, start, end);
  const track = { index, name: '', instrument: '', texts: [], events: [], tempos: [], timeSignatures: [], keySignatures: [], endTick: 0 };
  let tick = 0;
  let status = 0;
  try {
    while (r.remaining() > 0) {
      tick += r.vlq();
      let b = r.u8();
      if (b === 0xff) {
        const type = r.u8();
        const len = r.vlq();
        const dataStart = r.pos;
        switch (type) {
          case 0x01: case 0x02: case 0x05: case 0x06: track.texts.push(r.text(len)); break;
          case 0x03: track.name = track.name || r.text(len); break;
          case 0x04: track.instrument = track.instrument || r.text(len); break;
          case 0x51:
            if (len >= 3) track.tempos.push({ tick, usPerQuarter: (r.u8() << 16) | (r.u8() << 8) | r.u8() });
            break;
          case 0x58:
            if (len >= 2) {
              const numerator = r.u8();
              const power = r.u8();
              const denominator = 2 ** power;
              if (numerator > 0 && power <= MAX_DENOMINATOR_POWER) track.timeSignatures.push({ tick, numerator, denominator });
            }
            break;
          case 0x59:
            if (len >= 2) {
              let sf = r.u8();
              if (sf > 127) sf -= 256;
              track.keySignatures.push({ tick, sf, minor: r.u8() === 1 });
            }
            break;
          case 0x2f: track.endTick = tick; track.hasEnd = true; break;
          default: break;
        }
        r.pos = Math.min(dataStart + len, end);
        if (type === 0x2f) break;
        continue;
      }
      if (b === 0xf0 || b === 0xf7) {
        r.skip(r.vlq());
        continue;
      }
      if (b & 0x80) {
        status = b;
        b = r.u8();
      } else if (!status) {
        throw new MidiParseError(tx('Statut MIDI implicite sans statut précédent.'));
      }
      const type = status & 0xf0;
      const channel = status & 0x0f;
      const d1 = b & 0x7f;
      if (type === 0xc0 || type === 0xd0) {
        if (type === 0xc0) track.events.push({ tick, kind: 'program', channel, value: d1 });
        continue;
      }
      const d2 = r.u8() & 0x7f;
      if (type === 0x90 && d2 > 0) track.events.push({ tick, kind: 'on', channel, pitch: d1, velocity: d2 });
      else if (type === 0x80 || type === 0x90) track.events.push({ tick, kind: 'off', channel, pitch: d1 });
      else if (type === 0xb0) track.events.push({ tick, kind: 'cc', channel, controller: d1, value: d2 });
    }
  } catch (error) {
    // Piste tronquée ou corrompue : on conserve les événements déjà lus (le logiciel ne doit jamais s'arrêter).
    track.truncated = true;
  }
  track.endTick = Math.max(track.endTick, tick);
  return track;
}

/** Convertisseur ticks → secondes tenant compte de toutes les variations de tempo. */
export function createTimeMap(tempos, ppq, ticksPerSecond) {
  if (ticksPerSecond) {
    return { toSeconds: (t) => t / ticksPerSecond, toTicks: (s) => s * ticksPerSecond, segments: [] };
  }
  const sorted = [...tempos].sort((a, b) => a.tick - b.tick);
  const segments = [{ tick: 0, time: 0, usPerQuarter: 500000 }];
  for (const tempo of sorted) {
    const last = segments[segments.length - 1];
    const time = last.time + ((tempo.tick - last.tick) * last.usPerQuarter) / 1e6 / ppq;
    if (tempo.tick === last.tick) last.usPerQuarter = tempo.usPerQuarter;
    else segments.push({ tick: tempo.tick, time, usPerQuarter: tempo.usPerQuarter });
  }
  const toSeconds = (tick) => {
    let lo = 0;
    let hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segments[mid].tick <= tick) lo = mid; else hi = mid - 1;
    }
    const s = segments[lo];
    return s.time + ((tick - s.tick) * s.usPerQuarter) / 1e6 / ppq;
  };
  const toTicks = (seconds) => {
    let lo = 0;
    let hi = segments.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segments[mid].time <= seconds) lo = mid; else hi = mid - 1;
    }
    const s = segments[lo];
    return s.tick + ((seconds - s.time) * 1e6 * ppq) / s.usPerQuarter;
  };
  return { toSeconds, toTicks, segments };
}

function buildSong(rawTracks, { format, ppq, ticksPerSecond }) {
  const tempos = rawTracks.flatMap((t) => t.tempos);
  const timeMap = createTimeMap(tempos, ppq, ticksPerSecond);
  const sec = timeMap.toSeconds;

  // Pédale de sustain par canal (intervalles en ticks), toutes pistes confondues.
  const pedalIntervals = new Map();
  const pedalEvents = rawTracks
    .flatMap((t) => t.events.filter((e) => e.kind === 'cc' && e.controller === SUSTAIN_CC))
    .sort((a, b) => a.tick - b.tick);
  const pedalDown = new Map();
  for (const e of pedalEvents) {
    const down = e.value >= 64;
    if (down && !pedalDown.has(e.channel)) pedalDown.set(e.channel, e.tick);
    else if (!down && pedalDown.has(e.channel)) {
      if (!pedalIntervals.has(e.channel)) pedalIntervals.set(e.channel, []);
      pedalIntervals.get(e.channel).push([pedalDown.get(e.channel), e.tick]);
      pedalDown.delete(e.channel);
    }
  }
  const lastTick = Math.max(...rawTracks.map((t) => t.endTick), 0);
  for (const [channel, startTick] of pedalDown) {
    if (!pedalIntervals.has(channel)) pedalIntervals.set(channel, []);
    pedalIntervals.get(channel).push([startTick, lastTick]);
  }
  const pedalEnd = (channel, tick) => {
    const list = pedalIntervals.get(channel);
    if (!list) return tick;
    for (const [a, b] of list) if (tick >= a && tick < b) return b;
    return tick;
  };

  const tracks = [];
  const allNotes = [];
  for (const raw of rawTracks) {
    const open = new Map();
    const notes = [];
    const channels = new Set();
    let program = null;
    for (const e of raw.events) {
      if (e.kind === 'program' && program === null) program = e.value;
      if (e.kind === 'on') {
        const key = e.channel * 128 + e.pitch;
        if (!open.has(key)) open.set(key, []);
        open.get(key).push(e);
        channels.add(e.channel);
      } else if (e.kind === 'off') {
        const key = e.channel * 128 + e.pitch;
        const stack = open.get(key);
        if (stack && stack.length) pushNote(notes, stack.shift(), e.tick, raw.index);
      }
    }
    for (const stack of open.values()) for (const on of stack) pushNote(notes, on, Math.max(raw.endTick, on.tick + (ppq || 96) / 4), raw.index);
    for (const n of notes) {
      n.time = sec(n.tick);
      const endTime = sec(n.tick + n.durationTicks);
      n.duration = Math.max(0.03, endTime - n.time);
      n.soundDuration = Math.max(n.duration, sec(pedalEnd(n.channel, n.tick + n.durationTicks)) - n.time);
    }
    notes.sort((a, b) => a.time - b.time || a.pitch - b.pitch);
    const isDrum = channels.size > 0 && [...channels].every((c) => c === DRUM_CHANNEL);
    if (notes.length || raw.name || raw.texts.length) {
      tracks.push({
        index: raw.index,
        name: raw.name || raw.instrument || '',
        instrument: raw.instrument,
        channels: [...channels].sort((a, b) => a - b),
        program,
        isDrum,
        noteCount: notes.length,
        notes,
        texts: raw.texts,
        truncated: Boolean(raw.truncated),
      });
      allNotes.push(...notes);
    }
  }
  allNotes.sort((a, b) => a.time - b.time || a.pitch - b.pitch);
  allNotes.forEach((n, i) => { n.id = i; });

  const timeSignatures = dedupeByTick(rawTracks.flatMap((t) => t.timeSignatures)).map((ts) => ({ ...ts, time: sec(ts.tick) }));
  if (!timeSignatures.length || timeSignatures[0].tick > 0) timeSignatures.unshift({ tick: 0, time: 0, numerator: 4, denominator: 4 });
  const keySignatures = dedupeByTick(rawTracks.flatMap((t) => t.keySignatures)).map((k) => ({ ...k, time: sec(k.tick) }));
  const tempoList = timeMap.segments.length
    ? timeMap.segments.map((s) => ({ tick: s.tick, time: s.time, bpm: 60e6 / s.usPerQuarter }))
    : [{ tick: 0, time: 0, bpm: 120 }];

  const lastNoteEnd = allNotes.reduce((m, n) => Math.max(m, n.time + n.duration), 0);
  const duration = Math.max(lastNoteEnd, 0.5);

  const pedals = [];
  for (const [channel, list] of pedalIntervals) for (const [a, b] of list) pedals.push({ channel, time: sec(a), end: sec(b) });
  pedals.sort((a, b) => a.time - b.time);

  const grid = ppq ? buildGrid(timeSignatures, ppq, sec, timeMap.toTicks(duration)) : buildGridSeconds(duration);

  const metaTexts = rawTracks.flatMap((t) => t.texts).filter(Boolean);
  const title = rawTracks[0]?.name || '';

  return {
    format,
    ppq,
    duration,
    tempos: tempoList,
    timeSignatures,
    keySignatures,
    tracks,
    notes: allNotes,
    pedals,
    measures: grid.measures,
    beats: grid.beats,
    title,
    texts: metaTexts,
    truncated: tracks.some((t) => t.truncated),
  };
}

function pushNote(notes, on, offTick, track) {
  notes.push({
    pitch: on.pitch,
    velocity: on.velocity,
    channel: on.channel,
    track,
    tick: on.tick,
    durationTicks: Math.max(1, offTick - on.tick),
  });
}

function dedupeByTick(list) {
  const map = new Map();
  for (const item of list.sort((a, b) => a.tick - b.tick)) map.set(item.tick, item);
  return [...map.values()];
}

function buildGrid(timeSignatures, ppq, sec, endTick) {
  const measures = [];
  const beats = [];
  let number = 1;
  for (let i = 0; i < timeSignatures.length; i++) {
    const ts = timeSignatures[i];
    const nextTick = i + 1 < timeSignatures.length ? timeSignatures[i + 1].tick : endTick + 1;
    const beatTicks = (ppq * 4) / ts.denominator;
    const barTicks = beatTicks * ts.numerator;
    for (let t = ts.tick; t < nextTick && t <= endTick + barTicks; t += barTicks) {
      if (measures.length >= MAX_MEASURES || beats.length >= MAX_BEATS) return { measures, beats };
      const mNumber = number++;
      measures.push({ number: mNumber, time: sec(t), tick: t, numerator: ts.numerator, denominator: ts.denominator });
      for (let b = 0; b < ts.numerator; b++) beats.push({ time: sec(t + b * beatTicks), downbeat: b === 0, measure: mNumber, beat: b + 1 });
    }
  }
  return { measures, beats };
}

function buildGridSeconds(duration) {
  const measures = [];
  const beats = [];
  for (let t = 0, n = 1; t <= duration + 2 && n <= MAX_MEASURES; t += 2, n++) {
    measures.push({ number: n, time: t, numerator: 4, denominator: 4 });
    for (let b = 0; b < 4; b++) beats.push({ time: t + b * 0.5, downbeat: b === 0, measure: n, beat: b + 1 });
  }
  return { measures, beats };
}

/** Index de la mesure contenant l'instant `time` (recherche dichotomique). */
export function measureIndexAt(measures, time) {
  let lo = 0;
  let hi = measures.length - 1;
  if (hi < 0) return -1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (measures[mid].time <= time + 1e-6) lo = mid; else hi = mid - 1;
  }
  return lo;
}
