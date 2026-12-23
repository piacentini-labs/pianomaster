// PianoMaster — Lecture des partitions MusicXML (.musicxml, .xml, .mxl compressé)
// Produit la même structure qu'un fichier MIDI lu par midi-parser.js (notes, mesures, temps, tempos), enrichie de ce
// que seule une partition contient : orthographe des notes (Fa♯ / Sol♭), portée, figure de note, points, et DOIGTÉS
// écrits dans le fichier (jamais inventés). Chaque portée devient une piste : « main droite » (portée 1) et
// « main gauche » (portée 2) pour une partie de piano.
// Limites assumées : notes d'ornement ignorées, reprises (barres de reprise, da capo) non développées, partition
// « timewise » non prise en charge.

import { tx } from '../../Core/I18n/i18n.js';
import { parseXml, kids, kid, txt } from './xml.js';

const STEP_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const PPQ = 480;

export class MusicXmlError extends Error {}

/** Taille maximale d'une partition décompressée : au-delà, l'archive est anormale (une très grande partition pèse quelques Mo). */
export const MAX_SCORE_BYTES = 64 * 1024 * 1024;

const damaged = () => new MusicXmlError(tx('Archive .mxl illisible (zip endommagé).'));

/** Décompresse en s'arrêtant à `max` octets : une petite archive piégée peut sinon remplir la mémoire. */
async function inflate(data, max) {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const dec = new TextDecoder();
  let text = '';
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + dec.decode();
    total += value.byteLength;
    if (total > max) { reader.cancel().catch(() => {}); throw new MusicXmlError(tx('Partition trop volumineuse.')); }
    text += dec.decode(value, { stream: true });
  }
}

/** Extrait le fichier principal d'une archive .mxl (zip) — DecompressionStream est disponible dans Electron et Node. */
export async function unzipMusicXml(bytes, max = MAX_SCORE_BYTES) {
  try {
    return await extractScore(bytes, max);
  } catch (error) {
    // décalages hors du fichier, données compressées abîmées : un message clair plutôt que l'erreur interne
    throw error instanceof MusicXmlError ? error : damaged();
  }
}

async function extractScore(bytes, max) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  // fin du répertoire central
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw damaged();
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const entries = [];
  const dec = new TextDecoder();
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true);
    const xlen = dv.getUint16(p + 30, true);
    const clen = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    entries.push({ name: dec.decode(u8.subarray(p + 46, p + 46 + nlen)), method, csize, off });
    p += 46 + nlen + xlen + clen;
  }
  const read = async (e) => {
    const lnlen = dv.getUint16(e.off + 26, true);
    const lxlen = dv.getUint16(e.off + 28, true);
    const data = u8.subarray(e.off + 30 + lnlen + lxlen, e.off + 30 + lnlen + lxlen + e.csize);
    if (e.method === 0) return dec.decode(data);
    if (e.method !== 8) throw new MusicXmlError(tx('Méthode de compression non prise en charge.'));
    return inflate(data, max);
  };
  const container = entries.find((e) => e.name === 'META-INF/container.xml');
  let main = null;
  if (container) {
    const root = /full-path="([^"]+)"/.exec(await read(container))?.[1];
    main = entries.find((e) => e.name === root);
  }
  main = main || entries.find((e) => /\.(musicxml|xml)$/i.test(e.name) && !e.name.startsWith('META-INF'));
  if (!main) throw new MusicXmlError(tx('Aucune partition trouvée dans l\'archive .mxl.'));
  return read(main);
}

/** Lit un fichier MusicXML (texte ou octets ; .mxl détecté automatiquement). */
export async function readMusicXml(bytesOrText) {
  if (typeof bytesOrText === 'string') return parseMusicXml(bytesOrText);
  const u8 = new Uint8Array(bytesOrText);
  if (u8[0] === 0x50 && u8[1] === 0x4b) return parseMusicXml(await unzipMusicXml(u8));
  return parseMusicXml(new TextDecoder().decode(u8));
}

