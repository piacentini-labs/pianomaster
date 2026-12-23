// PianoMaster — Moteur MIDI › Lecteur
// Transport (lecture, pause, arrêt, recherche, vitesse 0–200 %, boucle A–B, répétition), décompte, métronome et
// déclenchement des notes.
// Horloge : le temps du morceau est calculé à partir d'une ancre (instant réel ↔ position) et non par accumulation de
// petits pas : aucune dérive ne s'accumule, quelle que soit la vitesse. L'ancre est replacée à chaque recherche,
// changement de vitesse, attente (mode Attente) ou gel de l'affichage.
// Le lecteur ne contient aucune logique pédagogique : le moteur pédagogique peut « retenir » le temps (mode attente)
// via la fonction `gate`.

import { tx } from '../../Core/I18n/i18n.js';
import { Emitter } from '../../Core/Events/emitter.js';
import { measureIndexAt } from '../Parser/midi-parser.js';

export const MIN_SPEED = 0;
export const MAX_SPEED = 2;
/** Au-delà de cette durée sans image (fenêtre gelée, ordinateur en veille), la lecture ne « saute » pas en avant. */
const STALL_MS = 250;

function lowerBound(list, time) {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].time < time) lo = mid + 1; else hi = mid;
  }
  return lo;
}

export class Player extends Emitter {
  constructor(sound, synth, { now = () => performance.now() } = {}) {
    super();
    this.sound = sound;
    this.synth = synth;
    this.now = now;
    this.song = null;
    this.time = 0;
    this.playing = false;
    this.speed = 1;
    this.loop = null;
    this.repeat = false;
    this.gate = null;
    this.metronome = false;
    this.shouldSound = () => true;
    this.countInUntil = 0;
    this.last = 0;
    this.held = false;
    this.anchorReal = 0;
    this.anchorSong = 0;
  }

  load(song) {
    this.stop(false);
    this.song = song;
    this.notes = song.notes;
    this.beats = song.beats || [];
    this.pedals = song.pedals || [];
    this.loop = null;
    this.seek(this.startTime());
    this.emit('load', song);
  }

  /** Position de départ : une seconde avant la première note (éventuellement avant 0), pour laisser à l'élève le temps de se préparer. */
  startTime() {
    if (!this.song?.notes.length) return 0;
    return this.song.notes[0].time - 1;
  }

  get duration() {
    return this.song ? this.song.duration : 0;
  }

  get counting() {
    return this.now() < this.countInUntil;
  }

  /** Pendant la lecture, l'ancre suit l'horloge des images (dernier appel à update) : aucune avance ni retard d'image. */
  reanchor(now = this.playing && this.last ? this.last : this.now()) {
    this.anchorReal = now;
    this.anchorSong = this.time;
  }

  /** Démarre la lecture. Retourne false si elle est impossible (vitesse 0 %, aucun morceau). */
  play({ countIn = false } = {}) {
    if (!this.song || this.playing) return false;
    if (this.speed <= 0) {
      this.emit('blocked', { reason: 'speed0', text: tx('Vitesse à 0 % : augmentez la vitesse pour lancer la lecture.') });
      return false;
    }
    this.synth.ensure();
    if (this.time >= this.duration - 0.05) this.seek(this.loop ? this.loop.start : this.startTime());
    this.playing = true;
    const now = this.now();
    this.last = now;
    this.countInUntil = 0;
    this.countInBeats = null;
    if (countIn) {
      const m = this.song.measures[Math.max(0, measureIndexAt(this.song.measures, this.time))] || { numerator: 4, denominator: 4 };
      const bpm = this.tempoAt(this.time);
      const beat = ((60 / bpm) * (4 / m.denominator)) / this.speed;
      const count = Math.min(8, Math.max(2, m.numerator));
      for (let i = 0; i < count; i++) this.synth.click(i === 0, i * beat);
      this.countInUntil = now + count * beat * 1000;
      this.countInBeats = { count, beat, start: now };
    }
    this.reanchor(Math.max(now, this.countInUntil));
    this.emit('state', { playing: true });
    return true;
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    this.countInUntil = 0;
    this.sound.allOff();
    this.emit('state', { playing: false });
  }

  toggle(opts) {
    if (this.playing) this.pause(); else this.play(opts);
  }

  /** Arrêt : la lecture s'interrompt et revient au début (ou au début de la boucle active). */
  stop(emit = true) {
    this.playing = false;
    this.countInUntil = 0;
    this.sound?.allOff();
    if (this.song) this.seek(this.loop ? this.loop.start : this.startTime());
    if (emit) this.emit('state', { playing: false });
  }

