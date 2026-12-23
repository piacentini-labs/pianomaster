// PianoMaster — Périphériques MIDI (Web MIDI : aucun pilote ni module natif)
// Détection automatique, branchement / débranchement à chaud, entrées multiples (chaque événement porte l'identifiant
// de son périphérique), connexion / déconnexion manuelle, notes tenues suivies par périphérique (aucune note bloquée
// après une déconnexion), pédale de sustain, journal des derniers messages pour le diagnostic, sortie MIDI.
//
// Entrée ≠ sortie : un clavier MIDI envoie des notes (entrée) mais ne produit pas forcément de son ; le son est produit
// par le synthétiseur intégré et/ou par une sortie MIDI (instrument externe), voir SoundRouter.

import { tx } from '../../Core/I18n/i18n.js';
import { Emitter } from '../../Core/Events/emitter.js';
import { noteName, TEXT_NOTATION } from '../../Piano/Notes/notes.js';

/** Fenêtre (ms) dans laquelle une note identique reçue d'un AUTRE périphérique est considérée comme un doublon. */
export const DUPLICATE_WINDOW_MS = 8;
const LOG_SIZE = 60;

/** Description lisible d'un message MIDI brut (pour la page de diagnostic), dans la notation choisie. */
export function describeMidiMessage(data, { lang = TEXT_NOTATION, octaveStyle = 'intl' } = {}) {
  const nn = (p) => noteName(p, { lang, octaveStyle });
  const [status = 0, d1 = 0, d2 = 0] = data;
  const type = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  if (status >= 0xf0) return { kind: 'system', text: tx`Message système 0x${status.toString(16).toUpperCase()}` };
  if (type === 0x90 && d2 > 0) return { kind: 'noteon', channel, pitch: d1, velocity: d2, text: tx`Note jouée ${nn(d1)} (n° ${d1}), vélocité ${d2}, canal ${channel}` };
  if (type === 0x80 || type === 0x90) return { kind: 'noteoff', channel, pitch: d1, text: tx`Note relâchée ${nn(d1)} (n° ${d1}), canal ${channel}` };
  if (type === 0xb0 && d1 === 64) return { kind: 'pedal', channel, value: d2, text: tx`Pédale de sustain ${d2 >= 64 ? tx('enfoncée') : tx('relâchée')} (${d2})` };
  if (type === 0xb0 && (d1 === 66 || d1 === 67)) return { kind: 'cc', channel, controller: d1, value: d2, text: tx`Pédale ${d1 === 66 ? tx('sostenuto') : tx('douce')} ${d2 >= 64 ? tx('enfoncée') : tx('relâchée')}` };
  if (type === 0xb0) return { kind: 'cc', channel, controller: d1, value: d2, text: tx`Contrôleur ${d1} = ${d2}` };
  if (type === 0xe0) return { kind: 'bend', channel, value: (d2 << 7) | d1, text: tx`Pitch bend ${((d2 << 7) | d1) - 8192}` };
  if (type === 0xc0) return { kind: 'program', channel, value: d1, text: tx`Changement de programme ${d1 + 1}` };
  if (type === 0xa0 || type === 0xd0) return { kind: 'pressure', channel, text: tx('Pression (aftertouch)') };
  return { kind: 'other', text: tx`Message 0x${status.toString(16)}` };
}

/** Messages d'erreur compréhensibles par un débutant. */
export const MIDI_HELP = {
  unavailable: tx('Ce système ne propose pas l\'accès MIDI. Vous pouvez jouer avec le clavier de l\'ordinateur ou la souris.'),
  denied: tx('L\'accès aux périphériques MIDI a été refusé. Redémarrez PianoMaster ; si le problème persiste, vérifiez qu\'aucun autre logiciel n\'utilise le clavier en exclusivité.'),
  none: tx('Aucun clavier MIDI détecté. Branchez votre clavier en USB (ou via une interface MIDI), allumez-le : il apparaîtra ici automatiquement, sans redémarrer.'),
  busy: tx('Le clavier est peut-être utilisé par un autre logiciel (DAW, autre application de piano) : fermez-le puis cliquez sur « Rechercher à nouveau ».'),
  linuxSeq: tx('Le système MIDI de Linux (séquenceur ALSA) n\'est pas disponible. Dans un terminal : « sudo modprobe snd-seq », vérifiez que votre compte fait partie du groupe « audio », puis redémarrez PianoMaster. En attendant, jouez avec le clavier de l\'ordinateur ou la souris.'),
};

