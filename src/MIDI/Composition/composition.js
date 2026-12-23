// PianoMaster — Composition (fonctions pures, testées)
// Une composition : { title, bpm, timeSignature: [n, d], split, notes: [{ id, pitch, beat, beats, velocity, hand }] }
// (temps en noires). Enregistrement au clavier, quantification, mains, silences, accords, édition, et conversion
// vers / depuis un véritable fichier MIDI (deux pistes : main droite, main gauche ; tempo et chiffrage conservés).

import { tx } from '../../Core/I18n/i18n.js';
import { writeMidi } from '../Library/midi-writer.js';
import { parseMidi } from '../Parser/midi-parser.js';

export const GRIDS = { 0: tx('Aucune (jeu libre)'), 1: tx('Noire'), 0.5: tx('Croche'), 0.25: tx('Double croche') };
export const CHORD_TYPES = { maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus4: [0, 5, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10] };

let seq = 0;
const nid = () => `n${Date.now().toString(36)}${(seq++).toString(36)}`;
const round = (x, g) => (g > 0 ? Math.round(x / g) * g : Math.round(x * 1000) / 1000);

export function emptyComposition(title = tx('Ma composition')) {
  return { title, bpm: 90, timeSignature: [4, 4], split: 60, notes: [] };
}

export const handFor = (pitch, split = 60) => (pitch >= split ? 'R' : 'L');

/**
 * Notes à partir d'événements enregistrés [{ type: 'on'|'off', pitch, velocity, t (ms) }] (t0 = début de l'enregistrement),
 * au tempo donné ; quantification facultative (grille en noires : 0.5 = croche).
 */
export function notesFromEvents(events, { bpm = 90, grid = 0, split = 60, startBeat = 0 } = {}) {
  const msPerBeat = 60000 / bpm;
  const open = new Map();
  const out = [];
  const close = (pitch, t) => {
    const on = open.get(pitch);
    if (!on) return;
    open.delete(pitch);
    let beat = startBeat + on.t / msPerBeat;
    let beats = Math.max(0.05, (t - on.t) / msPerBeat);
    if (grid > 0) { beat = round(beat, grid); beats = Math.max(grid, round(beats, grid)); }
    out.push({ id: nid(), pitch, beat: round(beat, 0), beats: round(beats, 0), velocity: on.velocity, hand: handFor(pitch, split) });
  };
  for (const e of [...events].sort((a, b) => a.t - b.t)) {
    if (e.type === 'on') { if (open.has(e.pitch)) close(e.pitch, e.t); open.set(e.pitch, e); } else close(e.pitch, e.t);
  }
  const last = events.length ? Math.max(...events.map((e) => e.t)) : 0;
  for (const p of [...open.keys()]) close(p, last);
  return sortNotes(out);
}

export function sortNotes(notes) {
  return [...notes].sort((a, b) => a.beat - b.beat || a.pitch - b.pitch);
}

/** Quantifie toutes les notes sur une grille (début et durée). */
export function quantize(notes, grid) {
  if (!(grid > 0)) return notes;
  return sortNotes(notes.map((n) => ({ ...n, beat: round(n.beat, grid), beats: Math.max(grid, round(n.beats, grid)) })));
}

/** Fin de la composition (en temps). */
export function totalBeats(c) {
  return c.notes.reduce((m, n) => Math.max(m, n.beat + n.beats), 0);
}

/** Silence : décale toutes les notes commençant à partir de `beat`. */
export function insertRest(notes, beat, beats) {
  return notes.map((n) => (n.beat >= beat - 1e-9 ? { ...n, beat: n.beat + beats } : n));
}

/** Accord ajouté à une position (fondamentale MIDI, type, durée, main). */
export function insertChord(notes, { beat, root, type = 'maj', beats = 4, hand = null, split = 60, velocity = 80 }) {
  const added = (CHORD_TYPES[type] || CHORD_TYPES.maj).map((i) => ({ id: nid(), pitch: root + i, beat, beats, velocity, hand: hand || handFor(root, split) }));
  return sortNotes([...notes, ...added]);
}

