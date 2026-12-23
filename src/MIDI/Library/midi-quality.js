// PianoMaster — Contrôle qualité d'un fichier MIDI avant son entrée au catalogue
// Deux niveaux distincts : la validité TECHNIQUE (le fichier se lit, les notes sont appariées, rien n'est bloqué) et
// des FAITS MUSICAUX mesurés (tempo, mesure, tonalité estimée, étendue, mains) à confronter à la source. Un fichier
// techniquement valide peut être musicalement faux : seule la comparaison avec la partition de référence le dit.
// Aucun fichier n'est modifié.

import { tx } from '../../Core/I18n/i18n.js';
import { parseMidi, inspectMidi } from '../Parser/midi-parser.js';
import { analyzeSong, applyHands, defaultTrackRoles } from './analysis.js';

const PIANO_LOW = 21;
const PIANO_HIGH = 108;
const DRUMS = 9;

/**
 * Rapport : { ok, errors[], warnings[], facts }. `errors` empêchent l'intégration (fichier inexploitable ou défectueux) ;
 * `warnings` sont à examiner (limites documentées). `facts` : valeurs mesurées, avec leur origine.
 */
export function midiQualityReport(input) {
  const errors = [];
  const warnings = [];
  let raw;
  let song;
  try {
    raw = inspectMidi(input);
    song = parseMidi(input);
  } catch (e) {
    return { ok: false, errors: [e.message], warnings, facts: null };
  }
  const withNotes = raw.tracks.filter((t) => t.notes > 0);
  if (!withNotes.length) errors.push(tx('Aucune note.'));
  if (raw.tracks.some((t) => t.truncated)) errors.push(tx('Piste tronquée ou corrompue.'));
  const stuck = raw.tracks.reduce((s, t) => s + t.stuck, 0);
  if (stuck) errors.push(tx`${stuck} note(s) jamais relâchée(s).`);
  const zero = raw.tracks.reduce((s, t) => s + t.zeroLength, 0);
  if (zero) errors.push(tx`${zero} note(s) de durée nulle.`);
  const orphans = raw.tracks.reduce((s, t) => s + t.orphanOffs, 0);
  if (orphans) warnings.push(tx`${orphans} relâchement(s) sans note correspondante (ignorés à la lecture).`);
  if (raw.tracks.some((t) => !t.hasEnd)) warnings.push(tx('Marqueur de fin de piste absent sur au moins une piste.'));
  if (raw.declaredTracks !== raw.tracks.length) warnings.push(tx`En-tête : ${raw.declaredTracks} piste(s) annoncée(s), ${raw.tracks.length} trouvée(s).`);
  if (raw.smpte) warnings.push(tx('Division temporelle SMPTE (rare pour une partition).'));
  const tempoEvents = raw.tracks.reduce((s, t) => s + t.tempos, 0);
  if (!tempoEvents) warnings.push(tx('Aucun tempo écrit : 120 noires par minute supposées.'));
  if (withNotes.some((t) => t.channels.includes(DRUMS))) warnings.push(tx('Notes sur le canal 10 (percussions).'));
  const pitches = song.notes.map((n) => n.pitch);
  const low = Math.min(...pitches);
  const high = Math.max(...pitches);
  if (pitches.length && (low < PIANO_LOW || high > PIANO_HIGH)) errors.push(tx`Notes hors du clavier de 88 touches (${low}–${high}).`);

  // répartition des mains : par nom de piste si explicite, sinon par hauteur moyenne des pistes (limite signalée)
  const roles = defaultTrackRoles(song);
  const named = song.tracks.some((t) => /\b(right|droite|rh|left|gauche|lh)\b/i.test(`${t.name} ${t.instrument}`));
  const playable = song.tracks.filter((t) => t.noteCount > 0 && !t.isDrum);
  const handsMethod = playable.length < 2 ? tx('une seule piste : partage automatique au Do central') : named ? tx('noms des pistes') : tx('hauteur moyenne des pistes (portée du haut = main droite)');
  if (playable.length < 2) warnings.push(tx('Mains non séparées dans le fichier : partage automatique au Do central.'));
  applyHands(song, roles);
  const a = analyzeSong(song);
  const facts = {
    format: raw.format, tracks: raw.tracks.length, tracksWithNotes: withNotes.length,
    channels: [...new Set(withNotes.flatMap((t) => t.channels))],
    trackNames: raw.tracks.map((t) => t.name || ''),
    notes: song.notes.length, low, high,
    duration: Math.round(song.duration), // mesuré (tempo du fichier, reprises non déroulées)
    tempo: Math.round(song.tempos[0]?.bpm || 120), tempoChanges: Math.max(0, song.tempos.length - 1), // écrit dans le fichier
    timeSignature: `${song.timeSignatures[0].numerator}/${song.timeSignatures[0].denominator}`, // écrit (ou 4/4 par défaut)
    keySignatureWritten: song.keySignatures[0] ? { sf: song.keySignatures[0].sf, minor: song.keySignatures[0].minor } : null,
    keyEstimated: a.keyName, // estimé (histogramme des hauteurs)
    handsMethod,
    handNotes: { R: song.notes.filter((n) => n.hand === 'R').length, L: song.notes.filter((n) => n.hand === 'L').length },
    maxPolyphony: a.maxPolyphony, pedal: a.usesPedal,
    analyzerLevel: a.level, analyzerDifficulty: a.difficulty, // estimation automatique
  };
  return { ok: errors.length === 0, errors, warnings, facts };
}
