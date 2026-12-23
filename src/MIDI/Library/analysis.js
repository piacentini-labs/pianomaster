// PianoMaster — Analyse MIDI
// Analyse automatique (recalculable) : tonalité, tempo, accords, étendue, polyphonie, difficulté,
// répartition des mains, empreinte musicale et classement automatique.

import { tx } from '../../Core/I18n/i18n.js';
import { estimateKey, keyName, storedKeyName } from '../../Piano/Scales/scales.js';
import { isBlack } from '../../Piano/Notes/notes.js';
import { UNSORTED } from './sorting.js';

export const LEVELS = [
  { level: 0, label: tx('Découverte') },
  { level: 1, label: tx('Débutant') },
  { level: 2, label: tx('Facile') },
  { level: 3, label: tx('Intermédiaire') },
  { level: 4, label: tx('Avancé') },
  { level: 5, label: tx('Virtuose') },
];

export function levelLabel(level) {
  return LEVELS[Math.max(0, Math.min(5, Math.round(level ?? 0)))].label;
}

const CHORD_WINDOW = 0.035;

/** Regroupe les notes dont les attaques sont quasi simultanées. */
export function onsetGroups(notes, window = CHORD_WINDOW) {
  const groups = [];
  let current = null;
  for (const n of notes) {
    if (current && n.time - current.time <= window) current.notes.push(n);
    else {
      current = { time: n.time, notes: [n] };
      groups.push(current);
    }
  }
  return groups;
}

/** Interpolation linéaire par morceaux (abscisses croissantes). */
export function interpolate(value, points) {
  if (value <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    const [x0, y0] = points[i - 1];
    if (value <= x1) return y0 + ((value - x0) / (x1 - x0)) * (y1 - y0);
  }
  return points[points.length - 1][1];
}

/** Rôle par défaut de chaque piste : 'R' main droite, 'L' main gauche, 'A' accompagnement, 'S' partage automatique, 'M' muet. */
export function defaultTrackRoles(song) {
  const roles = {};
  const playable = song.tracks.filter((t) => t.noteCount > 0 && !t.isDrum);
  for (const t of song.tracks) if (t.isDrum) roles[t.index] = 'M';
  if (!playable.length) return roles;
  if (playable.length === 1) {
    roles[playable[0].index] = 'S';
    return roles;
  }
  const byName = (re) => playable.find((t) => re.test(`${t.name} ${t.instrument}`));
  const right = byName(/\b(right|droite|rh|r\.h\.?|treble|m\.?d\.?|melod)/i);
  const left = byName(/\b(left|gauche|lh|l\.h\.?|bass|basse|m\.?g\.?)/i);
  const avg = (t) => t.notes.reduce((s, n) => s + n.pitch, 0) / t.notes.length;
  const sorted = [...playable].sort((a, b) => avg(b) - avg(a));
  const r = right && right !== left ? right : sorted[0];
  const l = left && left !== r ? left : sorted.find((t) => t !== r);
  for (const t of playable) roles[t.index] = t === r ? 'R' : t === l ? 'L' : 'A';
  return roles;
}

/** Affecte une main à chaque note selon les rôles des pistes (et le point de partage pour une piste unique). */
export function applyHands(song, roles = defaultTrackRoles(song), splitPoint = 60) {
  for (const n of song.notes) {
    const role = roles[n.track] ?? 'A';
    if (role === 'S') n.hand = n.pitch >= splitPoint ? 'R' : 'L';
    else if (role === 'R' || role === 'L') n.hand = role;
    else n.hand = role === 'M' ? 'M' : 'A';
  }
  return song;
}

