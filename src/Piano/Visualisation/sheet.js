// PianoMaster — Partition défilante horizontale (2.1, PROTOTYPE de gravure maison sur canevas)
// Dessine le modèle de partition (MIDI/Score/score-model.js) sur une seule ligne qui défile : clé et armure fixes à
// gauche, point de lecture fixe, notes, accords, SILENCES, points, altérations accidentelles (mémoire par mesure),
// lignes supplémentaires, hampes, crochets, LIGATURES, liaisons de prolongation, triolets, deux voix par portée,
// doigtés écrits. Couleurs : note jugée juste / manquée (évaluateur), notes attendues maintenant (étape en attente),
// notes de l'autre main (estompées), fausse note jouée (fantôme rouge au point de lecture).
// Prototype : la mise en page (sheet-layout.js) est séparée du dessin ; ce peintre pourra être remplacé par une
// bibliothèque de gravure (VexFlow, document 21 § S2) sans toucher au modèle ni à la synchronisation.
// Non dessiné : liaisons d'expression, nuances, articulations, pédale, ornements, changements de clé en cours de portée.

import { tx } from '../../Core/I18n/i18n.js';
import { fitGlyph, MUSIC_FONT } from '../Notation/glyphs.js';
import { keySignaturePositions } from '../Notation/staff.js';
import { layoutSheet, xAtTime, staffStep } from '../../MIDI/Score/sheet-layout.js';

const CLEF = { treble: '\u{1D11E}', bass: '\u{1D122}' };
const REST = { w: '\u{1D13B}', h: '\u{1D13C}', q: '\u{1D13D}', e: '\u{1D13E}', s: '\u{1D13F}', t: '\u{1D13F}' };
const ACC = { '-2': '\u{1D12B}', '-1': '♭', 0: '♮', 1: '♯', 2: '\u{1D12A}' };
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3];
const FONT = tx('"Segoe UI", system-ui, sans-serif');
const keyAlter = (letter, sf) => (sf > 0 ? (SHARP_ORDER.slice(0, sf).includes(letter) ? 1 : 0) : sf < 0 ? (FLAT_ORDER.slice(0, -sf).includes(letter) ? -1 : 0) : 0);
const FLAGS = { e: 1, s: 2, t: 3 };

