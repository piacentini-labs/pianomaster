// PianoMaster — Enregistrement des séances (interface)
// Audio : le son produit par PianoMaster (après volume général et coupure), en WAV 16 bits stéréo, écrit au fil de l'eau.
// Vidéo : la scène de jeu (notes descendantes + clavier, dessinés dans le canevas) avec le même son, via MediaRecorder
// (MP4 si le moteur le permet, sinon WebM). Micro : uniquement si l'utilisateur le demande explicitement ; il est mêlé à
// l'enregistrement mais jamais renvoyé vers les haut-parleurs (pas d'effet Larsen).
// Rien n'est enregistré en secret : l'enregistrement est toujours lancé par l'utilisateur et signalé à l'écran.

import { tx } from '../Core/I18n/i18n.js';
import { Emitter } from '../Core/Events/emitter.js';

const VIDEO_TYPES = [
  ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', '.mp4'],
  ['video/mp4;codecs=avc1,mp4a', '.mp4'],
  ['video/mp4', '.mp4'],
  ['video/webm;codecs=vp9,opus', '.webm'],
  ['video/webm;codecs=vp8,opus', '.webm'],
  ['video/webm', '.webm'],
];

/** Format vidéo disponible dans ce moteur (MP4 de préférence). */
export function pickVideoType(isSupported = (t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t)) {
  for (const [mime, ext] of VIDEO_TYPES) if (isSupported(mime)) return { mime, ext };
  return null;
}

export class SessionRecorder extends Emitter {
  constructor({ synth, api }) {
    super();
    this.synth = synth;
    this.api = api;
    this.state = 'idle';
    this.workletReady = null;
    this.queue = Promise.resolve();
    this.writeError = null;
  }

  get busy() {
    return this.state !== 'idle';
  }

  /** Durée enregistrée (secondes), pauses exclues. */
  get elapsed() {
    if (this.state === 'idle') return this.lastElapsed || 0;
    return (this.accum + (this.state === 'recording' ? performance.now() - this.since : 0)) / 1000;
  }

  enqueue(bytes) {
    const id = this.fileId;
    this.queue = this.queue.then(() => this.api('rec:write', id, bytes)).catch((e) => {
      this.writeError = e;
      this.emit('error', e);
    });
  }

