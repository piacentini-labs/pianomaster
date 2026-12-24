// PianoMaster 2.2 — Le .gitignore ne doit pas exclure des sources sous Windows.
// Cause de l'absence de scripts/Build dans le dépôt : la règle « build/ » l'excluait, car git ignore la casse
// sous Windows (core.ignorecase = true). On rejoue la règle dans les deux modes, sans dépendre du poste.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const SOURCES = [
  'scripts/Build/archives.mjs',
  'scripts/Build/construire-multiplateforme.mjs',
  'scripts/Build/generer-icone.ps1',
  // lus par construire-multiplateforme.mjs (paquets Windows stable, Linux et macOS)
  'outils/Installers/Installer.ps1',
  'outils/Installers/Installer.bat',
  'outils/Installers/Desinstaller.ps1',
  'outils/Installers/LISEZ-MOI.txt',
  'outils/Installers/linux/lancer-pianomaster.sh',
  'outils/Installers/linux/LISEZ-MOI.txt',
  'outils/Installers/linux/pianomaster.desktop',
  'outils/Installers/portable/PianoMaster-portable.txt',
];
const git = spawnSync('git', ['--version'], { encoding: 'utf8' });
const skip = git.status === 0 ? false : 'git absent : règle non vérifiable';

/** Chemins ignorés parmi `paths`, avec la casse ignorée ou non. `--no-index` : indépendant de l'état du dépôt. */
function ignored(paths, ignoreCase) {
  const r = spawnSync('git', ['-c', `core.ignorecase=${ignoreCase}`, 'check-ignore', '--no-index', ...paths], { cwd: root, encoding: 'utf8' });
  return r.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
}

for (const ignoreCase of [true, false]) {
  test(`gitignore : scripts de construction versionnés (core.ignorecase=${ignoreCase})`, { skip }, () => {
    assert.deepEqual(ignored(SOURCES, ignoreCase), []);
  });
}

test('gitignore : les résultats de construction et la clé de signature restent exclus', { skip }, () => {
  const generated = [
    'distributions/2.1.0/publication/SHA256SUMS.txt', 'build/x.js',
    'outils/Electron/v44.13.3/electron-v44.13.3-win32-x64.zip', 'outils/Installers/setup.exe', 'outils/Installers/setup.msi',
    'outils/Signature/pianomaster-signature', '.env', 'cle.pem',
  ];
  assert.deepEqual(ignored(generated, true).sort(), [...generated].sort());
});
