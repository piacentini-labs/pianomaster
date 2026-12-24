'use strict';
// Fabrique les manuels : sources Markdown -> pages HTML consultables hors ligne -> PDF (moteur d'impression de Chromium, fourni par Electron).
// Usage (racine du dépôt) : <electron> Documentation/outils/construire-manuels.cjs
// Quelques documents seulement : SEULS=01-presentation,10-licences-et-credits <electron> Documentation/outils/construire-manuels.cjs
// Aucun accès au réseau, aucune dépendance supplémentaire. Les PDF sont balisés (accessibilité) et ont des signets.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SRC = path.join(ROOT, 'sources'), HTML = path.join(ROOT, 'html'), PDF = path.join(ROOT, 'pdf');
const pkg = JSON.parse(fs.readFileSync(path.resolve(ROOT, '..', 'src', 'package.json'), 'utf8'));
const VERSION = pkg.version;
// version en préparation : les fichiers cités n'existent pas encore au téléchargement, chaque document le signale
const PUBLIEE = '2.1.0';
const PREPARATOIRE = VERSION.includes('-') ? '<aside class="enc attention">⚠ Document préparatoire : la version ' + VERSION + ' n\'est pas publiée. La seule version à télécharger est la ' + PUBLIEE + ', avec ses propres manuels.</aside>' : '';
const DATES = {}, dateDe = (id) => DATES[id] || '24/12/2026';
const SEULS = (process.env.SEULS || '').split(',').filter(Boolean), voulu = (id) => !SEULS.length || SEULS.includes(id);
const DOCS = [
  ["01-presentation", "Présentation", "Presentation"],
  ["02-manuel-utilisateur", "Manuel de l'utilisateur", "Manuel-utilisateur"],
  ["03-fonctionnalites", "Fonctionnalités", "Fonctionnalites"],
  ["04-installation-windows", "Installation sous Windows", "Installation-Windows"],
  ["05-portable-windows", "Version portable Windows", "Portable-Windows"],
  ["06-installation-linux", "Installation sous Linux", "Installation-Linux"],
  ["07-portable-linux", "Version portable Linux", "Portable-Linux"],
  ["08-configuration", "Configuration", "Configuration"],
  ["09-depannage", "Dépannage", "Depannage"],
  ["10-licences-et-credits", "Licences et crédits", "Licences-et-credits"]
];
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function inline(t) {
  const codes = []; t = t.replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
  t = t.replace(/<(https?:\/\/[^>\s]+)>/g, '[$1]($1)');
  t = esc(t);
  t = t.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, a, u) => '<img src="' + u + '" alt="' + a + '">');
  // Fichiers situés à la racine du dépôt (../../../X.md) : pas de version HTML hors ligne, on renvoie vers leur page publique sur GitHub.
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, a, u) => {
    const racine = /^(?:\.\.\/){2}([^/#)]+\.md)(#.*)?$/.exec(u);
    if (racine) return '<a href="https://github.com/piacentini-labs/pianomaster/blob/main/' + racine[1] + (racine[2] || '') + '">' + a + '</a>';
    return '<a href="' + (/^https?:/.test(u) ? u : u.replace(/\.md(#|$)/, '.html$1')) + '">' + a + '</a>';
  });
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(>«])\*([^*\s][^*]*?)\*(?=[\s).,;:<»]|$)/g, '$1<em>$2</em>');
  return t.replace(/\u0000(\d+)\u0000/g, (_, i) => '<code>' + esc(codes[+i]) + '</code>');
}
function convert(md) {
  const L = md.replace(/\r\n?/g, '\n').split('\n'), out = [], heads = []; let i = 0, title = '', meta = '';
  const used = new Set(); const uid = s => { let b = slug(s) || 'section', k = b, n = 2; while (used.has(k)) k = b + '-' + n++; used.add(k); return k; };
  while (i < L.length) {
    const l = L[i];
    if (/^```/.test(l)) { const lang = l.slice(3).trim(); const buf = []; i++; while (i < L.length && !/^```/.test(L[i])) buf.push(L[i++]); i++; out.push('<pre><code' + (lang ? ' class="lang-' + lang + '"' : '') + '>' + esc(buf.join('\n')) + '</code></pre>'); continue; }
    let m = /^(#{1,4})\s+(.*)$/.exec(l);
    if (m) { const n = m[1].length, txt = m[2].trim(); if (n === 1) { title = txt; } else { const id = uid(txt.replace(/\*|`/g, '')); heads.push({ n, id, text: txt.replace(/\*|`/g, '') }); out.push('<h' + n + ' id="' + id + '">' + inline(txt) + '</h' + n + '>'); } i++; continue; }
    if (/^\*[^*].*\*$/.test(l.trim()) && !meta) { meta = l.trim().slice(1, -1); i++; continue; }
    if (/^\|/.test(l) && /^\|[\s:|-]+\|?$/.test(L[i + 1] || '')) {
      const cells = r => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
      const head = cells(l); i += 2; const rows = []; while (i < L.length && /^\|/.test(L[i])) rows.push(cells(L[i++]));
      out.push('<div class="tablewrap"><table><thead><tr>' + head.map(c => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>'); continue;
    }
    if (/^>/.test(l)) { const buf = []; while (i < L.length && /^>/.test(L[i])) buf.push(L[i++].replace(/^>\s?/, '')); const t = buf.join(' ').trim(); const kind = /^ℹ/.test(t) ? 'info' : /^⚠/.test(t) ? 'attention' : /^❗/.test(t) ? 'erreur' : /^💡/.test(t) ? 'astuce' : 'note'; out.push('<aside class="enc ' + kind + '">' + inline(t) + '</aside>'); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) {
      const ord = /^\s*\d+\./.test(l), buf = []; while (i < L.length && /^\s*([-*]|\d+\.)\s+/.test(L[i])) buf.push(L[i++].replace(/^\s*([-*]|\d+\.)\s+/, ''));
      out.push((ord ? '<ol>' : '<ul>') + buf.map(b => '<li>' + inline(b.replace(/^\[( |x)\]\s*/, (_, c) => (c === 'x' ? '☑ ' : '☐ '))) + '</li>').join('') + (ord ? '</ol>' : '</ul>')); continue;
    }
    const im = /^!\[([^\]]*)\]\(([^)]+)\)\s*$/.exec(l.trim());
    if (im) { out.push('<figure><img src="' + im[2] + '" alt="' + esc(im[1]) + '"><figcaption>' + esc(im[1]) + '</figcaption></figure>'); i++; continue; }
    if (!l.trim()) { i++; continue; }
    const buf = [l]; i++; while (i < L.length && L[i].trim() && !/^(#|>|\||```|\s*([-*]|\d+\.)\s|!\[)/.test(L[i])) buf.push(L[i++]);
    out.push('<p>' + inline(buf.join(' ')) + '</p>');
  }
  return { title, meta, heads, body: out.join('\n') };
}
const CSS = `:root{--ac:#1f5fbf;--vert:#17A398;--nuit:#14264d;--fond:#f7f9fc}
*{box-sizing:border-box}body{font:11pt/1.55 "Segoe UI",system-ui,sans-serif;color:#1d1b2e;background:#fff;margin:0}
.page{max-width:900px;margin:0 auto;padding:24px 28px}header.couv{border-bottom:3px solid var(--ac);padding-bottom:14px;margin-bottom:18px}
header.couv img{height:46px}header.couv h1{font-size:25pt;color:var(--nuit);margin:10px 0 4px}header.couv p{margin:0;color:#555}
nav.sommaire{background:var(--fond);border:1px solid #e3e0f2;border-radius:8px;padding:10px 18px;margin:0 0 22px}nav.sommaire h2{font-size:13pt;margin:4px 0 6px;color:var(--ac)}nav.sommaire ol,nav.sommaire ul{margin:2px 0;padding-left:20px}nav.sommaire ul{padding-left:18px;font-size:10pt;color:#444}
nav.topnav{font-size:10pt;margin-bottom:10px}nav.topnav a{margin-right:10px}
h2{font-size:17pt;color:var(--nuit);border-bottom:1px solid #e3e0f2;padding-bottom:3px;margin:26px 0 10px;break-after:avoid}h3{font-size:13pt;color:var(--ac);margin:18px 0 6px;break-after:avoid}h4{font-size:11.5pt;margin:12px 0 4px;break-after:avoid}
a{color:var(--ac)}code{font:10pt Consolas,monospace;background:#f1effb;padding:1px 4px;border-radius:3px}pre{background:#1d1b2e;color:#f3f1ff;padding:10px 14px;border-radius:6px;overflow:auto;break-inside:avoid}pre code{background:none;color:inherit;padding:0}
.tablewrap{overflow:auto;margin:10px 0}table{border-collapse:collapse;width:100%;font-size:10pt}th{background:var(--nuit);color:#fff;text-align:left}th,td{border:1px solid #d9d5ee;padding:5px 8px;vertical-align:top}tr{break-inside:avoid}tbody tr:nth-child(even){background:#faf9fe}
figure{margin:14px 0;text-align:center;break-inside:avoid}figure img{max-width:100%;border:1px solid #d9d5ee;border-radius:6px}figcaption{font-size:9.5pt;color:#555;margin-top:4px}
aside.enc{border-left:5px solid var(--ac);background:#f4f2ff;padding:8px 12px;margin:12px 0;border-radius:0 6px 6px 0;break-inside:avoid}aside.attention{border-color:#d98a00;background:#fff6e3}aside.erreur{border-color:#c0392b;background:#fdecea}aside.astuce{border-color:var(--vert);background:#e8f7f5}
ul,ol{padding-left:24px}li{margin:2px 0}footer.pied{margin-top:30px;border-top:1px solid #ddd;padding-top:8px;font-size:9pt;color:#666}
@media print{.page{max-width:none;padding:0}nav.topnav{display:none}h2{break-before:auto}}@page{size:A4;margin:16mm 14mm 18mm}`;
function page(d, idx, docs) {
  const top = '<nav class="topnav"><a href="index.html">Tous les documents</a>' + docs.map(x => '<a href="' + x[0] + '.html">' + esc(x[1]) + '</a>').join('') + '</nav>';
  const toc = d.heads.filter(h => h.n <= 3);
  const sommaire = '<nav class="sommaire"><h2>Sommaire</h2><ul>' + toc.map(h => '<li style="margin-left:' + (h.n - 2) * 16 + 'px"><a href="#' + h.id + '">' + esc(h.text) + '</a></li>').join('') + '</ul></nav>';
  return '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>' + esc(d.title) + ' — PianoMaster ' + VERSION + '</title><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="style.css"></head><body><div class="page">' + top +
    '<header class="couv"><img src="images/pianomaster.png" alt="PianoMaster"><h1>' + esc(d.title) + '</h1><p><strong>PianoMaster ' + VERSION + '</strong> · mis à jour le ' + dateDe(idx) + ' · Piacentini Labs · licence GPL-3.0-only</p></header>' + PREPARATOIRE + sommaire + d.body +
    '<footer class="pied">PianoMaster ' + VERSION + ' · document mis à jour le ' + dateDe(idx) + '. A Piacentini Labs product. Les captures d’écran utilisent des données d’essai.</footer></div></body></html>';
}
async function main() {
  const { app, BrowserWindow } = require('electron'); app.on('window-all-closed', () => {}); await app.whenReady();
  for (const d of [HTML, PDF]) fs.mkdirSync(d, { recursive: true });
  fs.mkdirSync(path.join(HTML, 'images'), { recursive: true });
  for (const f of fs.readdirSync(path.join(SRC, 'images'))) fs.copyFileSync(path.join(SRC, 'images', f), path.join(HTML, 'images', f));
  fs.writeFileSync(path.join(HTML, 'style.css'), CSS);
  const conv = {};
  for (const [id, , ] of DOCS) { conv[id] = convert(fs.readFileSync(path.join(SRC, id + '.md'), 'utf8')); }
  const list = DOCS.map(([id, titre]) => [id, titre]);
  for (const [id] of DOCS) if (voulu(id)) fs.writeFileSync(path.join(HTML, id + '.html'), page(conv[id], id, list));
  const idx = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Documentation de PianoMaster ' + VERSION + '</title><link rel="stylesheet" href="style.css"></head><body><div class="page"><header class="couv"><img src="images/pianomaster.png" alt="PianoMaster"><h1>Documentation de PianoMaster</h1><p><strong>Version ' + VERSION + '</strong> · mis à jour le ' + dateDe('index') + '</p></header><p>Ces documents sont consultables hors ligne : ouvrez simplement ce fichier dans votre navigateur. Les versions PDF sont dans le dossier « pdf ».</p><ol>' +
    DOCS.map(([id, t]) => '<li><a href="' + id + '.html">' + esc(t) + '</a></li>').join('') + '</ol></div></body></html>';
  fs.writeFileSync(path.join(HTML, 'index.html'), idx);
  const fmt = (n) => n; const res = [];
  for (const [id, titre, court] of DOCS) {
    if (!voulu(id)) continue;
    const w = new BrowserWindow({ show: false, width: 1000, height: 1300, webPreferences: { offscreen: false } });
    await w.loadFile(path.join(HTML, id + '.html')); await new Promise(r => setTimeout(r, 600));
    // PDF : un lien relatif deviendrait file:///<dossier de construction>/… (chemin personnel, lien mort) → page publique
    await w.webContents.executeJavaScript(`for (const a of document.querySelectorAll('a[href]')) { const h = a.getAttribute('href'); if (!/^(#|https?:)/.test(h)) a.setAttribute('href', 'https://github.com/piacentini-labs/pianomaster/blob/main/Documentation/sources/' + h.replace(/\\.html/, '.md')); }`);
    const footer = '<div style="font:8px Segoe UI,Arial;width:100%;text-align:center;color:#666">PianoMaster ' + VERSION + ' · ' + esc(titre) + ' · page <span class="pageNumber"></span> / <span class="totalPages"></span></div>';
    const data = await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: footer, margins: { top: 0.6, bottom: 0.7, left: 0.55, right: 0.55 }, generateTaggedPDF: true, generateDocumentOutline: true });
    const name = 'PianoMaster-' + VERSION + '-' + court + '.pdf'; fs.writeFileSync(path.join(PDF, name), data); res.push(name + ' ' + Math.round(data.length / 1024) + ' Ko'); w.destroy();
  }
  console.log(res.join('\n')); app.quit();
}
main().catch(e => { console.error(e); process.exit(1); });
