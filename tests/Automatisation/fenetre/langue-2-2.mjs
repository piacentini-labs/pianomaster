// 2.2, 2.3 — anglais, néerlandais, allemand, espagnol, italien puis portugais (à l'essai) dans l'application réelle : choix dans les paramètres, redémarrage, défi du jour,
// puis retour au français.
// Lancement : node tests/Automatisation/fenetre/langue-2-2.mjs [dossier-captures]
import path from 'node:path';
import { launch, connect, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const PORT = 9511;
const R = reporter('Choix de la langue : anglais, néerlandais, allemand, espagnol, italien, portugais, français');
const first = await launch({ port: PORT, env: { PIANOMASTER_LANG: '' } });
let cdp = first;
const ev = (e) => cdp.ev(e);
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `langue-${name}.png`)); };
const errors = [];

/** Choisit une langue dans les paramètres, accepte le redémarrage et se reconnecte à la nouvelle fenêtre. */
async function choose(code) {
  await ev("window.pianomaster.navigate('settings', { section: 'display' })");
  await cdp.waitFor("!!document.querySelector('[data-key=\"general.language\"]')");
  await ev(`(() => { const s = document.querySelector('[data-key="general.language"]'); s.value = '${code}'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
  await cdp.waitFor("!!document.querySelector('.modal-foot .btn.primary')");
  const asked = await ev("document.querySelector('.modal-back')?.innerText || ''");
  await ev("document.querySelector('.modal-foot .btn.primary').click(); true");
  errors.push(...cdp.consoleErrors);
  await Promise.race([first.exited, sleep(8000)]);
  await sleep(1500);
  cdp = await connect(PORT, 40000);
  await cdp.waitFor('!!(window.pianomaster && window.pianomaster.route)', 30000);
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  return asked;
}

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  R.check('Au départ : interface en français', await ev("document.documentElement.lang === 'fr' && /Accueil/.test(document.getElementById('nav')?.innerText || document.body.innerText)"));
  const asked = await choose('en');
  R.check('Changement de langue : redémarrage demandé', /redémarrer/.test(asked) && /English/.test(asked), asked.replace(/\s+/g, ' ').slice(0, 140));
  R.check('Après redémarrage : interface en anglais, notes en lettres', await ev("document.documentElement.lang === 'en' && window.pianomaster.settings.general.language === 'en' && window.pianomaster.settings.general.noteNames === 'en'"));
  await shot('accueil');

  const challenge = await ev("window.pm.call('challenge:today').catch((e) => String(e))");
  R.check('Défi du jour non tenté : réécrit dans la nouvelle langue', challenge?.title && challenge.lang === 'en' && !/leçon|réussir|Découvr|Découverte/.test(JSON.stringify(challenge)), JSON.stringify(challenge).slice(0, 160));
  await choose('nl');
  R.check('Néerlandais : interface traduite, notes en lettres, morceaux traduits', await ev("document.documentElement.lang === 'nl' && window.pianomaster.settings.general.noteNames === 'en' && /Startpagina/.test(document.getElementById('nav')?.innerText || document.body.innerText) && window.pianomaster.pieces.some((p) => p.genre === 'Klassiek')"));
  await choose('de');
  R.check('Allemand : interface traduite, notes en lettres avec H et B, morceaux traduits', await ev("document.documentElement.lang === 'de' && /Startseite/.test(document.getElementById('nav')?.innerText || document.body.innerText) && window.pianomaster.pieces.some((p) => p.genre === 'Klassik') && window.pianomaster.pieces.some((p) => /-(Dur|Moll)/.test(p.key_name || ''))"));
  await choose('es');
  R.check('Espagnol : interface traduite, notes Do Re Mi, morceaux traduits', await ev("document.documentElement.lang === 'es' && window.pianomaster.settings.general.noteNames === 'fr' && /Inicio/.test(document.getElementById('nav')?.innerText || document.body.innerText) && window.pianomaster.pieces.some((p) => p.genre === 'Clásica') && window.pianomaster.pieces.some((p) => / (mayor|menor)$/.test(p.key_name || ''))"));
  await choose('it');
  R.check('Italien : interface traduite, notes Do Re Mi, morceaux traduits', await ev("document.documentElement.lang === 'it' && window.pianomaster.settings.general.noteNames === 'fr' && /Percorso/.test(document.getElementById('nav')?.innerText || document.body.innerText) && window.pianomaster.pieces.some((p) => p.genre === 'Classica') && window.pianomaster.pieces.some((p) => / (maggiore|minore)$/.test(p.key_name || ''))"));
  await choose('pt');
  R.check('Portugais : interface traduite, notes Dó Ré Mi, morceaux traduits', await ev("document.documentElement.lang === 'pt' && window.pianomaster.settings.general.noteNames === 'fr' && /Percurso/.test(document.getElementById('nav')?.innerText || document.body.innerText) && window.pianomaster.pieces.some((p) => p.genre === 'Clássica') && window.pianomaster.pieces.some((p) => / (maior|menor)$/.test(p.key_name || ''))"));
  await choose('fr');
  R.check('Retour au français : interface, notes en solfège', await ev("document.documentElement.lang === 'fr' && window.pianomaster.settings.general.noteNames === 'fr' && window.pianomaster.pieces.some((p) => p.genre === 'Classique')"));
  errors.push(...cdp.consoleErrors);
  R.check('Aucune erreur dans la console', errors.length === 0, errors.slice(0, 5));
} catch (e) {
  R.check('Scénario terminé sans exception', false, String(e?.stack || e).slice(0, 400));
} finally {
  // la fenêtre actuelle vient du redémarrage : fermée par l'application elle-même
  await Promise.race([cdp.ev("window.pm.call('win:close'); true").catch(() => {}), sleep(1500)]);
  await sleep(2000);
  removeTempData(first.dataDir);
  R.done();
  process.exit();
}
