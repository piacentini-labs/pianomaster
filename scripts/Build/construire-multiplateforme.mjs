// PianoMaster — Construction des distributions publiques (Node seul, sans npm), depuis Windows ou Linux.
//
// Usage (depuis la racine du dépôt) :
//   node scripts/Build/construire-multiplateforme.mjs [--electron outils/Electron/v44.13.3] [--sortie <dossier>]
//        [--cibles win32-x64,linux-x64] [--sans-tests]
//   node … --essai-macos --cibles darwin-arm64,darwin-x64   paquets macOS d'ESSAI, non signés, à ne pas publier
//
// On part des archives OFFICIELLES d'Electron (empreintes contrôlées par SHASUMS256.txt), on y ajoute l'application
// (src) sans recompiler le moteur, puis on produit :
//   PianoMaster-<v>-Windows-Installation.zip   Installer.bat (sans droits administrateur), données dans %APPDATA%
//   PianoMaster-<v>-Windows-portable.zip       PianoMaster.exe, données dans « Donnees » à côté du programme
//   PianoMaster-<v>-Linux-installation.deb     /opt/pianomaster, menu, icône, bac à sable de Chromium configuré
//   PianoMaster-<v>-Linux-portable.tar.gz      lancer-pianomaster.sh, données dans « Donnees »
//   SHA256SUMS.txt, artefacts.json
// Une version déjà construite n'est jamais remplacée : le dossier de sortie doit être neuf.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readZip, treeFromZip, addFolder, writeTree, targz, tarBuffer, zipBuffer, arBuffer } from './archives.mjs';
import { macApp } from './macos.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const flag = (k) => args.includes(k);
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'src', 'package.json'), 'utf8'));
const version = pkg.version;
const electronDir = path.resolve(root, opt('--electron', 'outils/Electron/v44.13.3'));
const targets = opt('--cibles', 'win32-x64,linux-x64').split(',');
const electronVersion = path.basename(electronDir).replace(/^v/, '');
const out = path.resolve(root, opt('--sortie', 'distributions'));
const buildDir = path.join(out, version, 'decompresse');
const releaseDir = path.join(out, version, 'publication');
const log = (...a) => console.log(...a);
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

if (fs.existsSync(path.join(out, version))) {
  console.error(`Refus : ${path.join(out, version)} existe déjà. Une version construite n'est jamais remplacée : changez le numéro de version ou le dossier de sortie.`);
  process.exit(2);
}
// src est emballé tel quel : une copie du projet ou une clé privée déposée dedans par erreur serait distribuée.
const strayInSource = (d, rel = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const r = rel ? `${rel}/${e.name}` : e.name;
  if (e.isDirectory()) return !rel && /^\d\d-/.test(e.name) ? [r] : strayInSource(path.join(d, e.name), r);
  return ['pianomaster-signature', 'allowed_signers'].includes(e.name) ? [r] : [];
});
const strays = strayInSource(path.join(root, 'src'));
if (strays.length) {
  console.error(`Refus : src contient des éléments étrangers à l'application (${strays.slice(0, 5).join(', ')}${strays.length > 5 ? '…' : ''}). Retirez-les avant de construire.`);
  process.exit(2);
}

if (targets.some((t) => t.startsWith('darwin-')) && !flag('--essai-macos')) {
  console.error('Refus : macOS n\'est pas une plateforme publiée. Ajoutez --essai-macos pour un paquet d\'essai (docs/etude-macos.md).');
  process.exit(2);
}
if (!fs.existsSync(path.join(electronDir, 'SHASUMS256.txt'))) {
  console.error(`Archives d'Electron introuvables dans ${electronDir} : voir BUILD.md.`);
  process.exit(2);
}

