// Outils de test de l'application réelle (Electron) : lancement avec des données isolées, pilotage par le protocole
// de débogage Chromium (CDP). Les données réelles (%APPDATA%\PianoMaster) ne sont jamais utilisées.
// Exécutable : variable PIANOMASTER_EXE (Electron dont resources\app pointe vers src), sinon la dernière
// version construite dans distributions.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findExe() {
  if (process.env.PIANOMASTER_EXE && fs.existsSync(process.env.PIANOMASTER_EXE)) return process.env.PIANOMASTER_EXE;
  const build = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..', '..', '..', 'distributions');
  for (const v of (fs.existsSync(build) ? fs.readdirSync(build) : []).sort().reverse()) {
    const exe = path.join(build, v, 'decompresse', 'windows', `PianoMaster-${v}-portable`, 'PianoMaster.exe');
    if (fs.existsSync(exe)) return exe;
  }
  throw new Error('Exécutable introuvable : indiquez PIANOMASTER_EXE.');
}

/** Lance PianoMaster avec un dossier de données temporaire neuf et retourne une session CDP. */
export async function launch({ port = 9461, home = null, env = {}, keepWelcome = false, lang = null } = {}) {
  const dataDir = home || fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-essai-'));
  const chosen = path.resolve(env.PIANOMASTER_HOME || dataDir).toLowerCase();
  if (process.env.APPDATA && chosen === path.join(process.env.APPDATA, 'PianoMaster').toLowerCase()) throw new Error('Refus : un essai ne peut pas employer le dossier de données personnel.');
  // langue choisie par le réglage, comme un utilisateur : PIANOMASTER_LANG n'est lu que depuis les sources, jamais par une distribution
  if (lang) fs.writeFileSync(path.join(dataDir, 'settings.json'), JSON.stringify({ activeProfileId: 1, profiles: { 1: { general: { language: lang } } } }));
  const child = spawn(findExe(), [], {
    env: { ...process.env, PIANOMASTER_HOME: dataDir, PIANOMASTER_CDP_PORT: String(port), PIANOMASTER_ALLOW_REMOTE_DEBUG: '1', PIANOMASTER_MAXIMIZE: '0', ...env },
    stdio: 'ignore',
  });
  const exited = new Promise((r) => child.on('exit', (code) => r(code)));
  const cdp = await connect(port);
  cdp.child = child;
  cdp.exited = exited;
  cdp.dataDir = dataDir;
  await cdp.waitFor('!!(window.pianomaster && window.pianomaster.route)', 30000);
  // premier lancement : l'accueil progressif s'ouvre ; les scénarios le passent (sauf keepWelcome)
  if (!keepWelcome) {
    await cdp.waitFor("!!document.querySelector('[data-skipall]')", 3000);
    await cdp.ev("document.querySelector('[data-skipall]')?.click(); true");
    await cdp.waitFor("!document.querySelector('.modal-back')", 3000);
  }
  return cdp;
}

/** Session CDP sur la fenêtre principale (par défaut) ou sur la fenêtre « affichage élève » (which = 'student'). */
export async function connect(port, timeout = 30000, which = 'main') {
  const end = Date.now() + timeout;
  let page = null;
  while (Date.now() < end) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      page = list.find((t) => t.type === 'page' && t.url.startsWith('file:') && (which === 'student') === t.url.includes('view=student'));
      if (page) break;
    } catch { /* pas encore prêt */ }
    await sleep(300);
  }
  if (!page) throw new Error('Page PianoMaster introuvable (CDP).');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  let id = 0;
  const pending = new Map();
  const consoleErrors = [];
  ws.addEventListener('message', (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') consoleErrors.push(msg.params.exceptionDetails?.exception?.description || msg.params.exceptionDetails?.text);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
  });
  const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  await send('Runtime.enable');
  const cdp = {
    send,
    consoleErrors,
    close: () => ws.close(),
    async ev(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
      return r.result?.result?.value;
    },
    async waitFor(expr, timeout2 = 8000) {
      const end2 = Date.now() + timeout2;
      while (Date.now() < end2) {
        try { if (await cdp.ev(expr)) return true; } catch { /* page en transition */ }
        await sleep(120);
      }
      return false;
    },
    async rect(sel) {
      return cdp.ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); if(!e) return null; const r=e.getBoundingClientRect(); const cs=getComputedStyle(e); return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,visible:cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0}})()`);
    },
    async click(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1 });
    },
    async clickSel(sel) {
      let r = await cdp.rect(sel);
      if (!r || !r.visible) throw new Error(`Élément absent ou invisible : ${sel}`);
      // un clic réel hors de la fenêtre ne touche rien : on fait d'abord défiler l'élément, comme le ferait l'utilisateur
      // (constaté le 30/10/2026 : le bouton du défi de l'accueil était passé 2 px sous le bas de la fenêtre d'essai)
      if (await cdp.ev(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); const r=e.getBoundingClientRect(); if(r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth) return false; e.scrollIntoView({block:'center',inline:'center'}); return true;})()`)) {
        await sleep(150);
        r = await cdp.rect(sel);
      }
      await cdp.click(r.x, r.y);
      return r;
    },
    /** Touche réelle (passe par le processus principal, donc par before-input-event). */
    async key(code, key, vk) {
      await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
      await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    },
    async shot(file) {
      const r = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
      return file;
    },
    winState: () => cdp.ev("window.pm.call('win:state')"),
  };
  return cdp;
}