export function addNote(notes, { pitch, beat, beats = 1, velocity = 80, hand = null, split = 60 }) {
  return sortNotes([...notes, { id: nid(), pitch, beat, beats, velocity, hand: hand || handFor(pitch, split) }]);
}

/** Modifie une note (hauteur, début, durée, main) ; les valeurs sont bornées. */
export function updateNote(notes, id, patch) {
  return sortNotes(notes.map((n) => {
    if (n.id !== id) return n;
    const m = { ...n, ...patch };
    m.pitch = Math.max(0, Math.min(127, Math.round(m.pitch)));
    m.beat = Math.max(0, m.beat);
    m.beats = Math.max(0.125, m.beats);
    return m;
  }));
}

export function deleteNote(notes, id) {
  return notes.filter((n) => n.id !== id);
}

/** Nouveau point de partage des mains : les mains sont réattribuées. */
export function resplit(notes, split) {
  return notes.map((n) => ({ ...n, hand: handFor(n.pitch, split) }));
}

/** Fichier MIDI (Uint8Array) : piste « Main droite » et piste « Main gauche », tempo et chiffrage. */
export function compositionToMidi(c) {
  const track = (hand, name, channel) => ({ name, channel, program: 0, notes: c.notes.filter((n) => n.hand === hand).map(({ pitch, beat, beats, velocity }) => ({ pitch, beat, beats, velocity })) });
  return writeMidi({ title: c.title, bpm: c.bpm, timeSignature: c.timeSignature, tracks: [track('R', tx('Main droite'), 0), track('L', tx('Main gauche'), 1)] });
}

/**
 * Composition à partir d'une partition MusicXML déjà lue (MIDI/Parser/musicxml.js) : temps en noires, main droite pour
 * la portée 1 et main gauche pour la portée 2 d'une partie de piano (sinon le point de partage), doigtés conservés.
 * Le fichier d'origine n'est jamais modifié ; les notes restent vérifiables et corrigeables avant l'export MIDI.
 */
export function compositionFromMusicXml(song, { title = tx('Partition importée'), split = 60 } = {}) {
  const twoStaves = song.notes.some((n) => n.staff === 2);
  const notes = song.notes.map((n) => ({
    id: nid(), pitch: n.pitch, beat: round(n.tick / song.ppq, 0), beats: round(Math.max(1, n.durationTicks) / song.ppq, 0), velocity: n.velocity || 80,
    hand: twoStaves ? (n.staff === 2 ? 'L' : 'R') : handFor(n.pitch, split), ...(n.finger ? { finger: Number(n.finger) } : {}),
  }));
  const ts = song.timeSignatures?.[0];
  return { title: song.title || title, bpm: Math.round(song.tempos?.[0]?.bpm || 120), timeSignature: [ts?.numerator || 4, ts?.denominator || 4], split, notes: sortNotes(notes) };
}

/** Composition à partir d'un fichier MIDI (temps en noires ; mains d'après le nom des pistes, sinon le point de partage). */
export const IMPORT_TITLE = tx('Import MIDI');

export function compositionFromMidi(bytes, { title = IMPORT_TITLE, split = 60 } = {}) {
  const song = parseMidi(bytes);
  const handOfTrack = new Map(song.tracks.map((t) => [t.index, /gauche|left|\bl\.?h\b|bass/i.test(t.name || '') ? 'L' : /droite|right|\br\.?h\b|melod/i.test(t.name || '') ? 'R' : null]));
  const notes = song.notes.map((n) => ({
    id: nid(), pitch: n.pitch, beat: round(n.tick / song.ppq, 0), beats: round(Math.max(1, n.durationTicks) / song.ppq, 0), velocity: n.velocity || 80,
    hand: handOfTrack.get(n.track) || handFor(n.pitch, split),
  }));
  const ts = song.timeSignatures?.[0];
  return { title: song.title || title, bpm: Math.round(song.tempos?.[0]?.bpm || 120), timeSignature: [ts?.numerator || 4, ts?.denominator || 4], split, notes: sortNotes(notes) };
}
