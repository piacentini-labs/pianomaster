// PianoMaster — protection des données personnelles, vérifiée sur le programme CONSTRUIT d'une version « -dev ».
// Lancé par construire-multiplateforme.mjs à chaque construction de développement ; un échec annule la construction.
// Usage : node tests/Distribution/protection-donnees.mjs <PianoMaster.exe de la version à installer>
// Tout se passe dans un faux %APPDATA% temporaire. Le vrai dossier personnel n'est jamais ouvert : seuls les noms,
// tailles et dates de ses fichiers sont relevés, avant et après, pour prouver qu'il n'a pas changé.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { reporter, sleep } from '../Automatisation/fenetre/lib-cdp.mjs';

const exe = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(exe)) { console.error('Indiquez l\'exécutable à contrôler.'); process.exit(2); }
const R = reporter('Protection des données personnelles');
const fake = fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-protection-'));
const real = process.env.APPDATA ? path.join(process.env.APPDATA, 'PianoMaster') : null;
const list = (dir) => (dir && fs.existsSync(dir) ? fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => { const f = path.join(e.parentPath, e.name); const s = fs.statSync(f); return `${f}|${s.size}|${s.mtimeMs}`; }).sort().join('\n') : '');
const before = list(real);

/** Lance le programme avec le faux %APPDATA% ; rend le code de sortie, ou null s'il a fallu l'arrêter. */
async function start(home, done) {
  const env = { ...process.env, PIANOMASTER_TEST_APPDATA: fake, PIANOMASTER_MAXIMIZE: '0' };
  delete env.PIANOMASTER_HOME;
  if (home) env.PIANOMASTER_HOME = home;
  const child = spawn(exe, [], { env, stdio: 'ignore', cwd: path.dirname(exe) });
  let code;
  const closed = new Promise((r) => child.on('exit', (c) => { code = c; r(); }));
  for (let i = 0; i < 80 && code === undefined && !done?.(); i++) await sleep(250);
  if (code !== undefined) return code;
  child.kill();
  await Promise.race([closed, sleep(5000)]);
  return null;
}

try {
  const personal = path.join(fake, 'PianoMaster');
  const dev = path.join(fake, 'PianoMaster-dev', 'pianomaster.db');
  await start(null, () => fs.existsSync(dev));
  R.check('Démarrage normal : dossier PianoMaster-dev employé', fs.existsSync(dev));
  R.check('Démarrage normal : dossier personnel ni créé ni ouvert', !fs.existsSync(personal));
  fs.mkdirSync(personal);
  fs.writeFileSync(path.join(personal, 'temoin.txt'), 'intact');
  const code = await start(personal);
  R.check('Dossier personnel imposé : démarrage refusé', code === 3, `code ${code}`);
  R.check('Dossier personnel imposé : rien d\'écrit', fs.readdirSync(personal).join() === 'temoin.txt' && fs.readFileSync(path.join(personal, 'temoin.txt'), 'utf8') === 'intact');
  R.check('Vrai dossier personnel de ce compte : aucun fichier changé pendant l\'essai', list(real) === before);
} catch (e) {
  R.check('Exécution du contrôle', false, e.message);
} finally {
  await sleep(1000);
  try { fs.rmSync(fake, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* laissé dans le dossier temporaire */ }
  R.done();
}