  async start({ kind = 'audio', name = tx('Séance'), includeMic = false, canvas = null, fps = 30, meta = {} } = {}) {
    if (this.busy) throw new Error(tx('Un enregistrement est déjà en cours.'));
    const actx = this.synth.ensure();
    await actx.resume();
    this.kind = kind;
    this.meta = meta;
    this.writeError = null;
    this.mix = actx.createGain();
    this.synth.tap().connect(this.mix);
    this.mic = null;
    if (includeMic) {
      try {
        this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false });
      } catch {
        this.cleanupNodes();
        throw new Error(tx('Micro refusé ou indisponible : vérifiez qu\'un micro est branché et autorisé dans Paramètres Windows › Confidentialité › Microphone.'));
      }
      this.micNode = actx.createMediaStreamSource(this.mic);
      this.micNode.connect(this.mix);
    }
    try {
      if (kind === 'audio') await this.startAudio(actx, name);
      else await this.startVideo(actx, name, canvas, fps);
    } catch (e) {
      this.cleanupNodes();
      throw e;
    }
    this.state = 'recording';
    this.accum = 0;
    this.since = performance.now();
    this.startedAt = new Date();
    this.emit('state', this.state);
    return { file: this.file, kind };
  }

  async startAudio(actx, name) {
    if (!this.workletReady) this.workletReady = actx.audioWorklet.addModule(new URL('./wav-worklet.js', import.meta.url).href);
    await this.workletReady;
    this.node = new AudioWorkletNode(actx, 'pianomaster-wav-tap', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 2, channelCountMode: 'explicit' });
    this.mix.connect(this.node);
    // la prise doit être « tirée » par le moteur : sortie reliée aux haut-parleurs avec un gain nul (aucun son ajouté)
    this.sink = actx.createGain();
    this.sink.gain.value = 0;
    this.node.connect(this.sink);
    this.sink.connect(actx.destination);
    const r = await this.api('rec:open', { kind: 'wav', name, sampleRate: actx.sampleRate, channels: 2 });
    this.fileId = r.id;
    this.file = r.path;
    this.node.port.onmessage = (e) => {
      if (e.data.pcm) this.enqueue(new Uint8Array(e.data.pcm.buffer));
      if (e.data.flushed) this.onFlushed?.();
    };
    this.node.port.postMessage({ cmd: 'on' });
  }

  async startVideo(actx, name, canvas, fps) {
    if (!canvas?.captureStream) throw new Error(tx('La capture de la scène de jeu n\'est pas disponible.'));
    const type = pickVideoType();
    if (!type) throw new Error(tx('Aucun format vidéo n\'est disponible dans ce moteur.'));
    this.dest = actx.createMediaStreamDestination();
    this.mix.connect(this.dest);
    const video = canvas.captureStream(fps);
    this.stream = new MediaStream([...video.getVideoTracks(), ...this.dest.stream.getAudioTracks()]);
    const r = await this.api('rec:open', { kind: 'raw', name, ext: type.ext });
    this.fileId = r.id;
    this.file = r.path;
    this.mime = type.mime;
    this.mr = new MediaRecorder(this.stream, { mimeType: type.mime, videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 192_000 });
    this.mr.ondataavailable = async (e) => {
      if (e.data?.size) this.enqueue(new Uint8Array(await e.data.arrayBuffer()));
    };
    this.mr.onerror = (e) => this.emit('error', e.error || new Error(tx('Erreur de l\'enregistreur vidéo.')));
    this.mr.start(1000);
  }

  pause() {
    if (this.state !== 'recording') return;
    if (this.kind === 'audio') this.node.port.postMessage({ cmd: 'off' });
    else this.mr.pause();
    this.accum += performance.now() - this.since;
    this.state = 'paused';
    this.emit('state', this.state);
  }

  resume() {
    if (this.state !== 'paused') return;
    if (this.kind === 'audio') this.node.port.postMessage({ cmd: 'on' });
    else this.mr.resume();
    this.since = performance.now();
    this.state = 'recording';
    this.emit('state', this.state);
  }

  async stop(extraMeta = {}) {
    if (!this.busy) return null;
    const seconds = this.elapsed;
    if (this.kind === 'audio') {
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 1500);
        this.onFlushed = () => { clearTimeout(t); resolve(); };
        this.node.port.postMessage({ cmd: 'off' });
        this.node.port.postMessage({ cmd: 'flush' });
      });
    } else {
      await new Promise((resolve) => {
        this.mr.onstop = resolve;
        this.mr.stop();
      });
      // le dernier bloc arrive juste après l'arrêt
      await new Promise((r) => setTimeout(r, 50));
    }
    await this.queue;
    this.cleanupNodes();
    this.state = 'idle';
    this.lastElapsed = seconds;
    const meta = {
      ...this.meta, ...extraMeta, type: this.kind === 'audio' ? tx('audio WAV 16 bits stéréo') : tx`vidéo (${this.mime})`,
      started_at: this.startedAt?.toISOString(), duration_seconds: Math.round(seconds * 10) / 10, microphone: Boolean(this.mic),
      sample_rate: this.synth.ctx?.sampleRate,
    };
    const r = await this.api('rec:close', this.fileId, meta);
    this.emit('state', this.state);
    if (this.writeError) throw new Error(tx`Enregistrement incomplet : ${this.writeError.message || this.writeError}`);
    return r;
  }

  cleanupNodes() {
    for (const n of [this.node, this.sink, this.dest, this.micNode, this.mix]) {
      try { n?.disconnect(); } catch { /* déjà déconnecté */ }
    }
    try { this.synth.out?.disconnect(this.mix); } catch { /* déjà déconnecté */ }
    for (const t of this.stream?.getTracks?.() || []) t.stop();
    for (const t of this.mic?.getTracks?.() || []) t.stop();
    this.node = this.sink = this.dest = this.micNode = this.mix = this.stream = this.mic = this.mr = null;
  }
}
