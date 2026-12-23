// PianoMaster — Instruments du synthétiseur (2.2, refonte R12)
//
// Registre extensible : chaque instrument est une « recette » qui fabrique une voix avec l'API Web Audio, sans aucun
// fichier son (aucun téléchargement, aucune licence d'échantillons, latence minimale, polyphonie illimitée). Tous les
// instruments listés sont réellement jouables. Les cinq timbres d'avant la 2.2 (piano, piano électrique, clavecin, orgue,
// nappe) sont repris à l'identique.
//
// Banques de sons (SoundFont, échantillons) : non intégrées. Un instrument à échantillons s'ajouterait
// par registerInstrument() avec `available()` (ressource présente sur le poste) et un chargement à la demande ; un
// instrument indisponible n'est jamais proposé comme s'il fonctionnait.
//
// Recette : build(synth, ctx, v) avec v = { pitch, f, vn (vélocité 0–1), t, out (gain de la voix, enveloppe à régler),
// oscs (toute source démarrée y est ajoutée : elle sera arrêtée au relâchement), voice (releaseTau), peak, register }.

import { tx } from '../../Core/I18n/i18n.js';

export const FAMILIES = [
  ['pianos', tx('Pianos')], ['claviers', tx('Claviers anciens et orgues')], ['cordes', tx('Cordes')], ['percussions', tx('Percussions mélodiques')],
  ['voix', tx('Voix et nappes')], ['synthes', tx('Synthétiseurs et basse')],
];

const RECIPES = new Map();
export const INSTRUMENTS = [];

/** Ajoute un instrument. `available` (facultatif) : faux tant que la ressource nécessaire manque (il n'est pas proposé). */
export function registerInstrument({ id, label, family, desc = '', build, available = () => true }) {
  if (!id || typeof build !== 'function') throw new Error(tx('Instrument invalide.'));
  const i = INSTRUMENTS.findIndex((x) => x.id === id);
  const entry = { id, label, family, desc, available };
  if (i >= 0) INSTRUMENTS[i] = entry; else INSTRUMENTS.push(entry);
  RECIPES.set(id, build);
}
export const instrumentRecipe = (id) => RECIPES.get(id) || RECIPES.get('piano');
export const availableInstruments = () => INSTRUMENTS.filter((i) => i.available());

// ——— Aides ———
function osc(ctx, v, { type = 'sine', wave = null, freq = v.f, detune = 0, dest }) {
  const o = ctx.createOscillator();
  if (wave) o.setPeriodicWave(wave); else o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  o.connect(dest);
  o.start(v.t);
  v.oscs.push(o);
  return o;
}
function lowpass(ctx, freq, dest, q = 0.7) {
  const flt = ctx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.frequency.value = Math.min(18000, freq);
  flt.Q.value = q;
  flt.connect(dest);
  return flt;
}
/** Vibrato doux (cents) qui s'installe après `delay` secondes. */
function vibrato(ctx, v, targets, { rate = 5.2, cents = 7, delay = 0.3 } = {}) {
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  lfo.frequency.value = rate;
  depth.gain.setValueAtTime(0, v.t);
  depth.gain.linearRampToValueAtTime(cents, v.t + delay + 0.4);
  lfo.connect(depth);
  for (const o of targets) depth.connect(o.detune);
  lfo.start(v.t);
  v.oscs.push(lfo);
}

