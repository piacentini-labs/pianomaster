// PianoMaster 2.2 — Noms accessibles dans l'application réelle (données isolées) : l'arbre d'accessibilité calculé par
// Chromium (celui que lisent le Narrateur et les autres lecteurs d'écran) ne doit contenir aucun élément interactif sans
// nom, sur toutes les pages, les 12 sections des Paramètres et le lecteur avec un morceau ouvert.
// Ne remplace pas une écoute réelle au Narrateur (ordre de lecture, pertinence des noms).
// Lancement : node tests/Automatisation/fenetre/accessibilite-noms-2-2.mjs
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const R = reporter('Noms accessibles (arbre de Chromium)');
const ROLES = new Set(['button', 'link', 'textbox', 'searchbox', 'combobox', 'checkbox', 'radio', 'slider', 'spinbutton', 'switch', 'tab', 'menuitem', 'listbox', 'option']);
const ROUTES = ['home', 'challenges', 'modules', 'doigtes', 'library', 'lessons', 'solfege', 'accords', 'path', 'levels', 'exercises',
  'scales', 'stats', 'kb', 'devices', 'help', 'games', 'compose', 'competences', 'revision'];
const cdp = await launch({ port: 9467 });

/** Éléments interactifs sans nom de la vue actuelle : [{ role, html }]. */
async function unnamed() {
  const { result } = await cdp.send('Accessibility.getFullAXTree');
  const nodes = (result?.nodes || []).filter((n) => !n.ignored && ROLES.has(n.role?.value) && !String(n.name?.value || '').trim());
  const out = [];
  for (const n of nodes) {
    let html = '';
    if (n.backendDOMNodeId) {
      const id = (await cdp.send('DOM.resolveNode', { backendNodeId: n.backendDOMNodeId })).result?.object?.objectId;
      if (id) html = (await cdp.send('Runtime.callFunctionOn', { objectId: id, functionDeclaration: 'function () { return this.outerHTML.slice(0, 120); }', returnByValue: true })).result?.result?.value || '';
    }
    out.push({ role: n.role?.value, html });
  }
  return out;
}

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await cdp.send('Accessibility.enable');
  await cdp.send('DOM.enable');
  const views = [];
  for (const route of ROUTES) {
    await cdp.ev(`window.pianomaster.navigate('${route}')`);
    await sleep(700);
    views.push({ vue: route, sansNom: await unnamed() });
  }
  await cdp.ev("window.pianomaster.navigate('settings')");
  await sleep(500);
  const sections = await cdp.ev("[...document.querySelectorAll('[data-sec]')].map((b) => b.dataset.sec)");
  for (const sec of sections) {
    await cdp.ev(`document.querySelector('[data-sec="${sec}"]').click()`);
    await sleep(400);
    views.push({ vue: `settings/${sec}`, sansNom: await unnamed() });
  }
  const pieceId = await cdp.ev('window.pianomaster.pieces[0].id');
  await cdp.ev(`window.pianomaster.navigate('player', { pieceId: ${pieceId} })`);
  await sleep(2000);
  views.push({ vue: 'player (morceau ouvert)', sansNom: await unnamed() });

  R.check(`Vues parcourues : ${views.length} (pages, ${sections.length} sections des Paramètres, lecteur)`, views.length >= ROUTES.length + 12 + 1);
  for (const v of views) R.check(`${v.vue} : aucun élément interactif sans nom`, v.sansNom.length === 0, v.sansNom.slice(0, 3));
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
