// PianoMaster — contrôle des fichiers RÉELLEMENT distribués d'une version (sans les exécuter).
// Usage : node tests/Distribution/verifier-artefacts.mjs distributions/<version> [dossier-electron]
// Vérifie : SHA256SUMS.txt (chaque fichier), application identique aux sources, exécutable identique à celui
// d'Electron, documents et licences joints, mode portable, droits sous Linux, et absence de données ou de chemins
// personnels (noms de fichiers interdits, dossiers personnels, adresses électroniques, clés).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { readZip, readAr, readTar } from '../../scripts/Build/archives.mjs';
import { reporter } from '../Automatisation/fenetre/lib-cdp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [versionDir, electronDir = path.join(root, 'outils/Electron/v44.13.3')] = process.argv.slice(2);
const dir = path.join(versionDir, 'publication');
const meta = JSON.parse(fs.readFileSync(path.join(versionDir, 'artefacts.json'), 'utf8'));
const { version } = meta;
const R = reporter(`Artefacts ${version}`);
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

const sums = fs.readFileSync(path.join(dir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n').map((l) => l.split(/\s+/));
for (const [h, f] of sums) R.check(`Empreinte SHA-256 conforme : ${f}`, sha(fs.readFileSync(path.join(dir, f))) === h, h.slice(0, 16));
const published = fs.readdirSync(dir).filter((f) => f !== 'SHA256SUMS.txt').sort();
R.check('Tous les fichiers publiés ont une empreinte', published.join() === sums.map((s) => s[1]).sort().join(), published.join(', '));

const official = (t, name) => readZip(path.join(electronDir, `electron-v${meta.electron}-${t}.zip`)).find((e) => e.name === name).data();
const sources = new Map();
const walk = (d, rel = '') => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) walk(path.join(d, e.name), r); else if (e.name !== 'README.md') sources.set(r, sha(fs.readFileSync(path.join(d, e.name)))); } };
walk(path.join(root, 'src'));

const FORBIDDEN_NAMES = /\.(db|db-wal|db-shm|log|pem|key|pfx|p12|sig|env)$|allowed_signers|settings\.json$|(^|\/)\.git(\/|$)|(^|\/)README\.md$/i;
const user = os.userInfo().username;
const PERSONAL = [
  [/[A-Z]:\\+Users\\+(?!Marie|Essai|<)[A-Za-z0-9._-]+/g, 'chemin Windows personnel'],
  [/\/home\/(?!<|user\b)[a-z][a-z0-9_-]+\//g, 'chemin Linux personnel'],
  [/[A-Za-z0-9._%+-]+@(gmail|hotmail|outlook|yahoo|orange|free|live)\.[a-z.]+/gi, 'adresse électronique'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,}/g, 'clé ou jeton'],
];
/** `files` : [{ name (relatif à la racine du programme), mode, data }] */
function common(label, files, { portable }) {
  const get = (n) => files.find((f) => f.name === n);
  const app = files.filter((f) => f.name.startsWith('resources/app/'));
  const different = app.filter((f) => sources.get(f.name.slice(14)) !== sha(f.data)).map((f) => f.name);
  R.check(`${label} : application identique aux sources (${app.length} fichiers)`, app.length === sources.size && !different.length, different.slice(0, 3).join(', '));
  R.check(`${label} : version ${version}`, JSON.parse(get('resources/app/package.json').data.toString()).version === version);
  const docs = ['LICENSE.txt', 'LICENSES.chromium.html', 'LICENCES/Electron-LICENSE.txt', 'LICENCES/THIRD-PARTY-NOTICES.md', 'LICENCES/NotoMusic-OFL.txt', `Documentation/PianoMaster-${version}-Manuel-utilisateur.pdf`];
  R.check(`${label} : licences, notices et manuel joints`, docs.every(get), docs.filter((d) => !get(d)).join(', '));
  R.check(`${label} : licence GPL-3.0 à la racine`, /GNU GENERAL PUBLIC LICENSE\s+Version 3/.test(get('LICENSE.txt').data.toString()));
  R.check(`${label} : démonstration d'Electron absente`, !get('resources/default_app.asar'));
  const data = files.filter((f) => f.name.startsWith('Donnees/')).map((f) => f.name);
  R.check(`${label} : ${portable ? 'mode portable actif, dossier Donnees vierge' : 'aucun marqueur portable'}`, portable ? Boolean(get('PianoMaster-portable.txt')) && data.join() === 'Donnees/LISEZ-MOI.txt' : !get('PianoMaster-portable.txt') && !data.length, data.join(', '));
  const badNames = files.filter((f) => FORBIDDEN_NAMES.test(f.name)).map((f) => f.name);
  R.check(`${label} : aucun fichier de données, journal ou clé`, !badNames.length, badNames.slice(0, 5).join(', '));
  const leaks = [];
  // fichiers propres à PianoMaster (ceux d'Electron sont comparés à l'archive officielle)
  for (const f of files) {
    if (/^(locales|resources\/(?!app\/))|\.(dll|pak|so|dat|bin|so\.\d+)$|^(PianoMaster\.exe|pianomaster|LICENSES\.chromium\.html|chrome[-_].*|icudtl\.dat)$/.test(f.name)) continue;
    const text = f.data.toString('latin1');
    for (const [re, what] of PERSONAL) { const m = text.match(re); if (m) leaks.push(`${f.name} : ${what} (${m[0]})`); }
    // le nom public du créateur est voulu ; le nom de session de l'ordinateur ne l'est pas
    if (user.length > 3 && text.replaceAll('Jessy Piacentini', '').toLowerCase().includes(user.toLowerCase())) leaks.push(`${f.name} : nom d'utilisateur du poste`);
  }
  R.check(`${label} : aucune donnée personnelle`, !leaks.length, leaks.slice(0, 5).join(' ; '));
}

