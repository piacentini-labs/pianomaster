// PianoMaster — Piano › Visualisation › Partition simplifiée (grande portée, synchronisée avec la lecture)
// Clés de sol et de fa, armure, chiffrage, têtes de notes, hampes, crochets, points, altérations, lignes
// supplémentaires, doigtés écrits. Mesure courante surlignée, curseur synchronisé avec le lecteur.
// Vue SIMPLIFIÉE : silences, ligatures, liaisons et nuances ne sont pas dessinés. Depuis un fichier MIDI, les durées
// sont arrondies à la valeur de note la plus proche et l'orthographe des altérations est déduite de l'armure ;
// depuis un fichier MusicXML, l'orthographe, les figures de notes, les portées et les doigtés du fichier sont respectés.

import { tx } from '../../Core/I18n/i18n.js';
import { fitGlyph, MUSIC_FONT } from '../Notation/glyphs.js';

const SHARP_SPELL =[[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [4, 0], [4, 1], [5, 0], [5, 1], [6, 0]];
const FLAT_SPELL = [[0, 0], [1, -1], [1, 0], [2, -1], [2, 0], [3, 0], [4, -1], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0]];
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // Fa Do Sol Ré La Mi Si
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3]; // Si Mi La Ré Sol Do Fa
const TYPE_VALUE = { breve: 8, whole: 4, half: 2, quarter: 1, eighth: 0.5, '16th': 0.25, '32nd': 0.125, '64th': 0.0625 };
const VALUES = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.375, 0.25, 0.125];
const ACC = { '-2': '𝄫', '-1': '♭', 0: '♮', 1: '♯', 2: '𝄪' };
const TREBLE_BOTTOM = 30; // Mi4 (indice diatonique)
const BASS_BOTTOM = 18; // Sol2
// chiffres du chiffrage : police de texte ; symboles musicaux : Noto Music ajustée (glyphs.js, 1.5)
const FONT = tx('"Segoe UI", system-ui, sans-serif');

/** Dessine un symbole musical (clé, altération) à la taille et à la place prévues pour la mise en page d'origine. */
function musicText(ctx, ch, x, y, size) {
  const f = fitGlyph(ch, size, y);
  ctx.font = `${f.size}px ${MUSIC_FONT}`;
  ctx.fillText(ch, x, f.y);
}

/** Orthographe d'une hauteur MIDI : { letter (0 = Do), alter, octave, index diatonique }. */
export function spellPitch(pitch, sf = 0, spell = null) {
  if (spell) return { letter: spell.step, alter: spell.alter, octave: spell.octave, index: spell.octave * 7 + spell.step };
  const pc = ((pitch % 12) + 12) % 12;
  const [letter, alter] = (sf < 0 ? FLAT_SPELL : SHARP_SPELL)[pc];
  const octave = Math.floor((pitch - alter) / 12) - 1;
  return { letter, alter, octave, index: octave * 7 + letter };
}

/** Valeur rythmique affichée (en noires) : figure du fichier MusicXML, sinon durée arrondie. */
export function noteValue(note, ppq) {
  if (note.type && TYPE_VALUE[note.type]) {
    let v = TYPE_VALUE[note.type];
    let add = v / 2;
    for (let d = 0; d < (note.dots || 0); d++) { v += add; add /= 2; }
    return v;
  }
  const q = (note.durationTicks || 0) / (ppq || 480);
  let best = VALUES[0];
  for (const v of VALUES) if (Math.abs(v - q) < Math.abs(best - q)) best = v;
  return best;
}

/** Altération par défaut d'une lettre dans l'armure. */
function keyAlter(letter, sf) {
  if (sf > 0) return SHARP_ORDER.slice(0, sf).includes(letter) ? 1 : 0;
  if (sf < 0) return FLAT_ORDER.slice(0, -sf).includes(letter) ? -1 : 0;
  return 0;
}

