// PianoMaster — Enregistrement › Prise audio (AudioWorklet, fil audio)
// Convertit le son produit par PianoMaster en PCM 16 bits stéréo entrelacé, sans aucune perte d'échantillon
// (le traitement se fait dans le fil audio, indépendamment de l'affichage). Les blocs silencieux sont aussi écrits :
// la durée du fichier correspond exactement à la durée enregistrée.

class PianoMasterWavTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false;
    this.chunk = new Int16Array(sampleRate * 2 * 0.25); // ≈ 0,25 s par envoi
    this.pos = 0;
    this.port.onmessage = (e) => {
      if (e.data.cmd === 'on') this.on = true;
      else if (e.data.cmd === 'off') { this.on = false; this.flush(); }
      else if (e.data.cmd === 'flush') this.flush(true);
    };
  }

  flush(ack = false) {
    if (this.pos) {
      const out = this.chunk.slice(0, this.pos);
      this.port.postMessage({ pcm: out }, [out.buffer]);
      this.pos = 0;
    }
    if (ack) this.port.postMessage({ flushed: true });
  }

  process(inputs) {
    if (!this.on) return true;
    const input = inputs[0];
    const frames = input?.[0]?.length || 128;
    const l = input?.[0];
    const r = input?.[1] || l;
    for (let i = 0; i < frames; i++) {
      const a = l ? Math.max(-1, Math.min(1, l[i])) : 0;
      const b = r ? Math.max(-1, Math.min(1, r[i])) : 0;
      this.chunk[this.pos++] = a < 0 ? a * 0x8000 : a * 0x7fff;
      this.chunk[this.pos++] = b < 0 ? b * 0x8000 : b * 0x7fff;
      if (this.pos >= this.chunk.length) this.flush();
    }
    return true;
  }
}

registerProcessor('pianomaster-wav-tap', PianoMasterWavTap);
