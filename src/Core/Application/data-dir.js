// PianoMaster — Choix du dossier de données (2.1, fonction pure, testée)
// Version stable : %APPDATA%\PianoMaster (ou PIANOMASTER_HOME pour les essais isolés).
// Version CANDIDATE (package.json › pianomaster.channel = 'candidate') : toujours son propre dossier
// (pianomaster.dataDirName, ex. %APPDATA%\PianoMaster-Candidate-2.1) ; si PIANOMASTER_HOME désigne le dossier
// personnel, le démarrage est REFUSÉ (`refused`) : un essai ne peut jamais ouvrir, migrer ni modifier la base
// personnelle. Seule une version promue stable (champ `pianomaster` retiré) utilise le dossier personnel.
// Version EN DÉVELOPPEMENT (numéro terminé par « -dev », 2.2) : même protection, dans %APPDATA%\PianoMaster-dev.
import path from 'node:path';

// Comparaison indépendante du séparateur (\ ou /), de la barre finale et de la casse : un chemin écrit au style
// Windows est reconnu comme le dossier personnel même si le démarrage a lieu sous un autre système (2.2).
const canonical = (p) => path.resolve(String(p).replace(/\\/g, '/')).replace(/[\\/]+$/, '').toLowerCase();
const same = (a, b) => canonical(a) === canonical(b);

// 2.1.0-beta.3 — mode PORTABLE : si `portableDir` est fourni (main.js le fournit quand le fichier PianoMaster-portable.txt
// est à côté de l'exécutable), les données vivent dans ce dossier, à côté du programme. PIANOMASTER_HOME garde la priorité
// (essais automatisés). Le refus du dossier personnel s'applique aussi à ce mode.
export function resolveDataDir({ env = {}, appData, pkg = {}, portableDir = null }) {
  const personalDir = path.join(appData, 'PianoMaster');
  const candidate = pkg.pianomaster?.channel === 'candidate';
  const dev = /-dev$/.test(pkg.version || '');
  const candidateDir = !candidate && dev ? path.join(appData, 'PianoMaster-dev') : candidate ? path.join(appData, pkg.pianomaster.dataDirName || `PianoMaster-Candidate-${pkg.version}`) : null;
  const dataDir = env.PIANOMASTER_HOME ? path.resolve(env.PIANOMASTER_HOME) : portableDir ? path.resolve(portableDir) : candidateDir || personalDir;
  const personal = same(dataDir, personalDir);
  return { dataDir, personalDir, candidate, personal, portable: Boolean(portableDir) && !env.PIANOMASTER_HOME, refused: (candidate || dev) && personal };
}
