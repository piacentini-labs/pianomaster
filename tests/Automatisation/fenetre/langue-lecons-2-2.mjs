// 2.2, 2.3 — anglais, néerlandais, allemand, espagnol, italien ou portugais (à l'essai) dans l'application réelle : leçons (réponses justes et fausses), lecteur, bibliothèque et jeux, sans français restant
// Lancement : node tests/Automatisation/fenetre/langue-lecons-2-2.mjs [dossier-captures] [en|nl|de|es|it|pt]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData, frenchFinder } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const lang = process.argv[3] || 'en';
const R = reporter(`Leçons, lecteur et jeux : langue ${lang}`);
const cdp = await launch({ port: { en: 9499, nl: 9519, de: 9529, es: 9539, it: 9549, pt: 9559 }[lang], lang });
const ev = (e) => cdp.ev(e);
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `langue-${lang}-${name}.png`)); };
const { look, list } = frenchFinder(cdp, lang);

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  // leçons : fiches, puis plusieurs étapes avec une réponse fausse et une juste
  for (const [course, lesson] of [['lessons', 'cours-01'], ['solfege', 'solf-06'], ['oreille', 'or-05'], ['rythme', 'ry-03'], ['symboles', 'sy-04'], ['gammes', 'ga-02'], ['accords', 'acc-06']]) {
    await ev(`window.pianomaster.navigate('lessons', { course: '${course}', lesson: '${lesson}' })`);
    await cdp.waitFor('!!window.pianomaster.page?.state?.steps?.length');
    await look(`leçon ${lesson}`);
    for (let i = 0; i < 4; i++) {
      await ev(`(() => { const s = window.pianomaster.page.state; const st = s.steps[s.index]; if (!st) return; const b = [...document.querySelectorAll('[data-choice]')]; if (st.type === 'choice' && b.length) b.find((x) => (x.dataset.choice !== st.answer) === ${i % 2 === 0})?.click(); else document.querySelector('[data-a="skip"]')?.click(); })()`);
      await look(`leçon ${lesson}, étape ${i + 1}`);
      await ev("document.querySelector('[data-a=\"variant\"]')?.click(); true");
      await sleep(500);
    }
    if (lesson === 'cours-01' || lesson === 'ga-02') await shot(`lecon-${lesson}`);
  }
  // lecteur : exercice joué en écoute, réglages du lecteur
  await ev("window.pianomaster.navigate('player', { exercise: { type: 'scale', key: 0, scale: 'major', hands: 'R', octaves: 1, bpm: 90, level: 1 }, mode: 'wait' })");
  await sleep(1500);
  await look('lecteur');
  await shot('lecteur');
  await ev('window.pianomaster.navigate(\'player\', { piece: window.pianomaster.pieces[0].id })');
  await sleep(1500);
  await look('lecteur, morceau');
  // fiche d'un morceau, catalogue
  await ev("window.pianomaster.navigate('library')");
  await sleep(400);
  R.check('Bibliothèque : titres et genres du catalogue traduits', await ev(`window.pianomaster.pieces.some((p) => p.genre === '${{ en: 'Classical', nl: 'Klassiek', de: 'Klassik', es: 'Clásica', it: 'Classica', pt: 'Clássica' }[lang]}' && p.genre_id === 'Classique')`));
  for (const g of ['detective', 'puzzle', 'oreille', 'intervalles']) {
    await ev(`window.pianomaster.navigate('games', { game: '${g}' })`);
    await look(`jeu ${g}`);
  }
  await shot('jeu');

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
