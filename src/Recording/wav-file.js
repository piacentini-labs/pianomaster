// PianoMaster — Enregistrement › Fichiers (processus principal)
// Écriture progressive d'un enregistrement sur le disque. Pour un WAV, l'en-tête est mis à jour à chaque bloc écrit :
// même en cas d'arrêt brutal (coupure, plantage), le fichier reste lisible jusqu'au dernier bloc reçu.

import { tx } from '../Core/I18n/i18n.js';
import fs from 'node:fs';
import path from 'node:path';

/** En-tête RIFF/WAVE PCM 16 bits. */
export function wavHeader({ sampleRate = 48000, channels = 2, bits = 16, dataBytes = 0 } = {}) {
  const b = Buffer.alloc(44);
  const blockAlign = (channels * bits) / 8;
  b.write('RIFF', 0, 'ascii');
  b.writeUInt32LE(36 + dataBytes, 4);
  b.write('WAVE', 8, 'ascii');
  b.write('fmt ', 12, 'ascii');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(channels, 22);
  b.writeUInt32LE(sampleRate, 24);
  b.writeUInt32LE(sampleRate * blockAlign, 28);
  b.writeUInt16LE(blockAlign, 32);
  b.writeUInt16LE(bits, 34);
  b.write('data', 36, 'ascii');
  b.writeUInt32LE(dataBytes, 40);
  return b;
}

/** Lit l'en-tête d'un WAV (contrôle des tests et des fichiers produits). */
export function readWavInfo(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const h = Buffer.alloc(44);
    fs.readSync(fd, h, 0, 44, 0);
    if (h.toString('ascii', 0, 4) !== 'RIFF' || h.toString('ascii', 8, 12) !== 'WAVE') return null;
    const channels = h.readUInt16LE(22);
    const sampleRate = h.readUInt32LE(24);
    const bits = h.readUInt16LE(34);
    const dataBytes = h.readUInt32LE(40);
    return { channels, sampleRate, bits, dataBytes, seconds: dataBytes / (sampleRate * channels * (bits / 8)), fileBytes: fs.statSync(file).size };
  } finally {
    fs.closeSync(fd);
  }
}

/** Nom de fichier sûr et unique dans `folder` (« nom.ext », puis « nom (2).ext »…). */
// Noms réservés par Windows (même avec une extension : « CON.wav » est refusé) et points ou espaces finaux ignorés.
// COM¹ à LPT³ (exposants) aussi : mesuré sur Windows 11, un tel fichier créé par Node est illisible par les autres programmes.
const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/i;

export function uniqueFile(folder, name, ext) {
  let clean = String(name || tx('Enregistrement')).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120).replace(/[. ]+$/, '');
  if (!clean || /^\.+$/.test(clean)) clean = tx('Enregistrement');
  if (WINDOWS_RESERVED.test(clean)) clean = `_${clean}`;
  let file = path.join(folder, `${clean}${ext}`);
  for (let i = 2; fs.existsSync(file); i++) file = path.join(folder, `${clean} (${i})${ext}`);
  return file;
}

// Les tailles de l'en-tête RIFF tiennent sur 32 bits : au-delà d'environ 4 Go (6 h en stéréo 48 kHz 16 bits), elles
// débordaient (RangeError de writeUInt32LE après l'écriture du bloc, message technique à l'arrêt, données au-delà de la
// taille déclarée). La limite est alignée sur un échantillon complet (2.2).
export const WAV_MAX_DATA_BYTES = 0xffffffff - 36;
export const WAV_LIMIT_MESSAGE = tx('Limite de 4 Go du format WAV atteinte : la suite de la séance n\'est pas enregistrée. Le fichier reste lisible jusqu\'à ce point.');

export class RecordingFile {
  /** kind : 'wav' (données PCM 16 bits entrelacées) ou 'raw' (flux déjà encodé : WebM, MP4). */
  constructor(file, { kind = 'wav', sampleRate = 48000, channels = 2, maxDataBytes = WAV_MAX_DATA_BYTES } = {}) {
    this.file = file;
    this.kind = kind;
    this.sampleRate = sampleRate;
    this.channels = channels;
    this.bytes = 0;
    const blockAlign = channels * 2;
    this.maxDataBytes = Math.floor(Math.min(maxDataBytes, WAV_MAX_DATA_BYTES) / blockAlign) * blockAlign;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.fd = fs.openSync(file, 'wx');
    if (kind === 'wav') fs.writeSync(this.fd, wavHeader({ sampleRate, channels }), 0, 44, 0);
  }

  append(chunk) {
    if (this.fd == null) throw new Error(tx('Enregistrement déjà terminé.'));
    let buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk.buffer ? new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength) : chunk);
    if (!buf.length) return this.bytes;
    let full = false;
    if (this.kind === 'wav' && this.bytes + buf.length > this.maxDataBytes) {
      // n'écrire que jusqu'à la limite : en-tête exact, aucune donnée au-delà de la taille déclarée
      buf = buf.subarray(0, this.maxDataBytes - this.bytes);
      full = true;
    }
    if (buf.length) {
      fs.writeSync(this.fd, buf, 0, buf.length, (this.kind === 'wav' ? 44 : 0) + this.bytes);
      this.bytes += buf.length;
      if (this.kind === 'wav') this.patchHeader();
    }
    if (full) throw new Error(WAV_LIMIT_MESSAGE);
    return this.bytes;
  }

  patchHeader() {
    const size = Buffer.alloc(4);
    size.writeUInt32LE(36 + this.bytes, 0);
    fs.writeSync(this.fd, size, 0, 4, 4);
    size.writeUInt32LE(this.bytes, 0);
    fs.writeSync(this.fd, size, 0, 4, 40);
  }

  /** Termine le fichier. Un fichier sans aucune donnée est supprimé (jamais de fichier vide laissé derrière). */
  close() {
    if (this.fd == null) return { file: this.file, bytes: this.bytes, empty: this.bytes === 0 };
    try { fs.fsyncSync(this.fd); } catch { /* disque amovible : ignoré */ }
    fs.closeSync(this.fd);
    this.fd = null;
    const empty = this.bytes === 0;
    if (empty) fs.rmSync(this.file, { force: true });
    return { file: this.file, bytes: this.bytes, empty, seconds: this.kind === 'wav' ? this.bytes / (this.sampleRate * this.channels * 2) : null };
  }
}