export class MidiDevices extends Emitter {
  /** `requestMIDIAccess` peut être injecté (tests automatiques, périphériques simulés). */
  constructor({ requestMIDIAccess = null, now = () => performance.now() } = {}) {
    super();
    this.request = requestMIDIAccess || (typeof navigator !== 'undefined' && navigator.requestMIDIAccess ? navigator.requestMIDIAccess.bind(navigator) : null);
    this.now = now;
    this.access = null;
    this.inputId = 'all';
    this.outputId = 'none';
    this.available = Boolean(this.request);
    this.status = this.available ? 'init' : 'unavailable';
    this.error = this.available ? null : MIDI_HELP.unavailable;
    this.known = new Set();
    this.disabled = new Set(); // entrées déconnectées volontairement par l'utilisateur
    this.held = new Map(); // id périphérique → Set(hauteurs tenues)
    this.sustain = new Map(); // id périphérique → pédale enfoncée
    this.lastOn = new Map(); // hauteur → { deviceId, velocity, at } (détection des doublons)
    this.activity = new Map(); // id périphérique → { at, count }
    this.log = [];
    this.notation = { lang: TEXT_NOTATION, octaveStyle: 'intl' }; // noms des notes du journal (réglé par l'application)
  }

  async init() {
    if (!this.available) {
      this.emit('devices', this.list());
      return;
    }
    try {
      this.access = await this.request({ sysex: false });
      this.access.onstatechange = (e) => this.onState(e);
      this.status = 'ready';
      this.error = null;
      for (const i of this.inputs()) if (i.state === 'connected') this.known.add(i.id);
      this.bind();
    } catch (e) {
      this.status = 'denied';
      // Linux sans séquenceur ALSA (« Platform dependent initialization failed ») : ce n'est pas un refus (1.5)
      this.error = /platform dependent initialization/i.test(e?.message || '') ? MIDI_HELP.linuxSeq : MIDI_HELP.denied;
    }
    this.emit('devices', this.list());
  }

  /** « Rechercher à nouveau » : redemande l'accès (certains pilotes Windows ne signalent pas tous les branchements). */
  async refresh() {
    this.releaseAll();
    if (this.access) {
      this.access.onstatechange = null;
      for (const i of this.inputs()) i.onmidimessage = null;
    }
    this.access = null;
    await this.init();
    return this.list();
  }

  inputs() {
    return this.access ? [...this.access.inputs.values()] : [];
  }

  outputs() {
    return this.access ? [...this.access.outputs.values()] : [];
  }

  isListening(input) {
    return input.state === 'connected' && !this.disabled.has(input.id) && (this.inputId === 'all' || this.inputId === input.id);
  }

  list() {
    const map = (p) => ({
      id: p.id, name: p.name || tx('Périphérique MIDI'), manufacturer: p.manufacturer || '', version: p.version || '', state: p.state, connection: p.connection, type: p.type,
      enabled: !this.disabled.has(p.id),
      listening: p.type === 'input' ? this.isListening(p) : this.outputId === p.id && p.state === 'connected',
      held: p.type === 'input' ? [...(this.held.get(p.id) || [])] : [],
      lastActivity: this.activity.get(p.id)?.at ?? null,
      messages: this.activity.get(p.id)?.count ?? 0,
    });
    const inputs = this.inputs().map(map);
    return {
      inputs, outputs: this.outputs().map(map), error: this.error, available: this.available, status: this.status,
      connected: inputs.filter((i) => i.state === 'connected'),
      listening: inputs.filter((i) => i.listening),
      help: this.status === 'ready' && !inputs.some((i) => i.state === 'connected') ? MIDI_HELP.none : null,
    };
  }

