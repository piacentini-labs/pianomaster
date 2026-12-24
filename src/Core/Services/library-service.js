// PianoMaster — Bibliothèque MIDI (processus principal)
// Import massif (fichiers, dossiers), analyse automatique, détection des doublons et des fichiers corrompus,
// renommage intelligent, intégrité (fichiers manquants), export CSV/JSON.

import { tx } from '../I18n/i18n.js';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseMidi } from '../../MIDI/Parser/midi-parser.js';
import { analyzeSong, applyHands, musicalFingerprint, suggestMetadata, smartFileName } from '../../MIDI/Library/analysis.js';
import { DEMO_PIECES, demoMidi } from '../../MIDI/Library/demo-pieces.js';
import { CATALOG, catalogMidi, fullCatalog } from '../../MIDI/Library/catalog.js';
import { SOURCED } from '../../MIDI/Library/sourced-catalog.js';
import { fileURLToPath } from 'node:url';

export const MIDI_EXTENSIONS = new Set(['.mid', '.midi', '.kar', '.rmi', '.smf']);
const MAX_FILE_SIZE = 20 * 1024 * 1024;

const yieldLoop = () => new Promise((resolve) => setImmediate(resolve));

export function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

/** Analyse un contenu MIDI et prépare l'enregistrement « morceau ». */
export function analyzeBuffer(buffer, fileName) {
  const song = parseMidi(buffer);
  applyHands(song);
  const a = analyzeSong(song);
  const meta = suggestMetadata(fileName, song);
  return {
    meta,
    record: {
      fingerprint: musicalFingerprint(song),
      level: a.level,
      difficulty: a.difficulty,
      duration: a.duration,
      tempo: a.tempo,
      time_signature: a.timeSignature,
      key_name: a.keyName,
      track_count: a.trackCount,
      note_count: a.noteCount,
      chord_count: a.chordCount,
      range_low: a.rangeLow,
      range_high: a.rangeHigh,
      max_polyphony: a.maxPolyphony,
      uses_pedal: a.usesPedal,
      analysis: a,
    },
    truncated: song.truncated,
    empty: a.noteCount === 0,
  };
}

async function collectFiles(inputs, out = [], depth = 0) {
  for (const input of inputs) {
    let st;
    try { st = await fsp.stat(input); } catch { continue; }
    if (st.isDirectory()) {
      if (depth > 32) continue;
      let entries = [];
      try { entries = await fsp.readdir(input); } catch { continue; }
      await collectFiles(entries.map((e) => path.join(input, e)), out, depth + 1);
    } else if (MIDI_EXTENSIONS.has(path.extname(input).toLowerCase())) {
      out.push(input);
    }
  }
  return out;
}

export class LibraryService {
  constructor({ db, logger, dataDir, getSettings }) {
    this.db = db;
    this.logger = logger;
    this.dataDir = dataDir;
    this.getSettings = getSettings;
    this.importing = false;
  }