/** Empreinte musicale : identique pour deux fichiers contenant la même musique (indépendante du nom et de l'encodage). */
export function musicalFingerprint(song) {
  const first = song.notes.filter((n) => n.hand !== 'M').slice(0, 256);
  if (!first.length) return '';
  const t0 = first[0].time;
  const seq = first.map((n) => `${n.pitch}@${Math.round((n.time - t0) * 20)}`).join(',');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < seq.length; i++) {
    const c = seq.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 + c, 2246822519) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}-${first.length}`;
}

/** Analyse complète d'un morceau (toujours recalculable à partir du fichier). */
export function analyzeSong(song) {
  const notes = song.notes.filter((n) => !song.tracks.find((t) => t.index === n.track)?.isDrum);
  const tracksWithNotes = song.tracks.filter((t) => t.noteCount > 0);
  const result = {
    duration: song.duration,
    tempo: Math.round(song.tempos[0]?.bpm ?? 120),
    tempoMin: Math.round(Math.min(...song.tempos.map((t) => t.bpm))),
    tempoMax: Math.round(Math.max(...song.tempos.map((t) => t.bpm))),
    timeSignature: `${song.timeSignatures[0].numerator}/${song.timeSignatures[0].denominator}`,
    trackCount: tracksWithNotes.length,
    noteCount: notes.length,
    channels: [...new Set(notes.map((n) => n.channel + 1))].sort((a, b) => a - b),
    measureCount: song.measures.filter((m) => m.time < song.duration).length,
    usesPedal: song.pedals.length > 0,
    keyName: null,
    keySignature: null,
    chordCount: 0,
    maxPolyphony: 0,
    rangeLow: null,
    rangeHigh: null,
    difficulty: 0,
    level: 0,
    features: {},
  };
  if (!notes.length) return result;

  const histogram = new Array(12).fill(0);
  let low = 127;
  let high = 0;
  let black = 0;
  for (const n of notes) {
    histogram[n.pitch % 12] += Math.min(n.duration, 2);
    low = Math.min(low, n.pitch);
    high = Math.max(high, n.pitch);
    if (isBlack(n.pitch)) black++;
  }
  const ks = song.keySignatures[0];
  const est = estimateKey(histogram, ks || null);
  result.keyName = est ? storedKeyName(est.pc, est.minor) : null;
  result.keyConfidence = est ? Math.round(est.confidence * 100) / 100 : 0;
  result.keyPc = est?.pc ?? null;
  result.keyMinor = est?.minor ?? null;
  // notes réellement utilisées (durée cumulée par classe de hauteur) : distinct de la tonalité estimée
  result.histogram = histogram.map((v) => Math.round(v * 100) / 100);
  if (ks) result.keySignature = ks.sf === 0 ? 'aucune altération' : `${Math.abs(ks.sf)} ${ks.sf > 0 ? 'dièse' : 'bémol'}${Math.abs(ks.sf) > 1 ? 's' : ''}`;
  result.rangeLow = low;
  result.rangeHigh = high;

  const groups = onsetGroups(notes);
  result.chordCount = groups.filter((g) => new Set(g.notes.map((n) => n.pitch % 12)).size >= 3).length;

  // Polyphonie maximale (notes réellement simultanées)
  const edges = [];
  for (const n of notes) edges.push([n.time, 1], [n.time + n.duration - 1e-4, -1]);
  edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let cur = 0;
  for (const [, d] of edges) {
    cur += d;
    result.maxPolyphony = Math.max(result.maxPolyphony, cur);
  }

  const start = notes[0].time;
  const end = notes.reduce((m, n) => Math.max(m, n.time + n.duration), 0);
  const active = Math.max(1, end - start);
  const nps = notes.length / active;
  let peak = 0;
  for (let i = 0, j = 0; i < notes.length; i++) {
    while (notes[i].time - notes[j].time > 2) j++;
    peak = Math.max(peak, (i - j + 1) / 2);
  }
  const avgChord = notes.length / groups.length;
  const span = high - low;
  // sauts mélodiques moyens par piste
  let leapSum = 0;
  let leapCount = 0;
  for (const t of tracksWithNotes) {
    const g = onsetGroups(t.notes);
    for (let i = 1; i < g.length; i++) {
      const a = Math.max(...g[i - 1].notes.map((n) => n.pitch));
      const b = Math.max(...g[i].notes.map((n) => n.pitch));
      leapSum += Math.abs(b - a);
      leapCount++;
    }
  }
  const avgLeap = leapCount ? leapSum / leapCount : 0;
  const blackRatio = black / notes.length;
  const hands = applyHands({ ...song, notes: notes.map((n) => ({ ...n })) }).notes;
  const twoHands = hands.some((n) => n.hand === 'L') && hands.some((n) => n.hand === 'R');

  const f = {
    notesPerSecond: Math.round(nps * 100) / 100,
    peakNotesPerSecond: Math.round(peak * 100) / 100,
    averageChordSize: Math.round(avgChord * 100) / 100,
    range: span,
    averageLeap: Math.round(avgLeap * 10) / 10,
    blackKeyRatio: Math.round(blackRatio * 100) / 100,
    twoHands,
  };
  const s = {
    density: interpolate(nps, [[0.3, 0], [1, 1], [2.5, 2], [4.5, 3], [7, 4], [10, 5]]),
    peak: interpolate(peak, [[1, 0], [3, 1], [5, 2], [8, 3], [12, 4], [16, 5]]),
    poly: interpolate(avgChord, [[1, 0], [1.3, 1], [1.7, 2], [2.2, 3], [2.8, 4], [3.5, 5]]),
    range: interpolate(span, [[8, 0], [15, 1], [24, 2], [36, 3], [48, 4], [60, 5]]),
    leaps: interpolate(avgLeap, [[2, 0], [3, 1], [5, 2], [7, 3], [9, 4], [12, 5]]),
    black: interpolate(blackRatio, [[0, 0], [0.1, 1], [0.2, 2], [0.3, 3], [0.4, 4], [0.5, 5]]),
  };
  const raw = 0.28 * s.density + 0.22 * s.peak + 0.15 * s.poly + 0.12 * s.range + 0.1 * s.leaps + 0.08 * s.black + (twoHands ? 0.25 : 0);
  // étalonnage sur les morceaux de référence (comptines ≈ 1, Lettre à Élise / Prélude BWV 846 ≈ 3)
  const difficulty = Math.max(0, Math.min(5, (raw - 0.5) * 1.5));
  result.difficulty = Math.round(difficulty * 100) / 100;
  result.level = Math.max(0, Math.min(5, Math.round(difficulty)));
  result.features = { ...f, subscores: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.round(v * 100) / 100])) };
  return result;
}

// ——— Classement et renommage automatiques ———

const COMPOSERS = [
  ['Beethoven', /beethoven/i], ['Mozart', /mozart/i], ['Bach', /\bbach\b|bwv/i], ['Chopin', /chopin/i], ['Debussy', /debussy/i],
  ['Satie', /satie|gymnop|gnossien/i], ['Liszt', /liszt/i], ['Schubert', /schubert/i], ['Schumann', /schumann/i],
  ['Tchaïkovski', /tcha[iï]kovs|tchaikovsky|tschaikowsky/i], ['Vivaldi', /vivaldi/i], ['Haydn', /haydn/i], ['Brahms', /brahms/i],
  ['Grieg', /grieg/i], ['Rachmaninov', /rachmanin/i], ['Ravel', /ravel/i], ['Haendel', /handel|haendel|händel/i],
  ['Mendelssohn', /mendelssohn/i], ['Pachelbel', /pachelbel/i], ['Scott Joplin', /joplin/i], ['Ludovico Einaudi', /einaudi/i],
  ['Yiruma', /yiruma/i], ['Joe Hisaishi', /hisaishi/i], ['Yann Tiersen', /tiersen|amelie|amélie/i], ['Hans Zimmer', /zimmer/i],
  ['John Williams', /john ?williams/i], ['Clementi', /clementi/i], ['Czerny', /czerny/i], ['Burgmüller', /burgm[uü]ller/i],
  ['Hanon', /hanon/i], ['Bartók', /bart[oó]k/i], ['Fauré', /faur[eé]/i], ['Gershwin', /gershwin/i], ['Dvořák', /dvo[rř][aá]k/i],
];
const FILM = new Set(['Joe Hisaishi', 'Yann Tiersen', 'Hans Zimmer', 'John Williams']);
const MODERN = new Set(['Ludovico Einaudi', 'Yiruma']);
const PEDAGOGY = new Set(['Czerny', 'Hanon', 'Burgmüller', 'Clementi']);

const GENRES = [
  ['Noël', /no[eë]l|christmas|xmas|jingle|douce nuit|silent night/i], ['Disney', /disney|frozen|reine des neiges|lion king|roi lion/i],
  ['Jeux vidéo', /zelda|mario|pokemon|pokémon|final fantasy|undertale|minecraft|tetris|game|jeu/i],
  ['Musique de film', /film|movie|soundtrack|\bost\b|theme from|thème/i], ['Jazz', /jazz|swing|bossa|ragtime/i],
  ['Blues', /blues/i], ['Rock', /\brock\b|metal/i], ['Pop', /\bpop\b/i], ['Exercices', /exercice|exercise|etude|étude|hanon|czerny|scale|gamme/i],
  ['Classique', /sonat|nocturne|prelude|prélude|fugue|valse|waltz|menuet|minuet|concerto|symphon|mazurka|polonaise|invention|bwv|op\.|opus|k\.\s?\d/i],
];

/** Genres enregistrés dans la base (en français ; traduits à l'affichage). */
export const GENRE_NAMES = [...GENRES.map(([g]) => g), 'Néo-classique', 'Ragtime', UNSORTED];

export function titleFromFileName(fileName) {
  let base = fileName.replace(/\.(mid|midi|kar|rmi)$/i, '');
  base = base.replace(/[_]+/g, ' ').replace(/([a-zà-ÿ])([A-Z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2').replace(/\s+/g, ' ').trim();
  if (base === base.toLowerCase() || base === base.toUpperCase()) base = base.toLowerCase().replace(/(^|\s|-)(\S)/g, (m, a, b) => a + b.toUpperCase());
  return base;
}

export function guessComposer(...texts) {
  const text = texts.filter(Boolean).join(' ');
  for (const [name, re] of COMPOSERS) if (re.test(text)) return name;
  return '';
}

export function guessGenre(composer, ...texts) {
  const text = texts.filter(Boolean).join(' ');
  for (const [genre, re] of GENRES) if (re.test(text)) return genre;
  if (FILM.has(composer)) return 'Musique de film';
  if (MODERN.has(composer)) return 'Néo-classique';
  if (PEDAGOGY.has(composer)) return 'Exercices';
  if (composer === 'Scott Joplin') return 'Ragtime';
  if (composer) return 'Classique';
  return UNSORTED;
}

/** Métadonnées proposées automatiquement (toujours modifiables par l'utilisateur). */
export function suggestMetadata(fileName, song) {
  const fromFile = titleFromFileName(fileName);
  const metaTitle = song?.title && song.title.length > 2 && !/^(track|piste|untitled|sans titre|piano)\s*\d*$/i.test(song.title) ? song.title : '';
  const composer = guessComposer(fileName, metaTitle, ...(song?.texts || []));
  let title = fromFile;
  const parts = fromFile.split(/\s+-\s+/);
  if (parts.length === 2 && composer && new RegExp(composer.split(' ').pop(), 'i').test(parts[0])) title = parts[1];
  else if (parts.length === 2 && composer && new RegExp(composer.split(' ').pop(), 'i').test(parts[1])) title = parts[0];
  const genre = guessGenre(composer, fileName, metaTitle, ...(song?.texts || []).slice(0, 5));
  return { title, composer, genre };
}

/** Nom de fichier « intelligent » : « Compositeur - Titre.mid ». */
export function smartFileName(meta, ext = '.mid') {
  const clean = (s) => String(s || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  const t = clean(meta.title) || tx('Sans titre');
  const c = clean(meta.composer);
  return `${c ? `${c} - ` : ''}${t}${ext}`;
}

export { keyName };