  onState(e) {
    const p = e.port;
    if (p.type === 'input') {
      if (p.state === 'connected' && !this.known.has(p.id)) {
        this.known.add(p.id);
        this.emit('notice', { kind: 'connect', text: tx`Clavier connecté : ${p.name}`, deviceId: p.id });
      } else if (p.state === 'disconnected') {
        // débranchement : toutes ses notes sont relâchées (aucune touche ne reste enfoncée à l'écran ni au son)
        this.releaseDevice(p.id);
        if (this.known.has(p.id)) {
          this.known.delete(p.id);
          this.emit('notice', { kind: 'disconnect', text: tx`Clavier déconnecté : ${p.name}. Rebranchez-le : il sera reconnu automatiquement.`, deviceId: p.id });
        }
      }
    } else if (p.type === 'output' && p.state === 'disconnected' && p.id === this.outputId) {
      this.emit('notice', { kind: 'disconnect', text: tx`Sortie MIDI déconnectée : ${p.name}. Le synthétiseur intégré reste disponible.` });
    }
    this.bind();
    this.emit('devices', this.list());
  }

  setInput(id) {
    this.inputId = id || 'all';
    this.bind();
  }

  setOutput(id) {
    this.outputId = id || 'none';
  }

  /** Déconnexion logicielle d'une entrée (le câble reste branché) : ses messages sont ignorés. */
  async disconnectInput(id) {
    this.disabled.add(id);
    this.releaseDevice(id);
    const input = this.inputs().find((i) => i.id === id);
    this.bind();
    try { await input?.close?.(); } catch { /* port déjà fermé */ }
    this.emit('devices', this.list());
  }

  /** (Re)connexion d'une entrée : ouverture explicite du port. */
  async connectInput(id) {
    this.disabled.delete(id);
    const input = this.inputs().find((i) => i.id === id);
    if (!input) throw new Error(tx('Ce périphérique n\'est plus branché.'));
    try {
      await input.open?.();
    } catch {
      throw new Error(MIDI_HELP.busy);
    }
    this.bind();
    this.emit('devices', this.list());
  }

  bind() {
    for (const input of this.inputs()) {
      const active = this.isListening(input);
      input.onmidimessage = active ? (msg) => this.onMessage(msg, input) : null;
      if (!active && this.held.get(input.id)?.size) this.releaseDevice(input.id);
    }
  }

  record(entry) {
    this.log.push(entry);
    if (this.log.length > LOG_SIZE) this.log.shift();
    this.emit('message', entry);
  }

  holders(pitch) {
    let n = 0;
    for (const set of this.held.values()) if (set.has(pitch)) n++;
    return n;
  }

  onMessage(msg, input) {
    const data = msg.data;
    const status = data[0];
    if (status === 0xf8 || status === 0xfe) return; // horloge et « active sensing » : ignorés
    const at = Number.isFinite(msg.timeStamp) && msg.timeStamp > 0 ? msg.timeStamp : this.now();
    const act = this.activity.get(input.id) || { at: 0, count: 0 };
    act.at = this.now();
    act.count++;
    this.activity.set(input.id, act);
    const d = describeMidiMessage(data, this.notation);
    const base = { deviceId: input.id, source: input.name, channel: d.channel, at };
    let ignored = null;
    if (d.kind === 'noteon') ignored = this.noteOn(input.id, d.pitch, d.velocity, base);
    else if (d.kind === 'noteoff') ignored = this.noteOff(input.id, d.pitch, base);
    else if (d.kind === 'pedal') this.pedal(input.id, d.value >= 64, d.value, base);
    else if (d.kind === 'cc') {
      this.emit('cc', { ...base, controller: d.controller, value: d.value });
      // 120 (son coupé) et 123 (toutes notes relâchées) remplacent les note-off : on libère les notes tenues
      if (d.controller === 120 || d.controller === 123) this.releaseNotes(input.id);
    }
    this.record({ ...d, ...base, raw: [...data], ignored });
  }

