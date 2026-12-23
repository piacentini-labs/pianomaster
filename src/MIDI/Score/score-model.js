// PianoMaster — Modèle de partition structuré (2.1, fonctions pures, testées)
//
// Pourquoi : jusqu'à la 2.0.1, la « vue partition » dessinait directement les notes du lecteur (sans silences, sans
// voix, sans liaisons, une figure arrondie par note). Ce module construit une VRAIE structure de partition à partir du
// même morceau que celui du lecteur (fichier MIDI, MusicXML ou exercice généré) :
//   - mesures (chiffrage, armure), portées (clé de sol / clé de fa), au plus deux voix par portée ;
//   - événements écrits : notes, accords et SILENCES, en ticks entiers (480 par noire), avec figure, point, triolet ;
//   - valeurs découpées sur les barres de mesure et sur les temps, reliées par des liaisons de prolongation ;
//   - orthographe (lettre, altération, octave) : celle du fichier MusicXML, sinon déduite de l'armure ;
//   - LIEN écrit ↔ attendu : chaque note du lecteur (identifiant `id`, celui que juge l'évaluateur) correspond à
//     exactement un événement écrit (son attaque). C'est ce lien qui permet au lecteur de partition de désigner la
//     note attendue, de colorer une note jugée et de placer le curseur sur l'accord en attente.
// Limites assumées (signalées par `doc.approximate`) : depuis un fichier MIDI, les durées sont quantifiées sur une
// grille de 1/12 de noire et les voix sont estimées ; changements de clé en cours de portée non gérés ; ornements,
// nuances, articulations et reprises absents du modèle (à venir : import MusicXML complet, document 21 § 1.5).

import { tx } from '../../Core/I18n/i18n.js';
import { spell } from '../../Piano/Notation/staff.js';

export const SCORE_PPQ = 480;
/** Grille de quantification : 1/12 de noire (doubles croches = 3 cases, croches de triolet = 4 cases). */
export const GRID = 40;

// Valeurs écrites ordinaires (ticks, figure, points), de la plus longue à la plus courte
const VALUES = [[1920, 'w', 0], [1440, 'h', 1], [960, 'h', 0], [720, 'q', 1], [480, 'q', 0], [360, 'e', 1], [240, 'e', 0], [180, 's', 1], [120, 's', 0], [60, 't', 0]];
// Valeurs de triolet (ticks réels = 2/3 de la figure écrite)
// (40 : triple croche de triolet — valeurs très courtes d'un fichier MIDI, ornements : partition signalée approximative)
const TRIPLETS = [[320, 'q'], [160, 'e'], [80, 's'], [40, 't']];
const BASE_TICKS = { w: 1920, h: 960, q: 480, e: 240, s: 120, t: 60 };

/** Durée réelle (ticks) d'une figure écrite. */
export function valueTicks(type, dots = 0, tuplet = null) {
  let v = BASE_TICKS[type] || 0;
  let add = v / 2;
  for (let d = 0; d < dots; d++) { v += add; add /= 2; }
  return tuplet === 3 ? (v * 2) / 3 : v;
}

/**
 * Découpe une durée (ticks) commençant à `pos` (ticks depuis le début de la mesure) en figures écrivables. Une figure
 * ne commence que sur un multiple d'elle-même (ou du temps, s'il est plus court) : pas de blanche à cheval sur un
 * demi-temps. Les restes non binaires deviennent des figures de triolet.
 */
export function decompose(pos, len, beat = 480) {
  const out = [];
  // position ou durée non finie : rien à écrire (sinon des triolets fantômes sont produits, 2.2)
  if (!Number.isFinite(pos) || !Number.isFinite(len)) return out;
  let p = pos;
  let left = len;
  const binaryPick = (strict) => {
    for (const [t, type, dots] of VALUES) {
      if (t > left) continue;
      const align = Math.min(dots ? t / 1.5 : t, beat);
      if (strict && p % align !== 0) continue;
      // une valeur plus courte qu'un temps ne franchit jamais la limite d'un temps (lisibilité de la pulsation)
      if (strict && t < beat && Math.floor(p / beat) !== Math.floor((p + t - 1) / beat)) continue;
      if (!strict && p % 60 !== 0) continue;
      return { ticks: t, type, dots, tuplet: null };
    }
    return null;
  };
  while (left > 0) {
    // durée et position binaires (multiples de la triple croche) : figures ordinaires ; sinon : triolets
    const binary = p % 60 === 0 && left % 60 === 0;
    let pick = binary ? binaryPick(true) : null;
    if (!pick) for (const [t, type] of TRIPLETS) if (t <= left && p % t === 0) { pick = { ticks: t, type, dots: 0, tuplet: 3 }; break; }
    if (!pick) pick = binaryPick(false);
    if (!pick) { const t = Math.min(left, GRID); pick = { ticks: t, type: 's', dots: 0, tuplet: 3, approx: true }; }
    out.push(pick);
    p += pick.ticks;
    left -= pick.ticks;
  }
  return out;
}

