// PianoMaster 2.2 — Mémoire dans l'application réelle (données isolées) : une page quittée ne doit pas rester en
// mémoire. Mesure après ramasse-miettes forcé (nœuds DOM et écouteurs d'événements vivants, Performance.getMetrics).
// Avant correction, chaque visite d'une page à petit clavier (leçons, gammes, clavier et son, composition…) laissait
// 300 à 700 nœuds et 5 à 7 écouteurs : l'abonnement global aux effets des touches retenait chaque clavier créé.
// Lancement : node tests/Automatisation/fenetre/memoire-2-2.mjs
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const R = reporter('Mémoire : pages quittées libérées');
const KEYBOARD_PAGES = ['doigtes', 'lessons', 'solfege', 'accords', 'scales', 'devices', 'compose'];
const ALL = ['home', 'challenges', 'modules', 'doigtes', 'library', 'lessons', 'solfege', 'accords', 'path', 'levels', 'exercises',
  'scales', 'stats', 'kb', 'devices', 'settings', 'help', 'games', 'compose', 'competences', 'revision', 'player'];
const cdp = await launch({ port: 9462 });
const metrics = async () => {
  await cdp.send('HeapProfiler.collectGarbage');
  await sleep(200);
  await cdp.send('HeapProfiler.collectGarbage');
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).result.metrics.map((x) => [x.name, x.value]));
  return { noeuds: m.Nodes, ecouteurs: m.JSEventListeners };
};
try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await cdp.send('Performance.enable');
  const pieceId = await cdp.ev('window.pianomaster.pieces[0].id');
  const go = async (r) => {
    await cdp.ev(r === 'player' ? `window.pianomaster.navigate('player', { pieceId: ${pieceId} })` : `window.pianomaster.navigate('${r}')`);
    await sleep(r === 'player' ? 1200 : 400);
  };
  const tour = async () => { for (const r of ALL) await go(r); await go('home'); };
  await tour(); // premier passage : modules chargés, caches remplis

  for (const page of KEYBOARD_PAGES) {
    const a = await metrics();
    for (let i = 0; i < 3; i++) { await go(page); await go('home'); }
    const b = await metrics();
    const perVisit = { noeuds: Math.round((b.noeuds - a.noeuds) / 3), ecouteurs: (b.ecouteurs - a.ecouteurs) / 3 };
    R.check(`${page} : rien de retenu après la visite`, perVisit.noeuds <= 20 && perVisit.ecouteurs <= 0, perVisit);
  }
  const t1 = await metrics();
  await tour();
  await tour();
  const t3 = await metrics();
  R.check('Deux parcours complets de plus : nœuds et écouteurs stables', t3.noeuds - t1.noeuds <= 50 && t3.ecouteurs <= t1.ecouteurs, { avant: t1, apres: t3 });
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
