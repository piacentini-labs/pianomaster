// PianoMaster — Sauvegardes
// Sauvegarde automatique (quotidienne) et manuelle : base SQLite (copie cohérente « VACUUM INTO ») + paramètres
// + exercices enregistrés. Chaque sauvegarde est vérifiée et décrite (version du logiciel, version du schéma) ;
// les plus anciennes sont supprimées au-delà du nombre de versions conservées (uniquement les dossiers
// « sauvegarde-… » créés par PianoMaster : jamais les fichiers de la bibliothèque).
// Restauration : programmée, appliquée au redémarrage avant l'ouverture de la base, avec retour arrière automatique
// si la copie échoue (l'ancienne base est mise de côté, jamais effacée avant que la nouvelle soit en place).

import { tx } from '../../Core/I18n/i18n.js';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { checkDatabaseFile } from '../SQLite/database.js';

const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);

/** Contrôle d'une sauvegarde : base présente et intègre, paramètres lisibles. Retourne { ok, problems[] }. */
export function validateBackup(dir) {
  const problems = [];
  const dbFile = path.join(dir, 'pianomaster.db');
  if (!fs.existsSync(dbFile)) problems.push(tx('base de données absente'));
  else {
    try {
      const r = checkDatabaseFile(dbFile);
      if (r !== 'ok') problems.push(tx`base endommagée (${r})`);
    } catch (e) {
      problems.push(tx`base illisible (${e.message})`);
    }
  }
  const settings = path.join(dir, 'settings.json');
  if (fs.existsSync(settings)) {
    try { JSON.parse(fs.readFileSync(settings, 'utf8')); } catch { problems.push(tx('paramètres illisibles')); }
  }
  return { ok: problems.length === 0, problems };
}

export class BackupService {
  constructor({ db, settingsFile, dataDir, logger, getSettings, appVersion = '', schemaVersion = null }) {
    this.db = db;
    this.settingsFile = settingsFile;
    this.dataDir = dataDir;
    this.logger = logger;
    this.getSettings = getSettings;
    this.appVersion = appVersion;
    this.schemaVersion = schemaVersion;
  }

  folder() {
    return this.getSettings().backup.folder || path.join(this.dataDir, 'Sauvegardes');
  }

  async list() {
    const dir = this.folder();
    let entries = [];
    try { entries = await fsp.readdir(dir, { withFileTypes: true }); } catch { return []; }
    const out = [];
    for (const e of entries) {
      if (!e.isDirectory() || !e.name.startsWith('sauvegarde-')) continue;
      const full = path.join(dir, e.name);
      const info = await fsp.readFile(path.join(full, 'sauvegarde.json'), 'utf8').then(JSON.parse).catch(() => ({ invalidInfo: true }));
      out.push({ name: e.name, path: full, ...info });
    }
    return out.sort((a, b) => b.name.localeCompare(a.name));
  }

  async create(reason = 'manuelle') {
    let dir = path.join(this.folder(), `sauvegarde-${stamp()}`);
    for (let i = 2; fs.existsSync(dir); i++) dir = path.join(this.folder(), `sauvegarde-${stamp()}-${i}`);
    await fsp.mkdir(dir, { recursive: true });
    const dbFile = path.join(dir, 'pianomaster.db');
    this.db.backupTo(dbFile);
    if (fs.existsSync(this.settingsFile)) await fsp.copyFile(this.settingsFile, path.join(dir, 'settings.json'));
    // exercices enregistrés dans la bibliothèque (fichiers créés par PianoMaster, petits)
    const exercises = path.join(this.dataDir, 'Exercices');
    if (fs.existsSync(exercises)) await fsp.cp(exercises, path.join(dir, 'Exercices'), { recursive: true }).catch((e) => this.logger.warn('Exercices non sauvegardés', e.message));
    let verified = null;
    if (this.getSettings().backup.verify) verified = validateBackup(dir).ok;
    const size = (await fsp.stat(dbFile)).size;
    const info = { created_at: new Date().toISOString(), reason, verified, size, app_version: this.appVersion, schema: this.schemaVersion };
    await fsp.writeFile(path.join(dir, 'sauvegarde.json'), JSON.stringify(info, null, 2));
    this.db.log('sauvegarde', { dir, reason, verified });
    this.logger.info('Sauvegarde créée', { dir, reason, verified });
    await this.prune();
    if (verified === false) throw new Error(tx('La sauvegarde a été créée mais sa vérification a échoué.'));
    return { path: dir, ...info };
  }