/** Durée d'un temps (ticks) : noire en 2/4, 3/4, 4/4 ; noire pointée en 6/8, 9/8, 12/8 ; blanche en 2/2. */
export function beatTicks(numerator = 4, denominator = 4) {
  const unit = (SCORE_PPQ * 4) / denominator;
  if (denominator >= 8 && numerator % 3 === 0 && numerator > 3) return unit * 3;
  return unit;
}

const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

/** Orthographe d'une note : MusicXML si présente, sinon d'après l'armure (dièses si sf ≥ 0, bémols sinon). */
export function noteSpelling(n, sf = 0) {
  if (n.spell && Number.isInteger(n.spell.step)) return { letter: n.spell.step, alter: n.spell.alter || 0, octave: n.spell.octave };
  const s = spell(n.pitch, sf < 0 ? 'flat' : 'sharp');
  return { letter: s.letter, alter: s.alter, octave: s.octave };
}
/** Hauteur MIDI d'une orthographe (contrôle de cohérence). */
export const spelledPitch = (sp) => (sp.octave + 1) * 12 + LETTER_PC[sp.letter] + sp.alter;

const isPlayable = (n) => n.hand !== 'M' && n.hand !== 'A';

/**
 * Construit la partition d'un morceau du lecteur (`song` : notes avec `id`, `tick`, `durationTicks`, `time`, `hand`,
 * éventuellement `staff`, `voice`, `spell`, `finger` ; mesures ; armures ; ppq). Retourne le document de partition.
 */