// ——— Pianos (recette d'avant la 2.2 ; `bright` règle la variante douce ou brillante) ———
function piano(synth, ctx, v, { harpsi = false, bright = 1 } = {}) {
  const { f, vn, t, out, peak, register, pitch } = v;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 0.6;
  const b = harpsi ? 14 : (3 + 9 * vn) * bright;
  filter.frequency.setValueAtTime(Math.min(18000, f * b + 400), t);
  filter.frequency.setTargetAtTime(Math.min(16000, f * (harpsi ? 6 : 2.2 * bright) + 200), t + 0.02, harpsi ? 0.4 : 0.5 + 1.2 * (1 - register));
  filter.connect(out);
  const imag = harpsi
    ? [0, 1, 0.7, 0.55, 0.45, 0.4, 0.33, 0.28, 0.22, 0.2, 0.16, 0.12, 0.1]
    : register < 0.35 ? [0, 1, 0.75, 0.5, 0.42, 0.3, 0.22, 0.16, 0.12, 0.08, 0.05] : [0, 1, 0.45, 0.25, 0.15, 0.09, 0.05, 0.03];
  const w = synth.wave(`${harpsi ? 'harpsichord' : 'piano'}-${register < 0.35 ? 'b' : 't'}`, imag);
  for (const detune of harpsi ? [0, 3] : pitch < 84 ? [-1.6, 1.6] : [0]) osc(ctx, v, { wave: w, detune, dest: filter });
  const g = out.gain;
  const tau = harpsi ? 0.5 + 0.8 * (1 - register) : 0.6 + 3.2 * (1 - register) ** 1.5;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(peak, t + 0.004);
  g.setTargetAtTime(peak * (harpsi ? 0.5 : 0.42), t + 0.006, harpsi ? 0.05 : 0.12);
  g.setTargetAtTime(0, t + 0.25, tau);
  v.voice.releaseTau = harpsi ? 0.05 : 0.07 + 0.08 * (1 - register);
  // attaque du marteau (ou du sautereau)
  const n = ctx.createBufferSource();
  n.buffer = synth.noise;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = Math.min(9000, f * 3);
  bp.Q.value = 0.8;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(peak * (harpsi ? 0.5 : 0.22 * Math.min(1.4, bright)), t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  n.connect(bp);
  bp.connect(ng);
  ng.connect(out);
  n.start(t);
  v.oscs.push(n);
}

registerInstrument({ id: 'piano', label: tx('Piano de concert'), family: 'pianos', desc: tx('Le son de référence.'), build: (s, c, v) => piano(s, c, v) });
registerInstrument({ id: 'piano-doux', label: tx('Piano doux'), family: 'pianos', desc: tx('Plus feutré, pour travailler tard ou au casque.'), build: (s, c, v) => piano(s, c, v, { bright: 0.55 }) });
registerInstrument({ id: 'piano-brillant', label: tx('Piano brillant'), family: 'pianos', desc: tx('Attaque plus claire, qui ressort mieux.'), build: (s, c, v) => piano(s, c, v, { bright: 1.6 }) });

registerInstrument({
  id: 'epiano', label: tx('Piano électrique'), family: 'pianos', desc: tx('Son rond et chaleureux des années 1970.'),
  build(synth, ctx, v) {
    const { f, vn, t, out, peak, register } = v;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    carrier.frequency.value = f;
    mod.frequency.value = f * 2;
    modGain.gain.setValueAtTime(f * (1.2 + 2.5 * vn), t);
    modGain.gain.setTargetAtTime(f * 0.15, t + 0.01, 0.35);
    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(out);
    const g = out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak * 1.1, t + 0.005);
    g.setTargetAtTime(0, t + 0.05, 1.2 + 1.5 * (1 - register));
    carrier.start(t);
    mod.start(t);
    v.oscs.push(carrier, mod);
    v.voice.releaseTau = 0.12;
  },
});

registerInstrument({ id: 'harpsichord', label: tx('Clavecin'), family: 'claviers', desc: tx('Cordes pincées, son baroque.'), build: (s, c, v) => piano(s, c, v, { harpsi: true }) });

registerInstrument({
  id: 'organ', label: tx('Orgue'), family: 'claviers', desc: tx('Son tenu tant que la touche est enfoncée.'),
  build(synth, ctx, v) {
    const { t, out, peak } = v;
    osc(ctx, v, { wave: synth.wave('organ', [0, 1, 0.8, 0.1, 0.55, 0.05, 0.35, 0, 0.3, 0, 0, 0, 0.15]), dest: out });
    const g = out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak * 0.6, t + 0.015);
    v.voice.releaseTau = 0.04;
  },
});