for (const a of meta.artifacts) {
  const file = path.join(dir, a.file);
  if (a.file.includes('-macOS-')) {
    const R1 = 'Contents/Resources/';
    const arch = a.file.includes('arm64') ? 'darwin-arm64' : 'darwin-x64';
    const label = `macOS ${arch.slice(7)} (essai)`;
    const all = readZip(file).filter((e) => !e.isDir).map((e) => ({ name: e.name.split('/').slice(2).join('/'), top: e.name.split('/')[1], mode: e.mode, isLink: e.isLink, data: e.data() }));
    const inApp = all.filter((e) => e.top === 'PianoMaster.app');
    common(label, inApp.filter((e) => e.name.startsWith(R1) && !/\.lproj\//.test(e.name)).map((e) => ({ ...e, name: e.name.slice(R1.length).replace(/^app\//, 'resources/app/') })), { portable: false });
    const exe = inApp.find((e) => e.name === 'Contents/MacOS/PianoMaster');
    R.check(`${label} : exécutable identique à celui d'Electron, droits 755`, sha(exe.data) === sha(official(arch, 'Electron.app/Contents/MacOS/Electron')) && (exe.mode & 0o777) === 0o755);
    const links = readZip(path.join(electronDir, `electron-v${meta.electron}-${arch}.zip`)).filter((e) => e.isLink).length;
    R.check(`${label} : liens symboliques conservés (${links})`, inApp.filter((e) => e.isLink).length === links);
    const plist = inApp.find((e) => e.name === 'Contents/Info.plist').data.toString();
    R.check(`${label} : Info.plist au nom de PianoMaster`, /<string>io\.github\.piacentini-labs\.pianomaster<\/string>/.test(plist) && !/com\.github\.Electron<|This app needs/.test(plist));
  } else if (a.file.endsWith('.zip')) {
    const portable = a.file.includes('-portable');
    const label = `Windows ${portable ? 'portable' : 'installation'}`;
    const files = readZip(file).filter((e) => !e.isDir).map((e) => ({ name: e.name.split('/').slice(1).join('/'), data: e.data() }));
    const get = (n) => files.find((f) => f.name === n);
    common(label, files, { portable });
    R.check(`${label} : PianoMaster.exe identique à l'electron.exe officiel`, sha(get('PianoMaster.exe').data) === sha(official('win32-x64', 'electron.exe')));
    const scripts = ['Installer.bat', 'Installer.ps1', 'Desinstaller.ps1'];
    R.check(`${label} : ${portable ? 'aucun script d\'installation' : 'scripts d\'installation présents'}`, scripts.every((n) => Boolean(get(n)) !== portable));
    R.check(`${label} : icône et LISEZ-MOI (version indiquée)`, Boolean(get('pianomaster.ico')) && get('LISEZ-MOI.txt').data.toString().includes(version) && !get('LISEZ-MOI.txt').data.toString().includes('{{'));
  } else if (a.file.endsWith('.tar.gz')) {
    const files = readTar(zlib.gunzipSync(fs.readFileSync(file))).filter((e) => e.type !== '5').map((e) => ({ ...e, name: e.name.split('/').slice(1).join('/') }));
    const get = (n) => files.find((f) => f.name === n);
    common('Linux portable', files, { portable: true });
    R.check('Linux portable : binaire identique à celui d\'Electron', sha(get('pianomaster').data) === sha(official('linux-x64', 'electron')));
    R.check('Linux portable : binaire et lanceur exécutables (755), fins de ligne Unix', (get('pianomaster').mode & 0o777) === 0o755 && (get('lancer-pianomaster.sh').mode & 0o777) === 0o755 && !get('lancer-pianomaster.sh').data.includes('\r'));
    R.check('Linux portable : aucun fichier au nom du constructeur', files.every((f) => !f.uname || /^(root|user|)$/.test(f.uname)));
  } else if (a.file.endsWith('.deb')) {
    const m = readAr(fs.readFileSync(file));
    R.check('Linux .deb : membres debian-binary, control.tar.gz, data.tar.gz', m.map((x) => x.name).join() === 'debian-binary,control.tar.gz,data.tar.gz');
    const ctl = readTar(zlib.gunzipSync(m[1].data));
    const control = ctl.find((e) => e.name === './control').data.toString();
    R.check('Linux .deb : version, architecture, responsable Piacentini Labs', control.includes(`Version: ${version}`) && control.includes('Architecture: amd64') && control.includes('Maintainer: Piacentini Labs'));
    R.check('Linux .deb : scripts postinst / postrm exécutables', ['./postinst', './postrm'].every((n) => (ctl.find((e) => e.name === n).mode & 0o111) && !ctl.find((e) => e.name === n).data.includes('\r')));
    const data = readTar(zlib.gunzipSync(m[2].data));
    common('Linux .deb', data.filter((e) => e.type !== '5' && e.name.startsWith('./opt/pianomaster/')).map((e) => ({ ...e, name: e.name.slice('./opt/pianomaster/'.length) })), { portable: false });
    const sb = data.find((e) => e.name === './opt/pianomaster/chrome-sandbox');
    R.check('Linux .deb : chrome-sandbox root setuid 4755', sb.uid === 0 && sb.mode === 0o4755, sb.mode.toString(8));
    const ln = data.find((e) => e.name === './usr/bin/pianomaster');
    R.check('Linux .deb : lien /usr/bin/pianomaster', ln.type === '2' && ln.linkname === '/opt/pianomaster/pianomaster');
  }
}
R.done();
