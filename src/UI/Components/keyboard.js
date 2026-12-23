// PianoMaster — Composant « petit clavier » (SVG) pour les leçons, les gammes et le diagnostic MIDI.
// Jouable à la souris et au toucher ; les touches peuvent être marquées (attendues, justes, fausses, gamme…) et
// étiquetées. Les notes reçues d'un clavier MIDI ou du clavier d'ordinateur s'affichent via press() / release().

import { tx } from '../../Core/I18n/i18n.js';
import { isBlack, noteName, TEXT_NOTATION } from '../../Piano/Notes/notes.js';
import { esc } from './ui.js';
import { drawKeyEffect, effectApplies, effectsActive, keyEffects, onKeyEffects } from '../../Piano/Visualisation/key-effects.js';

const BLACK_SHIFT = { 1: -0.15, 3: 0.15, 6: -0.18, 8: 0, 10: 0.18 };
/** Bande réservée au-dessus des touches pour les effets (px) : l'effet ne recouvre jamais une consigne ni une touche. */
export const FX_SPACE = 34;

export class KeyboardView {
  /**
   * @param {HTMLElement} host élément qui reçoit le clavier
   * @param {{ low?: number, high?: number, labels?: 'none'|'c'|'all'|'pitch', lang?: string, octaveStyle?: string, height?: number, onPress?: Function, onRelease?: Function, effects?: boolean }} o
   */
  constructor(host, o = {}) {
    this.host = host;
    this.o = { low: 48, high: 72, labels: 'c', lang: TEXT_NOTATION, octaveStyle: 'intl', height: 150, effects: true, ...o };
    this.marks = new Map(); // hauteur → classe CSS
    this.texts = new Map(); // hauteur → texte affiché sur la touche
    this.pressed = new Map(); // hauteur → état ('user' | 'hit' | 'wrong' | 'demo')
    this.pressedAt = new Map(); // hauteur → instant d'appui (effets des touches tenues, 2.0)
    this.fxRaf = 0;
    // réglage modifié : la bande et l'animation suivent ; un clavier retiré de la page se désabonne de lui-même.
    // 2.2 : référence faible — l'abonnement global retenait chaque clavier créé, et avec lui toute la page quittée
    // (mesuré dans Electron : 300 à 700 nœuds DOM conservés à chaque visite des pages à clavier)
    const self = new WeakRef(this);
    const off = onKeyEffects(() => {
      const kb = self.deref();
      if (!kb || (kb.svg && !kb.svg.isConnected)) { off(); return; }
      kb.syncFx();
    });
    this.offFx = off;
    this.render();
  }

  /** Effets visibles pour ce clavier ? (réglage global, animations permises, option du clavier) */
  fxOn() { return this.o.effects !== false && effectsActive(keyEffects()); }

  /** Bande d'effets et boucle d'animation selon le réglage courant. */
  syncFx() {
    if (!this.wrap) return;
    this.wrap.style.paddingTop = this.fxOn() ? `${FX_SPACE}px` : '0px';
    this.fxCanvas.classList.toggle('hidden', !this.fxOn());
    if (!this.fxOn()) this.stopFx(true); else this.kickFx();
  }

  kickFx() {
    if (this.fxRaf || !this.fxOn() || ![...this.pressed.values()].some(effectApplies)) return;
    const loop = () => {
      this.fxRaf = 0;
      if (!this.svg?.isConnected) return; // clavier retiré de la page : la boucle s'arrête d'elle-même
      this.drawFx();
      if ([...this.pressed.values()].some(effectApplies)) this.fxRaf = requestAnimationFrame(loop);
      else this.clearFx();
    };
    this.fxRaf = requestAnimationFrame(loop);
  }

  stopFx(clear = false) {
    if (this.fxRaf) cancelAnimationFrame(this.fxRaf);
    this.fxRaf = 0;
    if (clear) this.clearFx();
  }

  clearFx() {
    const c = this.fxCanvas;
    if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
  }