// ——— Cordes ———
registerInstrument({
  id: 'strings', label: tx('Ensemble de cordes'), family: 'cordes', desc: tx('Violons et altos : attaque douce, vibrato.'),
  build(synth, ctx, v) {
    const { f, t, out, peak, vn } = v;
    const flt = lowpass(ctx, Math.min(7000, f * (4 + 3 * vn)), out, 0.5);
    const os = [-9, 0, 8].map((detune) => osc(ctx, v, { type: 'sawtooth', detune, dest: flt }));
    vibrato(ctx, v, os, { cents: 8 });
    const g = out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak * 0.32, t + 0.18 - 0.08 * vn);
    v.voice.releaseTau = 0.22;
  },
});

/** Corde pincée (Karplus-Strong) : tampon calculé une fois par hauteur, puis réutilisé. */
function pluckBuffer(synth, ctx, f, seconds) {
  synth.plucks ||= new Map();
  const key = `${Math.round(f * 10)}:${seconds}`;
  if (synth.plucks.has(key)) return synth.plucks.get(key);
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(1, len, sr);
  const data = buf.getChannelData(0);
  const n = Math.max(2, Math.round(sr / f));
  const ring = new Float32Array(n);
  let seed = 12345;
  for (let i = 0; i < n; i++) { seed = (seed * 1103515245 + 12345) >>> 0; ring[i] = (seed / 4294967296) * 2 - 1; }
  // pincement adouci : moyenne de l'excitation (moins de bruit aigu)
  for (let i = 1; i < n; i++) ring[i] = 0.5 * (ring[i] + ring[i - 1]);
  const decay = f < 110 ? 0.998 : f < 440 ? 0.996 : 0.992;
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const next = (idx + 1) % n;
    const val = decay * 0.5 * (ring[idx] + ring[next]);
    data[i] = ring[idx];
    ring[idx] = val;
    idx = next;
  }
  synth.plucks.set(key, buf);
  if (synth.plucks.size > 200) synth.plucks.delete(synth.plucks.keys().next().value);
  return buf;
}

registerInstrument({
  id: 'guitar', label: tx('Guitare (nylon)'), family: 'cordes', desc: tx('Corde pincée, son naturel qui s\'éteint doucement.'),
  build(synth, ctx, v) {
    const { f, t, out, peak, register } = v;
    const src = ctx.createBufferSource();
    src.buffer = pluckBuffer(synth, ctx, f, register < 0.4 ? 2.2 : 1.4);
    const flt = lowpass(ctx, Math.min(9000, f * 9), out, 0.4);
    src.connect(flt);
    src.start(t);
    v.oscs.push(src);
    const g = out.gain;
    g.setValueAtTime(peak * 1.6, t);
    v.voice.releaseTau = 0.09;
  },
});

// ——— Percussions mélodiques ———
function mallet(ctx, v, { partial, partialGain, partialDecay, tau, tremolo = 0 }) {
  const { f, t, out, peak } = v;
  const mix = ctx.createGain();
  mix.gain.value = 1;
  mix.connect(out);
  osc(ctx, v, { freq: f, dest: mix });
  const pg = ctx.createGain();
  pg.gain.setValueAtTime(partialGain, t);
  pg.gain.setTargetAtTime(0, t + 0.002, partialDecay);
  pg.connect(mix);
  if (f * partial < 16000) osc(ctx, v, { freq: f * partial, dest: pg });
  if (tremolo) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.value = tremolo;
    lfo.connect(depth);
    depth.connect(mix.gain);
    lfo.start(t);
    v.oscs.push(lfo);
  }
  const g = out.gain;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(peak * 0.9, t + 0.003);
  g.setTargetAtTime(0, t + 0.01, tau);
}
registerInstrument({ id: 'vibraphone', label: tx('Vibraphone'), family: 'percussions', desc: tx('Lames de métal, son long qui ondule.'), build: (s, c, v) => { mallet(c, v, { partial: 4, partialGain: 0.25, partialDecay: 0.12, tau: 1.2 + 1.2 * (1 - v.register), tremolo: 0.28 }); v.voice.releaseTau = 0.25; } });
registerInstrument({ id: 'marimba', label: tx('Marimba'), family: 'percussions', desc: tx('Lames de bois, son court et boisé.'), build: (s, c, v) => { mallet(c, v, { partial: 4, partialGain: 0.5, partialDecay: 0.03, tau: 0.22 + 0.35 * (1 - v.register) }); v.voice.releaseTau = 0.06; } });
registerInstrument({ id: 'musicbox', label: tx('Boîte à musique'), family: 'percussions', desc: tx('Petit son cristallin, idéal pour les enfants.'), build: (s, c, v) => { mallet(c, v, { partial: 2.76, partialGain: 0.35, partialDecay: 0.25, tau: 0.55 }); v.voice.releaseTau = 0.2; } });

