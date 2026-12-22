// PianoMaster 2.2 — Correctifs de sécurité vérifiés dans l'application réelle (données isolées) :
// une ressource programme n'est jamais lancée (fichier témoin absent), app:openPath refuse un dossier quelconque,
// un titre contenant du HTML s'affiche comme du texte, les objets invalides envoyés par l'interface sont refusés,
// un enregistrement nommé « CON » produit un fichier que Windows sait ouvrir.
// Aucun dossier n'est ouvert à l'écran : seuls les refus sont testés.
// Lancement : node tests/Automatisation/fenetre/securite-2-2.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

/** PDF d'une page, sans dépendance : la page entière est un lien vers `link`. */
function minimalPdf(link) {
  const stream = 'BT /F1 18 Tf 40 100 Td (Partition) Tj ET';
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> /Annots [6 0 R] >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Type /Annot /Subtype /Link /Rect [0 0 300 200] /Border [0 0 0] /A << /S /URI /URI (${link}) >> >>`];
  let body = '%PDF-1.4\n';
  const offsets = objs.map((o, i) => { const at = body.length; body += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = body.length;
  body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  return `${body}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}

/** Évaluation dans une autre fenêtre (cible CDP) que la fenêtre principale. */
async function evaluator(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (m) => { const msg = JSON.parse(m.data); if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); } });
  const ev = (expression) => new Promise((res) => {
    const i = ++id;
    pending.set(i, (msg) => res(msg.result?.result?.value));
    ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
  });
  ev.close = () => ws.close();
  /** Clic réel (événements souris du protocole de débogage) au point x, y de cette fenêtre. */
  ev.click = async (x, y) => {
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
      await new Promise((res) => {
        const i = ++id;
        pending.set(i, res);
        ws.send(JSON.stringify({ id: i, method: 'Input.dispatchMouseEvent', params: { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 } }));
      });
    }
  };
  return ev;
}

