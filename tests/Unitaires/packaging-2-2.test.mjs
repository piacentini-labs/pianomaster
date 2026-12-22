// PianoMaster 2.2 — Cohérence statique de la chaîne de lancement et de construction Windows.
// Aucun PowerShell ni Electron n'est exécuté : on vérifie les références entre le script, la documentation et l'arborescence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => fs.readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');

const launcher = read('scripts/Utilities/lancer-dev.ps1');
const guide = read('docs/guide-developpement.md');
const electronInScript = launcher.match(/v(\d+\.\d+\.\d+)/)?.[1];

test('lanceur Windows : encodé en UTF-8 avec marque d\'ordre d\'octets (lu correctement par Windows PowerShell 5.1)', () => {
  const bytes = fs.readFileSync(fileURLToPath(new URL('../../scripts/Utilities/lancer-dev.ps1', import.meta.url)));
  assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
});

test('lanceur Windows : l\'archive Electron est vérifiée par SHA256 avant décompression', () => {
  assert.match(launcher, /SHASUMS256\.txt/);
  assert.match(launcher, /Get-FileHash\s+\$zip\s+-Algorithm\s+SHA256/);
  assert.ok(launcher.indexOf('Get-FileHash') < launcher.indexOf('Expand-Archive'), 'contrôle avant décompression');
});

test('version d\'Electron : identique dans le lanceur et le guide développeur', () => {
  assert.ok(electronInScript, 'version trouvée dans lancer-dev.ps1');
  assert.ok(guide.includes(electronInScript), `guide-developpement.md cite ${electronInScript}`);
});

test('src ne contient que l\'application : ni copie du projet (01-… à 14-…) ni clé de signature', () => {
  const src = fileURLToPath(new URL('../../src', import.meta.url));
  const walk = (d, rel = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) return !rel && /^\d\d-/.test(e.name) ? [r] : walk(`${d}/${e.name}`, r);
    return ['pianomaster-signature', 'allowed_signers'].includes(e.name) ? [r] : [];
  });
  assert.deepEqual(walk(src), [], 'ces éléments seraient emballés dans le paquet par construire-multiplateforme.mjs');
  const builder = read('scripts/Build/construire-multiplateforme.mjs');
  assert.match(builder, /strayInSource/, 'la construction refuse aussi ces éléments (cas --sans-tests)');
});

test('dépendances : aucune dépendance npm déclarée sans lockfile correspondant', () => {
  const pkg = JSON.parse(read('src/package.json'));
  assert.equal(pkg.dependencies, undefined, 'pas de dépendance d\'exécution');
  assert.equal(pkg.devDependencies, undefined, 'pas de dépendance de développement');
  assert.equal(fs.existsSync(fileURLToPath(new URL('../../src/package-lock.json', import.meta.url))), false);
});

test('chemins de données : le lanceur ne pointe jamais vers le dossier personnel %APPDATA%', () => {
  assert.match(launcher, /PIANOMASTER_HOME/);
  assert.doesNotMatch(launcher, /\$env:APPDATA\\PianoMaster(?!-)/);
});