// ——— Voix et nappes ———
registerInstrument({
  id: 'pad', label: tx('Nappe douce'), family: 'voix', desc: tx('Son enveloppant qui monte lentement.'),
  build(synth, ctx, v) {
    const { f, t, out, peak } = v;
    const flt = lowpass(ctx, Math.min(6000, f * 4), out, 0.7);
    for (const detune of [-7, 7]) osc(ctx, v, { type: 'sawtooth', detune, dest: flt });
    const g = out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak * 0.45, t + 0.25);
    v.voice.releaseTau = 0.35;
  },
});
registerInstrument({
  id: 'choir', label: tx('Chœur « Aah »'), family: 'voix', desc: tx('Voix chantées sur la voyelle « a ».'),
  build(synth, ctx, v) {
    const { t, out, peak } = v;
    const mix = ctx.createGain();
    mix.gain.value = 1;
    // formants de la voyelle « a » (filtres passe-bande en parallèle)
    [[730, 1, 6], [1090, 0.5, 8], [2440, 0.22, 10]].forEach(([fr, gain, q]) => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = fr;
      bp.Q.value = q;
      const fg = ctx.createGain();
      fg.gain.value = gain * 3.2;
      mix.connect(bp);
      bp.connect(fg);
      fg.connect(out);
    });
    const os = [-6, 5].map((detune) => osc(ctx, v, { type: 'sawtooth', detune, dest: mix }));
    vibrato(ctx, v, os, { rate: 5, cents: 10, delay: 0.25 });
    const g = out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak * 0.5, t + 0.22);
    v.voice.releaseTau = 0.25;
  },
});

// ——— Synthétiseurs et basse ———
registerInstrument({
  id: 'lead', label: tx('Synthé solo'), family: 'synthes', desc: tx('Son électronique net, pour les mélodies.'),
  build(synth, ctx, v) {
    const { f, t, out, peak, vn } = v;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = 3;
    flt.frequency.setValueAtTime(Math.min(16000, f * (6 + 6 * vn)), t);
    flt.frequency.setTargetAtTime(Math.min(12000, f * 2.5), t + 0.01, 0.18);
    flt.connect(out);
    osc(ctx, v, { type: 'square', dest: flt });
    osc(ctx, v, { type: 'sawtooth', detune: 6, dest: flt });
    const g = out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak * 0.38, t + 0.01);
    v.voice.releaseTau = 0.08;
  },
});
registerInstrument({
  id: 'bass', label: tx('Basse électrique'), family: 'synthes', desc: tx('Son grave et rond, joué aux doigts.'),
  build(synth, ctx, v) {
    const { f, t, out, peak, vn } = v;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = 1.2;
    flt.frequency.setValueAtTime(Math.min(5000, f * (5 + 4 * vn)), t);
    flt.frequency.setTargetAtTime(Math.min(2000, f * 1.6), t + 0.01, 0.12);
    flt.connect(out);
    osc(ctx, v, { type: 'triangle', dest: flt });
    osc(ctx, v, { type: 'sawtooth', detune: 3, dest: flt });
    const g = out.gain;
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(peak * 1.1, t + 0.006);
    g.setTargetAtTime(peak * 0.5, t + 0.01, 0.15);
    g.setTargetAtTime(0, t + 0.2, 1.4);
    v.voice.releaseTau = 0.06;
  },
});