export function parseMusicXml(text) {
  const doc = parseXml(text);
  const score = kid(doc, 'score-partwise');
  if (!score) throw new MusicXmlError(kid(doc, 'score-timewise') ? tx('Partition « timewise » non prise en charge : réexportez-la en MusicXML standard (partwise).') : tx('Ce fichier n\'est pas une partition MusicXML.'));
  const title = txt(kid(score, 'work'), 'work-title') || txt(score, 'movement-title') || '';
  const composer = kids(kid(score, 'identification'), 'creator').find((c) => c.attrs.type === 'composer')?.text?.trim() || '';
  const partNames = {};
  for (const sp of kids(kid(score, 'part-list'), 'score-part')) partNames[sp.attrs.id] = txt(sp, 'part-name');

  const notesByTrack = new Map();
  // limites de la lecture, signalées à l'utilisateur (rien n'est inventé ni corrigé en silence)
  const issues = { grace: 0, unpitched: 0, repeats: 0, endings: 0, voices: new Set() };
  const tempoEvents = [];
  const timeSigs = [];
  const keySigs = [];
  let measureStarts = null; // positions (en noires) des mesures, prises dans la première partie
  const parts = kids(score, 'part');
  if (!parts.length) throw new MusicXmlError(tx('La partition ne contient aucune partie.'));

  parts.forEach((part, pi) => {
    let divisions = 1;
    let mStart = 0;
    const starts = [];
    let fifths = 0;
    let beats = 4;
    let beatType = 4;
    const openTies = new Map();
    const staffCount = { value: 1 };
    for (const measure of kids(part, 'measure')) {
      let pos = 0;
      let maxPos = 0;
      let lastStart = 0;
      starts.push({ start: mStart, number: measure.attrs.number, implicit: measure.attrs.implicit === 'yes' });
      for (const el of measure.children) {
        if (el.name === 'attributes') {
          const d = Number(txt(el, 'divisions'));
          if (d > 0) divisions = d;
          const key = kid(el, 'key');
          if (key && kid(key, 'fifths')) {
            fifths = Number(txt(key, 'fifths')) || 0;
            if (pi === 0) keySigs.push({ q: mStart + pos / divisions, sf: fifths, minor: txt(key, 'mode') === 'minor' });
          }
          const time = kid(el, 'time');
          if (time && kid(time, 'beats')) {
            beats = Number(txt(time, 'beats')) || 4;
            beatType = Number(txt(time, 'beat-type')) || 4;
            if (pi === 0) timeSigs.push({ q: mStart + pos / divisions, numerator: beats, denominator: beatType });
          }
          const st = Number(txt(el, 'staves'));
          if (st > 0) staffCount.value = st;
        } else if (el.name === 'direction' || el.name === 'sound') {
          const sound = el.name === 'sound' ? el : kid(el, 'sound');
          let bpm = Number(sound?.attrs.tempo);
          if (!bpm && el.name === 'direction') {
            const metro = kids(el, 'direction-type').map((d) => kid(d, 'metronome')).find(Boolean);
            const pm = Number(txt(metro, 'per-minute'));
            if (pm) bpm = pm * ({ half: 2, eighth: 0.5, whole: 4 }[txt(metro, 'beat-unit')] || 1) * (kid(metro, 'beat-unit-dot') ? 1.5 : 1);
          }
          if (bpm > 0) tempoEvents.push({ q: mStart + pos / divisions, bpm });
        } else if (el.name === 'barline') {
          if (kid(el, 'repeat')) issues.repeats++;
          if (kid(el, 'ending')) issues.endings++;
        } else if (el.name === 'backup') {
          pos -= Number(txt(el, 'duration')) || 0;
        } else if (el.name === 'forward') {
          pos += Number(txt(el, 'duration')) || 0;
          maxPos = Math.max(maxPos, pos);
        } else if (el.name === 'note') {
          if (kid(el, 'grace')) { issues.grace++; continue; } // ornements : sans durée propre
          const dur = Number(txt(el, 'duration')) || 0;
          const chord = Boolean(kid(el, 'chord'));
          const start = chord ? lastStart : pos;
          if (!chord) { lastStart = pos; pos += dur; maxPos = Math.max(maxPos, pos); }
          const pitchEl = kid(el, 'pitch');
          if (kid(el, 'unpitched')) issues.unpitched++;
          if (!pitchEl || kid(el, 'rest')) continue;
          issues.voices.add(`${pi}:${txt(el, 'voice') || 1}`);
          const step = txt(pitchEl, 'step');
          const alter = Number(txt(pitchEl, 'alter')) || 0;
          const octave = Number(txt(pitchEl, 'octave'));
          if (!(step in STEP_PC) || !Number.isFinite(octave)) continue;
          const pitch = (octave + 1) * 12 + STEP_PC[step] + Math.round(alter);
          const staff = Number(txt(el, 'staff')) || 1;
          const ties = kids(el, 'tie').map((t) => t.attrs.type);
          const fingering = kid(kid(kid(el, 'notations'), 'technical'), 'fingering');
          const q0 = mStart + start / divisions;
          const qd = dur / divisions;
          const key = `${pitch}:${staff}`;
          if (ties.includes('stop') && openTies.has(key)) {
            const prev = openTies.get(key);
            prev.qDur = q0 + qd - prev.q;
            if (!ties.includes('start')) openTies.delete(key);
            continue;
          }
          const trackKey = `${pi}:${staff}`;
          if (!notesByTrack.has(trackKey)) notesByTrack.set(trackKey, { part: pi, staff, notes: [] });
          const note = {
            pitch, q: q0, qDur: qd, staff, voice: Number(txt(el, 'voice')) || 1, velocity: 80,
            spell: { step: STEPS.indexOf(step), alter: Math.round(alter), octave },
            type: txt(el, 'type') || null, dots: kids(el, 'dot').length,
            finger: fingering ? (/\d/.exec(fingering.text || '')?.[0] ?? undefined) : undefined,
          };
          notesByTrack.get(trackKey).notes.push(note);
          if (ties.includes('start')) openTies.set(key, note);
        }
      }
      // longueur de la mesure : son contenu réel pour une anacrouse (implicit), sinon au moins la durée de la mesure
      const nominal = (beats * 4) / beatType;
      const content = maxPos / divisions;
      const length = measure.attrs.implicit === 'yes' && content > 0 ? content : Math.max(content, nominal);
      mStart += length;
    }
    if (pi === 0) measureStarts = { starts, end: mStart };
  });

  // carte des temps : noires → secondes (changements de tempo pris en compte)
  const tempos = (tempoEvents.length ? tempoEvents : [{ q: 0, bpm: 120 }]).sort((a, b) => a.q - b.q);
  if (tempos[0].q > 0) tempos.unshift({ q: 0, bpm: tempos[0].bpm });
  const segs = [];
  let t = 0;
  tempos.forEach((tp, i) => {
    if (i > 0) t += (tp.q - tempos[i - 1].q) * (60 / tempos[i - 1].bpm);
    segs.push({ q: tp.q, time: t, bpm: tp.bpm });
  });
  const sec = (q) => {
    let s = segs[0];
    for (const x of segs) if (x.q <= q + 1e-9) s = x; else break;
    return s.time + (q - s.q) * (60 / s.bpm);
  };

  const tracks = [];
  const allNotes = [];
  let index = 0;
  for (const [, tr] of [...notesByTrack.entries()].sort((a, b) => a[1].part - b[1].part || a[1].staff - b[1].staff)) {
    const partName = partNames[parts[tr.part].attrs.id] || tx`Partie ${tr.part + 1}`;
    const twoStaves = [...notesByTrack.values()].some((x) => x.part === tr.part && x.staff === 2);
    const name = twoStaves ? tx`${partName} — portée ${tr.staff} (${tr.staff === 1 ? tx('main droite') : tx('main gauche')})` : partName;
    const notes = tr.notes.map((n) => {
      const time = sec(n.q);
      const end = sec(n.q + n.qDur);
      return {
        pitch: n.pitch, velocity: n.velocity, channel: 0, track: index, tick: Math.round(n.q * PPQ), durationTicks: Math.max(1, Math.round(n.qDur * PPQ)),
        time, duration: Math.max(0.03, end - time), soundDuration: Math.max(0.03, end - time),
        staff: n.staff, voice: n.voice, spell: n.spell, type: n.type, dots: n.dots, finger: n.finger,
      };
    }).sort((a, b) => a.time - b.time || a.pitch - b.pitch);
    tracks.push({ index, name, instrument: partName, channels: [0], program: 0, isDrum: false, noteCount: notes.length, notes, texts: [], truncated: false });
    allNotes.push(...notes);
    index++;
  }
  allNotes.sort((a, b) => a.time - b.time || a.pitch - b.pitch);
  allNotes.forEach((n, i) => { n.id = i; });

  const ts = (timeSigs.length ? timeSigs : [{ q: 0, numerator: 4, denominator: 4 }]).map((x) => ({ tick: Math.round(x.q * PPQ), time: sec(x.q), numerator: x.numerator, denominator: x.denominator }));
  const ks = keySigs.map((k) => ({ tick: Math.round(k.q * PPQ), time: sec(k.q), sf: k.sf, minor: k.minor }));
  const measures = [];
  const beatsOut = [];
  const starts = measureStarts?.starts || [{ start: 0 }];
  const tsAt = (q) => { let cur = timeSigs[0] || { numerator: 4, denominator: 4 }; for (const x of timeSigs) if (x.q <= q + 1e-9) cur = x; return cur; };
  starts.forEach((m, i) => {
    const sig = tsAt(m.start);
    const next = starts[i + 1]?.start ?? measureStarts.end;
    measures.push({ number: i + 1, label: m.number, time: sec(m.start), tick: Math.round(m.start * PPQ), numerator: sig.numerator, denominator: sig.denominator });
    const beatQ = 4 / sig.denominator;
    for (let b = 0, q = m.start; q < next - 1e-6 && b < 32; b++, q += beatQ) beatsOut.push({ time: sec(q), downbeat: b === 0, measure: i + 1, beat: b + 1 });
  });
  const lastEnd = allNotes.reduce((mx, n) => Math.max(mx, n.time + n.duration), 0);
  return {
    format: 'musicxml', ppq: PPQ, duration: Math.max(lastEnd, 0.5),
    tempos: segs.map((s) => ({ tick: Math.round(s.q * PPQ), time: s.time, bpm: s.bpm })),
    timeSignatures: ts, keySignatures: ks, tracks, notes: allNotes, pedals: [], measures, beats: beatsOut,
    title, composer, texts: [], truncated: false,
    importReport: {
      parts: parts.length, voices: issues.voices.size, graceNotesSkipped: issues.grace, unpitchedSkipped: issues.unpitched,
      repeatBarlines: issues.repeats, endings: issues.endings,
    },
  };
}

/** Avertissements lisibles d'après le rapport de lecture (limites réelles de l'import). */
export function importWarnings(report) {
  if (!report) return [];
  const out = [];
  if (report.graceNotesSkipped) out.push(tx`${report.graceNotesSkipped} petite(s) note(s) d'ornement (appoggiatures) non reprise(s) : elles n'ont pas de durée propre dans la partition.`);
  if (report.unpitchedSkipped) out.push(tx`${report.unpitchedSkipped} note(s) de percussion sans hauteur ignorée(s).`);
  if (report.repeatBarlines || report.endings) out.push(tx('La partition contient des reprises (ou des cases 1re / 2e fois) : elles ne sont pas déroulées, chaque passage est importé une seule fois. Copiez-les dans la grille si nécessaire.'));
  if (report.parts > 1) out.push(tx`${report.parts} parties (instruments) : toutes sont importées ; vérifiez la répartition des mains.`);
  return out;
}
