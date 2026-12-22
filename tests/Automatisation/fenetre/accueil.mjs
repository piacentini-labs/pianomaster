// Vérification dans l'application réelle : accueil progressif du premier lancement (questions facultatives, retour,
// passer, point de départ conseillé, réponses enregistrées et modifiables), parcours non bloquant.
// Lancement : node tests/Automatisation/fenetre/accueil.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Accueil et positionnement');
const cdp = await launch({ port: 9475, keepWelcome: true });
const ev = (e) => cdp.ev(e);
const shot = async (n) => { if (out) await cdp.shot(path.join(out, `${n}.png`)); };
const click = (sel) => ev(`(() => { const b = document.querySelector(${JSON.stringify(sel)}); if (b) b.click(); return !!b; })()`);
const opt = (v) => click(`[data-opt="${v}"]`);

try {
  await cdp.waitFor("!!document.querySelector('[data-skipall]')", 8000);
  const first = await ev("document.querySelector('.modal')?.innerText || ''");
  R.check('Premier lancement : accueil facultatif, sans examen imposé', /facultatives/.test(first) && /Aucun examen n'est imposé/.test(first) && /Passer l'accueil/.test(first), first.slice(0, 120));
  await ev("document.querySelector('[data-name]').value = 'Alex'; true");
  await click('[data-next]');
  await sleep(200);
  await opt('some');
  await sleep(150);
  await click('[data-back]');
  await sleep(150);
  R.check('« Retour » : la réponse précédente reste sélectionnée', await ev("!!document.querySelector('[data-opt=\"some\"].on')"));
  await opt('some');
  await sleep(150);
  await click('[data-skip]'); // instrument : passé
  await sleep(150);
  await opt('no');
  await sleep(150);
  await opt('evaluate');
  await sleep(150);
  await opt('reading');
  await opt('improvise');
  await click('[data-next]');
  await sleep(150);
  await opt('30');
  await sleep(300);
  const result = await ev("document.querySelector('.modal')?.innerText || ''");
  R.check('Point de départ : évaluation de départ conseillée, expliquée (ni examen ni certification)', /évaluation de départ/i.test(result) && /ni un examen ni une certification/.test(result), result.slice(0, 200));
  R.check('Conseils adaptés : sans clavier MIDI, objectifs lecture et improvisation', /clavier de l'ordinateur/.test(result) && /module H/i.test(result) && /module L/i.test(result));
  R.check('Le niveau Découverte reste toujours proposé', /Commencer au niveau Découverte/.test(result));
  await shot('95-accueil-resultat');
  await click('[data-go="primary"]');
  await cdp.waitFor("window.pianomaster.route === 'levels'", 6000);
  await sleep(600);
  const s = await ev('window.pianomaster.settings');
  R.check('Réponses enregistrées (question passée laissée vide), objectif quotidien 30 min, prénom', s.onboarding.played === 'some' && s.onboarding.instrument === '' && s.onboarding.midi === 'no' && s.onboarding.goal === 'evaluate' && s.onboarding.objectives.split(',').sort().join() === 'improvise,reading' && s.stats.dailyGoalMinutes === 30 && s.onboarding.done && (await ev('window.pianomaster.profile?.name')) === 'Alex', { ob: s.onboarding, goal: s.stats.dailyGoalMinutes });
  const modalTitle = await ev("document.querySelector('.modal h3')?.textContent || ''");
  R.check('L\'évaluation de départ s\'ouvre directement (présentée comme non-examen)', /Évaluation de départ/.test(modalTitle) && /Ce n'est pas un examen/.test(await ev("document.querySelector('.modal').innerText")));
  await ev("document.querySelector('.modal [data-x]').click(); true");
  // profil d'apprentissage modifiable dans les paramètres
  await ev("window.pianomaster.navigate('settings', { section: 'learning' })");
  await sleep(500);
  await click('[data-onboarding]');
  await sleep(300);
  R.check('Paramètres : profil d\'apprentissage modifiable (les réponses sont reprises)', await ev("!!document.querySelector('[data-opt=\"some\"].on')"));
  await ev("document.querySelector('.modal [data-x]').click(); true");
  await sleep(200);
  // parcours non bloquant : leçon d'un niveau supérieur ouvrable avec justification
  await ev("window.pianomaster.navigate('path')");
  await sleep(600);
  await ev("document.querySelector('[data-locked]')?.click(); true");
  await sleep(300);
  const warn = await ev("document.querySelector('.modal')?.innerText || ''");
  R.check('Parcours : leçon avancée = conseil justifié + « Ouvrir quand même »', /s'appuie sur les acquis/.test(warn) && /Ouvrir quand même/.test(warn), warn.slice(0, 120));
  await ev("[...document.querySelectorAll('.modal-foot .btn')].find((b) => /Ouvrir quand même/.test(b.textContent)).click(); true");
  await cdp.waitFor("window.pianomaster.route === 'player' && !!window.pianomaster.page?.st?.song", 8000);
  R.check('« Ouvrir quand même » : la leçon s\'ouvre', await ev("window.pianomaster.route === 'player'"));
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
