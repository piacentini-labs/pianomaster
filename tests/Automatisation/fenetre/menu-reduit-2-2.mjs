// PianoMaster 2.2 — Menu latéral en petite fenêtre (≤ 1100 px) dans l'application réelle (données isolées) : réduit aux
// icônes automatiquement ; ☰ l'ouvre temporairement SANS modifier le réglage « menu réduit » de l'utilisateur, qui est
// retrouvé en grande fenêtre. Taille d'affichage émulée par Chromium (le protocole d'Electron ne redimensionne pas la
// fenêtre) : les requêtes @media s'appliquent comme pour une fenêtre de cette taille.
// Lancement : node tests/Automatisation/fenetre/menu-reduit-2-2.mjs
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const R = reporter('Menu latéral en petite fenêtre');
const cdp = await launch({ port: 9468 });
const state = () => cdp.ev(`({ largeur: Math.round(document.getElementById('sidebar').getBoundingClientRect().width),
  libelles: [...document.querySelectorAll('.nav-label')].filter((e) => e.getBoundingClientRect().width > 0).length,
  reglage: window.pianomaster.settings.interface.sidebarCollapsed })`);
const size = async (width, height) => { await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 0, mobile: false }); await sleep(800); };
const toggle = async () => { await cdp.clickSel('#collapse-btn'); await sleep(700); };
try {
  // réglage « menu réduit » désactivé (par défaut)
  await size(1024, 700);
  const a = await state();
  R.check('1024 px : menu réduit aux icônes automatiquement', a.largeur < 100 && a.libelles === 0, a);
  await toggle();
  const b = await state();
  R.check('1024 px : ☰ ouvre le menu avec ses libellés', b.largeur > 200 && b.libelles > 0 && b.reglage === false, b);
  await toggle();
  R.check('1024 px : ☰ le referme', (await state()).largeur < 100);

  // réglage « menu réduit » activé par l'utilisateur
  await cdp.ev("window.pianomaster.patchSettings({ 'interface.sidebarCollapsed': true })");
  await sleep(500);
  await toggle();
  const c = await state();
  const saved = await cdp.ev("window.pm.call('settings:get').then((r) => r.settings.interface.sidebarCollapsed)");
  R.check('« Menu réduit » activé : ☰ ouvre quand même le menu, avec ses libellés', c.largeur > 200 && c.libelles > 0, c);
  R.check('« Menu réduit » activé : le réglage enregistré n\'est pas modifié par ☰', c.reglage === true && saved === true, { affiche: c.reglage, enregistre: saved });
  await size(1440, 900);
  const d = await state();
  R.check('Retour en grande fenêtre : la préférence « menu réduit » est respectée', d.largeur < 100 && d.reglage === true, d);
  await toggle();
  R.check('Grande fenêtre : ☰ bascule le réglage comme avant', (await state()).reglage === false);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