  seek(time) {
    if (!this.song) return;
    this.time = Math.max(Math.min(0, this.startTime()), Math.min(time, this.duration));
    this.cursor = lowerBound(this.notes, this.time - 1e-6);
    this.beatCursor = lowerBound(this.beats, this.time - 1e-6);
    this.pedalCursor = lowerBound(this.pedals, this.time - 1e-6);
    this.sound.allOff();
    this.reanchor();
    this.emit('seek', this.time);
  }

  /** Avance ou recule de `seconds` secondes (temps du morceau). */
  seekBy(seconds) {
    this.seek(this.time + seconds);
  }

  /** Vitesse de 0 (pause) à 2 (200 %). La hauteur des notes ne change jamais : seul le temps est étiré. */
  setSpeed(speed) {
    const s = Math.round(Math.max(MIN_SPEED, Math.min(MAX_SPEED, Number(speed) || 0)) * 1000) / 1000;
    this.reanchor();
    this.speed = s;
    if (s <= 0 && this.playing) {
      this.pause();
      this.emit('blocked', { reason: 'speed0', text: tx('Vitesse à 0 % : lecture en pause.') });
    }
    this.emit('speed', this.speed);
  }

  setLoop(start, end) {
    if (start == null || end == null || end - start < 0.2) this.loop = null;
    else this.loop = { start: Math.max(Math.min(0, this.startTime()), start), end: Math.min(end, this.duration) };
    this.emit('loopchange', this.loop);
  }

  setRepeat(on) {
    this.repeat = Boolean(on);
    this.emit('repeatchange', this.repeat);
  }

  tempoAt(time) {
    const tempos = this.song?.tempos || [];
    let bpm = tempos[0]?.bpm || 120;
    for (const t of tempos) if (t.time <= time) bpm = t.bpm; else break;
    return bpm;
  }

  /** Position du morceau correspondant à un instant réel passé (horodatage d'un message MIDI). */
  timeAt(stamp) {
    if (!this.playing || this.held || this.counting || !Number.isFinite(stamp)) return this.time;
    const t = this.anchorSong + ((stamp - this.anchorReal) / 1000) * this.speed;
    return Math.max(this.anchorSong, Math.min(this.time, t));
  }

  /** À appeler à chaque image : fait avancer le temps et déclenche notes, pédale et métronome. */
  update(now = this.now()) {
    if (!this.playing || !this.song) {
      this.last = now;
      return;
    }
    const gap = now - this.last;
    this.last = now;
    if (now < this.countInUntil) return;
    if (gap > STALL_MS) this.reanchor(now - 16); // gel : on reprend là où l'on était, sans saut
    let target = this.anchorSong + ((now - this.anchorReal) / 1000) * this.speed;
    const limit = this.gate ? this.gate(this.time, target) : null;
    this.held = limit != null && target > limit;
    if (this.held) {
      target = Math.max(this.time, limit);
      this.anchorReal = now;
      this.anchorSong = target;
    }
    if (this.loop && target >= this.loop.end) {
      this.advance(this.loop.end);
      this.emit('loop', this.loop);
      if (this.loop) {
        this.seek(this.loop.start);
        return;
      }
    }
    this.advance(target);
    if (this.time >= this.duration + 0.2 || (!this.loop && this.time >= this.duration)) {
      if (this.repeat) {
        this.emit('end', { repeat: true });
        this.seek(this.startTime());
        return;
      }
      this.playing = false;
      this.sound.allOff();
      this.emit('end', { repeat: false });
      this.emit('state', { playing: false });
    }
  }

  advance(target) {
    const notes = this.notes;
    while (this.cursor < notes.length && notes[this.cursor].time < target) {
      const n = notes[this.cursor++];
      this.emit('note', n);
      if (n.hand !== 'M' && this.shouldSound(n)) this.sound.noteOn(n.pitch, n.velocity, (n.soundDuration ?? n.duration) / Math.max(0.05, this.speed), 'music');
    }
    while (this.beatCursor < this.beats.length && this.beats[this.beatCursor].time < target) {
      const b = this.beats[this.beatCursor++];
      if (this.metronome) this.synth.click(b.downbeat);
      this.emit('beat', b);
    }
    this.time = target;
  }

  /** Mesure et temps courants (1-indexés) : « mesure 12, temps 3 / 4 ». */
  position(time = this.time) {
    const ms = this.song?.measures || [];
    const i = Math.max(0, measureIndexAt(ms, time + 1e-4));
    const m = ms[i];
    if (!m) return { measure: 1, beat: 1, beats: 4, total: 0 };
    const next = ms[i + 1]?.time ?? (m.time + (60 / this.tempoAt(m.time)) * m.numerator * (4 / m.denominator));
    const frac = Math.max(0, Math.min(0.9999, (time - m.time) / Math.max(1e-6, next - m.time)));
    const total = ms.filter((x) => x.time < this.duration).length;
    return { measure: m.number, beat: time < m.time ? 1 : Math.floor(frac * m.numerator) + 1, beats: m.numerator, total };
  }
}