export function buildScore(song) {
  const ppqIn = song.ppq || 480;
  const k = SCORE_PPQ / ppqIn;
  const bpm0 = song.tempos?.[0]?.bpm || 120;
  const tickOfTime = (t) => (t / (60 / bpm0)) * SCORE_PPQ;
  const snap = (t) => Math.round(t / GRID) * GRID;
  const toTick = (n) => snap(n.tick != null ? n.tick * k : tickOfTime(n.time));
  // fin écrite d'une note : la plus proche limite binaire (double croche) ou ternaire (croche de triolet) ; une note
  // jouée un peu détachée (95 % de sa valeur) retrouve ainsi sa valeur écrite
  const writtenEnd = (e) => {
    const a = Math.round(e / 120) * 120;
    const b = Math.round(e / 160) * 160;
    return Math.abs(b - e) < Math.abs(a - e) ? b : a;
  };

  // ——— mesures ———
  const notes = (song.notes || []).filter(isPlayable);
  const lastEnd = notes.reduce((m, n) => Math.max(m, toTick(n) + Math.max(GRID, snap((n.durationTicks ?? 0) * k))), 0);
  const raw = (song.measures?.length ? song.measures : [{ number: 1, time: 0, tick: 0, numerator: 4, denominator: 4 }]);
  const measures = [];
  raw.forEach((m, i) => {
    const tick = snap(m.tick != null ? m.tick * k : tickOfTime(m.time));
    const numerator = m.numerator || 4;
    const denominator = m.denominator || 4;
    const nominal = (SCORE_PPQ * 4 * numerator) / denominator;
    const next = raw[i + 1];
    const endTick = next ? snap(next.tick != null ? next.tick * k : tickOfTime(next.time)) : tick + nominal;
    if (tick >= lastEnd && i > 0) return;
    measures.push({ index: measures.length, number: m.number ?? i + 1, label: m.label ?? null, tick, endTick: Math.max(endTick, tick + GRID), numerator, denominator, time: m.time ?? 0, endTime: next?.time ?? null, sf: 0 });
  });
  const lastM = measures[measures.length - 1];
  while (lastM && lastEnd > measures[measures.length - 1].endTick) {
    const prev = measures[measures.length - 1];
    const len = prev.endTick - prev.tick;
    measures.push({ ...prev, index: measures.length, number: prev.number + 1, label: null, tick: prev.endTick, endTick: prev.endTick + len, time: null, endTime: null });
  }
  // temps de chaque mesure (secondes) : ceux du lecteur ; interpolés au besoin
  const secPerTick = 60 / bpm0 / SCORE_PPQ;
  measures.forEach((m, i) => {
    if (m.time == null) m.time = i ? measures[i - 1].endTime ?? measures[i - 1].time + (measures[i - 1].endTick - measures[i - 1].tick) * secPerTick : 0;
    if (m.endTime == null) m.endTime = measures[i + 1]?.time ?? m.time + (m.endTick - m.tick) * secPerTick;
  });
  for (const m of measures) if (measures[m.index + 1]?.time != null) m.endTime = measures[m.index + 1].time;
  const keys = (song.keySignatures || []).map((x) => ({ tick: snap((x.tick ?? 0) * k), sf: x.sf || 0 })).sort((a, b) => a.tick - b.tick);
  for (const m of measures) { let sf = keys[0]?.sf ?? 0; for (const x of keys) if (x.tick <= m.tick) sf = x.sf; m.sf = sf; }
  const measureAt = (tick) => {
    let lo = 0;
    let hi = measures.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (measures[mid].tick <= tick) lo = mid; else hi = mid - 1; }
    return measures[lo];
  };
  const timeAt = (tick) => {
    const m = measureAt(tick);
    return m.time + ((tick - m.tick) / Math.max(1, m.endTick - m.tick)) * (m.endTime - m.time);
  };

  // ——— portées ———
  const staffOf = (n) => (n.staff ? (n.staff >= 2 ? 1 : 0) : n.hand === 'L' ? 1 : n.hand === 'R' ? 0 : n.pitch >= 60 ? 0 : 1);
  const byStaff = [[], []];
  for (const n of notes) byStaff[staffOf(n)].push(n);
  const median = (arr) => { const s = arr.map((n) => n.pitch).sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 60; };
  const staves = [];
  if (byStaff[0].length || !byStaff[1].length) staves.push({ id: 0, clef: byStaff[0].length && median(byStaff[0]) < 55 ? 'bass' : 'treble' });
  if (byStaff[1].length) staves.push({ id: 1, clef: median(byStaff[1]) >= 60 ? 'treble' : 'bass' });

  // ——— voix (au plus deux par portée) et durées écrites ———
  const approxReasons = new Set();
  const voiceSpans = []; // { staff, voice, tick, end, notes }
  for (const staff of [0, 1]) {
    const groups = new Map();
    for (const n of byStaff[staff]) {
      const t = toTick(n);
      if (!groups.has(t)) groups.set(t, []);
      groups.get(t).push(n);
    }
    const onsets = [...groups.keys()].sort((a, b) => a - b);
    const lanes = [[], []]; // spans par voix
    for (const t of onsets) {
      const g = groups.get(t);
      const durOf = (n) => Math.max(GRID, writtenEnd(t + (n.durationTicks ?? 0) * k) - t);
      const min = Math.min(...g.map(durOf));
      const short = g.filter((n) => durOf(n) < min * 2);
      const long = g.filter((n) => durOf(n) >= min * 2);
      const free = (v) => !lanes[v].length || lanes[v][lanes[v].length - 1].end <= t;
      const place = (v, list, end) => {
        const prev = lanes[v][lanes[v].length - 1];
        if (prev && prev.end > t) { prev.end = t; approxReasons.add(tx('voix tronquée')); }
        lanes[v].push({ staff, voice: v + 1, tick: t, end, notes: list });
      };
      if (long.length && short.length && free(1)) {
        place(0, short, t + min);
        place(1, long, t + Math.min(...long.map(durOf)));
      } else if (!free(0) && free(1)) {
        place(1, g, t + min);
      } else {
        if (long.length && short.length) approxReasons.add(tx('accord de durées différentes'));
        place(0, g, t + min);
      }
    }
    // durée écrite : jusqu'à l'attaque suivante de la voix si l'écart est petit (notes jouées un peu détachées)
    for (const lane of lanes) {
      lane.forEach((sp, i) => {
        const next = lane[i + 1]?.tick;
        if (next != null) {
          const gap = next - sp.end;
          if (gap > 0 && gap <= Math.max(GRID * 3, (sp.end - sp.tick) / 4)) sp.end = next;
          if (sp.end > next) sp.end = next;
        }
        if (sp.end <= sp.tick) sp.end = sp.tick + GRID;
      });
      voiceSpans.push(...lane);
    }
  }

  // ——— événements écrits : découpe sur les barres et les temps, silences, liaisons ———
  const events = [];
  const eventOfNote = new Map();
  const used = new Map(); // `${staff}:${voice}:${measure}` → spans
  for (const sp of voiceSpans) {
    const first = measureAt(sp.tick).index;
    const last = measureAt(sp.end - 1).index;
    for (let mi = first; mi <= last; mi++) {
      const key = `${sp.staff}:${sp.voice}:${mi}`;
      if (!used.has(key)) used.set(key, []);
      used.get(key).push(sp);
    }
  }
  for (const st of staves) {
    for (const m of measures) {
      for (const voice of [1, 2]) {
        const spans = (used.get(`${st.id}:${voice}:${m.index}`) || []).sort((a, b) => a.tick - b.tick);
        if (voice === 2 && !spans.length) continue;
        const beat = beatTicks(m.numerator, m.denominator);
        let pos = m.tick;
        const emit = (from, to, sp) => {
          const pieces = decompose(from - m.tick, to - from, beat);
          let t = from;
          pieces.forEach((pc, i) => {
            if (pc.approx) approxReasons.add(tx('durée hors grille'));
            if (pc.ticks === 40) approxReasons.add(tx('valeur très courte (ornement ?)'));
            const ev = {
              id: events.length, staff: st.id, voice, measure: m.index, tick: t, ticks: pc.ticks, type: pc.type, dots: pc.dots, tuplet: pc.tuplet,
              rest: !sp, attack: Boolean(sp) && t === sp.tick, time: timeAt(t), notes: [],
            };
            if (sp) {
              const sorted = [...sp.notes].sort((a, b) => a.pitch - b.pitch);
              ev.notes = sorted.map((n) => ({
                pitch: n.pitch, ...noteSpelling(n, m.sf), noteId: ev.attack ? n.id : null, finger: ev.attack ? n.finger ?? null : null, hand: n.hand ?? null,
                tieStop: t > sp.tick, tieStart: t + pc.ticks < sp.end,
              }));
              if (ev.attack) {
                ev.time = Math.min(...sp.notes.map((n) => n.time ?? ev.time));
                for (const n of sp.notes) if (n.id != null) eventOfNote.set(n.id, ev.id);
              }
            }
            events.push(ev);
            t += pc.ticks;
            void i;
          });
        };
        for (const sp of spans) {
          const from = Math.max(sp.tick, m.tick);
          const to = Math.min(sp.end, m.endTick);
          if (from > pos) emit(pos, from, null);
          if (to > from) emit(from, to, sp);
          pos = Math.max(pos, to);
        }
        if (pos < m.endTick) emit(pos, m.endTick, null);
      }
    }
  }
  events.sort((a, b) => a.tick - b.tick || a.staff - b.staff || a.voice - b.voice);
  const index = new Map(events.map((e, i) => [e.id, i]));
  for (const e of events) e.id = index.get(e.id);
  for (const [nid, eid] of eventOfNote) eventOfNote.set(nid, index.get(eid));
  assignBeams(events, measures);

  return {
    ppq: SCORE_PPQ, measures, staves, events, eventOfNote,
    source: song.format === 'musicxml' ? 'musicxml' : song.source || 'midi',
    approximate: song.format !== 'musicxml' || approxReasons.size > 0,
    approxReasons: [...approxReasons],
  };
}

