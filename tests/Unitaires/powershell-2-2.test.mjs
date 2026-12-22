// PianoMaster 2.2 — Scripts PowerShell versionnés : encodage lisible par Windows PowerShell 5.1 et syntaxe valide.
// Sans marque d'ordre d'octets, PowerShell 5.1 lit un script UTF-8 comme du texte ANSI (accents altérés, chaînes cassées).
// La syntaxe est vérifiée par l'analyseur de PowerShell lui-même (aucun script n'est exécuté) ; sous Windows seulement.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const SCRIPTS = [
  'scripts/Utilities/lancer-dev.ps1',
  'scripts/Build/generer-icone.ps1',
  'outils/Installers/Installer.ps1',
  'outils/Installers/Desinstaller.ps1',
];

test('scripts PowerShell : présents et encodés en UTF-8 avec marque d\'ordre d\'octets', () => {
  for (const rel of SCRIPTS) {
    const bytes = fs.readFileSync(path.join(root, rel));
    assert.deepEqual([...bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], rel);
  }
});

test('scripts PowerShell : aucune erreur de syntaxe (analyseur de Windows PowerShell)', { skip: process.platform === 'win32' ? false : 'Windows seulement' }, () => {
  // chemins passés par variable d'environnement : aucune interpolation dans la commande
  const command = "$ErrorActionPreference='Stop'; foreach ($f in $env:PM_SCRIPTS.Split('|')) { $t=$null; $e=$null; "
    + "[void][System.Management.Automation.Language.Parser]::ParseFile($f, [ref]$t, [ref]$e); "
    + "foreach ($x in $e) { Write-Output (\"${f}:$($x.Extent.StartLineNumber): $($x.Message)\") } }";
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {
    encoding: 'utf8', env: { ...process.env, PM_SCRIPTS: SCRIPTS.map((s) => path.join(root, s)).join('|') },
  });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout.trim(), '');
});