export class ScoreView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.song = null;
    this.zoom = 1;
    this.judge = null;
    this.colors = { bg: '#f8f6f0', ink: '#1b1d27', accent: [139, 92, 246], success: [52, 211, 153], danger: [251, 113, 133], muted: '#8a8fa8' };
    this.resize();
  }

  setColors(c) {
    Object.assign(this.colors, c);
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.width = Math.max(200, r.width);
    this.height = Math.max(120, r.height);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.layout();
  }

  setSong(song) {
    this.song = song;
    this.sf = song?.keySignatures?.[0]?.sf ?? 0;
    const ts = song?.timeSignatures?.[0] || { numerator: 4, denominator: 4 };
    this.timeSig = [ts.numerator, ts.denominator];
    this.prepare();
    this.layout();
  }

  /** Répartit les notes par mesure et par portée ; calcule orthographe et valeurs. */
  prepare() {
    const song = this.song;
    this.measures = [];
    if (!song) return;
    const ms = song.measures.filter((m) => m.time < song.duration + 1e-6);
    const ppq = song.ppq || 480;
    const tickOf = (n) => (n.tick != null ? n.tick : Math.round((n.time / (60 / (song.tempos?.[0]?.bpm || 120))) * ppq));
    ms.forEach((m, i) => {
      const startTick = m.tick ?? Math.round((m.time / (60 / (song.tempos?.[0]?.bpm || 120))) * ppq);
      const endTick = ms[i + 1] ? (ms[i + 1].tick ?? startTick + ppq * 4) : startTick + Math.round(ppq * 4 * (m.numerator / m.denominator));
      this.measures.push({ index: i, number: m.number, time: m.time, end: ms[i + 1]?.time ?? song.duration, startTick, endTick, notes: [] });
    });
    const twoStaves = song.notes.some((n) => n.staff === 2) || song.notes.some((n) => n.hand === 'L');
    this.twoStaves = twoStaves || song.notes.some((n) => n.pitch < 55);
    let mi = 0;
    for (const n of song.notes) {
      if (n.hand === 'M') continue;
      while (mi < this.measures.length - 1 && n.time >= this.measures[mi + 1].time - 1e-6) mi++;
      const m = this.measures[mi];
      if (!m) continue;
      const staff = n.staff ? (n.staff >= 2 ? 'bass' : 'treble') : n.hand === 'L' ? 'bass' : n.hand === 'R' ? 'treble' : n.pitch >= 60 ? 'treble' : 'bass';
      const sp = spellPitch(n.pitch, this.sf, n.spell);
      m.notes.push({ n, staff: this.twoStaves ? staff : 'treble', sp, value: noteValue(n, ppq), rel: Math.max(0, Math.min(1, (tickOf(n) - m.startTick) / Math.max(1, m.endTick - m.startTick))) });
    }
  }

  layout() {
    this.s = 8 * this.zoom; // interligne
    const s = this.s;
    // marges haute et basse : place pour les doigtés au-dessus des hampes et sous la portée de fa
    this.systemH = (this.twoStaves ? 4 + 10 + 4 : 4 + 6) * s + 44 + 8 * s;
    this.systems = [];
    if (!this.measures?.length) return;
    const left = 14;
    const usable = this.width - left - 14;
    let sys = { y: 0, measures: [], x0: left };
    let x = left;
    const head = (first) => 34 * this.zoom + Math.abs(this.sf) * 9 * this.zoom + (first ? 26 * this.zoom : 0);
    this.measures.forEach((m) => {
      const onsets = new Set(m.notes.map((x2) => Math.round(x2.rel * 64))).size;
      const w = Math.max(90 * this.zoom, (30 + onsets * 30) * this.zoom);
      const extra = sys.measures.length === 0 ? head(this.systems.length === 0) : 0;
      if (sys.measures.length && x + w > left + usable) {
        this.systems.push(sys);
        sys = { y: 0, measures: [], x0: left };
        x = left;
      }
      const ex = sys.measures.length === 0 ? head(this.systems.length === 0) : extra;
      m.x = x + ex;
      m.w = w;
      x += ex + w;
      sys.measures.push(m);
    });
    if (sys.measures.length) this.systems.push(sys);
    // étirement de chaque système sur toute la largeur
    for (const sy of this.systems) {
      const last = sy.measures[sy.measures.length - 1];
      const end = last.x + last.w;
      const first = sy.measures[0];
      const fixed = first.x - left;
      const scale = (left + usable - left - fixed) / Math.max(1, end - first.x);
      let cx = first.x;
      for (const m of sy.measures) { m.x = cx; m.w *= scale; cx += m.w; }
      sy.headX = left;
    }
  }

  measureAt(time) {
    const ms = this.measures || [];
    let lo = 0;
    let hi = ms.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ms[mid].time <= time + 1e-6) lo = mid; else hi = mid - 1;
    }
    return ms[Math.max(0, lo)];
  }

  draw(time, { pressed = new Map(), expected = new Map() } = {}) {
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(0, 0, this.width, this.height);
    if (!this.systems?.length) return;
    const cur = this.measureAt(time);
    const si = this.systems.findIndex((sy) => sy.measures.includes(cur));
    const visible = Math.max(1, Math.floor((this.height - 10) / this.systemH));
    const first = Math.max(0, Math.min(si, this.systems.length - visible));
    for (let k = 0; k < visible && first + k < this.systems.length; k++) {
      this.drawSystem(this.systems[first + k], 10 + k * this.systemH, first + k === 0, time, cur, pressed, expected);
    }
  }

  staffY(sysY) {
    const s = this.s;
    const trebleTop = sysY + 22 + 5 * s;
    const bassTop = trebleTop + (4 + 10) * s;
    return { trebleTop, trebleBottom: trebleTop + 4 * s, bassTop, bassBottom: bassTop + 4 * s };
  }

  yFor(staff, index, Y) {
    const s = this.s;
    return staff === 'bass' ? Y.bassBottom - (index - BASS_BOTTOM) * (s / 2) : Y.trebleBottom - (index - TREBLE_BOTTOM) * (s / 2);
  }

  drawSystem(sys, y, isFirst, time, cur, pressed, expected) {
    const { ctx } = this;
    const s = this.s;
    const Y = this.staffY(y);
    const x0 = sys.headX;
    const last = sys.measures[sys.measures.length - 1];
    const x1 = last.x + last.w;
    const staves = this.twoStaves ? ['treble', 'bass'] : ['treble'];
    // surlignage de la mesure courante
    if (sys.measures.includes(cur)) {
      ctx.fillStyle = `rgba(${this.colors.accent.join(',')},0.12)`;
      ctx.fillRect(cur.x, Y.trebleTop - 2 * s, cur.w, (this.twoStaves ? Y.bassBottom : Y.trebleBottom) - Y.trebleTop + 4 * s);
    }
    ctx.strokeStyle = this.colors.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const st of staves) {
      const top = st === 'bass' ? Y.bassTop : Y.trebleTop;
      for (let l = 0; l < 5; l++) { ctx.moveTo(x0, Math.round(top + l * s) + 0.5); ctx.lineTo(x1, Math.round(top + l * s) + 0.5); }
    }
    // barres de mesure
    const bottom = this.twoStaves ? Y.bassBottom : Y.trebleBottom;
    ctx.moveTo(Math.round(x0) + 0.5, Y.trebleTop);
    ctx.lineTo(Math.round(x0) + 0.5, bottom);
    for (const m of sys.measures) { ctx.moveTo(Math.round(m.x + m.w) + 0.5, Y.trebleTop); ctx.lineTo(Math.round(m.x + m.w) + 0.5, bottom); }
    ctx.stroke();
    // clés, armure, chiffrage
    ctx.fillStyle = this.colors.ink;
    ctx.textAlign = 'left';
    musicText(ctx, '𝄞', x0 + 2, Y.trebleBottom + s * 0.9, Math.round(s * 4.6));
    if (this.twoStaves) musicText(ctx, '𝄢', x0 + 3, Y.bassTop + s * 2.7, Math.round(s * 3.4));
    const sharpIdx = { treble: [38, 35, 39, 36, 33, 37, 34], bass: [24, 21, 25, 22, 19, 23, 20] };
    const flatIdx = { treble: [34, 37, 33, 36, 32, 35, 31], bass: [20, 23, 19, 22, 18, 21, 17] };
    for (const st of staves) {
      const list = this.sf > 0 ? sharpIdx[st].slice(0, this.sf) : flatIdx[st].slice(0, -this.sf);
      list.forEach((idx, i) => musicText(ctx, this.sf > 0 ? '♯' : '♭', x0 + 30 * this.zoom + i * 9 * this.zoom, this.yFor(st, idx, Y) + s * 0.75, Math.round(s * 2.2)));
    }
    if (isFirst) {
      ctx.font = `bold ${Math.round(s * 2.1)}px ${FONT}`;
      const tx = x0 + 32 * this.zoom + Math.abs(this.sf) * 9 * this.zoom;
      for (const st of staves) {
        const top = st === 'bass' ? Y.bassTop : Y.trebleTop;
        ctx.fillText(String(this.timeSig[0]), tx, top + s * 1.9);
        ctx.fillText(String(this.timeSig[1]), tx, top + s * 3.9);
      }
    }
    // numéros de mesure
    ctx.font = tx`${Math.round(9 * this.zoom)}px "Segoe UI", sans-serif`;
    ctx.fillStyle = this.colors.muted;
    ctx.fillText(String(sys.measures[0].number), x0, Y.trebleTop - s * 1.2);
    for (const m of sys.measures) this.drawMeasure(m, Y, pressed, expected, time);
    // curseur
    if (sys.measures.includes(cur)) {
      const f = Math.max(0, Math.min(1, (time - cur.time) / Math.max(1e-3, cur.end - cur.time)));
      const cx = cur.x + 10 * this.zoom + f * (cur.w - 20 * this.zoom);
      ctx.fillStyle = `rgba(${this.colors.accent.join(',')},0.85)`;
      ctx.fillRect(cx - 1, Y.trebleTop - 2 * s, 2, bottom - Y.trebleTop + 4 * s);
    }
  }

  drawMeasure(m, Y, pressed, expected, time) {
    const { ctx } = this;
    const s = this.s;
    const pad = 12 * this.zoom;
    const hw = s * 0.65;
    // altérations accidentelles : mémoire par lettre et octave, remise à zéro à chaque mesure
    const state = new Map();
    const groups = new Map();
    for (const item of m.notes) {
      const key = `${item.staff}:${Math.round(item.rel * 960)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    }
    for (const group of [...groups.values()].sort((a, b) => a[0].rel - b[0].rel)) {
      const staff = group[0].staff;
      const x = m.x + pad + group[0].rel * (m.w - 2 * pad);
      const middle = staff === 'bass' ? BASS_BOTTOM + 4 : TREBLE_BOTTOM + 4;
      const avg = group.reduce((a, g) => a + g.sp.index, 0) / group.length;
      const up = avg < middle;
      let minY = Infinity;
      let maxY = -Infinity;
      const value = Math.min(...group.map((g) => g.value));
      for (const g of group) {
        const y = this.yFor(staff, g.sp.index, Y);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        // lignes supplémentaires
        const bottomIdx = staff === 'bass' ? BASS_BOTTOM : TREBLE_BOTTOM;
        ctx.strokeStyle = this.colors.ink;
        ctx.beginPath();
        for (let li = bottomIdx - 2; li >= g.sp.index; li -= 2) { const ly = Math.round(this.yFor(staff, li, Y)) + 0.5; ctx.moveTo(x - hw * 1.7, ly); ctx.lineTo(x + hw * 1.7, ly); }
        for (let li = bottomIdx + 10; li <= g.sp.index; li += 2) { const ly = Math.round(this.yFor(staff, li, Y)) + 0.5; ctx.moveTo(x - hw * 1.7, ly); ctx.lineTo(x + hw * 1.7, ly); }
        ctx.stroke();
        // couleur : jugée juste / manquée, en cours, attendue
        const j = this.judge?.(g.n);
        const sounding = g.n.time <= time && g.n.time + g.n.duration > time;
        let color = this.colors.ink;
        if (j === 'hit') color = `rgb(${this.colors.success.join(',')})`;
        else if (j === 'miss') color = `rgb(${this.colors.danger.join(',')})`;
        else if (sounding || (expected.has(g.n.pitch) && Math.abs(g.n.time - time) < 0.05)) color = `rgb(${this.colors.accent.join(',')})`;
        ctx.fillStyle = color;
        ctx.strokeStyle = color;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.35);
        ctx.beginPath();
        ctx.ellipse(0, 0, hw, s * 0.45, 0, 0, Math.PI * 2);
        if (g.value >= 2) { ctx.lineWidth = 1.6; ctx.stroke(); } else ctx.fill();
        ctx.restore();
        // points
        const dotted = [3, 1.5, 0.75, 0.375].includes(g.value);
        if (dotted) { ctx.beginPath(); ctx.arc(x + hw * 1.9, y - (g.sp.index % 2 === 0 ? s / 4 : 0), 1.6 * this.zoom, 0, Math.PI * 2); ctx.fill(); }
        // altération si différente de l'armure ou de la mesure en cours
        const k = `${g.sp.letter}:${g.sp.octave}:${staff}`;
        const current = state.has(k) ? state.get(k) : keyAlter(g.sp.letter, this.sf);
        if (g.sp.alter !== current) {
          ctx.textAlign = 'right';
          if (ACC[g.sp.alter]) musicText(ctx, ACC[g.sp.alter], x - hw * 1.4, y + s * 0.6, Math.round(s * 2));
          ctx.textAlign = 'left';
          state.set(k, g.sp.alter);
        }
        // doigté écrit
        if (g.n.finger) {
          ctx.font = `bold ${Math.round(10 * this.zoom)}px "Segoe UI", sans-serif`;
          ctx.fillStyle = `rgb(${this.colors.accent.join(',')})`;
          ctx.textAlign = 'center';
          ctx.fillText(String(g.n.finger), x, staff === 'treble' ? Math.min(Y.trebleTop, y) - s * 1.4 - (up ? 3.5 * s : 0) : Math.max(Y.bassBottom, y) + s * 2.2 + (up ? 0 : 3.5 * s));
          ctx.textAlign = 'left';
          ctx.fillStyle = color;
        }
      }
      // hampe et crochets (rondes : pas de hampe)
      if (value < 4) {
        const sx = up ? x + hw * 0.92 : x - hw * 0.92;
        const y0 = up ? maxY : minY;
        const y1 = up ? minY - 3.4 * s : maxY + 3.4 * s;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx, y0);
        ctx.lineTo(sx, y1);
        const flags = value <= 0.125 ? 3 : value <= 0.25 ? 2 : value <= 0.5 ? 1 : 0;
        for (let f = 0; f < flags; f++) {
          const fy = y1 + (up ? 1 : -1) * f * s * 0.8;
          ctx.moveTo(sx, fy);
          ctx.quadraticCurveTo(sx + s * 1.1, fy + (up ? 1 : -1) * s * 1.2, sx + s * 0.6, fy + (up ? 1 : -1) * s * 2.2);
        }
        ctx.stroke();
      }
    }
  }
}
