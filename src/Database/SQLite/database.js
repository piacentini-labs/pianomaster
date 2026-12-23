// PianoMaster — Base de données (SQLite intégré, aucune installation)
// La base ne stocke jamais les fichiers MIDI : uniquement leurs informations, la progression et les statistiques.

import { tx } from '../../Core/I18n/i18n.js';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeGameResult, normalizeComposition, normalizeAnnotationPosition, normalizeColor, normalizeAvatar, boundDetail, ACTIVITY_ID_MAX } from './sanitize.js';

/** Nom du premier profil dans la base ; traduit à l'affichage. */
export const DEFAULT_PROFILE_NAME = 'Moi';

export const MIGRATIONS = [
  // v1 — schéma initial
  `
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
  CREATE TABLE IF NOT EXISTS pieces (
    id INTEGER PRIMARY KEY,
    path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    checksum TEXT NOT NULL,
    fingerprint TEXT,
    size INTEGER,
    title TEXT NOT NULL,
    original_title TEXT,
    composer TEXT DEFAULT '',
    artist TEXT DEFAULT '',
    arranger TEXT DEFAULT '',
    genre TEXT DEFAULT '',
    subgenre TEXT DEFAULT '',
    tags TEXT DEFAULT '',
    comment TEXT DEFAULT '',
    level INTEGER DEFAULT 0,
    level_manual INTEGER,
    difficulty REAL DEFAULT 0,
    duration REAL DEFAULT 0,
    tempo REAL,
    time_signature TEXT,
    key_name TEXT,
    track_count INTEGER,
    note_count INTEGER,
    chord_count INTEGER,
    range_low INTEGER,
    range_high INTEGER,
    max_polyphony INTEGER,
    uses_pedal INTEGER DEFAULT 0,
    analysis TEXT,
    source TEXT DEFAULT 'user',
    favorite INTEGER DEFAULT 0,
    missing INTEGER DEFAULT 0,
    imported_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_opened_at TEXT,
    play_count INTEGER DEFAULT 0,
    deleted_at TEXT,
    version INTEGER DEFAULT 1
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_pieces_checksum ON pieces(checksum);
  CREATE INDEX IF NOT EXISTS ix_pieces_title ON pieces(title);
  CREATE INDEX IF NOT EXISTS ix_pieces_fingerprint ON pieces(fingerprint);
  CREATE TABLE IF NOT EXISTS collections (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, color TEXT DEFAULT '', icon TEXT DEFAULT '', created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS collection_items (
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
    added_at TEXT NOT NULL,
    PRIMARY KEY (collection_id, piece_id)
  );
  CREATE TABLE IF NOT EXISTS profiles (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, avatar TEXT DEFAULT '🎹', color TEXT DEFAULT '#8b5cf6', created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    piece_id INTEGER REFERENCES pieces(id) ON DELETE SET NULL,
    lesson_id TEXT,
    exercise TEXT,
    title TEXT,
    mode TEXT, hands TEXT,
    speed REAL, max_speed REAL,
    started_at TEXT NOT NULL,
    duration REAL DEFAULT 0,
    expected INTEGER DEFAULT 0, hits INTEGER DEFAULT 0, wrong INTEGER DEFAULT 0, misses INTEGER DEFAULT 0,
    accuracy REAL DEFAULT 0, timing_ms REAL, reaction_ms REAL,
    completed INTEGER DEFAULT 0, coverage REAL DEFAULT 0,
    errors_by_measure TEXT, error_pitches TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_sessions_profile ON sessions(profile_id, started_at);
  CREATE INDEX IF NOT EXISTS ix_sessions_piece ON sessions(piece_id);
  CREATE TABLE IF NOT EXISTS piece_progress (
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
    progress REAL DEFAULT 0, best_accuracy REAL DEFAULT 0, best_speed REAL DEFAULT 0,
    total_time REAL DEFAULT 0, sessions INTEGER DEFAULT 0, last_position REAL DEFAULT 0,
    last_session_at TEXT, hard_measures TEXT,
    PRIMARY KEY (profile_id, piece_id)
  );
  CREATE TABLE IF NOT EXISTS lesson_progress (
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    lesson_id TEXT NOT NULL,
    best_accuracy REAL DEFAULT 0, completed INTEGER DEFAULT 0, attempts INTEGER DEFAULT 0, updated_at TEXT,
    PRIMARY KEY (profile_id, lesson_id)
  );
  CREATE TABLE IF NOT EXISTS badges (
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    badge_id TEXT NOT NULL, earned_at TEXT NOT NULL,
    PRIMARY KEY (profile_id, badge_id)
  );
  CREATE TABLE IF NOT EXISTS journal (id INTEGER PRIMARY KEY, at TEXT NOT NULL, action TEXT NOT NULL, detail TEXT);
  `,
  // v2 — œuvres et versions, ressources associées (MusicXML, PDF, audio, vidéo…), annotations, marqueurs de passage,
  // nature des erreurs par séance. Migration purement additive : une version précédente de PianoMaster peut encore
  // ouvrir la base (elle ignore simplement ces nouveautés).
  `
  CREATE TABLE IF NOT EXISTS works (id INTEGER PRIMARY KEY, title TEXT NOT NULL, composer TEXT DEFAULT '', notes TEXT DEFAULT '', created_at TEXT NOT NULL);
  ALTER TABLE pieces ADD COLUMN work_id INTEGER REFERENCES works(id) ON DELETE SET NULL;
  ALTER TABLE pieces ADD COLUMN version_label TEXT DEFAULT '';
  CREATE INDEX IF NOT EXISTS ix_pieces_work ON pieces(work_id);
  CREATE TABLE IF NOT EXISTS resources (
    id INTEGER PRIMARY KEY,
    piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    path TEXT NOT NULL,
    label TEXT DEFAULT '',
    checksum TEXT,
    size INTEGER,
    missing INTEGER DEFAULT 0,
    added_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_resources_piece ON resources(piece_id);
  CREATE TABLE IF NOT EXISTS annotations (
    id INTEGER PRIMARY KEY,
    piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
    profile_id INTEGER REFERENCES profiles(id) ON DELETE CASCADE,
    measure INTEGER,
    time REAL,
    text TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_annotations_piece ON annotations(piece_id);
  CREATE TABLE IF NOT EXISTS markers (
    id INTEGER PRIMARY KEY,
    piece_id INTEGER NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    start REAL NOT NULL,
    end REAL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_markers_piece ON markers(piece_id);
  ALTER TABLE sessions ADD COLUMN error_types TEXT;
  ALTER TABLE sessions ADD COLUMN played_measures TEXT;
  `,
  // v3 (1.2) — maîtrise actuelle distincte de l'historique : réussites par note, par mesure, par main et imprécisions
  // rythmiques par mesure ; vitesse minimale d'une séance ; examens, tests de positionnement et défis quotidiens.
  // Migration additive (colonnes facultatives, nouvelles tables) : les données existantes sont conservées telles quelles.
  `
  ALTER TABLE sessions ADD COLUMN hit_pitches TEXT;
  ALTER TABLE sessions ADD COLUMN measure_stats TEXT;
  ALTER TABLE sessions ADD COLUMN hand_stats TEXT;
  ALTER TABLE sessions ADD COLUMN rhythm_by_measure TEXT;
  ALTER TABLE sessions ADD COLUMN min_speed REAL;
  ALTER TABLE sessions ADD COLUMN timing_sd_ms REAL;
  ALTER TABLE sessions ADD COLUMN hands_sync_ms REAL;
  -- code facultatif d'un profil (empreinte salée, jamais le code)
  ALTER TABLE profiles ADD COLUMN pin_hash TEXT;
  ALTER TABLE profiles ADD COLUMN pin_salt TEXT;
  -- catalogue : provenance, licence, compétences travaillées et mains (morceaux du catalogue libre de droits)
  ALTER TABLE pieces ADD COLUMN provenance TEXT DEFAULT '';
  ALTER TABLE pieces ADD COLUMN license TEXT DEFAULT '';
  ALTER TABLE pieces ADD COLUMN skills TEXT DEFAULT '';
  ALTER TABLE pieces ADD COLUMN hands_info TEXT DEFAULT '';
  -- examens de fin de niveau et tests de positionnement : chaque passage et chaque épreuve sont conservés
  CREATE TABLE IF NOT EXISTS exam_runs (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    level_id TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'exam',
    target_level TEXT,
    started_at TEXT NOT NULL,
    finished_at TEXT,
    passed INTEGER DEFAULT 0,
    result TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_exam_runs_profile ON exam_runs(profile_id, level_id);
  CREATE TABLE IF NOT EXISTS exam_parts (
    id INTEGER PRIMARY KEY,
    run_id INTEGER NOT NULL REFERENCES exam_runs(id) ON DELETE CASCADE,
    part_index INTEGER NOT NULL,
    part_id TEXT NOT NULL,
    level_id TEXT,
    session_id INTEGER,
    passed INTEGER DEFAULT 0,
    accuracy REAL,
    reasons TEXT,
    taken_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_exam_parts_run ON exam_parts(run_id);
  -- compositions de chaque profil (notes en JSON : temps en noires, mains) — jamais supprimées par une migration
  CREATE TABLE IF NOT EXISTS compositions (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    bpm REAL NOT NULL DEFAULT 90,
    time_signature TEXT NOT NULL DEFAULT '4/4',
    split INTEGER DEFAULT 60,
    notes TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_compositions_profile ON compositions(profile_id);
  -- défi quotidien : un par profil et par jour, figé dès sa première consultation
  CREATE TABLE IF NOT EXISTS daily_challenges (
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    day TEXT NOT NULL,
    challenge TEXT NOT NULL,
    created_at TEXT NOT NULL,
    completed_at TEXT,
    result REAL,
    PRIMARY KEY (profile_id, day)
  );
  `,
  // v4 (1.3) — défis : tentatives et meilleur résultat du défi du jour ; défi de la semaine (parcours de plusieurs
  // étapes) ; résultats détaillés des activités pédagogiques (réussite immédiate, avec indice, après correction…) et
  // des jeux musicaux. Migration additive : aucune donnée existante n'est modifiée.
  `
  ALTER TABLE daily_challenges ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE daily_challenges ADD COLUMN best REAL;
  CREATE TABLE IF NOT EXISTS weekly_challenges (
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    week TEXT NOT NULL,
    challenge TEXT NOT NULL,
    steps TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    completed_at TEXT,
    PRIMARY KEY (profile_id, week)
  );
  CREATE TABLE IF NOT EXISTS activity_results (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    skill TEXT NOT NULL,
    activity TEXT NOT NULL,
    outcome TEXT NOT NULL,
    correct INTEGER NOT NULL,
    at TEXT NOT NULL,
    detail TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_activity_profile_skill ON activity_results(profile_id, skill, at);
  CREATE TABLE IF NOT EXISTS game_results (
    id INTEGER PRIMARY KEY,
    profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    game TEXT NOT NULL,
    level INTEGER NOT NULL DEFAULT 1,
    score INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL DEFAULT 0,
    accuracy REAL,
    seconds REAL,
    at TEXT NOT NULL,
    detail TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_game_profile ON game_results(profile_id, game, at);
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

// Seule une vraie corruption justifie de mettre le fichier de côté (2.2) : SQLITE_CORRUPT (11) ou SQLITE_NOTADB (26).
// Un accès impossible (droits, verrou, dossier absent : SQLITE_CANTOPEN, SQLITE_BUSY) ne l'est pas : la base est alors
// laissée en place.
export const isCorruptionError = (error) => [11, 26].includes(error?.errcode) || /not a database|malformed/i.test(error?.message || '');
export const RESOURCE_KINDS = {
  midi: { label: tx('Fichier MIDI (autre version)'), ext: ['mid', 'midi', 'kar', 'rmi'] },
  musicxml: { label: tx('Partition MusicXML'), ext: ['musicxml', 'xml', 'mxl'] },
  pdf: { label: tx('Partition PDF'), ext: ['pdf'] },
  audio: { label: tx('Audio de référence'), ext: ['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'opus'] },
  video: { label: tx('Vidéo de référence'), ext: ['mp4', 'webm', 'mkv', 'mov', 'avi'] },
  other: { label: tx('Autre document'), ext: [] },
};
export function resourceKind(file) {
  const ext = String(file).split('.').pop().toLowerCase();
  for (const [k, v] of Object.entries(RESOURCE_KINDS)) if (v.ext.includes(ext)) return k;
  return 'other';
}

const now = () => new Date().toISOString();
const json = (v) => (v == null ? null : JSON.stringify(v));
const parse = (v, fallback) => {
  if (v == null || v === '') return fallback;
  try { return JSON.parse(v); } catch { return fallback; }
};

const PIECE_FIELDS = ['title', 'composer', 'artist', 'arranger', 'genre', 'subgenre', 'tags', 'comment', 'level_manual', 'favorite'];

export class PianoDatabase {
  constructor(file) {
    this.file = file;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    try {
      // version lue AVANT tout réglage : passer en WAL réécrit l'en-tête d'une base qui ne l'est pas (2.2)
      this.refuseNewerSchema();
      this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;');
      this.migrate();
      if (!this.db.prepare('SELECT COUNT(*) AS n FROM profiles').get().n) this.createProfile({ name: DEFAULT_PROFILE_NAME, avatar: '🎹' });
    } catch (error) {
      // Fichier illisible : on libère le verrou Windows pour permettre sa mise de côté par l'appelant.
      this.close();
      throw error;
    }
  }

  /** Base créée par une version PLUS RÉCENTE : aucune écriture, aucune migration. Une version plus ancienne ne connaît
   * pas ce schéma et risquerait de le corrompre (2.2). L'appelant doit refuser le démarrage. */
  refuseNewerSchema() {
    const version = this.db.prepare('PRAGMA user_version').get().user_version;
    if (version > MIGRATIONS.length) {
      const error = new Error(tx`Cette base de données provient d'une version plus récente de PianoMaster (schéma ${version}, cette version gère jusqu'au schéma ${MIGRATIONS.length}). Aucune donnée n'a été modifiée : installez la version récente.`);
      error.code = 'SCHEMA_TOO_NEW';
      throw error;
    }
    return version;
  }

  migrate() {
    const version = this.refuseNewerSchema();
    this.schemaBefore = version;
    // Avant toute évolution d'une base existante : copie complète et cohérente, conservée à côté (opération réversible).
    if (version > 0 && version < MIGRATIONS.length && this.file !== ':memory:') {
      const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
      this.migrationBackup = `${this.file}.avant-migration-v${version}-${stamp}`;
      this.db.prepare('VACUUM INTO ?').run(this.migrationBackup);
    }
    for (let v = version; v < MIGRATIONS.length; v++) {
      this.db.exec('BEGIN');
      try {
        this.db.exec(MIGRATIONS[v]);
        this.db.exec(`PRAGMA user_version = ${v + 1}`);
        this.db.exec('COMMIT');
      } catch (error) {
        this.db.exec('ROLLBACK');
        throw error;
      }
    }
  }

  close() {
    try { this.db.close(); } catch { /* déjà fermée */ }
  }

  log(action, detail = '') {
    this.db.prepare('INSERT INTO journal (at, action, detail) VALUES (?, ?, ?)').run(now(), action, typeof detail === 'string' ? detail : JSON.stringify(detail));
  }

  transaction(fn) {
    this.db.exec('BEGIN');
    try {
      const r = fn();
      this.db.exec('COMMIT');
      return r;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  // ——— Morceaux ———
  findByChecksum(checksum) {
    return this.db.prepare('SELECT * FROM pieces WHERE checksum = ?').get(checksum);
  }

  insertPiece(p) {
    const t = now();
    const r = this.db.prepare(`INSERT INTO pieces (path, file_name, checksum, fingerprint, size, title, original_title, composer, artist, genre, tags,
      level, level_manual, difficulty, duration, tempo, time_signature, key_name, track_count, note_count, chord_count, range_low, range_high,
      max_polyphony, uses_pedal, analysis, source, imported_at, updated_at, provenance, license, skills, hands_info)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      p.path, p.file_name, p.checksum, p.fingerprint ?? null, p.size ?? 0, p.title, p.original_title ?? p.title, p.composer ?? '', p.artist ?? '', p.genre ?? '', p.tags ?? '',
      p.level ?? 0, Number.isInteger(p.level_manual) ? p.level_manual : null, p.difficulty ?? 0, p.duration ?? 0, p.tempo ?? null, p.time_signature ?? null, p.key_name ?? null, p.track_count ?? 0, p.note_count ?? 0,
      p.chord_count ?? 0, p.range_low ?? null, p.range_high ?? null, p.max_polyphony ?? 0, p.uses_pedal ? 1 : 0, json(p.analysis), p.source ?? 'user', t, t,
      p.provenance ?? '', p.license ?? '', p.skills ?? '', p.hands_info ?? '',
    );
    return Number(r.lastInsertRowid);
  }

  updateAnalysis(id, a) {
    this.db.prepare(`UPDATE pieces SET level = ?, difficulty = ?, duration = ?, tempo = ?, time_signature = ?, key_name = ?, track_count = ?, note_count = ?,
      chord_count = ?, range_low = ?, range_high = ?, max_polyphony = ?, uses_pedal = ?, analysis = ?, fingerprint = COALESCE(?, fingerprint), updated_at = ? WHERE id = ?`).run(
      a.level, a.difficulty, a.duration, a.tempo, a.time_signature, a.key_name, a.track_count, a.note_count, a.chord_count, a.range_low, a.range_high,
      a.max_polyphony, a.uses_pedal ? 1 : 0, json(a.analysis), a.fingerprint ?? null, now(), id,
    );
  }

  restorePiece(id) {
    this.db.prepare('UPDATE pieces SET deleted_at = NULL WHERE id = ?').run(id);
  }

  getPiece(id) {
    const row = this.db.prepare('SELECT * FROM pieces WHERE id = ?').get(id);
    return row ? this.mapPiece(row) : null;
  }

  mapPiece(row) {
    const level = row.level_manual ?? row.level;
    return { ...row, level, level_auto: row.level, analysis: parse(row.analysis, {}), favorite: Boolean(row.favorite), missing: Boolean(row.missing), uses_pedal: Boolean(row.uses_pedal) };
  }

  listPieces(profileId) {
    const rows = this.db.prepare(`SELECT p.id, p.path, p.file_name, p.title, p.composer, p.artist, p.genre, p.tags, p.level, p.level_manual, p.difficulty, p.duration,
      p.tempo, p.time_signature, p.key_name, p.track_count, p.note_count, p.chord_count, p.range_low, p.range_high, p.max_polyphony, p.uses_pedal, p.source, p.favorite,
      p.missing, p.imported_at, p.last_opened_at, p.play_count, p.fingerprint, p.comment, p.work_id, p.version_label,
      p.provenance, p.license, p.skills, p.hands_info,
      (SELECT COUNT(*) FROM resources r WHERE r.piece_id = p.id) AS resource_count,
      pp.progress, pp.best_accuracy, pp.total_time, pp.last_session_at,
      (SELECT group_concat(collection_id) FROM collection_items ci WHERE ci.piece_id = p.id) AS collections
      FROM pieces p LEFT JOIN piece_progress pp ON pp.piece_id = p.id AND pp.profile_id = ?
      WHERE p.deleted_at IS NULL`).all(profileId);
    return rows.map((r) => ({
      ...r,
      level: r.level_manual ?? r.level,
      favorite: Boolean(r.favorite),
      missing: Boolean(r.missing),
      uses_pedal: Boolean(r.uses_pedal),
      progress: r.progress ?? 0,
      collections: r.collections ? String(r.collections).split(',').map(Number) : [],
    }));
  }

  updatePiece(id, fields) {
    const sets = [];
    const values = [];
    for (const f of PIECE_FIELDS) {
      if (!(f in fields)) continue;
      let v = fields[f];
      if (f === 'favorite') v = v ? 1 : 0;
      if (f === 'level_manual') v = v === null || v === '' ? null : Math.max(0, Math.min(5, Math.round(Number(v))));
      if (typeof v === 'string') v = v.trim().slice(0, 500);
      sets.push(`${f} = ?`);
      values.push(v);
    }
    if (!sets.length) return this.getPiece(id);
    sets.push('updated_at = ?');
    values.push(now(), id);
    this.db.prepare(`UPDATE pieces SET ${sets.join(', ')} WHERE id = ?`).run(...values);
    this.log('modification', { id, fields: Object.keys(fields) });
    return this.getPiece(id);
  }

  /** Métadonnées de catalogue d'un morceau identifié par sa source (« demo:… », « catalogue:… ») ; n'écrase rien de saisi. */
  setCatalogMeta(source, { provenance = '', license = '', skills = '', hands_info = '' }) {
    this.db.prepare(`UPDATE pieces SET provenance = ?, license = ?, skills = ?, hands_info = ?
      WHERE source = ? AND COALESCE(provenance, '') = '' AND COALESCE(license, '') = ''`).run(provenance, license, skills, hands_info, source);
  }

  setPiecePath(id, newPath, fileName) {
    this.db.prepare('UPDATE pieces SET path = ?, file_name = ?, missing = 0, updated_at = ? WHERE id = ?').run(newPath, fileName, now(), id);
  }

  setMissing(id, missing) {
    this.db.prepare('UPDATE pieces SET missing = ? WHERE id = ?').run(missing ? 1 : 0, id);
  }

  markOpened(id) {
    this.db.prepare('UPDATE pieces SET last_opened_at = ?, play_count = play_count + 1 WHERE id = ?').run(now(), id);
  }

  softDelete(ids) {
    const t = now();
    const st = this.db.prepare('UPDATE pieces SET deleted_at = ? WHERE id = ?');
    this.transaction(() => ids.forEach((id) => st.run(t, id)));
    this.log('suppression', { ids });
  }

  undelete(ids) {
    const st = this.db.prepare('UPDATE pieces SET deleted_at = NULL WHERE id = ?');
    this.transaction(() => ids.forEach((id) => st.run(id)));
    this.log('restauration', { ids });
  }

  /** Purge définitive des morceaux retirés depuis plus de `days` jours (les fichiers ne sont jamais touchés). */
  purgeDeleted(days = 30) {
    const limit = new Date(Date.now() - days * 86400000).toISOString();
    return this.db.prepare('DELETE FROM pieces WHERE deleted_at IS NOT NULL AND deleted_at < ?').run(limit).changes;
  }

  allPaths() {
    return this.db.prepare('SELECT id, path, missing FROM pieces WHERE deleted_at IS NULL').all();
  }

  duplicateGroups() {
    const rows = this.db.prepare(`SELECT id, title, composer, path, file_name, size, fingerprint, imported_at FROM pieces
      WHERE deleted_at IS NULL AND fingerprint IS NOT NULL AND fingerprint != '' AND fingerprint IN
      (SELECT fingerprint FROM pieces WHERE deleted_at IS NULL GROUP BY fingerprint HAVING COUNT(*) > 1) ORDER BY fingerprint, imported_at`).all();
    const groups = new Map();
    for (const r of rows) {
      if (!groups.has(r.fingerprint)) groups.set(r.fingerprint, []);
      groups.get(r.fingerprint).push(r);
    }
    return [...groups.values()];
  }

  // ——— Collections ———
  listCollections() {
    return this.db.prepare(`SELECT c.*, (SELECT COUNT(*) FROM collection_items ci JOIN pieces p ON p.id = ci.piece_id AND p.deleted_at IS NULL
      WHERE ci.collection_id = c.id) AS count FROM collections c ORDER BY c.name COLLATE NOCASE`).all();
  }

  createCollection(name, color = '', icon = '') {
    const clean = String(name || '').trim().slice(0, 80);
    if (!clean) throw new Error(tx('Le nom de la collection est vide.'));
    const r = this.db.prepare('INSERT INTO collections (name, color, icon, created_at) VALUES (?, ?, ?, ?)').run(clean, color, icon, now());
    return Number(r.lastInsertRowid);
  }

  renameCollection(id, name) {
    this.db.prepare('UPDATE collections SET name = ? WHERE id = ?').run(String(name).trim().slice(0, 80), id);
  }

  deleteCollection(id) {
    this.db.prepare('DELETE FROM collections WHERE id = ?').run(id);
  }

  addToCollection(collectionId, pieceIds) {
    const st = this.db.prepare('INSERT OR IGNORE INTO collection_items (collection_id, piece_id, added_at) VALUES (?, ?, ?)');
    const t = now();
    this.transaction(() => pieceIds.forEach((id) => st.run(collectionId, id, t)));
  }

  removeFromCollection(collectionId, pieceIds) {
    const st = this.db.prepare('DELETE FROM collection_items WHERE collection_id = ? AND piece_id = ?');
    this.transaction(() => pieceIds.forEach((id) => st.run(collectionId, id)));
  }

  // ——— Profils ———
  listProfiles() {
    return this.db.prepare('SELECT * FROM profiles ORDER BY id').all();
  }

  createProfile({ name, avatar = '🎹', color = '#8b5cf6' }) {
    const r = this.db.prepare('INSERT INTO profiles (name, avatar, color, created_at) VALUES (?, ?, ?, ?)').run(String(name || tx('Profil')).trim().slice(0, 40), normalizeAvatar(avatar, '🎹'), normalizeColor(color, '#8b5cf6'), now());
    return Number(r.lastInsertRowid);
  }

  updateProfile(id, { name, avatar, color }) {
    const p = this.db.prepare('SELECT * FROM profiles WHERE id = ?').get(id);
    if (!p) return;
    // un nom vide garde le précédent (la création, elle, retombe sur « Profil ») ; avatar et couleur invalides :
    // la valeur actuelle est conservée (sanitize.js)
    this.db.prepare('UPDATE profiles SET name = ?, avatar = ?, color = ? WHERE id = ?').run(String(name ?? '').trim().slice(0, 40) || p.name, normalizeAvatar(avatar ?? p.avatar, p.avatar), normalizeColor(color ?? p.color, p.color), id);
  }

  getProfileAuth(id) {
    return this.db.prepare('SELECT pin_hash, pin_salt FROM profiles WHERE id = ?').get(id) || null;
  }

  setProfilePin(id, hash, salt) {
    this.db.prepare('UPDATE profiles SET pin_hash = ?, pin_salt = ? WHERE id = ?').run(hash, salt, id);
  }

  deleteProfile(id) {
    if (this.db.prepare('SELECT COUNT(*) AS n FROM profiles').get().n <= 1) throw new Error(tx('Impossible de supprimer le dernier profil.'));
    this.db.prepare('DELETE FROM profiles WHERE id = ?').run(id);
  }

  // ——— Séances et progression ———
  saveSession(s) {
    const r = this.db.prepare(`INSERT INTO sessions (profile_id, piece_id, lesson_id, exercise, title, mode, hands, speed, max_speed, started_at, duration,
      expected, hits, wrong, misses, accuracy, timing_ms, reaction_ms, completed, coverage, errors_by_measure, error_pitches, error_types, played_measures,
      hit_pitches, measure_stats, hand_stats, rhythm_by_measure, min_speed, timing_sd_ms, hands_sync_ms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
      s.profile_id, s.piece_id ?? null, s.lesson_id ?? null, json(s.exercise), s.title ?? '', s.mode ?? '', s.hands ?? '', s.speed ?? 1, s.max_speed ?? s.speed ?? 1,
      s.started_at ?? now(), s.duration ?? 0, s.expected ?? 0, s.hits ?? 0, s.wrong ?? 0, s.misses ?? 0, s.accuracy ?? 0, s.timing_ms ?? null, s.reaction_ms ?? null,
      s.completed ? 1 : 0, s.coverage ?? 0, json(s.errors_by_measure || {}), json(s.error_pitches || {}), json(s.error_types || null), json(s.played_measures || null),
      json(s.hit_pitches ?? null), json(s.measure_stats ?? null), json(s.hand_stats ?? null), json(s.rhythm_by_measure ?? null), s.min_speed ?? null,
      s.timing_sd_ms ?? null, s.hands_sync_ms ?? null,
    );
    const id = Number(r.lastInsertRowid);
    if (s.piece_id) this.updateProgress(s);
    if (s.lesson_id) this.updateLesson(s);
    return id;
  }

  updateProgress(s) {
    const prev = this.db.prepare('SELECT * FROM piece_progress WHERE profile_id = ? AND piece_id = ?').get(s.profile_id, s.piece_id);
    // Progression d'une séance : précision × part du morceau couverte × vitesse atteinte (plafonnée à 100 %).
    // Le mode « écoute » ne fait pas progresser.
    const speedFactor = s.mode === 'wait' ? Math.min(1, 0.6 + 0.4 * (s.max_speed ?? s.speed ?? 1)) : Math.min(1, s.max_speed ?? s.speed ?? 1);
    const handsFactor = s.hands === 'both' ? 1 : 0.6;
    const score = s.mode === 'listen' ? 0 : (s.accuracy || 0) * Math.min(1, s.coverage || 0) * speedFactor * handsFactor;
    const hard = s.hard_measures || [];
    const t = s.started_at ?? now();
    if (!prev) {
      this.db.prepare(`INSERT INTO piece_progress (profile_id, piece_id, progress, best_accuracy, best_speed, total_time, sessions, last_position, last_session_at, hard_measures)
        VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`).run(s.profile_id, s.piece_id, score, s.accuracy || 0, s.max_speed ?? 1, s.duration || 0, s.last_position ?? 0, t, json(hard));
    } else {
      // Mesures difficiles : celles de cette séance, plus les anciennes qui n'ont pas été rejouées. Une mesure rejouée
      // sans difficulté sort de la liste (avant la 1.2, la liste ne se vidait jamais). L'application remplace ensuite
      // cette liste par le calcul de maîtrise sur les séances récentes (setHardMeasures).
      const played = new Set(s.played_measures || []);
      const merged = [...new Set([...parse(prev.hard_measures, []).filter((m) => !played.has(m)), ...hard])].sort((a, b) => a - b);
      this.db.prepare(`UPDATE piece_progress SET progress = ?, best_accuracy = ?, best_speed = ?, total_time = total_time + ?, sessions = sessions + 1,
        last_position = ?, last_session_at = ?, hard_measures = ? WHERE profile_id = ? AND piece_id = ?`).run(
        Math.max(prev.progress, score), Math.max(prev.best_accuracy, s.accuracy || 0), Math.max(prev.best_speed, s.max_speed ?? 1), s.duration || 0,
        s.last_position ?? prev.last_position, t, json(merged), s.profile_id, s.piece_id,
      );
    }
  }

  /** Mesures encore difficiles d'un morceau (calculées à partir de la maîtrise récente). */
  setHardMeasures(profileId, pieceId, measures) {
    this.db.prepare('UPDATE piece_progress SET hard_measures = ? WHERE profile_id = ? AND piece_id = ?').run(json(measures || []), profileId, pieceId);
  }

  updateLesson(s) {
    const goal = s.lesson_goal ?? 90;
    const ok = (s.accuracy || 0) >= goal && (s.coverage || 0) >= 0.95 && s.mode !== 'listen';
    this.db.prepare(`INSERT INTO lesson_progress (profile_id, lesson_id, best_accuracy, completed, attempts, updated_at) VALUES (?, ?, ?, ?, 1, ?)
      ON CONFLICT(profile_id, lesson_id) DO UPDATE SET best_accuracy = MAX(best_accuracy, excluded.best_accuracy),
      completed = MAX(completed, excluded.completed), attempts = attempts + 1, updated_at = excluded.updated_at`).run(s.profile_id, s.lesson_id, s.accuracy || 0, ok ? 1 : 0, now());
  }

  /** Résultat d'une leçon du cours (étapes interactives) : meilleur score conservé, validation jamais retirée. */
  recordLesson(profileId, lessonId, accuracy, completed) {
    this.db.prepare(`INSERT INTO lesson_progress (profile_id, lesson_id, best_accuracy, completed, attempts, updated_at) VALUES (?, ?, ?, ?, 1, ?)
      ON CONFLICT(profile_id, lesson_id) DO UPDATE SET best_accuracy = MAX(best_accuracy, excluded.best_accuracy),
      completed = MAX(completed, excluded.completed), attempts = attempts + 1, updated_at = excluded.updated_at`).run(profileId, String(lessonId), Math.max(0, Math.min(100, Number(accuracy) || 0)), completed ? 1 : 0, now());
  }

  getProgress(profileId) {
    const out = {};
    for (const r of this.db.prepare('SELECT * FROM piece_progress WHERE profile_id = ?').all(profileId)) out[r.piece_id] = { ...r, hard_measures: parse(r.hard_measures, []) };
    return out;
  }

  getLessonProgress(profileId) {
    const out = {};
    for (const r of this.db.prepare('SELECT * FROM lesson_progress WHERE profile_id = ?').all(profileId)) out[r.lesson_id] = { ...r, completed: Boolean(r.completed) };
    return out;
  }

  listSessions(profileId, { limit = 500, pieceId = null, sinceDays = null } = {}) {
    let sql = 'SELECT * FROM sessions WHERE profile_id = ?';
    const args = [profileId];
    if (pieceId) { sql += ' AND piece_id = ?'; args.push(pieceId); }
    if (sinceDays) { sql += ' AND started_at >= ?'; args.push(new Date(Date.now() - sinceDays * 86400000).toISOString()); }
    sql += ' ORDER BY started_at DESC LIMIT ?';
    args.push(limit);
    return this.db.prepare(sql).all(...args).map((r) => ({
      ...r, completed: Boolean(r.completed), exercise: parse(r.exercise, null), errors_by_measure: parse(r.errors_by_measure, {}), error_pitches: parse(r.error_pitches, {}),
      error_types: parse(r.error_types, null), played_measures: parse(r.played_measures, null),
      hit_pitches: parse(r.hit_pitches, null), measure_stats: parse(r.measure_stats, null), hand_stats: parse(r.hand_stats, null), rhythm_by_measure: parse(r.rhythm_by_measure, null),
    }));
  }

  // ——— Examens de fin de niveau et tests de positionnement ———
  startExamRun(profileId, levelId, kind = 'exam', targetLevel = null) {
    return Number(this.db.prepare('INSERT INTO exam_runs (profile_id, level_id, kind, target_level, started_at) VALUES (?, ?, ?, ?, ?)').run(profileId, levelId, kind, targetLevel, now()).lastInsertRowid);
  }

  getExamRun(id) {
    const r = this.db.prepare('SELECT * FROM exam_runs WHERE id = ?').get(id);
    if (!r) return null;
    const parts = this.db.prepare('SELECT * FROM exam_parts WHERE run_id = ? ORDER BY part_index, id').all(id).map((p) => ({ ...p, passed: Boolean(p.passed), reasons: parse(p.reasons, []) }));
    return { ...r, passed: Boolean(r.passed), result: parse(r.result, null), parts };
  }

  /** Résultat d'une épreuve : la dernière tentative d'une épreuve dans un passage fait foi. */
  recordExamPart(runId, { partIndex, partId, levelId = null, sessionId = null, passed, accuracy = null, reasons = [] }) {
    this.db.prepare('INSERT INTO exam_parts (run_id, part_index, part_id, level_id, session_id, passed, accuracy, reasons, taken_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(runId, partIndex, partId, levelId, sessionId, passed ? 1 : 0, accuracy, json(reasons), now());
  }

  /** Résultat partiel d'un passage en cours (ex. théorie de l'évaluation de départ, enregistrée avant les épreuves jouées). */
  setExamRunResult(runId, result) {
    this.db.prepare('UPDATE exam_runs SET result = ? WHERE id = ? AND finished_at IS NULL').run(json(result), runId);
  }

  finishExamRun(runId, passed, result = null) {
    this.db.prepare('UPDATE exam_runs SET finished_at = ?, passed = ?, result = ? WHERE id = ?').run(now(), passed ? 1 : 0, json(result), runId);
  }

  /** Passages d'un profil, du plus récent au plus ancien (historique complet, jamais effacé). */
  listExamRuns(profileId, limit = 200) {
    return this.db.prepare('SELECT * FROM exam_runs WHERE profile_id = ? ORDER BY started_at DESC, id DESC LIMIT ?').all(profileId, limit).map((r) => ({ ...r, passed: Boolean(r.passed), result: parse(r.result, null) }));
  }

  /**
   * Toutes les épreuves passées par un profil (examens et évaluations de départ), de la plus ancienne à la plus récente
   * (2.0 : l'état de chaque épreuve se calcule sur tous les passages). Lecture seule.
   */
  listExamParts(profileId) {
    return this.db.prepare(`SELECT p.*, r.kind AS run_kind, r.level_id AS run_level FROM exam_parts p JOIN exam_runs r ON r.id = p.run_id
      WHERE r.profile_id = ? ORDER BY p.taken_at, p.id`).all(profileId).map((p) => ({ ...p, passed: Boolean(p.passed), reasons: parse(p.reasons, []) }));
  }

  // ——— Compositions (par profil) ———
  listCompositions(profileId) {
    return this.db.prepare('SELECT id, title, bpm, time_signature, created_at, updated_at, json_array_length(notes) AS note_count FROM compositions WHERE profile_id = ? ORDER BY updated_at DESC').all(profileId);
  }

  getComposition(id, profileId) {
    const r = this.db.prepare('SELECT * FROM compositions WHERE id = ? AND profile_id = ?').get(id, profileId);
    if (!r) return null;
    return { id: r.id, title: r.title, bpm: r.bpm, timeSignature: r.time_signature.split('/').map(Number), split: r.split, notes: parse(r.notes, []), created_at: r.created_at, updated_at: r.updated_at };
  }

  /** Enregistre une composition (création si pas d'identifiant) ; retourne son identifiant. */
  saveComposition(profileId, c) {
    const title = String(c.title || tx('Ma composition')).trim().slice(0, 120) || tx('Ma composition');
    // 2.2 : valeurs non numériques ramenées aux défauts (un tempo texte était enregistré et rendait la lecture impossible) ;
    // un nombre écrit en texte (« 120 ») et un tempo d'import au-delà de la borne de saisie restent acceptés ; une note
    // injouable (hauteur ou position non numérique, hors plage MIDI) est écartée (sanitize.js)
    const v = normalizeComposition(c);
    const ts = `${v.timeSignature[0]}/${v.timeSignature[1]}`;
    const notes = json(v.notes);
    if (c.id && this.db.prepare('SELECT 1 FROM compositions WHERE id = ? AND profile_id = ?').get(c.id, profileId)) {
      this.db.prepare('UPDATE compositions SET title = ?, bpm = ?, time_signature = ?, split = ?, notes = ?, updated_at = ? WHERE id = ?').run(title, v.bpm, ts, v.split, notes, now(), c.id);
      return c.id;
    }
    return Number(this.db.prepare('INSERT INTO compositions (profile_id, title, bpm, time_signature, split, notes, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(profileId, title, v.bpm, ts, v.split, notes, now(), now()).lastInsertRowid);
  }

  deleteComposition(id, profileId) {
    this.db.prepare('DELETE FROM compositions WHERE id = ? AND profile_id = ?').run(id, profileId);
  }

  // ——— Défi quotidien ———
  getChallenge(profileId, day) {
    const r = this.db.prepare('SELECT * FROM daily_challenges WHERE profile_id = ? AND day = ?').get(profileId, day);
    return r ? { ...parse(r.challenge, {}), day: r.day, completed: Boolean(r.completed_at), completedAt: r.completed_at, result: r.result, attempts: r.attempts ?? 0, best: r.best ?? null } : null;
  }

  /** Tentative sur le défi du jour (réussie ou non) : nombre d'essais et meilleur résultat conservés. */
  recordChallengeAttempt(profileId, day, accuracy) {
    // `accuracy` null : tentative comptée sans meilleur résultat (passage incomplet, 1.5)
    if (accuracy == null) this.db.prepare('UPDATE daily_challenges SET attempts = attempts + 1 WHERE profile_id = ? AND day = ?').run(profileId, day);
    else this.db.prepare('UPDATE daily_challenges SET attempts = attempts + 1, best = MAX(COALESCE(best, 0), ?) WHERE profile_id = ? AND day = ?').run(Number(accuracy) || 0, profileId, day);
  }

  /**
   * Remplace le défi du jour non réussi (défi d'une version antérieure jugé inadapté, 1.5) : tentatives et meilleur
   * résultat repartent de zéro, car ils concernaient un autre exercice. Un défi réussi n'est jamais remplacé.
   */
  replaceChallenge(profileId, day, challenge) {
    this.db.prepare('UPDATE daily_challenges SET challenge = ?, attempts = 0, best = NULL, result = NULL WHERE profile_id = ? AND day = ? AND completed_at IS NULL').run(json(challenge), profileId, day);
    return this.getChallenge(profileId, day);
  }

  // ——— Défi de la semaine : parcours de plusieurs étapes, réalisables n'importe quel jour de la semaine ———
  getWeekly(profileId, week) {
    const r = this.db.prepare('SELECT * FROM weekly_challenges WHERE profile_id = ? AND week = ?').get(profileId, week);
    return r ? { ...parse(r.challenge, {}), week: r.week, done: parse(r.steps, {}), completed: Boolean(r.completed_at), completedAt: r.completed_at } : null;
  }

  ensureWeekly(profileId, week, challenge) {
    this.db.prepare('INSERT OR IGNORE INTO weekly_challenges (profile_id, week, challenge, created_at) VALUES (?, ?, ?, ?)').run(profileId, week, json(challenge), now());
    return this.getWeekly(profileId, week);
  }

  /** Remplace un défi de la semaine dont aucune étape n'est faite (défi d'une version antérieure, 1.5). */
  replaceWeekly(profileId, week, challenge) {
    this.db.prepare("UPDATE weekly_challenges SET challenge = ? WHERE profile_id = ? AND week = ? AND completed_at IS NULL AND (steps IS NULL OR steps = '{}')").run(json(challenge), profileId, week);
    return this.getWeekly(profileId, week);
  }

  /**
   * Révise un défi de la semaine commencé (2.0) : seules les étapes restantes peuvent changer ; les étapes réussies
   * (colonne `steps`) ne sont jamais modifiées. Le défi d'origine est conservé dans le défi révisé (`previous`).
   */
  reviseWeekly(profileId, week, challenge) {
    const r = this.db.prepare('SELECT challenge FROM weekly_challenges WHERE profile_id = ? AND week = ? AND completed_at IS NULL').get(profileId, week);
    if (!r) return this.getWeekly(profileId, week);
    const previous = parse(r.challenge, {});
    this.db.prepare('UPDATE weekly_challenges SET challenge = ? WHERE profile_id = ? AND week = ? AND completed_at IS NULL').run(json({ ...challenge, previous: previous.previous || previous }), profileId, week);
    return this.getWeekly(profileId, week);
  }

  /** Étape réussie (une seule fois) ; le défi est terminé quand toutes ses étapes le sont. Retourne { step, completed }. */
  completeWeeklyStep(profileId, week, stepId, accuracy) {
    const w = this.getWeekly(profileId, week);
    if (!w || w.done[stepId]) return { step: false, completed: false };
    const done = { ...w.done, [stepId]: { at: now(), accuracy } };
    const all = (w.steps || []).every((s) => done[s.id]);
    this.db.prepare('UPDATE weekly_challenges SET steps = ?, completed_at = COALESCE(completed_at, ?) WHERE profile_id = ? AND week = ?').run(json(done), all ? now() : null, profileId, week);
    return { step: true, completed: all && !w.completed };
  }

  listWeekly(profileId, limit = 26) {
    return this.db.prepare('SELECT * FROM weekly_challenges WHERE profile_id = ? ORDER BY week DESC LIMIT ?').all(profileId, limit)
      .map((r) => ({ ...parse(r.challenge, {}), week: r.week, done: parse(r.steps, {}), completed: Boolean(r.completed_at) }));
  }

  // ——— Résultats détaillés des activités et des jeux ———
  addActivityResult(profileId, { skill, activity, outcome, correct, detail = null }) {
    // 2.2 : un champ manquant était enregistré comme le texte « undefined » (compétence fantôme dans la carte)
    if (![skill, activity, outcome].every((v) => typeof v === 'string' && v.trim())) throw new Error(tx('Résultat d\'activité invalide : compétence, activité et issue sont requises.'));
    // identifiants réels : moins de 60 caractères ; détail élagué s'il est démesuré, jamais refusé (sanitize.js)
    if ([skill, activity, outcome].some((v) => v.length > ACTIVITY_ID_MAX)) throw new Error(tx('Résultat d\'activité invalide : identifiant trop long.'));
    return Number(this.db.prepare('INSERT INTO activity_results (profile_id, skill, activity, outcome, correct, at, detail) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(profileId, String(skill), String(activity), String(outcome), correct ? 1 : 0, now(), json(boundDetail(detail))).lastInsertRowid);
  }

  listActivityResults(profileId, { skill = null, limit = 5000 } = {}) {
    const rows = skill
      ? this.db.prepare('SELECT * FROM activity_results WHERE profile_id = ? AND skill = ? ORDER BY at DESC, id DESC LIMIT ?').all(profileId, skill, limit)
      : this.db.prepare('SELECT * FROM activity_results WHERE profile_id = ? ORDER BY at DESC, id DESC LIMIT ?').all(profileId, limit);
    return rows.map((r) => ({ ...r, correct: Boolean(r.correct), detail: parse(r.detail, null) }));
  }

  addGameResult(profileId, result = {}) {
    // jeu, niveau et score invalides : refus (code INVALID_DATA) ; précision et durée invalides : null (sanitize.js)
    const g = normalizeGameResult(result);
    return Number(this.db.prepare('INSERT INTO game_results (profile_id, game, level, score, total, accuracy, seconds, at, detail) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(profileId, g.game, g.level, g.score, g.total, g.accuracy, g.seconds, now(), json(g.detail)).lastInsertRowid);
  }

  listGameResults(profileId, { game = null, limit = 2000 } = {}) {
    const rows = game
      ? this.db.prepare('SELECT * FROM game_results WHERE profile_id = ? AND game = ? ORDER BY at DESC, id DESC LIMIT ?').all(profileId, game, limit)
      : this.db.prepare('SELECT * FROM game_results WHERE profile_id = ? ORDER BY at DESC, id DESC LIMIT ?').all(profileId, limit);
    return rows.map((r) => ({ ...r, detail: parse(r.detail, null) }));
  }

  /** Enregistre le défi du jour s'il n'existe pas encore (le premier enregistré fait foi). */
  ensureChallenge(profileId, day, challenge) {
    this.db.prepare('INSERT OR IGNORE INTO daily_challenges (profile_id, day, challenge, created_at) VALUES (?, ?, ?, ?)').run(profileId, day, json(challenge), now());
    return this.getChallenge(profileId, day);
  }

  /** Défi réussi : une seule fois par jour (une réussite ultérieure ne change rien). */
  completeChallenge(profileId, day, result) {
    return this.db.prepare('UPDATE daily_challenges SET completed_at = ?, result = ? WHERE profile_id = ? AND day = ? AND completed_at IS NULL').run(now(), result, profileId, day).changes > 0;
  }

  listChallenges(profileId, limit = 60) {
    return this.db.prepare('SELECT * FROM daily_challenges WHERE profile_id = ? ORDER BY day DESC LIMIT ?').all(profileId, limit)
      .map((r) => ({ ...parse(r.challenge, {}), day: r.day, completed: Boolean(r.completed_at), result: r.result, attempts: r.attempts ?? 0, best: r.best ?? null }));
  }

  // ——— Œuvres et versions ———
  /** Rattache un morceau (une version) à une œuvre ; l'œuvre est créée si besoin (même titre et compositeur). */
  setWork(pieceId, { title, composer = '', versionLabel } = {}) {
    if (!title || !String(title).trim()) {
      this.db.prepare('UPDATE pieces SET work_id = NULL, version_label = COALESCE(?, version_label) WHERE id = ?').run(versionLabel ?? null, pieceId);
      return null;
    }
    const t = String(title).trim().slice(0, 200);
    const c = String(composer || '').trim().slice(0, 200);
    // comparaison insensible à la casse ET aux lettres accentuées (NOCASE de SQLite ne traite que l'ASCII : Œ / œ)
    const key = (s) => s.normalize('NFC').toLocaleLowerCase('fr');
    let w = this.db.prepare('SELECT id, title, composer FROM works').all().find((x) => key(x.title) === key(t) && key(x.composer || '') === key(c));
    if (!w) w = { id: Number(this.db.prepare('INSERT INTO works (title, composer, created_at) VALUES (?, ?, ?)').run(t, c, now()).lastInsertRowid) };
    this.db.prepare('UPDATE pieces SET work_id = ?, version_label = COALESCE(?, version_label) WHERE id = ?').run(w.id, versionLabel ?? null, pieceId);
    this.log('oeuvre', { pieceId, work: w.id });
    return w.id;
  }

  getWork(pieceId) {
    const p = this.db.prepare('SELECT work_id, version_label FROM pieces WHERE id = ?').get(pieceId);
    if (!p?.work_id) return { work: null, versions: [], version_label: p?.version_label || '' };
    const work = this.db.prepare('SELECT * FROM works WHERE id = ?').get(p.work_id);
    const versions = this.db.prepare('SELECT id, title, file_name, version_label, level, missing FROM pieces WHERE work_id = ? AND deleted_at IS NULL ORDER BY id').all(p.work_id);
    return { work, versions, version_label: p.version_label || '' };
  }

  listWorks() {
    return this.db.prepare(`SELECT w.*, (SELECT COUNT(*) FROM pieces p WHERE p.work_id = w.id AND p.deleted_at IS NULL) AS versions FROM works w ORDER BY w.title COLLATE NOCASE`).all();
  }

  // ——— Ressources associées (les fichiers ne sont jamais copiés ni supprimés : seul le lien est enregistré) ———
  listResources(pieceId) {
    return this.db.prepare('SELECT * FROM resources WHERE piece_id = ? ORDER BY kind, id').all(pieceId).map((r) => ({ ...r, missing: Boolean(r.missing) }));
  }

  getResource(id) {
    return this.db.prepare('SELECT * FROM resources WHERE id = ?').get(id);
  }

  addResource(pieceId, { kind, path: p, label = '', checksum = null, size = null }) {
    const dup = this.db.prepare('SELECT id FROM resources WHERE piece_id = ? AND path = ?').get(pieceId, p);
    if (dup) return dup.id;
    return Number(this.db.prepare('INSERT INTO resources (piece_id, kind, path, label, checksum, size, added_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(pieceId, kind, p, String(label).slice(0, 200), checksum, size, now()).lastInsertRowid);
  }

  updateResource(id, { label, path: p, missing }) {
    const r = this.getResource(id);
    if (!r) return;
    this.db.prepare('UPDATE resources SET label = ?, path = ?, missing = ? WHERE id = ?').run(label ?? r.label, p ?? r.path, missing == null ? r.missing : missing ? 1 : 0, id);
  }

  removeResource(id) {
    this.db.prepare('DELETE FROM resources WHERE id = ?').run(id);
  }

  allResources() {
    return this.db.prepare('SELECT * FROM resources').all();
  }

  // ——— Annotations personnelles (par profil) et marqueurs de passage ———
  listAnnotations(pieceId, profileId) {
    return this.db.prepare('SELECT * FROM annotations WHERE piece_id = ? AND (profile_id = ? OR profile_id IS NULL) ORDER BY COALESCE(measure, 0), id').all(pieceId, profileId);
  }

  addAnnotation(pieceId, profileId, { measure = null, time = null, text }) {
    const t = String(text || '').trim().slice(0, 2000);
    if (!t) throw new Error(tx('L\'annotation est vide.'));
    const pos = normalizeAnnotationPosition({ measure, time }); // mesure entière ≥ 1 ou absente, temps ≥ 0
    return Number(this.db.prepare('INSERT INTO annotations (piece_id, profile_id, measure, time, text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(pieceId, profileId, pos.measure, pos.time, t, now(), now()).lastInsertRowid);
  }

  updateAnnotation(id, text) {
    this.db.prepare('UPDATE annotations SET text = ?, updated_at = ? WHERE id = ?').run(String(text).trim().slice(0, 2000), now(), id);
  }

  deleteAnnotation(id) {
    this.db.prepare('DELETE FROM annotations WHERE id = ?').run(id);
  }

  listMarkers(pieceId) {
    return this.db.prepare('SELECT * FROM markers WHERE piece_id = ? ORDER BY start').all(pieceId);
  }

  addMarker(pieceId, { name, start, end = null }) {
    const n = String(name || '').trim().slice(0, 80) || tx('Passage');
    if (!Number.isFinite(start)) throw new Error(tx('Position du marqueur invalide.'));
    return Number(this.db.prepare('INSERT INTO markers (piece_id, name, start, end, created_at) VALUES (?, ?, ?, ?, ?)').run(pieceId, n, start, Number.isFinite(end) ? end : null, now()).lastInsertRowid);
  }

  deleteMarker(id) {
    this.db.prepare('DELETE FROM markers WHERE id = ?').run(id);
  }

  // ——— Export / import de la bibliothèque (métadonnées, liens, collections, annotations ; jamais les fichiers) ———
  exportLibrary() {
    const pieces = this.db.prepare('SELECT * FROM pieces WHERE deleted_at IS NULL').all().map((p) => ({ ...p, analysis: undefined }));
    return {
      format: 'pianomaster-bibliotheque', version: 1, exported_at: now(), schema: SCHEMA_VERSION,
      pieces, works: this.db.prepare('SELECT * FROM works').all(),
      collections: this.db.prepare('SELECT * FROM collections').all(), collection_items: this.db.prepare('SELECT * FROM collection_items').all(),
      resources: this.allResources(), annotations: this.db.prepare('SELECT * FROM annotations').all(), markers: this.db.prepare('SELECT * FROM markers').all(),
    };
  }

  deleteSession(id) {
    this.db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
  }

  /** Résumé statistique global d'un profil (pour le tableau de bord et les badges). */
  summary(profileId) {
    const totals = this.db.prepare(`SELECT COUNT(*) AS sessionCount, COALESCE(SUM(duration), 0) AS totalTime, COUNT(DISTINCT piece_id) AS pieceCount,
      COALESCE(AVG(CASE WHEN mode != 'listen' AND expected >= 5 THEN accuracy END), 0) AS avgAccuracy, COALESCE(MAX(max_speed), 0) AS maxSpeed,
      COALESCE(MAX(CASE WHEN accuracy >= 100 AND expected >= 30 THEN 1 ELSE 0 END), 0) AS perfect FROM sessions WHERE profile_id = ?`).get(profileId);
    const days = this.db.prepare(`SELECT substr(started_at, 1, 10) AS day, SUM(duration) AS seconds, COUNT(*) AS sessions,
      AVG(CASE WHEN mode != 'listen' AND expected >= 5 THEN accuracy END) AS accuracy FROM sessions WHERE profile_id = ? GROUP BY day ORDER BY day`).all(profileId);
    const mastered = this.db.prepare('SELECT COUNT(*) AS n FROM piece_progress WHERE profile_id = ? AND progress >= 90').get(profileId).n;
    const fullSpeedHard = this.db.prepare(`SELECT COUNT(*) AS n FROM sessions s JOIN pieces p ON p.id = s.piece_id WHERE s.profile_id = ? AND s.accuracy >= 90
      AND s.max_speed >= 1 AND s.mode = 'play' AND COALESCE(p.level_manual, p.level) >= 3`).get(profileId).n;
    return { ...totals, perfectSession: Boolean(totals.perfect), days, masteredPieces: mastered, fullSpeedHard: fullSpeedHard > 0 };
  }

  listBadges(profileId) {
    return this.db.prepare('SELECT * FROM badges WHERE profile_id = ?').all(profileId);
  }

  awardBadges(profileId, ids) {
    const st = this.db.prepare('INSERT OR IGNORE INTO badges (profile_id, badge_id, earned_at) VALUES (?, ?, ?)');
    const added = [];
    for (const id of ids) if (st.run(profileId, id, now()).changes) added.push(id);
    return added;
  }

  // ——— Maintenance ———
  integrityCheck() {
    return this.db.prepare('PRAGMA integrity_check').get().integrity_check;
  }

  optimize() {
    this.db.exec('PRAGMA optimize; VACUUM;');
  }

  backupTo(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    this.db.prepare('VACUUM INTO ?').run(file);
  }
}

export function checkDatabaseFile(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    return db.prepare('PRAGMA integrity_check').get().integrity_check;
  } finally {
    db.close();
  }
}