export class SheetView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.doc = null;
    this.layout = null;
    this.zoom = 1;
    this.judge = null; // (noteId) → 'hit' | 'miss' | undefined
    this.activeHands = null; // Set des mains jouées par l'élève (les autres sont estompées)
    this.wrong = null;
    this.colors = { bg: '#f8f6f0', ink: '#1b1d27', accent: [139, 92, 246], success: [52, 211, 153], danger: [251, 113, 133], muted: '#8a8fa8' };
    this.resize();
  }

  setColors(c) { Object.assign(this.colors, c); }

  setScore(doc) {
    this.doc = doc;
    this.zoom = this.fitZoom();
    this.layout = doc ? layoutSheet(doc, { zoom: this.zoom }) : null;
    this.prepare();
  }

  /** Taille adaptée à la hauteur disponible : toutes les portées (et leurs lignes supplémentaires) restent visibles. */
  fitZoom() {
    if (!this.doc) return 1;
    const n = this.doc.staves.length;
    const needed = (n * 4 + (n - 1) * 10 + 14) * 9; // hauteur nécessaire à la taille 1 (interligne 9 px)
    return Math.max(0.7, Math.min(1.7, Math.floor((this.height / needed) * 20) / 20));
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.width = Math.max(200, r.width);
    this.height = Math.max(120, r.height);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    // nouvelle hauteur : nouvelle taille de gravure, donc nouvelle mise en page
    if (this.doc && Math.abs(this.fitZoom() - this.zoom) > 1e-6) this.setScore(this.doc);
  }

  /** Fausse note jouée : dessinée en rouge au point de lecture pendant un court instant. */
  flashWrong(pitch) { this.wrong = { pitch, at: performance.now() }; }

  /** Précalculs : altérations à écrire, sens des hampes, groupes de ligatures, suite de chaque voix (liaisons). */
  prepare() {
    this.acc = new Map();
    this.next = new Map();
    this.beams = new Map();
    this.stemUp = new Map();
    this.twoVoices = new Set();
    if (!this.doc) return;
    const { events, measures, staves } = this.doc;
    this.clefOf = new Map(staves.map((s) => [s.id, s.clef]));
    const lanes = new Map();
    const twoVoices = new Set();
    for (const e of events) {
      const k = `${e.staff}:${e.voice}`;
      if (!lanes.has(k)) lanes.set(k, []);
      lanes.get(k).push(e);
      if (e.voice === 2) twoVoices.add(`${e.staff}:${e.measure}`);
      if (e.beam) { if (!this.beams.has(e.beam)) this.beams.set(e.beam, []); this.beams.get(e.beam).push(e); }
    }
    for (const list of lanes.values()) list.forEach((e, i) => { if (list[i + 1]) this.next.set(e.id, list[i + 1]); });
    this.twoVoices = twoVoices; // portée × mesure à deux voix (calculé une fois, utilisé à chaque image)
    const avgStep = (e) => e.notes.reduce((a, n) => a + staffStep(n.letter, n.octave, this.clefOf.get(e.staff)), 0) / Math.max(1, e.notes.length);
    for (const e of events) {
      if (e.rest) continue;
      if (e.voice === 2) this.stemUp.set(e.id, false);
      else if (twoVoices.has(`${e.staff}:${e.measure}`)) this.stemUp.set(e.id, true);
      else this.stemUp.set(e.id, avgStep(e) < 4);
    }
    for (const group of this.beams.values()) {
      if (group[0].voice === 2 || twoVoices.has(`${group[0].staff}:${group[0].measure}`)) continue;
      const up = group.reduce((a, e) => a + avgStep(e), 0) / group.length < 4;
      for (const e of group) this.stemUp.set(e.id, up);
    }
    // altérations : armure de la mesure, puis mémoire par lettre et octave jusqu'à la barre de mesure
    let state = new Map();
    let cur = -1;
    for (const e of [...events].sort((a, b) => a.measure - b.measure || a.tick - b.tick)) {
      if (e.measure !== cur) { state = new Map(); cur = e.measure; }
      const sf = measures[e.measure].sf;
      e.notes.forEach((n, i) => {
        const k = `${e.staff}:${n.letter}:${n.octave}`;
        const have = state.has(k) ? state.get(k) : keyAlter(n.letter, sf);
        if (!n.tieStop && n.alter !== have) this.acc.set(`${e.id}:${i}`, ACC[n.alter]);
        state.set(k, n.alter);
      });
    }
  }

  geometry() {
    const s = 9 * this.zoom;
    const n = this.doc.staves.length;
    const total = n * 4 * s + (n - 1) * 10 * s + 12 * s;
    const top = Math.max(6 * s, (this.height - total) / 2 + 6 * s);
    const bottoms = this.doc.staves.map((st, i) => top + 4 * s + i * 14 * s);
    return { s, bottoms, top, bottom: bottoms[bottoms.length - 1] };
  }

  glyph(ch, x, y, size, color) {
    const { ctx } = this;
    const f = fitGlyph(ch, size, y);
    ctx.font = `${f.size}px ${MUSIC_FONT}`;
    if (color) ctx.fillStyle = color;
    ctx.fillText(ch, x, f.y);
  }

  /**
   * Dessine l'instant `time`. `step` : étape attendue maintenant (évaluateur : mode Attente, ou note manquée en mode
   * Jeu « arrêt puis reprise ») — ses notes sont désignées à l'avance.
   */
  draw(time, { step = null } = {}) {
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(0, 0, this.width, this.height);
    if (!this.doc || !this.layout) {
      ctx.fillStyle = this.colors.muted;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(tx('Partition indisponible pour ce contenu.'), 16, 28);
      return;
    }
    const z = this.zoom;
    const G = this.geometry();
    const { s } = G;
    const doc = this.doc;
    const curM = doc.measures[Math.max(0, doc.measures.findIndex((m) => m.endTime > time))] || doc.measures[0];
    const head = 46 * z + Math.abs(curM.sf) * 9 * z;
    const readX = Math.max(head + 50 * z, this.width * 0.3);
    const off = xAtTime(this.layout, time) - readX;
    const ink = this.colors.ink;
    const rgb = (c, a = 1) => `rgba(${c.join(',')},${a})`;
    const awaited = new Set();
    if (step) for (const n of step.notes) { const id = doc.eventOfNote.get(n.id); if (id != null) awaited.add(id); }

    // lignes des portées (toute la largeur)
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const b of G.bottoms) for (let l = 0; l < 5; l++) { const y = Math.round(b - l * s) + 0.5; ctx.moveTo(0, y); ctx.lineTo(this.width, y); }
    ctx.stroke();

    // contenu défilant
    ctx.save();
    ctx.beginPath();
    ctx.rect(head, 0, this.width - head, this.height);
    ctx.clip();
    const top = G.bottoms[0] - 4 * s;
    // étape attendue : bandeau derrière ses notes
    if (awaited.size) {
      const xs = [...awaited].map((id) => this.layout.eventX.get(id) - off);
      ctx.fillStyle = rgb(this.colors.accent, 0.14);
      ctx.fillRect(Math.min(...xs) - 12 * z, top - 3 * s, Math.max(...xs) - Math.min(...xs) + 24 * z, G.bottom - top + 6 * s);
    }
    for (const lm of this.layout.measures) {
      const x0 = lm.x - off;
      if (x0 > this.width || x0 + lm.w < head - 30) continue;
      const m = doc.measures[lm.index];
      const prev = doc.measures[lm.index - 1];
      // barre de fin de mesure, numéro
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(x0 + lm.w) + 0.5, top);
      ctx.lineTo(Math.round(x0 + lm.w) + 0.5, G.bottom);
      ctx.stroke();
      ctx.fillStyle = this.colors.muted;
      ctx.font = `${Math.round(9 * z)}px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(String(m.label || m.number), x0 + 2, top - 1.6 * s);
      // armure et chiffrage quand ils changent
      let hx = x0 + 6 * z;
      if (prev && prev.sf !== m.sf) { this.drawKey(m.sf, hx, G); hx += Math.abs(m.sf) * 9 * z; }
      if (!prev || prev.numerator !== m.numerator || prev.denominator !== m.denominator) {
        ctx.fillStyle = ink;
        ctx.font = `bold ${Math.round(s * 2.1)}px ${FONT}`;
        for (const b of G.bottoms) { ctx.fillText(String(m.numerator), hx + 2, b - 4 * s + s * 1.9); ctx.fillText(String(m.denominator), hx + 2, b - 4 * s + s * 3.9); }
      }
    }
    const visible = doc.events.filter((e) => { const x = this.layout.eventX.get(e.id) - off; return x > head - 40 && x < this.width + 40; });
    for (const e of visible) this.drawEvent(e, this.layout.eventX.get(e.id) - off, G, awaited.has(e.id));
    for (const group of this.beams.values()) {
      const x = this.layout.eventX.get(group[0].id) - off;
      if (x < this.width + 40 && this.layout.eventX.get(group[group.length - 1].id) - off > head - 40) this.drawBeam(group, off, G);
    }
    for (const e of visible) this.drawTies(e, off, G);
    ctx.restore();

    // en-tête fixe : clés et armure en vigueur
    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(0, 0, head, this.height);
    ctx.strokeStyle = ink;
    ctx.beginPath();
    for (const b of G.bottoms) for (let l = 0; l < 5; l++) { const y = Math.round(b - l * s) + 0.5; ctx.moveTo(4, y); ctx.lineTo(head, y); }
    ctx.moveTo(4.5, top); ctx.lineTo(4.5, G.bottom);
    ctx.stroke();
    doc.staves.forEach((st, i) => {
      const b = G.bottoms[i];
      ctx.textAlign = 'left';
      if (st.clef === 'treble') this.glyph(CLEF.treble, 8 * z, b + s * 0.9, Math.round(s * 4.6), ink);
      else this.glyph(CLEF.bass, 9 * z, b - 4 * s + s * 2.7, Math.round(s * 3.4), ink);
    });
    this.drawKey(curM.sf, 36 * z, G);

    // point de lecture
    ctx.fillStyle = rgb(this.colors.accent, 0.85);
    ctx.fillRect(readX - 1, top - 3 * s, 2, G.bottom - top + 6 * s);
    // fausse note : fantôme rouge au point de lecture
    if (this.wrong && performance.now() - this.wrong.at < 900) {
      const p = this.wrong.pitch;
      const idx = doc.staves.findIndex((st) => (p >= 60 ? st.clef === 'treble' : st.clef === 'bass'));
      const si = idx >= 0 ? idx : 0;
      const clef = doc.staves[si].clef;
      const letterPc = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][((p % 12) + 12) % 12];
      const octave = Math.floor(p / 12) - 1;
      const y = G.bottoms[si] - (staffStep(letterPc, octave, clef) * s) / 2;
      ctx.strokeStyle = rgb(this.colors.danger, 0.95);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(readX + 14 * z, y, s * 0.7, s * 0.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      if ([1, 3, 6, 8, 10].includes(((p % 12) + 12) % 12)) { ctx.textAlign = 'right'; this.glyph('♯', readX + 14 * z - s, y + s * 0.6, Math.round(s * 2), rgb(this.colors.danger)); ctx.textAlign = 'left'; }
    }
  }

  drawKey(sf, x, G) {
    const { s } = G;
    this.doc.staves.forEach((st, i) => {
      keySignaturePositions(sf, st.clef).forEach((k, j) => this.glyph(k.sign === 'sharp' ? '♯' : '♭', x + j * 9 * this.zoom, G.bottoms[i] - (k.position * s) / 2 + s * 0.75, Math.round(s * 2.2), this.colors.ink));
    });
  }

  noteColor(e, n, awaited) {
    const j = n.noteId != null ? this.judge?.(n.noteId) : null;
    if (j === 'hit') return `rgb(${this.colors.success.join(',')})`;
    if (j === 'miss') return `rgb(${this.colors.danger.join(',')})`;
    if (awaited) return `rgb(${this.colors.accent.join(',')})`;
    if (this.activeHands && n.hand && !this.activeHands.has(n.hand)) return this.colors.muted;
    return this.colors.ink;
  }

  stemTip(e, xs, ys, G) {
    const up = this.stemUp.get(e.id);
    return up ? Math.min(...ys) - 3.4 * G.s : Math.max(...ys) + 3.4 * G.s;
  }

  drawEvent(e, x, G, awaited) {
    const { ctx } = this;
    const { s } = G;
    const si = this.doc.staves.findIndex((st) => st.id === e.staff);
    const b = G.bottoms[si];
    const clef = this.doc.staves[si].clef;
    const yOf = (pos) => b - (pos * s) / 2;
    const twoVoices = this.twoVoices.has(`${e.staff}:${e.measure}`);
    if (e.rest) {
      const shift = twoVoices ? (e.voice === 2 ? 2 * s : -2 * s) : 0;
      const y = { w: yOf(6) + 2.6 * s * 0.9, h: yOf(4) + 1.35 * s * 0.9, q: yOf(4) + 1.4 * s * 0.9, e: yOf(4) + 1 * s * 0.9, s: yOf(4) + 1.4 * s * 0.9, t: yOf(4) + 1.4 * s * 0.9 }[e.type] + shift;
      ctx.textAlign = 'left';
      this.glyph(REST[e.type] || REST.q, x - 0.6 * s, y, Math.round(3.2 * s * 0.9), this.colors.muted);
      if (e.dots) { ctx.beginPath(); ctx.arc(x + s * 1.4, yOf(5) + shift, 1.5 * this.zoom, 0, Math.PI * 2); ctx.fill(); }
      return;
    }
    const hw = s * 0.62;
    const up = this.stemUp.get(e.id);
    const steps = e.notes.map((n) => staffStep(n.letter, n.octave, clef));
    // secondes dans un accord : têtes décalées de part et d'autre de la hampe
    const dx = steps.map(() => 0);
    for (let i = 1; i < steps.length; i++) if (steps[i] - steps[i - 1] === 1 && dx[i - 1] === 0) dx[i] = up ? 2 * hw * 0.92 : -2 * hw * 0.92;
    const ys = steps.map(yOf);
    e.notes.forEach((n, i) => {
      const pos = steps[i];
      const y = ys[i];
      const hx = x + dx[i];
      const color = this.noteColor(e, n, awaited && n.noteId != null);
      // lignes supplémentaires
      ctx.strokeStyle = this.colors.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let p = -2; p >= pos; p -= 2) { const ly = Math.round(yOf(p)) + 0.5; ctx.moveTo(hx - hw * 1.7, ly); ctx.lineTo(hx + hw * 1.7, ly); }
      for (let p = 10; p <= pos; p += 2) { const ly = Math.round(yOf(p)) + 0.5; ctx.moveTo(hx - hw * 1.7, ly); ctx.lineTo(hx + hw * 1.7, ly); }
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.save();
      ctx.translate(hx, y);
      ctx.rotate(-0.35);
      ctx.beginPath();
      ctx.ellipse(0, 0, hw, s * 0.44, 0, 0, Math.PI * 2);
      if (e.type === 'h' || e.type === 'w') { ctx.lineWidth = 1.6; ctx.stroke(); } else ctx.fill();
      ctx.restore();
      const acc = this.acc.get(`${e.id}:${i}`);
      if (acc) { ctx.textAlign = 'right'; this.glyph(acc, x - hw * 1.35 - (dx[i] < 0 ? 2 * hw : 0), y + s * 0.6, Math.round(s * 2), color); ctx.textAlign = 'left'; }
      if (e.dots) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + hw * 1.9 + Math.max(0, dx[i]), y - (pos % 2 === 0 ? s / 4 : 0), 1.6 * this.zoom, 0, Math.PI * 2); ctx.fill(); }
      if (n.finger && e.attack) {
        ctx.font = `bold ${Math.round(10 * this.zoom)}px ${FONT}`;
        ctx.fillStyle = `rgb(${this.colors.accent.join(',')})`;
        ctx.textAlign = 'center';
        ctx.fillText(String(n.finger), hx, clef === 'treble' && si === 0 ? Math.min(b - 4 * s, y) - s * 1.2 - (up ? 3.4 * s : 0) : Math.max(b, y) + s * 2.2 + (up ? 0 : 3.4 * s));
        ctx.textAlign = 'left';
      }
    });
    if (e.type === 'w') return;
    const color = this.noteColor(e, e.notes[0], awaited && e.attack);
    const sx = up ? x + hw * 0.92 : x - hw * 0.92;
    const tip = e.beam ? null : this.stemTip(e, [x], ys, G);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    if (tip != null) {
      ctx.beginPath();
      ctx.moveTo(sx, up ? Math.max(...ys) : Math.min(...ys));
      ctx.lineTo(sx, tip);
      for (let f = 0; f < (FLAGS[e.type] || 0); f++) {
        const fy = tip + (up ? 1 : -1) * f * s * 0.8;
        ctx.moveTo(sx, fy);
        ctx.quadraticCurveTo(sx + s * 1.1, fy + (up ? 1 : -1) * s * 1.2, sx + s * 0.6, fy + (up ? 1 : -1) * s * 2.2);
      }
      ctx.stroke();
      if (e.tuplet && !e.beam) { ctx.fillStyle = this.colors.muted; ctx.font = `italic ${Math.round(9 * this.zoom)}px ${FONT}`; ctx.fillText('3', sx - 3, tip + (up ? -4 : 12)); }
    }
  }

  drawBeam(group, off, G) {
    const { ctx } = this;
    const { s } = G;
    const hw = s * 0.62;
    const si = this.doc.staves.findIndex((st) => st.id === group[0].staff);
    const b = G.bottoms[si];
    const clef = this.doc.staves[si].clef;
    const up = this.stemUp.get(group[0].id);
    const all = group.flatMap((e) => e.notes.map((n) => b - (staffStep(n.letter, n.octave, clef) * s) / 2));
    const beamY = up ? Math.min(...all) - 3.4 * s : Math.max(...all) + 3.4 * s;
    const xs = group.map((e) => this.layout.eventX.get(e.id) - off + (up ? hw * 0.92 : -hw * 0.92));
    ctx.strokeStyle = this.colors.ink;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    group.forEach((e, i) => {
      const ys = e.notes.map((n) => b - (staffStep(n.letter, n.octave, clef) * s) / 2);
      ctx.moveTo(xs[i], up ? Math.max(...ys) : Math.min(...ys));
      ctx.lineTo(xs[i], beamY);
    });
    ctx.stroke();
    ctx.fillStyle = this.colors.ink;
    const th = s * 0.45;
    ctx.fillRect(xs[0], up ? beamY : beamY - th, xs[xs.length - 1] - xs[0] + 1, th);
    // seconde ligature : doubles croches voisines (ou crochet partiel pour une double croche isolée)
    const levels = { e: 1, s: 2, t: 3 };
    for (let lv = 2; lv <= 3; lv++) {
      const y = up ? beamY + (lv - 1) * s * 0.75 : beamY - th - (lv - 1) * s * 0.75;
      group.forEach((e, i) => {
        if ((levels[e.type] || 1) < lv) return;
        const nextOk = group[i + 1] && (levels[group[i + 1].type] || 1) >= lv;
        const prevOk = group[i - 1] && (levels[group[i - 1].type] || 1) >= lv;
        if (nextOk) ctx.fillRect(xs[i], y, xs[i + 1] - xs[i] + 1, th);
        else if (!prevOk) ctx.fillRect(i ? xs[i] - s : xs[i], y, s, th);
      });
    }
    if (group[0].tuplet) {
      ctx.fillStyle = this.colors.muted;
      ctx.font = `italic ${Math.round(9 * this.zoom)}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('3', (xs[0] + xs[xs.length - 1]) / 2, up ? beamY - 4 : beamY + 12);
      ctx.textAlign = 'left';
    }
  }

  drawTies(e, off, G) {
    const next = this.next.get(e.id);
    if (!next || e.rest) return;
    const { ctx } = this;
    const { s } = G;
    const si = this.doc.staves.findIndex((st) => st.id === e.staff);
    const clef = this.doc.staves[si].clef;
    const x1 = this.layout.eventX.get(e.id) - off + s * 0.8;
    const x2 = this.layout.eventX.get(next.id) - off - s * 0.8;
    const up = this.stemUp.get(e.id);
    ctx.strokeStyle = this.colors.ink;
    ctx.lineWidth = 1.1;
    for (const n of e.notes) {
      if (!n.tieStart) continue;
      const y = G.bottoms[si] - (staffStep(n.letter, n.octave, clef) * s) / 2 + (up ? s * 0.7 : -s * 0.7);
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.quadraticCurveTo((x1 + x2) / 2, y + (up ? s * 0.9 : -s * 0.9), x2, y);
      ctx.stroke();
    }
  }
}