/** Ligatures : croches et doubles croches consécutives d'une même voix, dans un même temps (silence = coupure). */
function assignBeams(events, measures) {
  let group = 0;
  const lanes = new Map();
  for (const e of events) {
    const key = `${e.staff}:${e.voice}`;
    if (!lanes.has(key)) lanes.set(key, []);
    lanes.get(key).push(e);
  }
  for (const lane of lanes.values()) {
    let run = [];
    const flush = () => { if (run.length >= 2) { group++; for (const e of run) e.beam = group; } run = []; };
    for (const e of lane) {
      const m = measures[e.measure];
      const beat = beatTicks(m.numerator, m.denominator);
      const beatIdx = Math.floor((e.tick - m.tick) / beat);
      const beamable = !e.rest && ['e', 's', 't'].includes(e.type);
      const prev = run[run.length - 1];
      if (!beamable || (prev && (prev.measure !== e.measure || Math.floor((prev.tick - measures[prev.measure].tick) / beat) !== beatIdx || Boolean(prev.tuplet) !== Boolean(e.tuplet)))) flush();
      if (beamable) run.push(e);
    }
    flush();
  }
}

/**
 * Contrôle d'une partition (jamais d'affichage silencieusement faux) : chaque voix remplit exactement chaque mesure,
 * les figures correspondent à leurs durées, les liaisons relient la même hauteur, et chaque note jouable du morceau a
 * exactement une attaque écrite. Retourne { ok, errors[] }.
 */