const R = reporter('Correctifs 2.2 (sécurité, Windows)');
const cdp = await launch({ port: 9497 });
try {
  // « pièges » : s'ils étaient lancés, ils écriraient un fichier témoin dans le dossier d'essai
  const marker = (ext) => path.join(cdp.dataDir, `lance-${ext}.txt`);
  const traps = {
    bat: [path.join(cdp.dataDir, 'piege.bat'), `@echo off\r\necho lance> "${marker('bat')}"\r\n`],
    py: [path.join(cdp.dataDir, 'piege.py'), `open(r"${marker('py')}", "w").write("lance")\n`],
  };
  for (const [file, body] of Object.values(traps)) fs.writeFileSync(file, body);

  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  const r = await cdp.ev(`(async () => {
    const c = window.pm.call; const out = {};
    const piece = (await c('library:list'))[0];
    out.piece = piece.id;
    const ids = await c('resources:addPaths', piece.id, ${JSON.stringify(Object.values(traps).map(([f]) => f))});
    out.added = ids.length;
    out.open = [];
    for (const id of ids) { try { await c('resources:open', id); out.open.push('ouvert'); } catch (e) { out.open.push(e.message); } }
    out.paths = [];
    for (const p of ['C:\\\\Windows\\\\System32', ${JSON.stringify(path.dirname(cdp.dataDir))}, 'Journaux\\\\..\\\\..']) {
      try { await c('app:openPath', p); out.paths.push('ouvert'); } catch (e) { out.paths.push(e.message); }
    }
    try { await c('activity:add', {}); out.activity = 'accepté'; } catch (e) { out.activity = e.message; }
    const comp = await c('compositions:save', { title: 'Tempo texte', bpm: 'vite', timeSignature: ['trois', 4], notes: [] });
    const saved = (await c('compositions:list')).find((x) => x.id === comp);
    out.bpm = saved?.bpm;
    await c('settings:patch', { 'audio.volume': 0.37 });
    await c('settings:patch', { audio: 5 });
    out.audioKept = (await c('settings:get')).settings.audio.volume === 0.37;
    // enregistrement d'un morceau nommé « CON » (nom réservé par Windows) : canaux réels, sans périphérique audio
    const rec = await c('rec:open', { kind: 'wav', name: 'CON', sampleRate: 44100, channels: 1 });
    await c('rec:write', rec.id, new Uint8Array(4410));
    out.rec = (await c('rec:close', rec.id, null)).file;
    await c('library:update', piece.id, { title: '<b>piege-xss</b><img src=x onerror="window.__xss=1">' });
    await window.pianomaster.refreshLibrary();
    return out;
  })()`);
  await sleep(2500); // laisse le temps à un programme lancé par erreur d'écrire son témoin
  R.check('Ressources « piège » (.bat, .py) ajoutées à un morceau', r.added === 2, r);
  R.check('Ouverture d\'un .bat et d\'un .py : refusée avec le message prévu', r.open.length === 2 && r.open.every((m) => /programme : PianoMaster ne le lance pas/.test(m)), r.open);
  R.check('Aucun programme lancé (fichiers témoins absents)', !fs.existsSync(marker('bat')) && !fs.existsSync(marker('py')));
  R.check('app:openPath : dossier système, dossier parent des données et chemin relatif refusés', r.paths.every((m) => /ne peut pas être ouvert/.test(m)), r.paths);
  R.check('activity:add sans compétence : refusé', /Résultat d'activité invalide/.test(r.activity), r.activity);
  R.check('compositions:save : tempo texte ramené à 90', r.bpm === 90, r.bpm);
  R.check('settings:patch { audio: 5 } : réglages audio conservés', r.audioKept === true);
  const recOk = r.rec && path.basename(r.rec) === '_CON.wav' && fs.existsSync(r.rec) && fs.statSync(r.rec).size === 44 + 4410;
  let readable = process.platform !== 'win32';
  if (!readable) {
    try { execFileSync('powershell.exe', ['-NoProfile', '-Command', 'Get-Item -LiteralPath $env:F -ErrorAction Stop | Out-Null'], { env: { ...process.env, F: r.rec }, stdio: 'pipe' }); readable = true; } catch { readable = false; }
  }
  R.check('Enregistrement d\'un morceau « CON » : fichier « _CON.wav » complet, lisible par les autres programmes Windows', recOk && readable, { file: r.rec, readable });

  await cdp.ev("window.pianomaster.navigate('library')");
  await sleep(800);
  const x = await cdp.ev(`({
    text: document.getElementById('view').innerText.includes('<b>piege-xss</b>'),
    bold: [...document.querySelectorAll('#view b')].some((b) => b.textContent === 'piege-xss'),
    img: !!document.querySelector('#view img[src="x"]'),
    xss: window.__xss === 1,
  })`);
  R.check('Titre contenant du HTML : affiché comme du texte, aucune balise interprétée', x.text && !x.bold && !x.img && !x.xss, x);

  // fenêtre PDF d'une ressource : une navigation lancée par la page (comme un lien du PDF) ne la remplace pas par une
  // page quelconque, et rien d'autre que les fenêtres de l'application n'obtient MIDI SysEx ni le micro
  // (permissions.query seulement : le micro n'est jamais ouvert)
  const query = `(async () => { const r = {}; for (const [n, d] of [['micro', { name: 'microphone' }], ['sysex', { name: 'midi', sysex: true }]]) { try { r[n] = (await navigator.permissions.query(d)).state; } catch (e) { r[n] = 'erreur'; } } r.url = location.href; return r; })()`;
  // le lien du PDF vise un serveur web local (http : jamais ouvert dans le navigateur de l'utilisateur)
  let served = 0;
  const server = http.createServer((req, res) => { served++; res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!doctype html><title>piege</title><p>page web</p>'); });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const pdf = path.join(cdp.dataDir, 'partition.pdf');
  fs.writeFileSync(pdf, minimalPdf(`http://127.0.0.1:${server.address().port}/piege.html`), 'latin1');
  const trap = path.join(cdp.dataDir, 'piege.html');
  fs.writeFileSync(trap, '<!doctype html><title>piege</title><p>page quelconque</p>');
  const mainPerm = await cdp.ev(query);
  await cdp.ev(`(async () => { const c = window.pm.call; const [id] = await c('resources:addPaths', ${r.piece}, [${JSON.stringify(pdf)}]); return c('resources:open', id); })()`);
  await sleep(2500);
  const pdfTarget = (await (await fetch('http://127.0.0.1:9497/json')).json()).find((t) => t.type === 'page' && /partition\.pdf$/.test(t.url));
  R.check('Ressource PDF ouverte dans sa fenêtre', Boolean(pdfTarget));
  if (pdfTarget) {
    const pdfEv = await evaluator(pdfTarget.webSocketDebuggerUrl);
    const size = await pdfEv('({ w: innerWidth, h: innerHeight })');
    await pdfEv.click(Math.round(size.w / 2), Math.round(size.h / 3)); // la page entière est le lien
    await sleep(2500);
    const afterClick = await pdfEv(query);
    R.check('Fenêtre PDF : un clic réel sur un lien web du PDF ne charge pas la page dans PianoMaster', served === 0 && /partition\.pdf$/.test(afterClick?.url || ''), { served, url: afterClick?.url });
    await pdfEv(`location.href = ${JSON.stringify(pathToFileURL(trap).href)}; true`);
    await sleep(2000);
    const p = await pdfEv(query);
    pdfEv.close();
    R.check('Fenêtre PDF : une navigation lancée par la page est bloquée', /partition\.pdf$/.test(p?.url || ''), p?.url);
    R.check('Fenêtre PDF : ni micro ni MIDI SysEx accordés', p?.micro !== 'granted' && p?.sysex !== 'granted', p);
  }
  server.close();
  R.check('Fenêtre principale : micro et MIDI SysEx toujours accordés', mainPerm.micro === 'granted' && mainPerm.sysex === 'granted', mainPerm);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
