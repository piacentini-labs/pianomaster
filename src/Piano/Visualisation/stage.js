// PianoMaster — Piano › Visualisation
// Notes descendantes et clavier virtuel dessinés dans un seul canevas : synchronisation parfaite, fluide à 60 images/s.

import { tx } from '../../Core/I18n/i18n.js';
import { isBlack, noteName, namesShown, pitchClassName } from '../Notes/notes.js';
import { computeViewRange, followRange, outOfRange } from './view-range.js';
import { nameVisible } from '../../AI/adaptive.js';
import { drawKeyEffect, EFFECT_IDS } from './key-effects.js';

// plages fixes ou choisies note par note : jamais déplacées automatiquement
const NO_FOLLOW = new Set(['88', '76', '61', '49', 'midi', 'auto', 'custom']);
const BLACK_OFFSET = { 1: -0.12, 3: 0.12, 6: -0.14, 8: 0, 10: 0.14 };

function lowerBound(list, time) {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].time < time) lo = mid + 1; else hi = mid;
  }
  return lo;
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hexToRgb(color) {
  const c = color.trim();
  if (c.startsWith('#')) {
    let h = c.slice(1);
    if (h.length === 3) h = [...h].map((x) => x + x).join('');
    const n = parseInt(h.slice(0, 6), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = c.match(/(\d+(\.\d+)?)/g);
  return m ? m.slice(0, 3).map(Number) : [128, 128, 128];
}

const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;

/**
 * Couleurs par nom de note (option « couleur selon la note ») : même code sur les notes qui tombent et sur les touches.
 * Touches noires : couleur intermédiaire entre leurs deux voisines blanches. Palettes vives (enfants) ou douces.
 */
export const NOTE_PALETTES = {
  vive: { label: tx('Vive (arc-en-ciel)'), white: { 0: [239, 68, 68], 2: [249, 146, 34], 4: [234, 200, 32], 5: [52, 199, 89], 7: [56, 152, 236], 9: [99, 102, 241], 11: [168, 85, 247] } },
  douce: { label: tx('Douce (pastel)'), white: { 0: [248, 150, 150], 2: [250, 190, 130], 4: [240, 220, 120], 5: [150, 220, 160], 7: [140, 190, 240], 9: [170, 170, 240], 11: [205, 160, 240] } },
};
export function pitchColor(pitch, palette = 'vive') {
  const pal = (NOTE_PALETTES[palette] || NOTE_PALETTES.vive).white;
  const pc = ((pitch % 12) + 12) % 12;
  if (pal[pc]) return pal[pc];
  return pal[(pc + 11) % 12].map((v, i) => Math.round((v + pal[(pc + 1) % 12][i]) / 2));
}
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
const FONT = tx('"Segoe UI Variable Text", "Segoe UI", sans-serif');

/** Écrit un texte centré en réduisant la police pour qu'il tienne dans la largeur (noms combinés « C/Do » sur touches étroites). */
function fitText(ctx, text, cx, y, maxW, size, weight = 600, minSize = 6.5) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > minSize && ctx.measureText(text).width > maxW) {
    s -= 0.5;
    ctx.font = `${weight} ${s}px ${FONT}`;
  }
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, y);
  ctx.textAlign = 'left';
}