export function validateScore(doc, song = null) {
  const errors = [];
  const lanes = new Map();
  for (const e of doc.events) {
    if (valueTicks(e.type, e.dots, e.tuplet) !== e.ticks) errors.push(tx`événement ${e.id} : figure ${e.type}${'.'.repeat(e.dots)} ≠ ${e.ticks} ticks`);
    for (const n of e.notes) if (spelledPitch(n) !== n.pitch) errors.push(tx`événement ${e.id} : orthographe incohérente pour ${n.pitch}`);
    const key = `${e.staff}:${e.voice}:${e.measure}`;
    if (!lanes.has(key)) lanes.set(key, []);
    lanes.get(key).push(e);
  }
  for (const [key, list] of lanes) {
    const m = doc.measures[Number(key.split(':')[2])];
    list.sort((a, b) => a.tick - b.tick);
    let pos = m.tick;
    for (const e of list) {
      if (e.tick !== pos) errors.push(tx`mesure ${m.number}, portée ${key.split(':')[0]}, voix ${key.split(':')[1]} : trou ou chevauchement à ${e.tick}`);
      pos = e.tick + e.ticks;
    }
    if (pos !== m.endTick) errors.push(tx`mesure ${m.number}, voix ${key} : ${pos - m.tick} ticks au lieu de ${m.endTick - m.tick}`);
  }
  // liaisons : chaque note liée vers l'avant retrouve la même hauteur dans l'événement suivant de sa voix
  const byLane = new Map();
  for (const e of doc.events) { const k = `${e.staff}:${e.voice}`; if (!byLane.has(k)) byLane.set(k, []); byLane.get(k).push(e); }
  for (const list of byLane.values()) {
    list.forEach((e, i) => {
      for (const n of e.notes) if (n.tieStart && !list[i + 1]?.notes.some((x) => x.pitch === n.pitch && x.tieStop)) errors.push(tx`événement ${e.id} : liaison sans suite (${n.pitch})`);
    });
  }
  if (song) {
    const playable = (song.notes || []).filter(isPlayable);
    const counts = new Map();
    for (const e of doc.events) for (const n of e.notes) if (n.noteId != null) counts.set(n.noteId, (counts.get(n.noteId) || 0) + 1);
    for (const n of playable) if ((counts.get(n.id) || 0) !== 1) errors.push(tx`note ${n.id} (${n.pitch}) : ${counts.get(n.id) || 0} attaque(s) écrite(s)`);
  }
  return { ok: errors.length === 0, errors };
}

/** Événements écrits correspondant à des notes attendues (étape de l'évaluateur : `step.notes`). */
export function eventsForNotes(doc, notes = []) {
  const ids = new Set();
  for (const n of notes) { const e = doc.eventOfNote.get(n.id); if (e != null) ids.add(e); }
  return [...ids].sort((a, b) => a - b).map((i) => doc.events[i]);
}