/** Supprime le dossier de données temporaire créé par launch() (uniquement celui-là : nom et emplacement vérifiés). */
export function removeTempData(dataDir) {
  const tmp = path.resolve(os.tmpdir());
  if (dataDir && path.dirname(path.resolve(dataDir)) === tmp && path.basename(dataDir).startsWith('pianomaster-essai-')) {
    try { fs.rmSync(dataDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch { /* fichier encore verrouillé : laissé dans %TEMP% */ }
  }
}

/** Résultats : une ligne par vérification, échec = code de sortie 1. */
export function reporter(title) {
  const rows = [];
  return {
    check(label, ok, detail = '') {
      rows.push({ label, ok: Boolean(ok), detail });
      console.log(`${ok ? 'OK  ' : 'ÉCHEC'} ${label}${detail ? ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
    },
    done() {
      const failed = rows.filter((r) => !r.ok).length;
      console.log(`\n${title} : ${rows.length - failed} / ${rows.length} vérifications réussies`);
      process.exitCode = failed ? 1 : 0;
      return rows;
    },
  };
}

// néerlandais : lettres accentuées de son orthographe (één, coördinatie, 20 à 30), puis mots français qui n'y existent pas
const DUTCH = /(?<!\p{L})[eé]én\p{L}*|\p{L}*[ëïöü]\p{L}*|(?<!\p{L})(?:vóór|dé|hé|crème)(?!\p{L})|\d à (?=\d)|Row, Row, Row Your Boat|Le Pianiste virtuose/giu;
const FRENCH_IN_DUTCH = /[éèêàùçœôîûâ«»]|\d %| [:;!?](?= |$)|\b(?:le|une|est|et|avec|pour|dans|sur|aux?|vous|votre|vos|notes? (?:juste|jouée)s?|noire|blanche|croche|gauche|droite|deux|trois|quatre|jouer|jouez|aucune?|oui|leçons?|morceaux?|exercices|réglages?|mesures?|doigts?|semaine|jours?|défi|sans|toutes|major|minor|the|with|your|and)\b/i;
// allemand : pas de lettre accentuée hors titres d’œuvres et noms ; l’espace devant % y est normal
const FRENCH_IN_GERMAN = /[éèêàùçœôîûâ«»]| [:;!?](?= |$)|(?<!\p{L})(?:les?|une|est|et|avec|pour|dans|sur|du (?:morceau|jour)|aux?|vous|votre|vos|notes? (?:juste|jouée)s?|noire|blanche|croche|gauche|droite|deux|trois|quatre|majeur|mineur|jouer|jouez|aucune?|oui|leçons?|morceaux?|exercices|réglages?|mesures?|doigts?|semaine|jours?|défi|sans|toutes|major|minor|the|with|your|and)(?!\p{L})/iu;
// espagnol : é, ú, ñ et guillemets sont les siens ; les autres lettres accentuées et la ponctuation française ne le sont pas
const FRENCH_IN_SPANISH = /[èêàùçœôîûâë]|« | »| [:;!?](?= |$)|(?<!\p{L})(?:les|des|est|et|avec|pour|dans|sur|du|aux?|ou|vous|votre|vos|pas|noire|blanche|croche|gauche|droite|deux|trois|quatre|majeur|mineur|jouer|jouez|aucune?|oui|leçons?|morceaux?|niveau|exercices|réglages?|mesures?|doigts?|temps|semaine|jours?|défi|sans|tous|toutes|quinte|tierce|major|minor|the|with|your|and)(?!\p{L})/iu;
// italien : à, è, é, ì, ò, ù et guillemets sont les siens
const FRENCH_IN_ITALIAN = /[çœôîûâêë]|« | »| [:;!?](?= |$)|(?<!\p{L})(?:les|des|est|et|avec|pour|dans|sur|du|aux?|ou|vous|votre|vos|pas|noire|blanche|croche|gauche|droite|deux|trois|quatre|majeur|mineur|jouer|jouez|aucune?|oui|leçons?|morceaux?|niveau|exercices|réglages?|mesures?|doigts?|temps|semaine|jours?|défi|sans|tous|toutes|tierce|major|minor|the|with|your|and)(?!\p{L})/iu;
// portugais : á, â, ã, à, ç, é, ê, í, ó, ô, õ, ú et guillemets sont les siens ; « a », « e », « nos » aussi
const FRENCH_IN_PORTUGUESE = /[œîûëèù]|« | »| [:;!?](?= |$)|\d %|(?<!\p{L})(?:le|les|des|une|est|et|avec|pour|dans|sur|du|aux?|ou(?= vous)|vous|votre|vos|pas|noire|blanche|croche|gauche|droite|deux|trois|quatre|majeur|mineur|jouer|jouez|aucune?|oui|leçons?|morceaux?|niveau|exercices|réglages?|mesures?|doigts?|temps|semaine|jours?|défi|sans|tous|toutes|tierce|major|minor|the|with|your|and)(?!\p{L})/iu;
/** Recherche de français restant quand l'application est dans une autre langue (2.2) : `look(page)` puis `list()`. */
export function frenchFinder(cdp, lang = 'en') {
  // textes affichés par la page : contenu, infobulles, noms accessibles, champs ; une ligne par texte
  const COLLECT = `(() => { const s = new Set(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const p = w.currentNode.parentElement; if (p && !['SCRIPT', 'STYLE'].includes(p.tagName)) s.add(w.currentNode.textContent.replace(/\\s+/g, ' ').trim()); }
    for (const e of document.querySelectorAll('[title],[aria-label],[placeholder],[alt]')) for (const a of ['title', 'aria-label', 'placeholder', 'alt']) if (e.getAttribute(a)) s.add(e.getAttribute(a).replace(/\\s+/g, ' ').trim());
    return [...s].filter(Boolean); })()`;
  // mots français sans équivalent anglais de même graphie, lettres accentuées et ponctuation française
  const FRENCH = lang === 'nl' ? FRENCH_IN_DUTCH : lang === 'de' ? FRENCH_IN_GERMAN : lang === 'es' ? FRENCH_IN_SPANISH : lang === 'it' ? FRENCH_IN_ITALIAN : lang === 'pt' ? FRENCH_IN_PORTUGUESE : /[éèêàùçœôîûâ«»]|\d %| [:;!?](?= |$)|\b(?:le|les|des|une|est|et|avec|pour|dans|sur|du|aux?|ou|vous|votre|vos|pas|plus|notes? (?:juste|jouée)s?|noire|blanche|croche|gauche|droite|deux|trois|quatre|majeur|mineur|jouer|jouez|aucune?|oui|leçons?|morceaux?|niveau|exercices|réglages?|mesures?|doigts?|temps|semaine|jours?|défi|sans|tous|toutes)\b/i;
  // noms propres, titres d'œuvres, noms de langues et chemins de fichiers : ils restent tels quels
  const KEEP = /Français|Português|vous dirai-je, maman|· [A-G][♯♭]? (?:major|minor)$|Row Your Boat|Do-Ré-Mi|Do, Ré|Solf[eè]ge|Frère Jacques|Au clair de la lune|À la claire|Élise|Étude|Études|Fauré|Jacques|Für|Für Elise|Hézaine|Bas Wassink|[A-Z]:\\|\.mid\b|https?:|FranceMusique/;
  const left = new Map();
  return {
    async look(where) {
      await sleep(300);
      for (const s of await cdp.ev(COLLECT)) if (FRENCH.test(lang === 'nl' ? s.replace(DUTCH, 'x') : s) && !KEEP.test(s) && !left.has(s)) left.set(s, where);
    },
    list: () => [...left].map(([s, w]) => `${w} : ${s.slice(0, 150)}`),
  };
}
