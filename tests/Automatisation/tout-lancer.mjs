// PianoMaster — lance tous les scénarios de l'application réelle (données temporaires, un port par scénario), avec un
// délai maximal par scénario (un scénario bloqué est arrêté et compté en échec), puis affiche le bilan.
// Les scénarios indépendants tournent en même temps ; ceux qui dépendent du plein écran ou de l'activité de la
// fenêtre passent ensuite, un par un.
// Usage : node tests/Automatisation/tout-lancer.mjs [délai-en-secondes=600] [simultanés=4]   (exécutable : PIANOMASTER_EXE)
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fenetre');
const limit = Number(process.argv[2] || 600) * 1000;
const together = Math.max(1, Number(process.argv[3] || 4));
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs') && f !== 'lib-cdp.mjs').sort();
const ALONE = /^(plein-ecran|second-ecran|memoire|menu-reduit|accessibilite\.)/; // menu-reduit : animation figée si la fenêtre est masquée
let total = 0;
let ok = 0;

async function run(f) {
  const out = await new Promise((resolve) => {
    let text = '';
    const child = spawn(process.execPath, [path.join(dir, f)], { env: process.env });
    child.stdout.on('data', (d) => { text += d; });
    child.stderr.on('data', (d) => { text += d; });
    const timer = setTimeout(() => {
      text += `\nÉCHEC délai dépassé (${limit / 1000} s)`;
      // arrêt du scénario et de l'application qu'il pilote (processus enfants)
      try { if (process.platform === 'win32') execFileSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' }); else child.kill('SIGKILL'); } catch { /* déjà arrêté */ }
    }, limit);
    child.on('close', () => { clearTimeout(timer); resolve(text); });
  });
  const summary = out.match(/(\d+) \/ (\d+) vérifications réussies/);
  const failures = out.split('\n').filter((l) => /^ÉCHEC/.test(l));
  if (summary) { ok += Number(summary[1]); total += Number(summary[2]); } else total += 1;
  console.log(`${summary && !failures.length ? 'OK   ' : 'ÉCHEC'} ${f.padEnd(28)} ${summary ? `${summary[1]} / ${summary[2]}` : `aucun bilan\n${out.slice(-600)}`}${failures.length ? `\n      ${failures.join('\n      ')}` : ''}`);
}

const queue = files.filter((f) => !ALONE.test(f));
await Promise.all(Array.from({ length: together }, async () => { while (queue.length) await run(queue.shift()); }));
for (const f of files.filter((x) => ALONE.test(x))) await run(f);
console.log(`\nBilan : ${ok} / ${total} vérifications réussies, ${files.length} scénarios.`);
process.exitCode = ok === total ? 0 : 1;
