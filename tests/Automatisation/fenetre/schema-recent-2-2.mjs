// PianoMaster 2.2 — Base créée par une version plus récente, dans l'application réelle (dossier d'essai neuf) :
// démarrage refusé (journal), fichier de base identique octet pour octet, aucune copie « avant-migration » ni mise de
// côté « endommagee ». Le message d'erreur reste affiché (fenêtre système) : le scénario arrête l'application ensuite.
// Lancement : node tests/Automatisation/fenetre/schema-recent-2-2.mjs
import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { findExe, reporter, sleep, removeTempData } from './lib-cdp.mjs';
import { MIGRATIONS } from '../../../src/Database/SQLite/database.js';

process.removeAllListeners('warning');
const R = reporter('Base d\'une version plus récente');
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-essai-'));
const dbFile = path.join(dataDir, 'pianomaster.db');
const future = MIGRATIONS.length + 1;
const setup = new DatabaseSync(dbFile);
setup.exec(`CREATE TABLE marqueur (x INTEGER); INSERT INTO marqueur VALUES (42); PRAGMA user_version = ${future};`);
setup.close();
const sha = () => crypto.createHash('sha256').update(fs.readFileSync(dbFile)).digest('hex');
const before = sha();

const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('PIANOMASTER_')));
const child = spawn(findExe(), [], { env: { ...env, PIANOMASTER_HOME: dataDir, PIANOMASTER_MAXIMIZE: '0' }, stdio: 'ignore' });
let exitCode = null;
child.on('exit', (code) => { exitCode = code; });
try {
  const logs = path.join(dataDir, 'Journaux');
  const readLogs = () => (fs.existsSync(logs) ? fs.readdirSync(logs).map((f) => fs.readFileSync(path.join(logs, f), 'utf8')).join('\n') : '');
  const end = Date.now() + 30000;
  while (Date.now() < end && !/version plus récente/.test(readLogs()) && exitCode === null) await sleep(300);
  await sleep(1000);
  R.check('Démarrage refusé : « version plus récente » consigné au journal', /version plus récente, démarrage refusé/.test(readLogs()), readLogs().split('\n').find((l) => /récente/.test(l)) || '');
  R.check('Aucune fenêtre de l\'application ouverte (processus arrêté sur le message ou terminé)', exitCode === null || exitCode === 4, `code ${exitCode}`);
  const created = fs.readdirSync(dataDir).filter((f) => /avant-migration|endommagee/.test(f));
  R.check('Aucune copie « avant-migration » ni mise de côté « endommagee »', created.length === 0, created);
  if (exitCode === null) {
    try { execFileSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' }); } catch { child.kill(); }
    await sleep(1500);
  }
  R.check('Fichier de base identique octet pour octet', sha() === before);
  const check = new DatabaseSync(dbFile);
  R.check('Version et donnée intactes', check.prepare('PRAGMA user_version').get().user_version === future && check.prepare('SELECT x FROM marqueur').get().x === 42);
  check.close();
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  if (exitCode === null) { try { child.kill(); } catch { /* déjà arrêté */ } }
  await sleep(500);
  removeTempData(dataDir);
  R.done();
}