  async prune() {
    const keep = this.getSettings().backup.keep;
    const list = await this.list();
    for (const b of list.slice(keep)) {
      // seulement les dossiers de sauvegarde reconnus (fichier descriptif présent)
      if (!b.invalidInfo && path.basename(b.path).startsWith('sauvegarde-')) await fsp.rm(b.path, { recursive: true, force: true });
    }
  }

  /** Sauvegarde automatique si la dernière date de plus de 24 h. */
  async autoBackup() {
    if (!this.getSettings().backup.auto) return null;
    const list = await this.list();
    const last = list[0]?.created_at ? Date.parse(list[0].created_at) : 0;
    if (Date.now() - last < 24 * 3600 * 1000) return null;
    return this.create('automatique');
  }

  /** Prépare une restauration : les fichiers sont copiés au prochain démarrage (base fermée). */
  async scheduleRestore(backupPath) {
    const v = validateBackup(backupPath);
    if (!v.ok) throw new Error(tx`Sauvegarde invalide : ${v.problems.join(', ')}. Restauration annulée.`);
    const info = await fsp.readFile(path.join(backupPath, 'sauvegarde.json'), 'utf8').then(JSON.parse).catch(() => ({}));
    if (info.schema != null && this.schemaVersion != null && info.schema > this.schemaVersion) {
      throw new Error(tx`Cette sauvegarde provient d'une version plus récente de PianoMaster (${info.app_version || 'inconnue'}). Installez cette version pour la restaurer.`);
    }
    await this.create('avant restauration');
    await fsp.writeFile(path.join(this.dataDir, 'restauration-en-attente.json'), JSON.stringify({ from: backupPath }), 'utf8');
  }
}

/** À appeler AVANT l'ouverture de la base : applique une restauration programmée (avec retour arrière en cas d'échec). */
export function applyPendingRestore(dataDir, dbFile, settingsFile, logger) {
  const marker = path.join(dataDir, 'restauration-en-attente.json');
  if (!fs.existsSync(marker)) return false;
  const aside = `${dbFile}.avant-restauration-${Date.now()}`;
  const moved = [];
  try {
    const { from } = JSON.parse(fs.readFileSync(marker, 'utf8'));
    const v = validateBackup(from);
    if (!v.ok) throw new Error(tx`sauvegarde invalide : ${v.problems.join(', ')}`);
    // l'ancienne base est mise de côté (pas supprimée) avant la copie
    for (const ext of ['', '-wal', '-shm']) if (fs.existsSync(dbFile + ext)) { fs.renameSync(dbFile + ext, aside + ext); moved.push(ext); }
    fs.copyFileSync(path.join(from, 'pianomaster.db'), dbFile);
    if (fs.existsSync(path.join(from, 'settings.json'))) fs.copyFileSync(path.join(from, 'settings.json'), settingsFile);
    const ex = path.join(from, 'Exercices');
    if (fs.existsSync(ex)) fs.cpSync(ex, path.join(dataDir, 'Exercices'), { recursive: true });
    logger.info('Restauration appliquée', { from, ancienneBase: aside });
    return true;
  } catch (error) {
    logger.error('Restauration impossible : retour à la base précédente', error);
    try {
      if (moved.length) {
        if (fs.existsSync(dbFile)) fs.rmSync(dbFile, { force: true });
        for (const ext of moved) fs.renameSync(aside + ext, dbFile + ext);
      }
    } catch (e) { logger.critical('Retour arrière de la restauration impossible', e); }
    return false;
  } finally {
    fs.rmSync(marker, { force: true });
  }
}
