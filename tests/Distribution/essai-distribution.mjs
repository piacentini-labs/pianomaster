// PianoMaster — essai d'une distribution RÉELLE : l'exécutable livré est lancé, utilisé, fermé, relancé, et déplacé.
// Usage :
//   node tests/Distribution/essai-distribution.mjs portable <dossier de la version portable, copie d'essai>
//   node tests/Distribution/essai-distribution.mjs installee <exécutable> <dossier de données attendu, vide>
// « portable » : le dossier est renommé pendant l'essai ; donnez toujours une copie jetable.
// « installee » : sur un compte qui contient déjà des données, l'essai s'arrête sans lancer l'application.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { connect, reporter, sleep } from '../Automatisation/fenetre/lib-cdp.mjs';

const [kind, target, expected] = process.argv.slice(2);
const win = process.platform === 'win32';
const PORT = Number(process.env.PORT_ESSAI || 9520);
const R = reporter(`Distribution ${kind} (${process.platform})`);
const portable = kind === 'portable';
let root = portable ? path.resolve(target) : null;
const exe = () => (portable ? path.join(root, win ? 'PianoMaster.exe' : 'lancer-pianomaster.sh') : target);
const dataDir = () => (portable ? path.join(root, 'Donnees') : path.resolve(expected));
if (!portable && fs.existsSync(path.join(dataDir(), 'pianomaster.db'))) { console.error('Refus : ce compte contient déjà des données PianoMaster.'); process.exit(2); }
// quel que soit le dossier indiqué : jamais sur un compte qui a de vraies données, ni avec une fausse version portable
const personal = win ? path.join(process.env.APPDATA || '', 'PianoMaster') : path.join(process.env.XDG_CONFIG_HOME || path.join(process.env.HOME || '', '.config'), 'PianoMaster');
if (!portable && fs.existsSync(path.join(personal, 'pianomaster.db'))) { console.error('Refus : ce compte contient des données personnelles PianoMaster. Employez un compte d\'essai.'); process.exit(2); }
if (portable && !fs.existsSync(path.join(root, 'PianoMaster-portable.txt'))) { console.error('Refus : ce dossier n\'est pas une version portable, il ouvrirait les données du compte.'); process.exit(2); }

const env = { ...process.env, PIANOMASTER_CDP_PORT: String(PORT), PIANOMASTER_ALLOW_REMOTE_DEBUG: '1', PIANOMASTER_MAXIMIZE: '0' };
delete env.PIANOMASTER_HOME; // l'emplacement par défaut est justement ce que l'on vérifie
let child;
let exited;
async function open() {
  child = spawn(exe(), [], { env, stdio: 'ignore', cwd: path.dirname(exe()) });
  exited = new Promise((r) => child.on('exit', r));
  return attach();
}
async function attach() {
  const cdp = await connect(PORT, 45000);
  if (!(await cdp.waitFor('!!(window.pianomaster && window.pianomaster.route)', 30000))) throw new Error('Interface non chargée.');
  if (await cdp.waitFor("!!document.querySelector('[data-skipall]')", 2500)) await cdp.ev("document.querySelector('[data-skipall]').click(); true");
  return cdp;
}
const portFree = async () => { try { await fetch(`http://127.0.0.1:${PORT}/json`); return false; } catch { return true; } };
/** Fermeture normale (comme le bouton Fermer) ; vrai si l'application s'arrête d'elle-même. */
async function quit(cdp) {
  cdp.ev('window.close()').catch(() => {});
  for (let i = 0; i < 60; i++) { if (await portFree()) { cdp.close(); await sleep(700); return true; } await sleep(250); }
  return false;
}
const call = (cdp, name, ...a) => cdp.ev(`window.pm.call(${JSON.stringify(name)}${a.map((x) => `, ${JSON.stringify(x)}`).join('')})`);
const pieces = (cdp) => cdp.ev("(async () => { await window.pianomaster.refreshLibrary(); return window.pianomaster.pieces.map((p) => ({ id: p.id, source: p.source, path: p.path, missing: Boolean(p.missing) })); })()");
/** Ouvre un morceau en mode Attente et joue les premières notes attendues (clavier MIDI simulé). */
const play = async (cdp, id) => {
  await cdp.ev(`window.pianomaster.navigate('player', { pieceId: ${id}, mode: 'wait', hands: 'both' })`);
  if (!(await cdp.waitFor('!!window.pianomaster.page?.player?.song && !!window.pianomaster.page?.evaluator', 10000))) return -1;
  return cdp.ev(`(async () => { const c = window.pianomaster, pg = c.page, w = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0;
    for (; n < 4; n++) { const s = pg.evaluator.currentStep(); if (!s) break; while (pg.player.playing && s.time - pg.player.time > 0.35) await w(15);
      for (const p of s.pitches) c.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); await w(60); for (const p of s.pitches) c.devices.emit('noteoff', { pitch: p }); await w(40); }
    return pg.evaluator.stats.hits; })()`);
};

