// Captures d'écran de la documentation, dans l'application réelle, avec un dossier de données temporaire vierge.
// Usage : PIANOMASTER_EXE=<exécutable> node Documentation/outils/captures.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, removeTempData, sleep } from '../../tests/Automatisation/fenetre/lib-cdp.mjs';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'sources', 'images');
const cdp = await launch({ port: 9490 });
try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1360, height: 850, deviceScaleFactor: 1, mobile: false });
  await cdp.ev("window.pm.call('library:seedCatalog', ['deb-valse-do', 'mut-mozart-k2', 'mut-burgmuller-100-01'])");
  await cdp.ev('window.pianomaster.refreshLibrary()');
  const page = async (route, name, wait = 900) => { await cdp.ev(`window.pianomaster.navigate('${route}')`); await sleep(wait); await cdp.shot(path.join(out, `${name}.png`)); };
  await cdp.ev("document.head.insertAdjacentHTML('beforeend', '<style>#toasts, .toasts, .toast { display: none !important }</style>')"); // messages temporaires masqués
  await page('home', 'accueil');
  await page('modules', 'programme');
  await page('games', 'jeux');
  await page('library', 'bibliotheque', 1500);
  await page('competences', 'competences');
  await page('settings', 'parametres');
  const id = await cdp.ev("window.pianomaster.pieces.find((p) => p.source === 'catalogue:deb-valse-do').id");
  for (const [view, name] of [['roll', 'lecteur'], ['sheet', 'partition']]) {
    await cdp.ev(`window.pianomaster.navigate('player', { pieceId: ${id}, mode: 'wait', hands: 'both', view: '${view}' })`);
    await cdp.waitFor('!!window.pianomaster.page?.player?.song');
    await sleep(1500);
    await cdp.shot(path.join(out, `${name}.png`));
  }
  if (cdp.consoleErrors.length) console.log('Erreurs :', cdp.consoleErrors);
} finally {
  await cdp.ev('window.close()').catch(() => {});
  cdp.close();
  await Promise.race([cdp.exited, sleep(5000)]);
  try { cdp.child.kill(); } catch { /* déjà fermé */ }
  removeTempData(cdp.dataDir);
}
