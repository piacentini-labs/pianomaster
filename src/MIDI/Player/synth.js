// PianoMaster — Moteur audio (Web Audio, aucun échantillon externe)
// Synthétiseur polyphonique avec plusieurs instruments, pédale de sustain, réverbération et métronome.

import { tx } from '../../Core/I18n/i18n.js';
import { frequency } from '../../Piano/Notes/notes.js';

// 2.2 : instruments décrits dans un registre extensible (instruments.js) ; liste reprise ici pour les écrans existants
import { INSTRUMENTS, FAMILIES, instrumentRecipe } from './instruments.js';
export { INSTRUMENTS, FAMILIES };

const MAX_VOICES = 72;

// Chaîne audio :
//   voix « musique » → bus musique ┐
//   voix « élève »   → bus élève   ┴→ réverbération / compresseur ┐
//   métronome → bus métronome ─────────────────────────────────────┼→ volume général → coupure (muet) → haut-parleurs
//   sons d'interface → bus interface ──────────────────────────────┘                 └→ prise d'enregistrement
// Chaque curseur de volume agit donc sur une source distincte ; le volume général et la coupure s'appliquent à tout.
export class Synth {
  constructor() {
    this.ctx = null;
    this.instrument = 'piano';
    this.volume = 0.8;
    this.musicVolume = 1;
    this.userVolume = 1;
    this.muted = false;
    this.reverbAmount = 0.25;
    this.metronomeVolume = 0.55;
    this.voices = [];
    this.sustain = false;
    this.waves = {};
    this.sinkId = '';
    this.lastError = null;
  }

  ensure() {
    if (!this.ctx) this.init();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch((e) => { this.lastError = e?.message || String(e); });
    return this.ctx;
  }