  /**
   * Importe des fichiers et/ou dossiers. `onProgress({ done, total, current })`.
   * Retourne un rapport : ajoutés, doublons, corrompus, vides.
   */
  async importPaths(inputs, { source = 'user', onProgress, metaFor } = {}) {
    if (this.importing) throw new Error(tx('Un import est déjà en cours.'));
    this.importing = true;
    const report = { added: [], duplicates: [], corrupted: [], empty: [], total: 0 };
    try {
      const files = [...new Set(await collectFiles(inputs))];
      report.total = files.length;
      const settings = this.getSettings();
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        onProgress?.({ done: i, total: files.length, current: path.basename(file) });
        if (i % 10 === 0) await yieldLoop();
        try {
          const st = await fsp.stat(file);
          if (st.size > MAX_FILE_SIZE) throw new Error(tx('Fichier trop volumineux pour un fichier MIDI.'));
          const buffer = await fsp.readFile(file);
          const checksum = sha256(buffer);
          const existing = this.db.findByChecksum(checksum);
          if (existing) {
            if (existing.deleted_at) {
              this.db.restorePiece(existing.id);
              if (!fs.existsSync(existing.path)) this.db.setPiecePath(existing.id, file, path.basename(file));
              report.added.push(existing.id);
            } else {
              report.duplicates.push({ file, of: existing.title, id: existing.id });
            }
            continue;
          }
          const { meta, record, truncated, empty } = analyzeBuffer(buffer, path.basename(file));
          if (empty) { report.empty.push(file); continue; }
          let finalPath = file;
          if (settings.library.copyOnImport && source === 'user') finalPath = await this.copyIntoLibrary(file, settings);
          const extra = metaFor?.(file) || {};
          const id = this.db.insertPiece({
            path: finalPath,
            file_name: path.basename(finalPath),
            checksum,
            size: st.size,
            source,
            ...meta,
            ...record,
            ...extra,
            tags: [extra.tags, truncated ? 'fichier incomplet' : ''].filter(Boolean).join(', '),
          });
          report.added.push(id);
        } catch (error) {
          report.corrupted.push({ file, reason: error.message });
          this.logger.warn(`Import impossible : ${file}`, error.message);
        }
      }
      onProgress?.({ done: files.length, total: files.length, current: '' });
      if (report.added.length) this.db.log('import', { added: report.added.length, duplicates: report.duplicates.length, corrupted: report.corrupted.length });
      this.logger.info('Import terminé', { added: report.added.length, duplicates: report.duplicates.length, corrupted: report.corrupted.length, empty: report.empty.length });
      return report;
    } finally {
      this.importing = false;
    }
  }

  libraryFolder(settings = this.getSettings()) {
    return settings.library.libraryFolder || path.join(this.dataDir, 'Bibliotheque');
  }

  async copyIntoLibrary(file, settings) {
    const dir = this.libraryFolder(settings);
    await fsp.mkdir(dir, { recursive: true });
    let target = path.join(dir, path.basename(file));
    for (let n = 2; fs.existsSync(target); n++) target = path.join(dir, `${path.basename(file, path.extname(file))} (${n})${path.extname(file)}`);
    await fsp.copyFile(file, target);
    return target;
  }

  /** Crée et importe la bibliothèque de démonstration (une seule fois). */
  async seedDemo() {
    const dir = path.join(this.dataDir, 'Demo');
    await fsp.mkdir(dir, { recursive: true });
    const files = [];
    const byFile = {};
    for (const piece of DEMO_PIECES) {
      const file = path.join(dir, `${smartFileName({ title: piece.title, composer: piece.composer })}`);
      if (!fs.existsSync(file)) await fsp.writeFile(file, demoMidi(piece));
      files.push(file);
      byFile[file] = { title: piece.title, composer: piece.composer, genre: piece.genre, source: `demo:${piece.id}` };
    }
    return this.importPaths(files, { source: 'demo', metaFor: (f) => byFile[f] });
  }

  /**
   * Ajoute à la bibliothèque des morceaux du catalogue libre de droits (tous, ou ceux dont l'identifiant est donné).
   * Les fichiers MIDI sont générés dans le dossier des données (« Catalogue ») ; les doublons sont ignorés.
   * Les morceaux de démonstration existants reçoivent aussi leurs métadonnées (provenance, licence, compétences).
   */
  async seedCatalog(ids = null) {
    const dir = path.join(this.dataDir, 'Catalogue');
    await fsp.mkdir(dir, { recursive: true });
    const meta = (p) => ({ title: p.title, composer: p.composer, genre: p.genre, level_manual: p.level, provenance: p.provenance, license: p.license, skills: p.skills.join(', '), hands_info: p.handsInfo });
    for (const d of fullCatalog().filter((x) => x.demo)) this.db.setCatalogMeta(`demo:${d.id}`, meta(d));
    const files = [];
    const byFile = {};
    for (const p of CATALOG.filter((x) => !ids || ids.includes(x.id))) {
      const file = path.join(dir, smartFileName({ title: p.title, composer: p.composer.replace(/\s*\(.*$/, '') }));
      if (!fs.existsSync(file)) await fsp.writeFile(file, catalogMidi(p));
      files.push(file);
      byFile[file] = { ...meta(p), source: `catalogue:${p.id}` };
    }
    // morceaux sourcés : fichier d'origine livré avec le logiciel, copié tel quel après contrôle de son empreinte
    const rejected = [];
    for (const p of SOURCED.filter((x) => !ids || ids.includes(x.id))) {
      const bundled = fileURLToPath(new URL(`../../Resources/Catalogue/${p.file}`, import.meta.url));
      let buffer;
      try { buffer = await fsp.readFile(bundled); } catch { rejected.push({ file: p.title, reason: tx('fichier absent de cette installation de PianoMaster') }); continue; }
      if (sha256(buffer) !== p.sha256) { rejected.push({ file: p.title, reason: tx('empreinte différente de l\'original vérifié : fichier non ajouté') }); continue; }
      const file = path.join(dir, smartFileName({ title: p.title, composer: p.composer.replace(/\s*\(.*$/, '') }));
      if (!fs.existsSync(file)) await fsp.writeFile(file, buffer);
      files.push(file);
      byFile[file] = { ...meta(p), source: `catalogue:${p.id}` };
    }
    const report = await this.importPaths(files, { source: 'catalogue', metaFor: (f) => byFile[f] });
    if (rejected.length) { report.corrupted.push(...rejected); report.total = (report.total || 0) + rejected.length; }
    return report;
  }

  async readPieceFile(id) {
    const piece = this.db.getPiece(id);
    if (!piece) throw new Error(tx('Morceau introuvable dans la bibliothèque.'));
    try {
      const buffer = await fsp.readFile(piece.path);
      if (piece.missing) this.db.setMissing(id, false);
      this.db.markOpened(id);
      return { piece, bytes: new Uint8Array(buffer) };
    } catch {
      this.db.setMissing(id, true);
      throw new Error(tx`Le fichier est introuvable : ${piece.path}. Il a peut-être été déplacé ou supprimé. Utilisez « Relocaliser » dans la fiche du morceau.`);
    }
  }

  async reanalyze(id) {
    const piece = this.db.getPiece(id);
    const buffer = await fsp.readFile(piece.path);
    const { record } = analyzeBuffer(buffer, piece.file_name);
    this.db.updateAnalysis(id, record);
    return this.db.getPiece(id);
  }

  /** Vérifie l'existence de tous les fichiers (intégrité). */
  async checkMissing() {
    let missing = 0;
    const rows = this.db.allPaths();
    for (let i = 0; i < rows.length; i++) {
      if (i % 200 === 0) await yieldLoop();
      const exists = fs.existsSync(rows[i].path);
      if (exists === Boolean(rows[i].missing)) this.db.setMissing(rows[i].id, !exists);
      if (!exists) missing++;
    }
    return missing;
  }

  /** Renomme physiquement le fichier selon « Compositeur - Titre.mid ». */
  async smartRename(id) {
    const piece = this.db.getPiece(id);
    const ext = path.extname(piece.path) || '.mid';
    let target = path.join(path.dirname(piece.path), smartFileName(piece, ext));
    if (target === piece.path) return piece;
    for (let n = 2; fs.existsSync(target); n++) target = path.join(path.dirname(piece.path), smartFileName({ ...piece, title: `${piece.title} (${n})` }, ext));
    await fsp.rename(piece.path, target);
    this.db.setPiecePath(id, target, path.basename(target));
    this.db.log('renommage', { id, from: piece.path, to: target });
    return this.db.getPiece(id);
  }

  async relocate(id, newPath) {
    const buffer = await fsp.readFile(newPath);
    const piece = this.db.getPiece(id);
    if (sha256(buffer) !== piece.checksum) throw new Error(tx('Ce fichier ne correspond pas au morceau (contenu différent).'));
    this.db.setPiecePath(id, newPath, path.basename(newPath));
    return this.db.getPiece(id);
  }

  /**
   * Recherche des fichiers déplacés : les morceaux et ressources introuvables sont recherchés par leur empreinte
   * (contenu identique) dans les dossiers indiqués et autour de leur ancien emplacement. Rien n'est déplacé ni supprimé :
   * seul le chemin enregistré est mis à jour quand le contenu est strictement identique.
   */
  async locateMissing(extraFolders = [], { maxFiles = 30000, onProgress } = {}) {
    await this.checkMissing();
    const pieces = this.db.listPieces(1).filter((p) => p.missing).map((p) => this.db.getPiece(p.id));
    const resources = this.db.allResources().filter((r) => r.checksum && !fs.existsSync(r.path));
    const report = { searched: 0, found: [], stillMissing: 0 };
    if (!pieces.length && !resources.length) return report;
    const folders = new Set(extraFolders.filter(Boolean));
    // autour de l'ancien emplacement : le dossier d'origine et ses deux parents (s'ils existent encore)
    for (const item of [...pieces, ...resources]) {
      let dir = path.dirname(item.path);
      for (let up = 0; up <= 2; up++) {
        if (fs.existsSync(dir)) { folders.add(dir); break; }
        dir = path.dirname(dir);
      }
    }
    folders.add(this.libraryFolder());
    const bySize = new Map();
    for (const item of [...pieces, ...resources]) {
      const key = item.size ?? -1;
      if (!bySize.has(key)) bySize.set(key, []);
      bySize.get(key).push(item);
    }
    const wanted = new Map([...pieces, ...resources].map((x) => [x.checksum, x]));
    const visit = async (dir, depth) => {
      if (report.searched >= maxFiles || depth > 8 || !wanted.size) return;
      let entries = [];
      try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        if (report.searched >= maxFiles || !wanted.size) return;
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { if (!e.name.startsWith('.') && !/^(node_modules|\$recycle\.bin|windows)$/i.test(e.name)) await visit(full, depth + 1); continue; }
        report.searched++;
        if (report.searched % 300 === 0) { onProgress?.({ done: report.searched, total: maxFiles, current: dir }); await yieldLoop(); }
        let st;
        try { st = await fsp.stat(full); } catch { continue; }
        if (!bySize.has(st.size) && !bySize.has(-1)) continue;
        if (st.size > 300 * 1024 * 1024) continue;
        const sum = sha256(await fsp.readFile(full));
        const item = wanted.get(sum);
        if (!item) continue;
        wanted.delete(sum);
        if (item.piece_id) this.db.updateResource(item.id, { path: full, missing: false });
        else this.db.setPiecePath(item.id, full, path.basename(full));
        report.found.push({ title: item.title || item.label || path.basename(full), from: item.path, to: full });
        this.db.log('relocalisation', { id: item.id, to: full });
      }
    };
    for (const f of folders) await visit(f, 0);
    report.stillMissing = wanted.size;
    return report;
  }

  /** Associe un fichier ressource à un morceau (empreinte calculée pour les fichiers de taille raisonnable). */
  async addResource(pieceId, file, kind, label = '') {
    const st = await fsp.stat(file);
    const checksum = st.size <= 300 * 1024 * 1024 ? sha256(await fsp.readFile(file)) : null;
    return this.db.addResource(pieceId, { kind, path: file, label: label || path.basename(file), checksum, size: st.size });
  }

  /**
   * Restauration / fusion d'un export de bibliothèque. Les morceaux sont retrouvés par empreinte ; un morceau absent
   * est réimporté si son fichier existe encore à l'emplacement indiqué. Rien n'est supprimé.
   */
  async importLibrary(data) {
    if (data?.format !== 'pianomaster-bibliotheque' || !Array.isArray(data.pieces)) throw new Error(tx('Ce fichier n\'est pas un export de bibliothèque PianoMaster.'));
    const report = { updated: 0, imported: 0, missing: [], collections: 0, resources: 0, annotations: 0, markers: 0 };
    const idMap = new Map();
    const FIELDS = ['title', 'composer', 'artist', 'arranger', 'genre', 'tags', 'comment', 'favorite', 'level_manual'];
    for (const p of data.pieces) {
      let existing = this.db.findByChecksum(p.checksum);
      if (existing?.deleted_at) { this.db.restorePiece(existing.id); existing = this.db.findByChecksum(p.checksum); }
      if (!existing && p.path && fs.existsSync(p.path)) {
        // une pièce qui ne peut pas être importée (import concurrent, fichier illisible) ne doit pas interrompre
        // les suivantes : elle est signalée comme absente, avec sa raison dans le journal (2.2)
        try {
          const r = await this.importPaths([p.path], { source: p.source || 'user' });
          if (r.added.length) { existing = this.db.getPiece(r.added[0]); report.imported++; }
        } catch (error) {
          this.logger.warn('Import de bibliothèque : pièce non importée', { title: p.title, reason: error.message });
        }
      }
      if (!existing) { report.missing.push(p.title || p.path); continue; }
      idMap.set(p.id, existing.id);
      this.db.updatePiece(existing.id, Object.fromEntries(FIELDS.filter((f) => f in p).map((f) => [f, f === 'favorite' ? Boolean(p[f]) : p[f]])));
      report.updated++;
    }
    const works = new Map((data.works || []).map((w) => [w.id, w]));
    for (const p of data.pieces) {
      const id = idMap.get(p.id);
      if (id && p.work_id && works.has(p.work_id)) this.db.setWork(id, { title: works.get(p.work_id).title, composer: works.get(p.work_id).composer, versionLabel: p.version_label || '' });
    }
    const cols = new Map();
    for (const c of data.collections || []) {
      const found = this.db.listCollections().find((x) => x.name.toLowerCase() === String(c.name).toLowerCase());
      cols.set(c.id, found ? found.id : this.db.createCollection(c.name, c.color || ''));
      if (!found) report.collections++;
    }
    for (const it of data.collection_items || []) {
      const cid = cols.get(it.collection_id);
      const pid = idMap.get(it.piece_id);
      if (cid && pid) this.db.addToCollection(cid, [pid]);
    }
    for (const r of data.resources || []) {
      const pid = idMap.get(r.piece_id);
      if (!pid) continue;
      const before = this.db.listResources(pid).length;
      const rid = this.db.addResource(pid, r);
      if (this.db.listResources(pid).length > before) report.resources++;
      this.db.updateResource(rid, { missing: !fs.existsSync(r.path) });
    }
    for (const a of data.annotations || []) {
      const pid = idMap.get(a.piece_id);
      if (!pid) continue;
      const dup = this.db.listAnnotations(pid, a.profile_id ?? 1).some((x) => x.text === a.text && x.measure === a.measure);
      if (!dup) { this.db.addAnnotation(pid, a.profile_id ?? 1, a); report.annotations++; }
    }
    for (const m of data.markers || []) {
      const pid = idMap.get(m.piece_id);
      if (!pid) continue;
      if (!this.db.listMarkers(pid).some((x) => x.name === m.name && Math.abs(x.start - m.start) < 1e-3)) { this.db.addMarker(pid, m); report.markers++; }
    }
    this.db.log('import-bibliotheque', report);
    return report;
  }

  exportCsv(pieces) {
    const cols = ['title', 'composer', 'artist', 'genre', 'level', 'difficulty', 'duration', 'tempo', 'time_signature', 'key_name', 'note_count', 'chord_count', 'favorite', 'progress', 'path'];
    const esc = (v) => {
      let s = v == null ? '' : String(v);
      // 2.2 : un titre venu d'un fichier MIDI (« =… », « +… », « @… ») serait exécuté comme une formule par le tableur
      if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return `﻿${cols.join(';')}\n${pieces.map((p) => cols.map((c) => esc(p[c])).join(';')).join('\n')}\n`;
  }
}
