// PianoMaster — Garde-fous de sécurité du processus principal (2.2, fonctions pures, testées)
// 1. Ouverture de dossier depuis l'interface : seuls les DOSSIERS connus de l'application (données, journaux,
//    sauvegardes, enregistrements) peuvent être ouverts. shell.openPath lance les programmes sous Windows : un
//    chemin quelconque transmis par le rendu ne doit jamais lui parvenir.
// 2. Débogage distant : le port de débogage donne le contrôle de la fenêtre. Il exige un drapeau explicite,
//    posé par les scripts d'automatisation ; la seule présence de PIANOMASTER_CDP_PORT ne l'ouvre pas.
// 3. Ressources : un programme ou un script n'est jamais lancé (isExecutableFile).
// 4. Dossier trop profond pour Windows : message clair au lieu d'une fenêtre vide (windowsPathTooLong).
import fs from 'node:fs';
import path from 'node:path';

// Forme canonique d'un chemin pour comparaison : séparateurs unifiés, sans fin de chemin, sans casse.
const canonical = (p) => path.resolve(String(p).replace(/\\/g, '/')).replace(/[\\/]+$/, '').toLowerCase();

const isInside = (child, parent) => child === parent || child.startsWith(parent + path.sep);

const isDirectoryDefault = (p) => {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
};

const KEYWORDS = ['data', 'logs', 'backups'];

/**
 * Retourne le dossier à ouvrir, ou null si la demande doit être refusée.
 * @param {string} requested  mot-clé ('data', 'logs', 'backups') ou chemin absolu
 * @param {{data?: string, logs?: string, backups?: string, recordings?: string}} roots  dossiers de l'application
 * @param {(p: string) => boolean} isDirectory  vérification de dossier (injectable pour les tests)
 */
export function resolveOpenTarget(requested, roots, isDirectory = isDirectoryDefault) {
  if (typeof requested !== 'string' || !requested) return null;
  let target;
  if (KEYWORDS.includes(requested)) {
    target = roots[requested];
    if (!target) return null;
  } else {
    const normalized = requested.replace(/\\/g, '/');
    if (!path.isAbsolute(normalized)) return null;
    target = path.resolve(normalized);
    const key = canonical(target);
    const allowed = Object.values(roots).filter(Boolean).map(canonical);
    if (!allowed.some((root) => isInside(key, root))) return null;
  }
  return isDirectory(target) ? path.resolve(target) : null;
}

/**
 * Port de débogage distant à ouvrir, ou null. Exige PIANOMASTER_ALLOW_REMOTE_DEBUG=1 et un port valide.
 * @param {Record<string, string | undefined>} env
 */
export function remoteDebugPort(env = {}) {
  if (env.PIANOMASTER_ALLOW_REMOTE_DEBUG !== '1') return null;
  const port = Number(env.PIANOMASTER_CDP_PORT);
  return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : null;
}

// Extensions que shell.openPath LANCE au lieu de les ouvrir dans un lecteur (programmes, scripts, raccourcis).
const EXECUTABLE_EXT = new Set([
  'exe', 'com', 'bat', 'cmd', 'msi', 'msp', 'scr', 'pif', 'cpl', 'lnk', 'url', 'appref-ms', 'msc', 'inf', 'reg',
  'ps1', 'psm1', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'hta', 'jar', 'sh', 'command', 'app', 'desktop',
  // types qu'une association Windows lance ou installe (relevé sur un poste Windows 11 réel, 30/10/2026) :
  // interpréteurs installés (Python, Perl, Ruby), aide compilée, ClickOnce, compléments Excel, outils système
  'py', 'pyw', 'pyz', 'pyzw', 'pl', 'rb', 'chm', 'application', 'xll', 'diagcab', 'psc1', 'xbap', 'ppkg', 'scf', 'website',
  'settingcontent-ms', 'wsc', 'sct', 'ws', 'theme', 'themepack', 'deskthemepack', 'printerexport', 'wcx', 'rdp', 'gadget',
  'msix', 'msixbundle', 'appx', 'appxbundle', 'appinstaller', 'mst', 'jnlp',
]);

/**
 * Vrai si le fichier serait exécuté par shell.openPath (2.2). Une ressource associée à un morceau est un document
 * (partition, audio, vidéo) : un programme ne doit jamais être lancé depuis PianoMaster.
 * @param {string} file
 */
export function isExecutableFile(file) {
  const base = String(file || '').split(/[\\/]/).pop().toLowerCase().replace(/[. ]+$/, '');
  const dot = base.lastIndexOf('.');
  return dot > 0 && EXECUTABLE_EXT.has(base.slice(dot + 1));
}

// Fichiers chargés par Chromium pour afficher l'interface (les fichiers MIDI du catalogue, lus par Node, n'en font pas partie).
const INTERFACE_EXT = /\.(js|mjs|cjs|css|html|json|woff2?|ttf|otf|png|svg|ico)$/i;
/** Limite des chemins de Windows (MAX_PATH = 260, caractère nul compris). */
export const WINDOWS_MAX_PATH = 259;

/**
 * Dossier d'installation trop profond pour Windows (2.2). Chromium ne charge pas un fichier de l'interface dont le
 * chemin dépasse 259 caractères (mesuré sous Windows 11, même avec LongPathsEnabled : l'exécutable d'Electron ne se
 * déclare pas « longPathAware ») : la fenêtre restait vide, sans aucun message. Retourne le chemin complet le plus
 * long qui dépasse la limite, ou null.
 * @param {string} appRoot dossier de l'application (resources\app)
 * @param {string[]} relFiles chemins relatifs à appRoot
 */
export function windowsPathTooLong(appRoot, relFiles, limit = WINDOWS_MAX_PATH) {
  const root = String(appRoot).replace(/\//g, '\\').replace(/\\+$/, '');
  let worst = null;
  for (const rel of relFiles) {
    if (!INTERFACE_EXT.test(rel)) continue;
    const full = `${root}\\${String(rel).replace(/\//g, '\\').replace(/^\\+/, '')}`;
    if (full.length > limit && (!worst || full.length > worst.length)) worst = full;
  }
  return worst;
}