  noteOn(deviceId, pitch, velocity, base) {
    const prev = this.lastOn.get(pitch);
    if (prev && prev.deviceId !== deviceId && prev.velocity === velocity && Math.abs(base.at - prev.at) <= DUPLICATE_WINDOW_MS) {
      return tx('doublon (même note reçue d\'un autre port)');
    }
    this.lastOn.set(pitch, { deviceId, velocity, at: base.at });
    if (!this.held.has(deviceId)) this.held.set(deviceId, new Set());
    const set = this.held.get(deviceId);
    if (set.has(pitch)) {
      // nouvelle attaque sans relâchement préalable : on relâche d'abord (aucune note fantôme)
      set.delete(pitch);
      if (!this.holders(pitch)) this.emit('noteoff', { ...base, pitch });
    }
    const already = this.holders(pitch) > 0;
    set.add(pitch);
    if (already) return tx('note déjà tenue sur un autre clavier');
    this.emit('noteon', { ...base, pitch, velocity });
    return null;
  }

  noteOff(deviceId, pitch, base) {
    const set = this.held.get(deviceId);
    if (!set?.has(pitch)) return tx('relâchement sans note enfoncée');
    set.delete(pitch);
    if (this.holders(pitch)) return tx('note encore tenue sur un autre clavier');
    this.emit('noteoff', { ...base, pitch });
    return null;
  }

  pedal(deviceId, down, value, base) {
    this.sustain.set(deviceId, down);
    const any = [...this.sustain.values()].some(Boolean);
    this.emit('pedal', { ...base, down: any, value });
  }

  /**
   * Relâche les notes tenues par un périphérique, sans toucher à sa pédale. Utilisé quand le clavier signale
   * « toutes les notes relâchées » (Control Change 120 / 123) : sans cela, une note dont le relâchement n'arrive
   * jamais reste enfoncée dans l'application.
   */
  releaseNotes(deviceId) {
    const set = this.held.get(deviceId);
    if (!set) return;
    const name = this.inputs().find((i) => i.id === deviceId)?.name || '';
    for (const pitch of [...set]) {
      set.delete(pitch);
      if (!this.holders(pitch)) this.emit('noteoff', { deviceId, source: name, pitch, at: this.now(), released: true });
    }
  }

  /** Relâche toutes les notes (et la pédale) d'un périphérique. */
  releaseDevice(deviceId) {
    this.releaseNotes(deviceId);
    const name = this.inputs().find((i) => i.id === deviceId)?.name || '';
    if (this.sustain.get(deviceId)) {
      this.sustain.set(deviceId, false);
      this.emit('pedal', { deviceId, source: name, down: [...this.sustain.values()].some(Boolean), value: 0, at: this.now(), released: true });
    }
  }

  releaseAll() {
    for (const id of [...this.held.keys(), ...this.sustain.keys()]) this.releaseDevice(id);
  }

  /**
   * Message MIDI simulé (bouton « Simuler un clavier » du diagnostic, tests automatiques) : il suit exactement le même
   * chemin qu'un message reçu d'un vrai clavier USB, mais il est clairement étiqueté « simulé ».
   */
  simulate(data, { id = 'simulation', name = tx('Clavier simulé (test)') } = {}) {
    this.onMessage({ data: Uint8Array.from(data), timeStamp: this.now() }, { id, name, simulated: true });
  }

  output() {
    if (!this.access || this.outputId === 'none') return null;
    const o = this.access.outputs.get(this.outputId);
    return o && o.state === 'connected' ? o : null;
  }

  /** Test de la sortie MIDI choisie : petit arpège de Do majeur envoyé à l'instrument externe. */
  testOutput() {
    const out = this.output();
    if (!out) throw new Error(tx('Aucune sortie MIDI sélectionnée ou elle est débranchée.'));
    [60, 64, 67, 72].forEach((p, i) => {
      out.send([0x90, p, 90], this.now() + i * 180);
      out.send([0x80, p, 0], this.now() + i * 180 + 400);
    });
    return out.name;
  }
}

/**
 * Sortie sonore : synthétiseur intégré, sortie MIDI externe (ex. « Microsoft GS Wavetable Synth »), ou les deux.
 * `source` : 'music' (notes jouées par le logiciel) ou 'user' (notes jouées par l'élève) → réglages de volume séparés.
 */