/** Relit une archive zip et compare chaque fichier (SHA-256) au dossier construit ; retourne le nombre de fichiers. */
function verifyZipAgainstFolder(zipFile, prefix, folder) {
  let n = 0;
  for (const e of readZip(zipFile)) {
    if (e.isDir) continue;
    const rel = e.name.slice(prefix.length + 1);
    const onDisk = path.join(folder, ...rel.split('/'));
    if (!fs.existsSync(onDisk) || sha256(fs.readFileSync(onDisk)) !== sha256(e.data())) throw new Error(`Archive non conforme au dossier construit : ${rel}`);
    n++;
  }
  let onDiskCount = 0;
  const walk = (d) => { for (const x of fs.readdirSync(d, { withFileTypes: true })) { if (x.isDirectory()) walk(path.join(d, x.name)); else onDiskCount++; } };
  walk(folder);
  if (onDiskCount !== n) throw new Error(`Archive non conforme : ${n} fichiers dans l'archive, ${onDiskCount} dans le dossier construit.`);
  return n;
}

// 1. Tests automatiques : jamais de livraison d'une version qui échoue
if (!flag('--sans-tests')) {
  const t = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/**/*.test.mjs'], { cwd: root, encoding: 'utf8' });
  const summary = (t.stdout || '').split('\n').filter((l) => /^# (tests|pass|fail)/.test(l)).join(' · ');
  if (t.status !== 0) { console.error(`Tests en échec : construction annulée. ${summary}`); process.exit(1); }
  log(`Tests automatiques : OK (${summary})`);
}

// version de développement : la protection des données personnelles est contrôlée à CHAQUE construction, même avec --sans-tests
const isDev = /-dev$/.test(version);
if (isDev) {
  const t = spawnSync(process.execPath, ['--test', 'tests/Unitaires/candidate-2-1.test.mjs', 'tests/Unitaires/gardes-securite-2-2.test.mjs'], { cwd: root, encoding: 'utf8' });
  if (t.status !== 0) { console.error('Protection des données personnelles en échec : construction annulée.'); process.exit(1); }
  log('Protection des données personnelles : règles vérifiées.');
}

// 2. Moteurs Electron officiels : empreintes contrôlées
const sums = Object.fromEntries(fs.readFileSync(path.join(electronDir, 'SHASUMS256.txt'), 'utf8').split('\n').filter(Boolean).map((l) => { const [h, n] = l.trim().split(/\s+\*?/); return [n.replace(/^\*/, ''), h]; }));
const engine = (t) => {
  const name = `electron-v${electronVersion}-${t}.zip`;
  const file = path.join(electronDir, name);
  const h = sha256(fs.readFileSync(file));
  if (sums[name] !== h) throw new Error(`Empreinte du moteur ${name} non conforme à SHASUMS256.txt : construction annulée.`);
  return readZip(file);
};

// 3. Application : src, plus la licence, les notices et le manuel joints à chaque distribution
const SKIP = (rel) => /(^|\/)README\.md$/.test(rel); // notes de développement
const icoFile = path.join(root, 'ressources', 'Icons', 'pianomaster.ico');
const pngFile = path.join(root, 'src', 'UI', 'Icons', 'pianomaster.png');
const inst = (...p) => path.join(root, 'outils', 'Installers', ...p);
const text = (s) => Buffer.from(s.replace(/\r\n/g, '\n'), 'utf8');
const file = (data, mode = 0o644) => ({ type: 'file', mode, data });
const doc = (...p) => fs.readFileSync(path.join(root, ...p));
const fill = (s, eol) => eol(s.replaceAll('{{VERSION}}', version).replaceAll('{{ELECTRON}}', electronVersion));
const MANUAL = `PianoMaster-${version}-Manuel-utilisateur.pdf`;
/** Licence de PianoMaster à la racine ; licence d'Electron conservée dans LICENCES/ ; notices et manuel. */
function addDocuments(tree, eol, at = '') {
  if (!at) { tree.set('LICENCES/Electron-LICENSE.txt', tree.get('LICENSE')); tree.delete('LICENSE'); }
  tree.set(`${at}LICENSE.txt`, file(eol(doc('LICENSE').toString('utf8'))));
  tree.set(`${at}LICENCES/THIRD-PARTY-NOTICES.md`, file(eol(doc('THIRD-PARTY-NOTICES.md').toString('utf8'))));
  tree.set(`${at}LICENCES/NotoMusic-OFL.txt`, file(eol(doc('src', 'UI', 'Fonts', 'OFL.txt').toString('utf8'))));
  tree.set(`${at}Documentation/${MANUAL}`, file(doc('Documentation', 'pdf', MANUAL)));
}
/** Mode portable : ce fichier, à côté de l'exécutable, range les données dans « Donnees ». */
function addPortable(tree, eol) {
  tree.set('PianoMaster-portable.txt', file(fill(doc('outils', 'Installers', 'portable', 'PianoMaster-portable.txt').toString('utf8'), eol)));
  tree.set('Donnees/LISEZ-MOI.txt', file(fill(doc('outils', 'Installers', 'portable', 'Donnees-LISEZ-MOI.txt').toString('utf8'), eol)));
}
const crlf = (s) => Buffer.from(s.replace(/\r?\n/g, '\r\n'), 'utf8');

fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(releaseDir, { recursive: true });
const artifacts = [];
const record = (file, info) => {
  const buf = fs.readFileSync(file);
  artifacts.push({ file: path.basename(file), size: buf.length, sha256: sha256(buf), ...info });
  log(`  → ${path.relative(root, file)} (${(buf.length / 1048576).toFixed(1)} Mo)`);
};

for (const t of targets) {
  log(`Construction ${t} (Electron ${electronVersion})…`);
  const z = engine(t);
  if (t === 'win32-x64') {
    const tree = treeFromZip(z);
    tree.delete('resources/default_app.asar');
    const exe = tree.get('electron.exe');
    tree.delete('electron.exe');
    tree.set('PianoMaster.exe', exe); // exécutable officiel inchangé, seulement renommé
    addFolder(tree, path.join(root, 'src'), 'resources/app', { skip: SKIP });
    tree.set('pianomaster.ico', file(fs.readFileSync(icoFile)));
    addDocuments(tree, crlf);
    const installable = new Map(tree);
    for (const f of ['Installer.ps1', 'Installer.bat', 'Desinstaller.ps1']) installable.set(f, file(crlf(fs.readFileSync(inst(f), 'utf8'))));
    installable.set('LISEZ-MOI.txt', file(fill(fs.readFileSync(inst('LISEZ-MOI.txt'), 'utf8'), crlf)));
    const portable = new Map(tree);
    addPortable(portable, crlf);
    portable.set('LISEZ-MOI.txt', file(fill(fs.readFileSync(inst('portable', 'LISEZ-MOI-Windows.txt'), 'utf8'), crlf)));
    for (const [kind, content, format] of [['Installation', installable, 'zip : installation par Installer.bat, sans droits administrateur'], ['portable', portable, 'zip : version portable, données à côté du programme']]) {
      const dirName = `PianoMaster-${version}-${kind.toLowerCase()}`;
      writeTree(content, path.join(buildDir, 'windows', dirName));
      const zip = path.join(releaseDir, `PianoMaster-${version}-Windows-${kind}.zip`);
      fs.writeFileSync(zip, zipBuffer(new Map([...content].map(([k, v]) => [`${dirName}/${k}`, v]))));
      const same = verifyZipAgainstFolder(zip, dirName, path.join(buildDir, 'windows', dirName));
      log(`  Vérification : ${same} fichiers identiques (SHA-256) entre l'archive et le dossier construit.`);
      record(zip, { system: 'Windows 10 / 11 x64', format, exeSha256: sha256(exe.data), verifiedFiles: same });
    }
  } else if (t === 'linux-x64') {
    const tree = treeFromZip(z);
    tree.delete('resources/default_app.asar');
    const bin = tree.get('electron');
    tree.delete('electron');
    tree.set('pianomaster', { ...bin, mode: 0o755 });
    addFolder(tree, path.join(root, 'src'), 'resources/app', { skip: SKIP });
    tree.set('pianomaster.png', file(fs.readFileSync(pngFile)));
    addDocuments(tree, text);
    // version portable : propriétaire « utilisateur » (pas root) pour une extraction sans droits particuliers
    const portable = new Map(tree);
    addPortable(portable, text);
    portable.set('lancer-pianomaster.sh', file(text(fs.readFileSync(inst('linux', 'lancer-pianomaster.sh'), 'utf8')), 0o755));
    portable.set('LISEZ-MOI.txt', file(fill(fs.readFileSync(inst('portable', 'LISEZ-MOI-Linux.txt'), 'utf8'), text)));
    const tgz = path.join(releaseDir, `PianoMaster-${version}-Linux-portable.tar.gz`);
    fs.writeFileSync(tgz, targz(portable, { root: `PianoMaster-${version}-portable/`, owner: 1000 }));
    record(tgz, { system: 'Linux x86-64', format: 'tar.gz : version portable, données à côté du programme' });
    // paquet .deb : /opt/pianomaster, lanceur /usr/bin, entrée de menu, icône ; chrome-sandbox root + setuid
    const data = new Map();
    for (const [k, v] of tree) data.set(`opt/pianomaster/${k}`, v);
    data.set('opt/pianomaster/chrome-sandbox', { ...tree.get('chrome-sandbox'), mode: 0o4755, uid: 0, gid: 0 });
    data.set('usr/bin/pianomaster', { type: 'link', target: '/opt/pianomaster/pianomaster' });
    data.set('usr/share/applications/pianomaster.desktop', { type: 'file', mode: 0o644, data: text(fs.readFileSync(inst('linux', 'pianomaster.desktop'), 'utf8')) });
    data.set('usr/share/icons/hicolor/256x256/apps/pianomaster.png', { type: 'file', mode: 0o644, data: fs.readFileSync(pngFile) });
    data.set('usr/share/doc/pianomaster/LISEZ-MOI.txt', file(fill(fs.readFileSync(inst('linux', 'LISEZ-MOI.txt'), 'utf8'), text)));
    data.set('usr/share/doc/pianomaster/copyright', file(fill(fs.readFileSync(inst('linux', 'copyright'), 'utf8'), text)));
    const installedKb = Math.ceil([...data.values()].reduce((s, e) => s + (e.data?.length || 0), 0) / 1024);
    const control = [
      'Package: pianomaster', `Version: ${version}`, 'Section: education', 'Priority: optional', 'Architecture: amd64',
      'Maintainer: Piacentini Labs <piacentini-labs@users.noreply.github.com>', `Installed-Size: ${installedKb}`,
      'Depends: libgtk-3-0t64 | libgtk-3-0, libnss3, libasound2t64 | libasound2, libgbm1, libxss1, libxtst6, libnotify4, libsecret-1-0, libatspi2.0-0t64 | libatspi2.0-0, xdg-utils',
      'Homepage: https://github.com/piacentini-labs/pianomaster',
      'Description: Apprentissage du piano assisté par MIDI',
      ' PianoMaster : leçons, exercices générés, jeux musicaux, défis adaptés au niveau,',
      ' lecteur MIDI et carte des compétences. Fonctionne hors ligne.', '',
    ].join('\n');
    const postinst = '#!/bin/sh\nset -e\n# bac à sable de Chromium : chrome-sandbox doit appartenir à root avec le bit setuid\nchown root:root /opt/pianomaster/chrome-sandbox || true\nchmod 4755 /opt/pianomaster/chrome-sandbox || true\nif command -v update-desktop-database >/dev/null 2>&1; then update-desktop-database -q /usr/share/applications || true; fi\nif command -v gtk-update-icon-cache >/dev/null 2>&1; then gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true; fi\nexit 0\n';
    const postrm = '#!/bin/sh\nset -e\n# les données des utilisateurs (~/.config/PianoMaster) ne sont jamais supprimées\nif command -v update-desktop-database >/dev/null 2>&1; then update-desktop-database -q /usr/share/applications || true; fi\nexit 0\n';
    const ctl = new Map([
      ['control', { type: 'file', mode: 0o644, data: text(control) }],
      ['postinst', { type: 'file', mode: 0o755, data: text(postinst) }],
      ['postrm', { type: 'file', mode: 0o755, data: text(postrm) }],
    ]);
    const md5 = [...data].filter(([, e]) => e.type === 'file').map(([k, e]) => `${crypto.createHash('md5').update(e.data).digest('hex')}  ${k}`).join('\n');
    ctl.set('md5sums', { type: 'file', mode: 0o644, data: text(`${md5}\n`) });
    const deb = path.join(releaseDir, `PianoMaster-${version}-Linux-installation.deb`);
    const gz = (tree2) => zlib.gzipSync(tarBuffer(tree2, { root: './', owner: 0 }), { level: 9 });
    fs.writeFileSync(deb, arBuffer([{ name: 'debian-binary', data: Buffer.from('2.0\n') }, { name: 'control.tar.gz', data: gz(ctl) }, { name: 'data.tar.gz', data: gz(data) }]));
    record(deb, { system: 'Debian, Ubuntu et dérivées (amd64)', format: 'deb (installation par apt, désinstallation propre)' });
  } else if (t === 'darwin-arm64' || t === 'darwin-x64') {
    const R = 'Contents/Resources/';
    const root2 = treeFromZip(z);
    const tree = macApp(treeFromZip(z, { strip: 'Electron.app/' }), { version, copyright: pkg.copyright, ico: fs.readFileSync(icoFile) });
    addFolder(tree, path.join(root, 'src'), `${R}app`, { skip: SKIP });
    addDocuments(tree, text, R);
    tree.set(`${R}LICENCES/Electron-LICENSE.txt`, root2.get('LICENSE'));
    tree.set(`${R}LICENSES.chromium.html`, root2.get('LICENSES.chromium.html'));
    const name = `PianoMaster-${version}-macOS-${t.slice(7)}-ESSAI`;
    const all = new Map([...tree].map(([k, v]) => [`${name}/PianoMaster.app/${k}`, v]));
    for (const f of ['LISEZ-MOI.txt', 'signer.sh', 'entitlements.plist']) all.set(`${name}/${f}`, file(fill(fs.readFileSync(inst('macos', f), 'utf8'), text), f.endsWith('.sh') ? 0o755 : 0o644));
    const zip = path.join(releaseDir, `${name}.zip`);
    fs.writeFileSync(zip, zipBuffer(all, { unix: true }));
    record(zip, { system: `macOS 13 ou plus récent (${t.slice(7)})`, format: 'zip d\'essai, non signé, jamais lancé sur un Mac' });
  } else throw new Error(`Cible inconnue : ${t}`);
}

// 3 bis. Même contrôle sur le programme construit (faux %APPDATA%), avant d'écrire les empreintes
if (isDev && targets.includes('win32-x64') && process.platform === 'win32') {
  const built = fs.readdirSync(buildDir, { recursive: true }).map((f) => path.join(buildDir, f)).filter((f) => path.basename(f) === 'PianoMaster.exe' && !fs.existsSync(path.join(path.dirname(f), 'PianoMaster-portable.txt')));
  const t = spawnSync(process.execPath, ['tests/Distribution/protection-donnees.mjs', built[0] || ''], { cwd: root, encoding: 'utf8' });
  log((t.stdout || '').trim());
  if (built.length !== 1 || t.status !== 0) { console.error(`Protection des données personnelles en échec sur le programme construit : version à ne pas utiliser. ${t.stderr || ''}`); process.exit(1); }
}

// 4. Empreintes
fs.writeFileSync(path.join(releaseDir, 'SHA256SUMS.txt'), artifacts.map((a) => `${a.sha256}  ${a.file}`).join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(out, version, 'artefacts.json'), JSON.stringify({ version, electron: electronVersion, builtAt: new Date().toISOString(), artifacts }, null, 2), 'utf8');
log(`Terminé : ${artifacts.length} distributions dans ${releaseDir}.`);