let cdp = null;
try {
  // 1. premier démarrage
  let t = Date.now();
  cdp = await open();
  const info = await call(cdp, 'app:info');
  R.check('Démarrage et interface chargée', true, `${((Date.now() - t) / 1000).toFixed(1)} s, version ${info.version}`);
  R.check('Données à l\'emplacement prévu', path.resolve(info.dataDir) === dataDir(), info.dataDir);
  R.check('Créateur affiché : Jessy Piacentini', (await cdp.ev("document.getElementById('brand-by').textContent")) === 'Créé par Jessy Piacentini');
  const profiles = await call(cdp, 'profiles:list');
  R.check('Aucun profil ni résultat préexistant', profiles.profiles.length === 1 && (await cdp.ev("window.pm.call('lessons:progress').then((r) => Object.keys(r || {}).length)")) === 0, profiles.profiles.map((p) => p.name).join());
  const routes = ['home', 'modules', 'lessons', 'solfege', 'doigtes', 'path', 'lexique', 'challenges', 'revision', 'exercises', 'scales', 'accords', 'missions', 'games', 'library', 'compose', 'levels', 'competences', 'stats', 'kb', 'devices', 'settings', 'help'];
  const empty = [];
  for (const r of routes) { await cdp.ev(`window.pianomaster.navigate('${r}')`); await sleep(180); if ((await cdp.ev("document.querySelector('#view').textContent.trim().length")) < 40 || (await cdp.ev("/\\bundefined\\b|\\[object/.test(document.querySelector('#view').textContent)"))) empty.push(r); }
  R.check(`Les ${routes.length} pages s'affichent`, !empty.length, empty.join(', '));
  // 2. catalogue complet et lecture
  await cdp.ev("window.pm.call('library:seedCatalog', null)");
  let list = await pieces(cdp);
  R.check('Catalogue ajouté à la bibliothèque, fichiers présents', list.length >= 60 && list.every((p) => fs.existsSync(p.path)), `${list.length} morceaux`);
  const valse = list.find((p) => p.source === 'catalogue:deb-valse-do');
  R.check('Lecture en mode Attente : notes simulées reconnues', (await play(cdp, valse.id)) > 0);
  R.check('Son : contexte audio disponible', await cdp.ev("typeof AudioContext === 'function' && new AudioContext().sampleRate > 0"));
  // Linux : sans séquenceur ALSA (WSL, conteneur), Web MIDI ne peut pas s'ouvrir ; ce n'est pas un résultat de l'application
  if (process.platform === 'linux' && !fs.existsSync('/dev/snd/seq')) console.log('NON VÉRIFIÉ Web MIDI : pas de séquenceur ALSA (/dev/snd/seq) sur ce système');
  else R.check('Web MIDI accessible', await cdp.ev("navigator.requestMIDIAccess().then(() => true, () => false)"));
  // 3. sauvegarde, modification, restauration
  await call(cdp, 'settings:patch', { 'interface.theme': 'papier' });
  const themeOf = async () => (await call(cdp, 'settings:get')).settings.interface.theme;
  const saved = await themeOf();
  const profile = profiles.profiles[0];
  await call(cdp, 'profiles:update', profile.id, { name: 'Avant' });
  await call(cdp, 'backup:create');
  const backup = (await call(cdp, 'backup:list')).filter((b) => b.check.ok)[0];
  R.check('Sauvegarde créée et vérifiée', Boolean(backup) && fs.existsSync(path.join(backup.path, 'pianomaster.db')), backup?.name);
  await call(cdp, 'profiles:update', profile.id, { name: 'Après' });
  await call(cdp, 'settings:patch', { 'interface.theme': 'ocean' });
  await call(cdp, 'backup:restore', backup.path);
  await sleep(2500);
  cdp.close();
  cdp = await attach();
  const restored = (await call(cdp, 'profiles:list')).profiles[0].name;
  R.check('Restauration : redémarrage automatique, profil et réglages retrouvés', restored === 'Avant' && (await themeOf()) === saved, `${restored}, ${await themeOf()}`);
  // 4. fermeture normale
  R.check('Fermeture normale', await quit(cdp));
  // 5. déplacement (portable) puis relance
  if (portable) {
    const moved = `${root} déplacé é`;
    // Windows peut garder le dossier occupé quelques secondes après la fermeture (antivirus, ordinateur chargé) : comme un
    // utilisateur, on recommence ; le nombre d'essais est affiché
    for (let n = 1; ; n++) {
      try { fs.renameSync(root, moved); R.check('Dossier déplacé après la fermeture', true, `${n} essai(s)`); break; } catch (e) { if (n >= 15) throw e; await sleep(1000); }
    }
    root = moved;
  }
  t = Date.now();
  cdp = await open();
  R.check(portable ? 'Dossier déplacé : application relancée' : 'Relance', path.resolve((await call(cdp, 'app:info')).dataDir) === dataDir(), `${((Date.now() - t) / 1000).toFixed(1)} s`);
  R.check('Données conservées', (await call(cdp, 'profiles:list')).profiles[0].name === 'Avant' && (await themeOf()) === saved);
  list = await pieces(cdp);
  R.check('Tous les morceaux retrouvés', list.length >= 60 && list.every((p) => !p.missing && fs.existsSync(p.path) && path.resolve(p.path).startsWith(dataDir())), `${list.length} morceaux`);
  R.check('Lecture après relance', (await play(cdp, valse.id)) > 0);
  R.check('Aucune erreur dans l\'interface', !cdp.consoleErrors.length, cdp.consoleErrors.slice(0, 3).join(' | '));
  R.check('Seconde fermeture normale', await quit(cdp));
} catch (e) {
  R.check('Essai mené à son terme', false, e.stack);
  try { child?.kill(); } catch { /* déjà fermé */ }
}
R.done();
