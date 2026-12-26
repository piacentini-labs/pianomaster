// 2.2, 2.3 — anglais, néerlandais, allemand, espagnol, italien ou portugais (à l'essai) dans l'application réelle : toutes les pages et tous les réglages, sans français restant (textes, infobulles, noms accessibles)
// Lancement : node tests/Automatisation/fenetre/langue-pages-2-2.mjs [dossier-captures] [en|nl|de|es|it|pt]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData, frenchFinder } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const lang = process.argv[3] || 'en';
const R = reporter(`Pages : langue ${lang}`);
const cdp = await launch({ port: { en: 9498, nl: 9518, de: 9528, es: 9538, it: 9548, pt: 9558 }[lang], lang });
const ev = (e) => cdp.ev(e);
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `langue-${lang}-${name}.png`)); };
const { look, list } = frenchFinder(cdp, lang);

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  for (const route of ['home', 'modules', 'lessons', 'solfege', 'doigtes', 'path', 'lexique', 'challenges', 'revision', 'exercises', 'scales', 'accords', 'missions', 'games', 'library', 'player', 'compose', 'levels', 'competences', 'stats', 'kb', 'devices', 'help']) {
    await ev(`window.pianomaster.navigate('${route}')`);
    await sleep(300);
    const n = await ev("document.getElementById('view').innerText.length");
    R.check(`Page « ${route} » affichée`, n > 40, `${n} caractères`);
    await look(route);
    await shot(route);
  }
  for (const s of ['appearance', 'display', 'midi', 'learning', 'coach', 'recording', 'library', 'stats', 'backup', 'accessibility', 'shortcuts', 'advanced']) {
    await ev(`window.pianomaster.navigate('settings', { section: '${s}' })`);
    await look(`settings/${s}`);
  }
  await shot('settings');
  R.check('Aucun français restant', list().length === 0, list().length ? `\n  ${list().slice(0, 100).join('\n  ')}` : '');
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, String(e?.stack || e).slice(0, 400));
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
