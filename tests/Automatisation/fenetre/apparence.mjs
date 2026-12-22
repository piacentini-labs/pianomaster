// Vérification dans l'application réelle : thèmes (dont automatique), couleurs par note, mode enfant (activation par
// les Paramètres, navigation simplifiée, parties de jeux plus courtes, désactivation qui restaure les réglages).
// Lancement : node tests/Automatisation/fenetre/apparence.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Apparence et mode enfant');
const cdp = await launch({ port: 9476 });
const ev = (e) => cdp.ev(e);
const shot = async (n) => { if (out) await cdp.shot(path.join(out, `${n}.png`)); };

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  // thème automatique
  await ev("window.pianomaster.patchSettings({ 'interface.theme': 'auto' })");
  await sleep(300);
  R.check('Thème automatique appliqué (Nuit ou Papier selon Windows)', ['nuit', 'papier'].includes(await ev('document.documentElement.dataset.theme')));
  await ev("window.pianomaster.patchSettings({ 'interface.theme': 'piano-noir' })");
  await sleep(300);
  R.check('Thème « Piano noir » appliqué', (await ev('document.documentElement.dataset.theme')) === 'piano-noir');
  // mode enfant par les Paramètres
  const navBefore = await ev("document.querySelectorAll('.nav-item[data-route]').length");
  await ev("window.pianomaster.navigate('settings', { section: 'appearance' })");
  await sleep(500);
  await ev("(() => { const c = document.querySelector('[data-key=\"interface.childMode\"]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await sleep(800);
  const child = await ev("({ body: document.body.classList.contains('child-mode'), theme: document.documentElement.dataset.theme, nav: [...document.querySelectorAll('.nav-item[data-route]')].map((b) => b.dataset.route), colors: window.pianomaster.settings.display.noteColors })");
  R.check('Mode enfant : thème coloré, couleurs par note, navigation simplifiée', child.body && child.theme === 'enfant' && child.colors === 'pitch' && child.nav.length < navBefore && child.nav.includes('games') && !child.nav.includes('kb'), child);
  await ev("window.pianomaster.navigate('home')");
  await sleep(500);
  R.check('Accueil enfant : statistiques détaillées masquées', await ev("[...document.querySelectorAll('.adult-only')].every((e) => getComputedStyle(e).display === 'none')"));
  // lecteur : couleurs selon la note, touches avec le même code
  const id = await ev("window.pianomaster.pieces.find((p) => p.title.includes('Ode')).id");
  await ev(`window.pianomaster.navigate('player', { pieceId: ${id} })`);
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 8000);
  await sleep(1000);
  R.check('Lecteur : couleurs selon le nom de la note', (await ev('window.pianomaster.page.stage.options.noteColors')) === 'pitch');
  await shot('97-mode-enfant-lecteur');
  // jeux : parties courtes
  await ev("window.pianomaster.navigate('games')");
  await sleep(500);
  await ev("window.pianomaster.page.state.start('puzzle', 1)");
  await sleep(300);
  R.check('Jeux en mode enfant : parties de 6 manches, sans chronomètre', (await ev('window.pianomaster.page.state.play.rounds.length')) === 6 && (await ev('window.pianomaster.page.state.play.timed')) === false);
  // désactivation : réglages rétablis
  await ev("window.pianomaster.navigate('settings', { section: 'appearance' })");
  await sleep(500);
  await ev("(() => { const c = document.querySelector('[data-key=\"interface.childMode\"]'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await sleep(800);
  const back = await ev("({ body: document.body.classList.contains('child-mode'), theme: document.documentElement.dataset.theme, nav: document.querySelectorAll('.nav-item[data-route]').length, colors: window.pianomaster.settings.display.noteColors })");
  R.check('Désactivation : thème « Piano noir », couleurs par main et menu complet rétablis', !back.body && back.theme === 'piano-noir' && back.colors === 'hands' && back.nav === navBefore, back);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
