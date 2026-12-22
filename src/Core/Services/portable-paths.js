// PianoMaster — Version portable : chemins conservés après un déplacement du dossier (2.1.0)
// La base enregistre le chemin complet des morceaux et des ressources. Quand tout le dossier de la version portable
// est déplacé (autre dossier, autre lettre de lecteur, autre système), les fichiers rangés DANS le dossier de données
// ont bougé avec lui : leurs chemins sont recalculés au démarrage. Les fichiers situés ailleurs ne sont jamais touchés.
import fs from 'node:fs';
import path from 'node:path';

const split = (p) => String(p).split(/[\\/]+/).filter((s, i) => s !== '' || i === 0);
const windowsStyle = (p) => /^[a-z]:[\\/]|^\\\\/i.test(String(p));

/** Partie de `p` relative à l'ancien dossier `oldDir` (segments), ou null si `p` n'est pas dans ce dossier. */
export function relativeTo(oldDir, p) {
  if (!oldDir || !p) return null;
  const base = split(oldDir).filter((s, i, a) => !(i === a.length - 1 && s === ''));
  const parts = split(p);
  if (parts.length <= base.length) return null;
  const same = windowsStyle(oldDir) ? (a, b) => a.toLowerCase() === b.toLowerCase() : (a, b) => a === b;
  if (!base.every((s, i) => same(s, parts[i]))) return null;
  const rest = parts.slice(base.length);
  return rest.includes('..') ? null : rest;
}

/** Nouveau chemin de `p` après le déplacement de `oldDir` vers `newDir`, ou null s'il n'est pas concerné. */
export function rebasePath(p, oldDir, newDir) {
  const rest = relativeTo(oldDir, p);
  return rest ? path.join(newDir, ...rest) : null;
}

const FOLDER_SETTINGS = [['library', 'libraryFolder'], ['recording', 'folder'], ['backup', 'folder']];

/**
 * À appeler au démarrage de la version portable, base et réglages ouverts. `sqlite` : base ouverte ; `settings` :
 * SettingsStore. Seul un fichier réellement présent au nouvel emplacement change de chemin.
 * Retourne { moved, pieces, resources, settings }.
 */
export function followPortableMove({ sqlite, settings = null, dataDir, exists = fs.existsSync }) {
  const report = { moved: false, pieces: 0, resources: 0, settings: 0 };
  const previous = sqlite.prepare("SELECT value FROM meta WHERE key = 'portable_data_dir'").get()?.value || null;
  if (previous && previous !== dataDir) {
    report.moved = true;
    sqlite.exec('BEGIN');
    try {
      for (const table of ['pieces', 'resources']) {
        const update = sqlite.prepare(`UPDATE ${table} SET path = ?, missing = 0 WHERE id = ?`);
        for (const row of sqlite.prepare(`SELECT id, path FROM ${table}`).all()) {
          const next = rebasePath(row.path, previous, dataDir);
          if (next && exists(next)) { update.run(next, row.id); report[table]++; }
        }
      }
      sqlite.exec('COMMIT');
    } catch (error) {
      sqlite.exec('ROLLBACK');
      throw error;
    }
    for (const profile of Object.values(settings?.data.profiles || {})) {
      for (const [group, key] of FOLDER_SETTINGS) {
        const next = rebasePath(profile[group]?.[key], previous, dataDir);
        if (next) { profile[group][key] = next; report.settings++; }
      }
    }
    if (report.settings) settings.save();
  }
  if (previous !== dataDir) sqlite.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('portable_data_dir', ?)").run(dataDir);
  return report;
}