export class SoundRouter {
  constructor(synth, devices) {
    this.synth = synth;
    this.devices = devices;
    this.mode = 'synth';
    this.timers = new Set();
    this.outHeld = new Set(); // notes en cours sur la sortie MIDI (pour ne jamais en laisser une bloquée)
  }

  midiOut() {
    return this.mode !== 'synth' ? this.devices.output() : null;
  }

  /** Vélocité envoyée à un instrument externe : le volume de la source s'y applique (pas de contrôle direct de son volume). */
  outVelocity(velocity, source) {
    const g = this.synth.sourceGain?.(source) ?? 1;
    return Math.max(1, Math.min(127, Math.round(velocity * g)));
  }

  noteOn(pitch, velocity, duration = null, source = 'music') {
    if (this.mode !== 'midi') this.synth.noteOn(pitch, velocity, duration, 0, source);
    const out = this.midiOut();
    if (out && !this.synth.isMuted?.()) {
      out.send([0x90, pitch, this.outVelocity(velocity, source)]);
      this.outHeld.add(pitch);
      if (duration != null) {
        const t = setTimeout(() => { out.send([0x80, pitch, 0]); this.outHeld.delete(pitch); this.timers.delete(t); }, duration * 1000);
        this.timers.add(t);
      }
    }
  }

  noteOff(pitch, source = 'user') {
    if (this.mode !== 'midi') this.synth.noteOff(pitch, source);
    const out = this.midiOut();
    if (out) {
      out.send([0x80, pitch, 0]);
      this.outHeld.delete(pitch);
    }
  }

  setSustain(on, source = 'user') {
    this.synth.setSustain(on, source);
    const out = this.midiOut();
    if (out) out.send([0xb0, 64, on ? 127 : 0]);
  }

  allOff() {
    this.synth.allOff();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    const out = this.devices.output();
    if (out) {
      for (const p of this.outHeld) out.send([0x80, p, 0]);
      out.send([0xb0, 123, 0]);
      out.send([0xb0, 64, 0]);
    }
    this.outHeld.clear();
  }
}

// Clavier d'ordinateur → notes (positions physiques : fonctionne en AZERTY comme en QWERTY)
const WHITE_CODES = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', tx('Semicolon'), tx('Quote')];
const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
const BLACK_CODES = { KeyW: 1, KeyE: 3, KeyT: 6, KeyY: 8, KeyU: 10, KeyO: 13, KeyP: 15 };
/** Touches réservées au jeu (positions physiques) : un raccourci ne doit jamais les utiliser. */
export const COMPUTER_MUSIC_CODES = Object.freeze([...WHITE_CODES, ...Object.keys(BLACK_CODES)]);
/** Disposition pour le schéma : rangée du haut (touches noires, null = pas de touche noire) et rangée du milieu. */
export const COMPUTER_LAYOUT = Object.freeze({
  top: ['KeyW', 'KeyE', null, 'KeyT', 'KeyY', 'KeyU', null, 'KeyO', 'KeyP', null],
  middle: WHITE_CODES,
});

/** Touches du clavier d'ordinateur → hauteurs, pour afficher les lettres sur le clavier virtuel. */
export function computerKeyMap(octave = 4) {
  const map = new Map();
  for (const code of [...WHITE_CODES, ...Object.keys(BLACK_CODES)]) map.set(computerKeyToPitch(code, octave), code);
  return map;
}

/** Libellés réels des touches (AZERTY, QWERTZ… détectés par le navigateur), sinon libellés QWERTY. */
export async function keyLabels() {
  const fallback = { Semicolon: ';', Quote: "'" };
  let layout = null;
  try { layout = await navigator.keyboard?.getLayoutMap(); } catch { /* API indisponible */ }
  return (code) => (layout?.get(code) || fallback[code] || code.replace(/^Key/, '')).toUpperCase();
}

export function computerKeyToPitch(code, octave = 4) {
  const base = (octave + 1) * 12;
  const w = WHITE_CODES.indexOf(code);
  if (w >= 0) return base + WHITE_OFFSETS[w];
  if (code in BLACK_CODES) return base + BLACK_CODES[code];
  return null;
}
