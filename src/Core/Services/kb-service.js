// PianoMaster — Liaison avec la MIDI Knowledge Base (projet distinct, facultatif)
// Décision D-0002 de la Knowledge Base : la base est indépendante des applications.
// PianoMaster LIT la base (fiches œuvres + ressources MIDI) et ne la modifie jamais directement :
// pour l'enrichir, il dépose un fichier dans la boîte d'import « 09-Import/MIDI » (traitée par les scripts Python de la base).

import { tx } from '../I18n/i18n.js';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

const MARKERS = ['01-Oeuvres', '04-Ressources', '09-Import'];

export function isKnowledgeBase(dir) {
  return Boolean(dir) && MARKERS.every((m) => fs.existsSync(path.join(dir, m)));
}

/**
 * Dossier de la base. Un dossier choisi par l'utilisateur (ou imposé par PIANOMASTER_KB) est respecté
 * strictement : s'il est absent, la base est « indisponible » — on ne bascule jamais en silence vers une autre base.
 */
export function detectKnowledgeBase(configured, appRoot) {
  const explicit = configured || process.env.PIANOMASTER_KB;
  if (explicit) return isKnowledgeBase(explicit) ? explicit : '';
  const candidates = [
    appRoot && path.resolve(appRoot, '..', '..', 'MIDIKnowledgeBase'),
  ].filter(Boolean);
  return candidates.find(isKnowledgeBase) || '';
}

async function listFiles(dir, exts, out = []) {
  let entries = [];
  try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) await listFiles(full, exts, out);
    else if (exts.some((x) => e.name.toLowerCase().endsWith(x))) out.push(full);
  }
  return out;
}

/** Lit les fiches œuvres (JSON) et retourne un index chemin de ressource → métadonnées. */
async function readWorks(root) {
  const files = await listFiles(path.join(root, '01-Oeuvres', 'Oeuvres'), ['.json']);
  const works = [];
  const byResource = new Map();
  for (const f of files) {
    try {
      const w = JSON.parse(await fsp.readFile(f, 'utf8'));
      works.push(w);
      for (const r of w.ressources || []) {
        if (r.type === 'MIDI' && r.chemin) {
          byResource.set(path.resolve(root, r.chemin).toLowerCase(), {
            title: w.titre || undefined,
            composer: w.compositeur || undefined,
            genre: w.genre || undefined,
            level_manual: Number.isInteger(w.niveau) ? w.niveau : undefined,
            tags: [tx('Knowledge Base'), w.id].filter(Boolean).join(', '),
          });
        }
      }
    } catch { /* fiche illisible : signalée par les scripts de validation de la base */ }
  }
  return { works, byResource };
}

export class KnowledgeBaseService {
  constructor({ logger, appRoot, getSettings }) {
    this.logger = logger;
    this.appRoot = appRoot;
    this.getSettings = getSettings;
  }

  root() {
    return detectKnowledgeBase(this.getSettings().kb.path, this.appRoot);
  }

  async status() {
    const root = this.root();
    if (!root) return { found: false, path: this.getSettings().kb.path || '' };
    const [works, midi, inbox] = await Promise.all([
      listFiles(path.join(root, '01-Oeuvres', 'Oeuvres'), ['.json']),
      listFiles(path.join(root, '04-Ressources', 'MIDI'), ['.mid', '.midi', '.kar']),
      listFiles(path.join(root, '09-Import', 'MIDI'), ['.mid', '.midi', '.kar']),
    ]);
    const dbFile = path.join(root, '16-Base_de_donnees', 'sqlite', 'knowledge_base.db');
    return { found: true, path: root, works: works.length, midi: midi.length, inbox: inbox.length, database: fs.existsSync(dbFile) };
  }

  /** Importe dans la bibliothèque les ressources MIDI de la base (avec les métadonnées des fiches œuvres). */
  async importAll(library, onProgress) {
    const root = this.root();
    if (!root) throw new Error(tx('MIDI Knowledge Base introuvable. Indiquez son dossier dans Paramètres › Knowledge Base.'));
    const { byResource } = await readWorks(root);
    return library.importPaths([path.join(root, '04-Ressources', 'MIDI')], {
      source: 'kb',
      onProgress,
      metaFor: (file) => byResource.get(path.resolve(file).toLowerCase()),
    });
  }

  /** Dépose un morceau dans la boîte d'import de la base, avec ses métadonnées PianoMaster en fichier compagnon. */
  async sendToInbox(piece) {
    const root = this.root();
    if (!root) throw new Error(tx('MIDI Knowledge Base introuvable.'));
    const inbox = path.join(root, '09-Import', 'MIDI');
    await fsp.mkdir(inbox, { recursive: true });
    const target = path.join(inbox, path.basename(piece.path));
    await fsp.copyFile(piece.path, target);
    const sidecar = {
      source: 'PianoMaster',
      exporte_le: new Date().toISOString(),
      titre: piece.title,
      compositeur: piece.composer,
      artiste: piece.artist,
      genre: piece.genre,
      niveau: piece.level,
      difficulte: piece.difficulty,
      tonalite: piece.key_name,
      tempo: piece.tempo,
      mesure: piece.time_signature,
      duree: piece.duration,
      notes: piece.note_count,
      accords: piece.chord_count,
      etendue: [piece.range_low, piece.range_high],
      sha256: piece.checksum,
    };
    await fsp.writeFile(`${target}.pianomaster.json`, JSON.stringify(sidecar, null, 2), 'utf8');
    this.logger.info('Morceau déposé dans la boîte d\'import de la Knowledge Base', target);
    return target;
  }
}