/** Doigté (1 = pouce … 5 = auriculaire) : numéro dans un cercle blanc cerclé de la couleur de la main. */
function fingerBadge(ctx, cx, cy, finger, ring, r = 7.5) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = ring;
  ctx.stroke();
  ctx.fillStyle = '#141826';
  ctx.font = `800 ${Math.round(r * 1.35)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(finger), cx, cy + r * 0.47);
  ctx.textAlign = 'left';
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
    this.options = {
      fallSeconds: 3, showNoteNames: true, keyLabels: 'c', showFingers: true, showMeasures: true, keyboardRange: 'auto',
      keyboardHeight: 150, particles: true, noteNames: 'fr', octaveStyle: 'intl', showPedal: true, animations: true,
      rangeLow: 48, rangeHigh: 84, rangeShift: 0, rangeFollow: true, rangeLocked: false,
    };
    this.onRangeChange = null;
    this.song = null;
    this.range = [36, 96];
    this.pressed = new Map();
    this.pressedAt = new Map(); // instant d'appui de chaque touche tenue (effet flamme)
    this.flash = new Map();
    this.expected = new Map();
    this.expectedFingers = new Map(); // hauteur attendue → doigté connu (1 à 5)
    this.activeHands = null; // mains travaillées par l'élève (null = toutes affichées normalement)
    this.particles = [];
    this.rings = []; // halos (effet sobre de réussite)
    this.loop = null;
    this.judge = null;
    this.userPedal = false;
    this.colors = {};
    this.lastFrame = performance.now();
    this.resize();
  }

  setOptions(o) {
    Object.assign(this.options, o);
    this.computeRange();
    this.layout();
  }

  setColors(style) {
    const get = (name, fallback) => (style.getPropertyValue(name) || fallback).trim() || fallback;
    this.colors = {
      bg: get('--waterfall-bg', '#0b0d17'),
      grid: get('--grid-line', 'rgba(255,255,255,0.08)'),
      text: get('--text', '#e8eaf6'),
      muted: get('--text-muted', '#9aa3c7'),
      accent: hexToRgb(get('--accent', '#8b5cf6')),
      played: hexToRgb(get('--played', get('--accent', '#8b5cf6'))),
      right: hexToRgb(get('--right-hand', '#22d3ee')),
      left: hexToRgb(get('--left-hand', '#f472b6')),
      accomp: hexToRgb(get('--accomp', '#64748b')),
      success: hexToRgb(get('--success', '#34d399')),
      danger: hexToRgb(get('--danger', '#fb7185')),
      keyWhite: hexToRgb(get('--key-white', '#f4f5fa')),
      keyBlack: hexToRgb(get('--key-black', '#14161f')),
      lane: get('--lane', 'rgba(255,255,255,0.025)'),
    };
  }

  setSong(song) {
    this.song = song;
    this.maxDuration = song ? song.notes.reduce((m, n) => Math.max(m, n.duration), 0) : 0;
    this.computeRange();
    this.layout();
  }

  computeRange() {
    this.range = computeViewRange(this.options, this.song);
    this.onRangeChange?.(this.range);
  }

  /** Recentrage sur les notes sur le point d'être jouées (si activé et si la plage n'est pas verrouillée). */
  follow(time) {
    const o = this.options;
    if (!this.song || !o.rangeFollow || o.rangeLocked || NO_FOLLOW.has(o.keyboardRange)) return;
    const pitches = [];
    const notes = this.song.notes;
    const horizon = time + Math.min(2.5, o.fallSeconds * 0.7);
    for (let i = lowerBound(notes, time - 0.05); i < notes.length && notes[i].time <= horizon; i++) if (notes[i].hand !== 'M') pitches.push(notes[i].pitch);
    for (const p of this.expected.keys()) pitches.push(p);
    const next = followRange(this.range, pitches);
    if (next[0] !== this.range[0] || next[1] !== this.range[1]) {
      this.range = next;
      this.layout();
      this.onRangeChange?.(this.range);
    }
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = window.devicePixelRatio || 1;
    this.width = Math.max(100, rect.width);
    this.height = Math.max(100, rect.height);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.layout();
  }

  layout() {
    const [lo, hi] = this.range;
    const whites = [];
    for (let p = lo; p <= hi; p++) if (!isBlack(p)) whites.push(p);
    this.whiteCount = whites.length;
    // largeur occupée par le clavier et les couloirs de notes (centrés) : 40 à 100 % de la zone de jeu
    const usable = this.width * Math.max(0.4, Math.min(1, (this.options.keyboardWidth ?? 100) / 100));
    const x0 = (this.width - usable) / 2;
    this.x0 = x0;
    this.usable = usable;
    const ww = usable / Math.max(1, whites.length);
    this.ww = ww;
    this.bw = ww * 0.6;
    // 2.1 : partition défilante — le canevas ne montre que le clavier (aucune note qui tombe)
    this.kh = this.options.keyboardOnly ? this.height : Math.min(this.options.keyboardHeight, this.height * 0.42);
    this.hitY = this.height - this.kh;
    this.keys = new Map();
    let wi = 0;
    for (let p = lo; p <= hi; p++) {
      if (!isBlack(p)) {
        this.keys.set(p, { x: x0 + wi * ww, w: ww, black: false });
        wi++;
      } else {
        const off = BLACK_OFFSET[p % 12] || 0;
        this.keys.set(p, { x: x0 + wi * ww - this.bw / 2 + off * this.bw, w: this.bw, black: true });
      }
    }
  }

  pitchAt(x, y) {
    if (y < this.hitY) return null;
    const blackH = this.kh * 0.63;
    if (y < this.hitY + blackH) for (const [p, k] of this.keys) if (k.black && x >= k.x && x <= k.x + k.w) return p;
    for (const [p, k] of this.keys) if (!k.black && x >= k.x && x <= k.x + k.w) return p;
    return null;
  }

  press(pitch, state = 'neutral') {
    this.pressed.set(pitch, state);
    if (!this.pressedAt.has(pitch)) this.pressedAt.set(pitch, performance.now());
  }

  release(pitch) {
    this.pressed.delete(pitch);
    this.pressedAt.delete(pitch);
  }

  /**
   * Flamme au-dessus des touches tenues par l'élève : petite au début, plus haute et plus vive à mesure que la note
   * est maintenue (pleine intensité après 1,5 s). Légère, désactivable (Affichage › Flamme des notes tenues), coupée
   * si les animations sont réduites.
   */
  drawFlames(now) {
    if (!this.options.flame || !this.options.animations || !this.pressed.size) return;
    const { ctx } = this;
    const style = EFFECT_IDS.includes(this.options.holdEffect) ? this.options.holdEffect : 'flame';
    for (const [p, state] of this.pressed) {
      const k = this.keys.get(p);
      if (!k || state === 'wrong') continue;
      const held = (now - (this.pressedAt.get(p) ?? now)) / 1000;
      // 2.0 : effets communs aux deux claviers (Piano/Visualisation/key-effects.js) : flamme, halo, impulsion,
      // particules, onde — dessinés au-dessus de la ligne de frappe, jamais sur la touche (lisibilité des noms)
      const color = state === 'hit' ? this.colors.success : (style === 'glow' ? this.colors.played : null) || this.colors.accent;
      drawKeyEffect(ctx, style, { cx: k.x + k.w / 2, baseY: this.hitY - 1, width: k.w, held, now, color, space: Math.min(70, this.hitY * 0.35), seed: p });
    }
  }

  /** Effet lumineux bref sur une touche (réussite / erreur). */
  pulse(pitch, kind) {
    this.flash.set(pitch, { kind, at: performance.now() });
    const k = this.keys.get(pitch);
    if (!k || !this.options.particles || !this.options.animations) return;
    const color = kind === 'wrong' ? this.colors.danger : this.colors.success;
    // style sobre : un halo qui s'élargit et s'efface (une seule forme, sans dispersion)
    if (this.options.hitEffect === 'halo') {
      this.rings.push({ x: k.x + k.w / 2, y: this.hitY, r0: Math.max(6, k.w / 2), age: 0, life: 0.45, color });
      return;
    }
    for (let i = 0; i < (kind === 'wrong' ? 6 : 12); i++) {
      this.particles.push({
        x: k.x + k.w / 2 + (Math.random() - 0.5) * k.w * 0.6, y: this.hitY - 2,
        vx: (Math.random() - 0.5) * 90, vy: -60 - Math.random() * 160, life: 0.5 + Math.random() * 0.5, age: 0, color, size: 1.5 + Math.random() * 2.5,
      });
    }
  }

  colorFor(n) {
    if (this.options.noteColors === 'pitch' && n.hand !== 'A') return pitchColor(n.pitch, this.options.notePalette);
    if (n.hand === 'R') return this.colors.right;
    if (n.hand === 'L') return this.colors.left;
    return this.colors.accomp;
  }

  draw(time, { soundingAuto = new Set(), pedal = false, speed = 1 } = {}) {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.follow(time);
    const { ctx, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const W = this.width;
    const H = this.height;
    const hitY = this.hitY;
    const pps = hitY / this.options.fallSeconds;

    // fond et couloirs
    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(0, 0, W, hitY);
    ctx.fillStyle = this.colors.lane;
    for (const [p, k] of this.keys) if (k.black) ctx.fillRect(k.x, 0, k.w, hitY);
    ctx.strokeStyle = this.colors.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const [p, k] of this.keys) if (!k.black && (p % 12 === 0 || p % 12 === 5)) {
      ctx.moveTo(Math.round(k.x) + 0.5, 0);
      ctx.lineTo(Math.round(k.x) + 0.5, hitY);
    }
    ctx.stroke();

    const song = this.song;
    if (song) {
      const tEnd = time + this.options.fallSeconds + 0.1;
      // boucle
      if (this.loop) {
        const y1 = hitY - (this.loop.end - time) * pps;
        const y0 = hitY - (this.loop.start - time) * pps;
        ctx.fillStyle = rgba(this.colors.accent, 0.08);
        ctx.fillRect(0, Math.max(0, y1), W, Math.min(hitY, y0) - Math.max(0, y1));
        ctx.fillStyle = rgba(this.colors.accent, 0.8);
        for (const [y, label] of [[y0, 'A'], [y1, 'B']]) if (y >= 0 && y <= hitY) {
          ctx.fillRect(0, y - 1, W, 2);
          ctx.font = tx('600 11px "Segoe UI Variable Text", "Segoe UI", sans-serif');
          ctx.fillText(label, W - 18, y - 5);
        }
      }
      // mesures
      if (this.options.showMeasures) {
        ctx.font = tx('600 10px "Segoe UI Variable Text", "Segoe UI", sans-serif');
        for (const m of song.measures) {
          if (m.time < time - 0.01) continue;
          if (m.time > tEnd) break;
          const y = Math.round(hitY - (m.time - time) * pps) + 0.5;
          ctx.strokeStyle = this.colors.grid;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(W, y);
          ctx.stroke();
          ctx.fillStyle = this.colors.muted;
          ctx.fillText(String(m.number), 6, y - 4);
        }
      }
      // notes
      const notes = song.notes;
      const start = lowerBound(notes, time - this.maxDuration - 0.1);
      const pulseT = (Math.sin(now / 180) + 1) / 2;
      for (let i = start; i < notes.length; i++) {
        const n = notes[i];
        if (n.time > tEnd) break;
        if (n.hand === 'M') continue;
        const k = this.keys.get(n.pitch);
        if (!k) continue;
        const yBottom = hitY - (n.time - time) * pps;
        const yTop = hitY - (n.time + n.duration - time) * pps;
        if (yTop > hitY || yBottom < 0) continue;
        let base = this.colorFor(n);
        const j = this.judge?.(n);
        if (j === 'hit') base = mix(base, this.colors.success, 0.65);
        else if (j === 'miss') base = mix(base, this.colors.danger, 0.7);
        const sounding = n.time <= time && n.time + n.duration > time;
        const waiting = this.expected.has(n.pitch) && Math.abs(n.time - time) < 0.02;
        const pad = k.black ? 1 : 2;
        const x = k.x + pad;
        const w = k.w - pad * 2;
        const y = Math.max(-4, yTop);
        const h = Math.min(hitY, yBottom) - y;
        if (h <= 0) continue;
        // main non travaillée (jouée par l'ordinateur ou par personne) : atténuée, pour isoler visuellement la main choisie
        const practiced = !this.activeHands || this.activeHands.has(n.hand);
        const alpha = n.hand === 'A' ? 0.55 : practiced ? 1 : 0.38;
        if ((sounding || waiting) && this.options.animations) {
          ctx.shadowColor = rgba(base, 0.9);
          ctx.shadowBlur = waiting ? 10 + 12 * pulseT : 14;
        }
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        const light = mix(base, [255, 255, 255], sounding ? 0.45 : 0.22);
        g.addColorStop(0, rgba(light, alpha));
        g.addColorStop(1, rgba(base, alpha));
        ctx.fillStyle = g;
        roundRect(ctx, x, y, w, h, Math.min(6, w / 3));
        ctx.fill();
        ctx.shadowBlur = 0;
        // main gauche : hachures discrètes, pour ne jamais distinguer les mains par la seule couleur
        if (n.hand === 'L' && this.options.handPattern !== false && w > 6) {
          ctx.save();
          roundRect(ctx, x, y, w, h, Math.min(6, w / 3));
          ctx.clip();
          ctx.strokeStyle = `rgba(255,255,255,${0.22 * alpha})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (let d = -w; d < h; d += 7) { ctx.moveTo(x, y + d); ctx.lineTo(x + w, y + d + w); }
          ctx.stroke();
          ctx.restore();
        }
        if (waiting) {
          ctx.strokeStyle = rgba([255, 255, 255], 0.5 + 0.5 * pulseT);
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        // nom de la note (en bas) et doigté (cercle au-dessus) : deux informations distinctes, affichées ensemble si la place le permet
        if (h > 18 && w > 12) {
          const bottom = Math.min(hitY, yBottom);
          const finger = this.options.showFingers && n.finger ? n.finger : null;
          const name = this.options.showNoteNames && namesShown(this.options.noteNames) && nameVisible(n, this.options.nameFade || 0)
            ? noteName(n.pitch, { lang: this.options.noteNames, octave: false }) : null;
          const both = finger && name && h >= 36;
          if (name && (!finger || both) && h > 22) {
            ctx.fillStyle = 'rgba(10,12,20,0.78)';
            fitText(ctx, name, x + w / 2, bottom - 6, w - 3, w > 22 ? 10 : 8, 700);
          }
          if (finger) fingerBadge(ctx, x + w / 2, bottom - (both ? 26 : 11), finger, rgba(mix(base, [0, 0, 0], 0.25), 1), Math.min(7.5, w / 2 - 1));
        }
      }
    }

    // ligne de frappe
    const lg = ctx.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, rgba(this.colors.accent, 0.2));
    lg.addColorStop(0.5, rgba(this.colors.accent, 0.95));
    lg.addColorStop(1, rgba(this.colors.accent, 0.2));
    ctx.fillStyle = lg;
    ctx.fillRect(0, hitY - 2, W, 3);

    // particules
    if (this.particles.length) {
      for (const p of this.particles) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 220 * dt;
        ctx.fillStyle = rgba(p.color, Math.max(0, 1 - p.age / p.life));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      this.particles = this.particles.filter((p) => p.age < p.life && p.y < hitY + 4);
    }
    if (this.rings.length) {
      for (const g of this.rings) {
        g.age += dt;
        const t = Math.min(1, g.age / g.life);
        ctx.strokeStyle = rgba(g.color, 0.8 * (1 - t));
        ctx.lineWidth = 3 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r0 + 22 * t, Math.PI, 2 * Math.PI);
        ctx.stroke();
      }
      this.rings = this.rings.filter((g) => g.age < g.life);
    }

    this.drawFlames(now);
    this.drawKeyboard(soundingAuto, now);
    if (song) this.drawOutOfRange(time);

    if (this.options.showPedal && (pedal || this.userPedal)) {
      ctx.fillStyle = rgba(this.colors.accent, 0.85);
      roundRect(ctx, 10, hitY - 30, 64, 20, 10);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = tx('600 11px "Segoe UI Variable Text", "Segoe UI", sans-serif');
      ctx.fillText(tx('Pédale'), 21, hitY - 16);
    }
    // légende incrustée (enregistrement vidéo : titre, mesure, vitesse — le HUD HTML n'est pas capturé)
    if (this.caption) {
      ctx.font = tx('600 13px "Segoe UI Variable Text", "Segoe UI", sans-serif');
      const w = ctx.measureText(this.caption).width + 20;
      ctx.fillStyle = 'rgba(10,12,22,0.6)';
      roundRect(ctx, 10, 10, w, 26, 13);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(this.caption, 20, 28);
    }
  }

  /** Indicateurs latéraux : notes visibles (ou attendues) hors de la plage affichée — rien n'est caché sans le dire. */
  drawOutOfRange(time) {
    const notes = [];
    const list = this.song.notes;
    const end = time + this.options.fallSeconds;
    for (let i = lowerBound(list, time - 0.05); i < list.length && list[i].time <= end; i++) if (list[i].hand !== 'M') notes.push(list[i]);
    const { below, above } = outOfRange(notes, this.range);
    const expBelow = [...this.expected.keys()].some((p) => p < this.range[0]);
    const expAbove = [...this.expected.keys()].some((p) => p > this.range[1]);
    this.outside = { below, above, expBelow, expAbove };
    const { ctx } = this;
    ctx.font = tx('700 12px "Segoe UI Variable Text", "Segoe UI", sans-serif');
    const pill = (x, text, urgent, alignRight) => {
      const w = ctx.measureText(text).width + 18;
      const px = alignRight ? x - w : x;
      const y = this.hitY - 58;
      ctx.fillStyle = urgent ? rgba(this.colors.danger, 0.92) : 'rgba(10,12,22,0.72)';
      roundRect(ctx, px, y, w, 22, 11);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText(text, px + 9, y + 15);
    };
    if (below || expBelow) pill(8, `◀ ${expBelow ? tx('note attendue plus grave') : tx`${below} note${below > 1 ? 's' : ''} plus grave${below > 1 ? 's' : ''}`}`, expBelow, false);
    if (above || expAbove) pill(this.width - 8, `${expAbove ? tx('note attendue plus aiguë') : tx`${above} note${above > 1 ? 's' : ''} plus aiguë${above > 1 ? 's' : ''}`} ▶`, expAbove, true);
  }

  keyFill(pitch, black, soundingAuto, now) {
    const state = this.pressed.get(pitch);
    if (state) {
      if (state === 'wrong') return this.colors.danger;
      if (state === 'hit') return this.colors.success;
      if (this.options.noteColors === 'pitch') return pitchColor(pitch, this.options.notePalette);
      return this.colors.played || this.colors.accent;
    }
    const auto = soundingAuto.get?.(pitch);
    if (auto) return mix(auto === 'L' ? this.colors.left : auto === 'R' ? this.colors.right : this.colors.accomp, black ? this.colors.keyBlack : this.colors.keyWhite, 0.25);
    return null;
  }

  drawKeyboard(soundingAuto, now) {
    const { ctx } = this;
    const y0 = this.hitY + 1;
    const kh = this.kh - 1;
    const pulse = (Math.sin(now / 160) + 1) / 2;
    // notation des touches : propre au clavier si elle est choisie, sinon celle des notes qui tombent
    const keyLang = this.options.keyNoteNames && this.options.keyNoteNames !== 'same' ? this.options.keyNoteNames : this.options.noteNames;
    ctx.fillStyle = this.colors.bg;
    ctx.fillRect(0, y0, this.width, kh);
    ctx.fillStyle = rgba(this.colors.keyBlack, 1);
    ctx.fillRect(this.x0, y0, this.usable, kh);
    for (const [p, k] of this.keys) {
      if (k.black) continue;
      const fill = this.keyFill(p, false, soundingAuto, now);
      // touche enfoncée : légèrement plus basse et ombrée en haut (appui réel ou simulé)
      const down = fill ? 3 : 0;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + kh);
      const base = fill || this.colors.keyWhite;
      g.addColorStop(0, rgba(mix(base, [0, 0, 0], fill ? 0.3 : 0.08), 1));
      g.addColorStop(fill ? 0.18 : 0.85, rgba(base, 1));
      g.addColorStop(1, rgba(mix(base, [0, 0, 0], 0.18), 1));
      ctx.fillStyle = g;
      roundRect(ctx, k.x + 0.75, y0 + down, k.w - 1.5, kh - 1 - down, 4);
      ctx.fill();
      // couleur selon la note : bande colorée au bas de la touche (même code que les notes qui tombent)
      if (this.options.noteColors === 'pitch' && !fill && k.w > 6) {
        ctx.fillStyle = rgba(pitchColor(p, this.options.notePalette), 0.9);
        roundRect(ctx, k.x + 2, y0 + kh - 6, k.w - 4, 4, 2);
        ctx.fill();
      }
      this.stateMark(p, k, y0 + kh * 0.47);
      this.drawExpected(p, k, y0, kh, pulse);
      this.drawFlash(p, k, y0, kh, now);
      this.drawAutoMark(p, k, y0 + kh - 30, soundingAuto);
      this.drawHint(p, k, y0 + kh * 0.66 + down, false, Boolean(fill));
      // repères : aucun / les Do (repères d'octave, avec numéro) / toutes les touches blanches / toutes les touches ;
      // notation « aucun nom » : les repères d'octave restent visibles sous forme de point, sans nom
      const all = this.options.keyLabels === 'all' || this.options.keyLabels === 'every';
      const label = all || (this.options.keyLabels === 'c' && p % 12 === 0);
      if (label && k.w > 11) {
        ctx.fillStyle = fill ? '#fff' : 'rgba(40,44,60,0.7)';
        if (!namesShown(keyLang)) {
          if (p % 12 === 0) {
            ctx.beginPath();
            ctx.arc(k.x + k.w / 2, y0 + kh - 13, Math.min(3.5, k.w / 6), 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const text = all && p % 12 !== 0
            ? noteName(p, { lang: keyLang, octave: false })
            : noteName(p, { lang: keyLang, octaveStyle: this.options.octaveStyle });
          fitText(ctx, text, k.x + k.w / 2, y0 + kh - 9, k.w - 2, Math.min(11, k.w * 0.42), 600);
        }
      }
    }
    const bh = kh * 0.63;
    for (const [p, k] of this.keys) {
      if (!k.black) continue;
      const fill = this.keyFill(p, true, soundingAuto, now);
      const base = fill || this.colors.keyBlack;
      const g = ctx.createLinearGradient(0, y0, 0, y0 + bh);
      g.addColorStop(0, rgba(mix(base, [255, 255, 255], 0.12), 1));
      g.addColorStop(0.9, rgba(base, 1));
      g.addColorStop(1, rgba(mix(base, [255, 255, 255], fill ? 0.05 : 0.2), 1));
      ctx.fillStyle = g;
      // touche noire enfoncée : son reflet inférieur disparaît et elle « rentre » de 2 px
      roundRect(ctx, k.x + (fill ? 0.5 : 0), y0 - 1, k.w - (fill ? 1 : 0), bh - (fill ? 2 : 0), 3);
      ctx.fill();
      if (this.options.noteColors === 'pitch' && !fill && k.w > 5) {
        ctx.fillStyle = rgba(pitchColor(p, this.options.notePalette), 0.9);
        roundRect(ctx, k.x + 2, y0 + bh - 9, k.w - 4, 4, 2);
        ctx.fill();
      }
      this.stateMark(p, k, y0 + bh * 0.62);
      this.drawExpected(p, k, y0, bh, pulse);
      this.drawFlash(p, k, y0, bh, now);
      this.drawAutoMark(p, k, y0 + bh - 26, soundingAuto);
      this.drawHint(p, k, y0 + bh - 16, true, Boolean(fill));
      // « toutes les touches » : nom des touches noires (dièse et bémol : C♯ / D♭), en blanc sur la touche
      if (this.options.keyLabels === 'every' && namesShown(keyLang) && k.w > 9) {
        ctx.fillStyle = fill ? '#fff' : 'rgba(235,238,250,0.85)';
        const size = Math.min(10, k.w * 0.4);
        // dans le haut de la touche : le bas reste libre pour la lettre du clavier d'ordinateur
        fitText(ctx, pitchClassName(p, { lang: keyLang }), k.x + k.w / 2, y0 + bh * 0.3, k.w - 1, size, 600);
        fitText(ctx, pitchClassName(p, { lang: keyLang, flats: true }), k.x + k.w / 2, y0 + bh * 0.3 + size + 3, k.w - 1, size, 600);
      }
    }
    // feutre
    ctx.fillStyle = rgba(this.colors.accent, 0.55);
    ctx.fillRect(this.x0, y0, this.usable, 2);
  }

  /** Note juste ou fausse : ✓ ou ✗ sur la touche, en plus de la couleur (jamais la couleur seule). */
  stateMark(p, k, y) {
    const state = this.pressed.get(p);
    if ((state !== 'hit' && state !== 'wrong') || k.w < 9) return;
    const { ctx } = this;
    ctx.fillStyle = '#ffffff';
    fitText(ctx, state === 'hit' ? '✓' : '✗', k.x + k.w / 2, y, k.w - 2, Math.min(14, k.w * 0.6), 800);
  }

  /**
   * Distinction visuelle : une touche jouée par le logiciel porte un petit losange (couleur de la main) ;
   * une touche jouée par l'élève est entièrement colorée et s'enfonce (voir keyFill).
   */
  drawAutoMark(p, k, y, soundingAuto) {
    const hand = soundingAuto.get?.(p);
    if (!hand || this.pressed.has(p) || k.w < 8) return;
    const c = hand === 'L' ? this.colors.left : hand === 'R' ? this.colors.right : this.colors.accomp;
    const { ctx } = this;
    const cx = k.x + k.w / 2;
    const r = Math.min(5, k.w / 4);
    ctx.fillStyle = rgba(mix(c, [0, 0, 0], 0.15), 1);
    ctx.beginPath();
    ctx.moveTo(cx, y - r);
    ctx.lineTo(cx + r, y);
    ctx.lineTo(cx, y + r);
    ctx.lineTo(cx - r, y);
    ctx.closePath();
    ctx.fill();
  }

  /** Lettre du clavier d'ordinateur qui joue cette touche (petite étiquette). */
  drawHint(p, k, y, black, pressed) {
    const label = this.keyHints?.get(p);
    if (!label || k.w < 12) return;
    const { ctx } = this;
    const w = Math.min(k.w - 4, 18);
    const x = k.x + (k.w - w) / 2;
    ctx.fillStyle = black ? 'rgba(255,255,255,0.16)' : pressed ? 'rgba(255,255,255,0.35)' : 'rgba(30,34,52,0.09)';
    roundRect(ctx, x, y, w, 14, 4);
    ctx.fill();
    ctx.fillStyle = black ? 'rgba(255,255,255,0.85)' : pressed ? '#fff' : 'rgba(40,44,60,0.75)';
    ctx.font = tx('700 9.5px "Segoe UI Variable Text", "Segoe UI", sans-serif');
    ctx.textAlign = 'center';
    ctx.fillText(label, k.x + k.w / 2, y + 10.5);
    ctx.textAlign = 'left';
  }

  drawExpected(p, k, y0, h, pulse) {
    const hand = this.expected.get(p);
    if (!hand || this.pressed.has(p)) return;
    const c = hand === 'L' ? this.colors.left : this.colors.right;
    this.ctx.fillStyle = rgba(c, 0.25 + 0.35 * pulse);
    roundRect(this.ctx, k.x + 2, y0 + h * 0.55, k.w - 4, h * 0.42, 4);
    this.ctx.fill();
    // doigté conseillé (s'il est connu) sur la touche attendue
    const finger = this.options.showFingers ? this.expectedFingers.get(p) : null;
    if (finger && k.w >= 12) fingerBadge(this.ctx, k.x + k.w / 2, y0 + h * 0.4, finger, rgba(c, 1), Math.min(8, k.w / 2 - 1));
  }

  drawFlash(p, k, y0, h, now) {
    const f = this.flash.get(p);
    if (!f) return;
    const age = (now - f.at) / 350;
    if (age >= 1) {
      this.flash.delete(p);
      return;
    }
    const c = f.kind === 'wrong' ? this.colors.danger : this.colors.success;
    this.ctx.fillStyle = rgba(c, 0.55 * (1 - age));
    roundRect(this.ctx, k.x + 1, y0, k.w - 2, h, 4);
    this.ctx.fill();
  }
}
