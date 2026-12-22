// Aperçu de PianoMaster dans un navigateur : vrai processus principal (faux module electron), interface servie en HTTP.
// Usage (depuis scripts/Apercu) : node serveur.mjs <racine du dépôt> [port]
// Données : dossier temporaire neuf à chaque lancement (ou PIANOMASTER_HOME s'il désigne un dossier temporaire) ;
// jamais les données personnelles. Ouvrir ensuite l'adresse affichée dans Chrome ou Edge.
import { register } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

const repo = path.resolve(process.argv[2] || '.');
const port = Number(process.argv[3] || 8765);
const tmps = [os.tmpdir(), fs.realpathSync(os.tmpdir())].map((t) => path.resolve(t) + path.sep);
const home = process.env.PIANOMASTER_HOME ? path.resolve(process.env.PIANOMASTER_HOME) : fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-apercu-'));
if (!tmps.some((t) => (home + path.sep).startsWith(t))) {
  console.error('PIANOMASTER_HOME doit désigner un dossier temporaire (jamais des données personnelles).');
  process.exit(2);
}
process.env.PIANOMASTER_HOME = home;
process.env.PIANOMASTER_PREVIEW_DIR = home;
register('./electron-hooks.mjs', import.meta.url);
const electron = await import('./electron-factice.mjs');
electron.bus.on('exit', (code) => { console.error('[aperçu] app.exit', code); });
await import(pathToFileURL(path.join(repo, 'src/Core/Application/main.js')).href);
for (let i = 0; i < 200 && !electron.handlers.has('settings:get'); i++) await new Promise((r) => setTimeout(r, 50));
if (!electron.handlers.has('settings:get')) { console.error('[aperçu] gestionnaires IPC absents'); process.exit(3); }

const toWire = (value) => JSON.stringify(value, (key, v) => {
  if (v instanceof Uint8Array) return { __bytes: Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64') };
  if (v && v.type === 'Buffer' && Array.isArray(v.data)) return { __bytes: Buffer.from(v.data).toString('base64') };
  return v;
});
const fromWire = (text) => JSON.parse(text, (key, v) => (v && typeof v === 'object' && typeof v.__bytes === 'string' ? Buffer.from(v.__bytes, 'base64') : v));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.cjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.mid': 'audio/midi', '.ico': 'image/x-icon', '.txt': 'text/plain' };
const root = path.join(repo, 'src');
const clients = new Set();
electron.bus.on('send', (channel, payload) => { const msg = `data: ${toWire({ channel, payload })}\n\n`; for (const c of clients) c.write(msg); });
const sender = () => ({ sender: electron.BrowserWindow.all[0]?.webContents });
const body = (req) => new Promise((resolve) => { const chunks = []; req.on('data', (c) => chunks.push(c)); req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8'))); });

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/ipc') {
      const { channel, args = [] } = fromWire(await body(req));
      const fn = electron.handlers.get(channel);
      const result = fn ? await fn(sender(), ...args) : { ok: false, error: `Canal inconnu : ${channel}` };
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(toWire(result));
    }
    if (req.method === 'POST' && url.pathname === '/send') {
      const { channel, payload } = fromWire(await body(req));
      electron.listeners.get(channel)?.(sender(), payload);
      res.writeHead(204);
      return res.end();
    }
    if (url.pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(': ok\n\n');
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return undefined;
    }
    if (url.pathname === '/__apercu/pm-stub.js') {
      res.writeHead(200, { 'content-type': 'text/javascript' });
      return fs.createReadStream(new URL('./pm-stub.js', import.meta.url)).pipe(res);
    }
    const file = path.resolve(root, `.${decodeURIComponent(url.pathname)}`);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    // pont window.pm injecté avant les scripts de l'interface (même origine : autorisé par la CSP)
    if (path.basename(file) === 'index.html') return res.end(fs.readFileSync(file, 'utf8').replace('<head>', '<head>\n  <script src="/__apercu/pm-stub.js"></script>'));
    return fs.createReadStream(file).pipe(res);
  } catch (error) {
    res.writeHead(500, { 'content-type': 'text/plain' });
    return res.end(String(error?.stack || error));
  }
}).listen(port, '127.0.0.1', () => console.log(`[aperçu] prêt : http://127.0.0.1:${port}/UI/MainWindow/index.html (données : ${home})`));