  /** Dessine l'effet de chaque touche tenue par l'élève, au-dessus de la touche (coordonnées du SVG converties). */
  drawFx() {
    const c = this.fxCanvas;
    const wrap = this.wrap;
    if (!c || !wrap || !this.svg) return;
    const wr = wrap.getBoundingClientRect();
    const sr = this.svg.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const H = sr.top - wr.top + 2;
    c.style.height = `${H}px`;
    c.style.top = '0px';
    c.style.bottom = 'auto';
    if (c.width !== Math.round(wr.width * dpr) || c.height !== Math.round(H * dpr)) { c.width = Math.round(wr.width * dpr); c.height = Math.round(H * dpr); }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, wr.width, H);
    // viewBox → pixels (preserveAspectRatio « meet » : échelle unique, centrage horizontal)
    const vb = this.svg.viewBox.baseVal;
    const scale = Math.min(sr.width / vb.width, sr.height / vb.height);
    const offX = sr.left - wr.left + (sr.width - vb.width * scale) / 2;
    const now = performance.now();
    const cfg = keyEffects();
    for (const [p, state] of this.pressed) {
      if (!effectApplies(state)) continue;
      const g = this.svg.querySelector(`[data-p="${p}"] rect`);
      if (!g) continue;
      const x = Number(g.getAttribute('x'));
      const w = Number(g.getAttribute('width'));
      const held = (now - (this.pressedAt.get(p) ?? now)) / 1000;
      drawKeyEffect(ctx, cfg.style, { cx: offX + (x + w / 2) * scale, baseY: H - 1, width: w * scale, held, now, color: state === 'hit' ? cfg.hit : cfg.color, space: H - 2, seed: p });
    }
  }

  setRange(low, high) {
    this.o.low = low;
    this.o.high = high;
    this.stopFx();
    this.render();
  }

  render() {
    const { low, high, height } = this.o;
    let lo = low;
    let hi = high;
    while (isBlack(lo)) lo--;
    while (isBlack(hi)) hi++;
    this.lo = lo;
    this.hi = hi;
    const whites = [];
    for (let p = lo; p <= hi; p++) if (!isBlack(p)) whites.push(p);
    const ww = 40;
    const W = whites.length * ww;
    const bh = height * 0.62;
    const keys = [];
    let wi = 0;
    const blacks = [];
    for (let p = lo; p <= hi; p++) {
      if (!isBlack(p)) {
        keys.push(`<g class="kv-key kv-white" data-p="${p}"><rect x="${wi * ww + 0.5}" y="0.5" width="${ww - 1}" height="${height - 1}" rx="4"/><text x="${wi * ww + ww / 2}" y="${height - 10}" text-anchor="middle"></text></g>`);
        wi++;
      } else {
        const bw = ww * 0.62;
        const x = wi * ww - bw / 2 + (BLACK_SHIFT[p % 12] || 0) * bw;
        blacks.push(`<g class="kv-key kv-black" data-p="${p}"><rect x="${x}" y="0" width="${bw}" height="${bh}" rx="3"/><text x="${x + bw / 2}" y="${bh - 9}" text-anchor="middle"></text></g>`);
      }
    }
    // 2.0 : enveloppe avec une couche d'effets (canevas sans interception des clics) au-dessus des touches
    this.host.innerHTML = `<div class="kv-wrap"><svg class="kv" viewBox="0 0 ${W} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${tx`Clavier`}">${keys.join('')}${blacks.join('')}</svg><canvas class="kv-fx" aria-hidden="true"></canvas></div>`;
    this.wrap = this.host.firstElementChild;
    this.svg = this.wrap.querySelector('svg.kv');
    this.fxCanvas = this.wrap.querySelector('canvas.kv-fx');
    this.bind();
    this.refresh();
    this.syncFx();
  }

  bind() {
    let active = null;
    const pitchOf = (e) => {
      const g = e.target.closest?.('[data-p]');
      return g ? Number(g.dataset.p) : null;
    };
    this.svg.addEventListener('pointerdown', (e) => {
      const p = pitchOf(e);
      if (p == null) return;
      this.svg.setPointerCapture(e.pointerId);
      active = p;
      this.o.onPress?.(p);
    });
    this.svg.addEventListener('pointermove', (e) => {
      if (active == null) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const g = el?.closest?.('[data-p]');
      const p = g && this.svg.contains(g) ? Number(g.dataset.p) : null;
      if (p != null && p !== active) {
        this.o.onRelease?.(active);
        active = p;
        this.o.onPress?.(p);
      }
    });
    const up = () => {
      if (active != null) this.o.onRelease?.(active);
      active = null;
    };
    this.svg.addEventListener('pointerup', up);
    this.svg.addEventListener('pointercancel', up);
  }

  /** Marque des touches : Map ou objet { hauteur: classe } (ex. 'mark-scale', 'mark-target', 'mark-root'). */
  setMarks(marks = {}) {
    this.marks = new Map(marks instanceof Map ? marks : Object.entries(marks).map(([k, v]) => [Number(k), v]));
    this.refresh();
  }

  /** Texte affiché sur des touches précises (nom, doigté…). */
  setTexts(texts = {}) {
    this.texts = new Map(texts instanceof Map ? texts : Object.entries(texts).map(([k, v]) => [Number(k), v]));
    this.refresh();
  }

  press(pitch, state = 'user') {
    // instant d'appui conservé quand l'état change (« user » puis « hit ») : la flamme continue de grandir
    if (!this.pressed.has(pitch) || this.pressed.get(pitch) === 'demo') this.pressedAt.set(pitch, performance.now());
    this.pressed.set(pitch, state);
    this.refreshKey(pitch);
    if (effectApplies(state)) this.kickFx();
  }

  release(pitch) {
    this.pressed.delete(pitch);
    this.pressedAt.delete(pitch);
    this.refreshKey(pitch);
    if (![...this.pressed.values()].some(effectApplies)) { this.stopFx(); this.clearFx(); }
  }

  releaseAll() {
    const keys = [...this.pressed.keys()];
    this.pressed.clear();
    this.pressedAt.clear();
    keys.forEach((p) => this.refreshKey(p));
    this.stopFx(true);
  }

  /** Libère les ressources (écouteur de réglages, animation). */
  destroy() {
    this.stopFx(true);
    this.offFx?.();
  }

  /** Bref éclairage d'une touche (démonstration). */
  flash(pitch, state = 'demo', ms = 350) {
    this.press(pitch, state);
    setTimeout(() => { if (this.pressed.get(pitch) === state) this.release(pitch); }, ms);
  }

  label(p) {
    if (this.texts.has(p)) return this.texts.get(p);
    const { labels, lang, octaveStyle } = this.o;
    // notation « aucun nom » : seul le repère d'octave (point sur les Do) subsiste
    if (lang === 'none') return (labels === 'c' || labels === 'all' || labels === 'every') && p % 12 === 0 ? '•' : '';
    if ((labels === 'all' || labels === 'every') && !isBlack(p)) return noteName(p, { lang, octave: p % 12 === 0, octaveStyle });
    if (labels === 'every') return noteName(p, { lang, octave: false });
    if (labels === 'c' && p % 12 === 0) return noteName(p, { lang, octaveStyle });
    if (labels === 'pitch') return String(p);
    return '';
  }

  refreshKey(p) {
    const g = this.svg?.querySelector(`[data-p="${p}"]`);
    if (!g) return;
    g.setAttribute('class', `kv-key ${isBlack(p) ? 'kv-black' : 'kv-white'} ${this.marks.get(p) || ''} ${this.pressed.has(p) ? `down st-${this.pressed.get(p)}` : ''}`);
    const t = g.querySelector('text');
    t.textContent = this.label(p);
  }

  refresh() {
    for (let p = this.lo; p <= this.hi; p++) this.refreshKey(p);
  }
}

/** Légende courte réutilisable. */
export function keyboardLegend(items) {
  return `<div class="legend">${items.map(([cls, text]) => `<span><i class="lg ${cls}"></i>${esc(text)}</span>`).join('')}</div>`;
}