  init() {
    let ctx;
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' });
    } catch (e) {
      this.lastError = e?.message || String(e);
      throw new Error(tx('Le moteur audio n\'a pas pu démarrer : aucune sortie audio utilisable. Vérifiez qu\'un haut-parleur ou un casque est branché et activé dans Windows.'));
    }
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.muted ? 0 : 1;
    this.out.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.out);
    this.buses = { music: ctx.createGain(), user: ctx.createGain() };
    this.buses.music.gain.value = this.musicVolume;
    this.buses.user.gain.value = this.userVolume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    this.bus = ctx.createGain();
    this.buses.music.connect(this.bus);
    this.buses.user.connect(this.bus);
    this.dry = ctx.createGain();
    this.wet = ctx.createGain();
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.4, 2.2);
    this.bus.connect(this.dry);
    this.bus.connect(this.reverb);
    this.reverb.connect(this.wet);
    this.dry.connect(comp);
    this.wet.connect(comp);
    comp.connect(this.master);
    this.clickBus = ctx.createGain();
    this.clickBus.gain.value = this.metronomeVolume;
    this.clickBus.connect(this.master);
    this.cueBus = ctx.createGain();
    this.cueBus.gain.value = 1;
    this.cueBus.connect(this.master);
    this.noise = this.noiseBuffer();
    this.applyReverb();
    if (this.sinkId) this.setOutputDevice(this.sinkId).catch(() => {});
    ctx.onstatechange = () => this.onstate?.(ctx.state);
  }

  /** Point de sortie complet (après volume général et coupure) : utilisé par l'enregistrement. */
  tap() {
    this.ensure();
    return this.out;
  }

  /** Gain appliqué à une source (pour les sorties MIDI externes). */
  sourceGain(source) {
    if (this.muted) return 0;
    return this.volume * (source === 'user' ? this.userVolume : this.musicVolume);
  }

  isMuted() {
    return this.muted;
  }

  setMuted(m) {
    this.muted = Boolean(m);
    if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.015);
  }

  setSourceVolume(source, v) {
    if (source === 'user') this.userVolume = v; else this.musicVolume = v;
    const bus = this.buses?.[source === 'user' ? 'user' : 'music'];
    if (bus) bus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  /** Choix du périphérique de sortie audio (haut-parleurs, casque…) si le système le permet. */
  async setOutputDevice(id) {
    this.sinkId = id || '';
    if (!this.ctx || typeof this.ctx.setSinkId !== 'function') return false;
    try {
      await this.ctx.setSinkId(this.sinkId);
      this.lastError = null;
      return true;
    } catch (e) {
      this.lastError = e?.message || String(e);
      throw new Error(tx('Cette sortie audio n\'est pas disponible (débranchée ou utilisée en exclusivité par un autre logiciel).'));
    }
  }

  /** État du moteur pour la page de diagnostic. */
  info() {
    const c = this.ctx;
    return {
      started: Boolean(c), state: c?.state ?? tx('non démarré'), sampleRate: c?.sampleRate ?? null,
      baseLatency: c?.baseLatency ?? null, outputLatency: c?.outputLatency ?? null, voices: this.voices.length,
      sinkId: this.sinkId, canChooseOutput: typeof AudioContext !== 'undefined' && 'setSinkId' in AudioContext.prototype,
      muted: this.muted, volume: this.volume, musicVolume: this.musicVolume, userVolume: this.userVolume, metronomeVolume: this.metronomeVolume,
      instrument: this.instrument, lastError: this.lastError,
    };
  }

  /** Mesure le niveau réellement produit pendant `ms` millisecondes (RMS et crête), à la sortie du moteur. */
  async measure(ms = 600) {
    const ctx = this.ensure();
    const an = ctx.createAnalyser();
    an.fftSize = 2048;
    this.out.connect(an);
    const buf = new Float32Array(an.fftSize);
    let peak = 0;
    let sum = 0;
    let n = 0;
    const end = performance.now() + ms;
    while (performance.now() < end) {
      an.getFloatTimeDomainData(buf);
      for (const v of buf) { peak = Math.max(peak, Math.abs(v)); sum += v * v; n++; }
      await new Promise((r) => setTimeout(r, 40));
    }
    this.out.disconnect(an);
    return { rms: n ? Math.sqrt(sum / n) : 0, peak };
  }

  impulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay * (i < rate * 0.01 ? i / (rate * 0.01) : 1);
    }
    return buf;
  }

  noiseBuffer() {
    const len = Math.floor(this.ctx.sampleRate * 0.06);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  wave(id, imag) {
    if (!this.waves[id]) this.waves[id] = this.ctx.createPeriodicWave(new Float32Array(imag.length), new Float32Array(imag));
    return this.waves[id];
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
  }

  setReverb(r) {
    this.reverbAmount = r;
    this.applyReverb();
  }

  applyReverb() {
    if (!this.ctx) return;
    this.wet.gain.value = this.reverbAmount * 0.9;
    this.dry.gain.value = 1 - this.reverbAmount * 0.35;
  }

  setMetronomeVolume(v) {
    this.metronomeVolume = v;
    if (this.clickBus) this.clickBus.gain.value = v;
  }

  setInstrument(id) {
    this.instrument = INSTRUMENTS.some((i) => i.id === id) ? id : 'piano';
  }

  /** Joue une note. `duration` (s) facultative : relâchement automatique. `source` : 'music' ou 'user'. Retourne la voix. */
  noteOn(pitch, velocity = 90, duration = null, when = 0, source = 'music') {
    const ctx = this.ensure();
    const t = Math.max(ctx.currentTime, ctx.currentTime + when);
    if (this.voices.length >= MAX_VOICES) this.kill(this.voices.shift());
    const v = this.build(pitch, Math.max(1, Math.min(127, velocity)), t, this.buses[source === 'user' ? 'user' : 'music']);
    v.pitch = pitch;
    v.start = t;
    v.source = source;
    this.voices.push(v);
    if (duration != null) {
      v.autoRelease = true;
      v.releaseTimer = setTimeout(() => this.release(v), Math.max(20, (t - ctx.currentTime + duration) * 1000));
    }
    return v;
  }

  noteOff(pitch, source = null) {
    for (const v of this.voices) if (v.pitch === pitch && !v.released && !v.autoRelease && (!source || v.source === source)) {
      if (this.sustain) v.held = true; else this.release(v);
    }
  }

  setSustain(on) {
    this.sustain = on;
    if (!on) for (const v of [...this.voices]) if (v.held) this.release(v);
  }

  allOff() {
    for (const v of [...this.voices]) this.release(v, 0.03);
    this.sustain = false;
  }

  release(v, tau) {
    if (!v || v.released || !this.ctx) return;
    v.released = true;
    clearTimeout(v.releaseTimer);
    const now = this.ctx.currentTime;
    const r = tau ?? v.releaseTau ?? 0.08;
    try {
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setValueAtTime(Math.max(v.gain.gain.value, 0.0001), now);
      v.gain.gain.setTargetAtTime(0, now, r);
    } catch { /* voix déjà arrêtée */ }
    for (const o of v.oscs) {
      try { o.stop(now + r * 8 + 0.05); } catch { /* source déjà terminée */ }
    }
    setTimeout(() => this.kill(v), (r * 8 + 0.1) * 1000);
  }

  kill(v) {
    if (!v) return;
    clearTimeout(v.releaseTimer);
    try { for (const o of v.oscs) o.stop(); } catch { /* déjà arrêtée */ }
    try { v.gain.disconnect(); } catch { /* déjà déconnectée */ }
    const i = this.voices.indexOf(v);
    if (i >= 0) this.voices.splice(i, 1);
  }

  build(pitch, velocity, t, dest = this.bus) {
    const ctx = this.ctx;
    const f = frequency(pitch);
    const vn = velocity / 127;
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(dest);
    const oscs = [];
    const voice = { gain: out, oscs, releaseTau: 0.09 };
    const peak = 0.05 + 0.26 * vn ** 1.5;
    const register = Math.max(0, Math.min(1, (pitch - 21) / 87));

    // recette de l'instrument choisi (instruments.js) : enveloppe, filtres et sources de la voix
    instrumentRecipe(this.instrument)(this, ctx, { pitch, f, vn, t, out, oscs, voice, peak, register });
    return voice;
  }

  /** Clic de métronome (temps fort accentué). */
  click(accent = false, when = 0) {
    const ctx = this.ensure();
    const t = ctx.currentTime + Math.max(0, when);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(accent ? 0.9 : 0.55, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    o.connect(g);
    g.connect(this.clickBus);
    o.start(t);
    o.stop(t + 0.08);
    // clics programmés à l'avance (décompte, écoute d'un rythme) : annulables par stopClicks() (1.5)
    (this.clicks ||= new Set()).add(o);
    o.onended = () => this.clicks.delete(o);
    return o;
  }

  /** Annule les clics de métronome programmés mais pas encore joués (nouvelle écoute, question suivante). */
  stopClicks() {
    if (!this.clicks || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (const o of this.clicks) { try { o.stop(now); } catch { /* déjà arrêté */ } }
    this.clicks.clear();
  }

  /** Petits sons d'interface (réussite / erreur), très discrets. */
  cue(kind) {
    const ctx = this.ensure();
    const t = ctx.currentTime;
    // 2.2 : petite fanfare de mission réussie (mode enfant) — trois notes brèves et douces, désactivable
    if (kind === 'fanfare') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t + i * 0.09);
        g.gain.setValueAtTime(0.0001, t + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.1, t + i * 0.09 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + (i === 3 ? 0.5 : 0.18));
        o.connect(g);
        g.connect(this.cueBus);
        o.start(t + i * 0.09);
        o.stop(t + i * 0.09 + 0.55);
      });
      return;
    }
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(kind === 'success' ? 880 : 220, t);
    if (kind === 'success') o.frequency.setValueAtTime(1320, t + 0.08);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g);
    g.connect(this.cueBus);
    o.start(t);
    o.stop(t + 0.25);
  }
}
