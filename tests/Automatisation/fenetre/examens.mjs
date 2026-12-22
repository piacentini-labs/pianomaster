// Vérification dans l'application réelle (données isolées) : examen du niveau Découverte joué de bout en bout
// (clavier MIDI simulé, notes jouées au bon moment), validation du niveau, test de positionnement avec échec,
// défi du jour réussi une seule fois, récompenses attribuées.
// Lancement : node tests/Automatisation/fenetre/examens.mjs [dossier-captures]
//
// 2.0 — mise à jour documentée : un profil sans aucune notion enseignée reçoit désormais une leçon de DÉCOUVERTE comme
// défi du jour (vérifié par progression-2-0.mjs), calculée dès l'ouverture de l'accueil et figée pour la journée. Pour
// continuer de vérifier ici le défi d'ENTRAÎNEMENT joué dans le lecteur (essai manqué, rattrapage, variante réussie),
// le dossier de données temporaire est préparé avant le lancement avec un profil qui a validé deux leçons du parcours
// (« Do, Ré, Mi » et « position de Do, main droite ») : des notions enseignées, comme chez un vrai élève débutant.
// Rien d'autre n'est préparé (aucun résultat, aucun niveau) ; la base personnelle n'est jamais touchée.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';
import { PianoDatabase } from '../../../src/Database/SQLite/database.js';

const out = process.argv[2] || null;
const R = reporter('Examens, positionnement, défi du jour');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pianomaster-essai-'));
{
  const seed = new PianoDatabase(path.join(home, 'pianomaster.db'));
  const pid = seed.listProfiles()[0].id;
  seed.recordLesson(pid, 'not-1', 95, true);
  seed.recordLesson(pid, 'dec-2', 95, true);
  seed.close();
}
const cdp = await launch({ port: 9465, home });
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `${name}.png`)); };

/** Joue l'exercice ouvert dans le lecteur : juste (toutes les notes au bon moment) ou en ne jouant rien. */
const playCurrent = (accurate = true) => cdp.ev(`(async () => {
  const ctx = window.pianomaster; const pg = ctx.page; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const tap = (p) => { ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); setTimeout(() => ctx.devices.emit('noteoff', { pitch: p }), 60); };
  if (pg.evaluator.mode === 'wait') {
    if (!${accurate}) return 'rien';
    for (let guard = 0; guard < 400; guard++) {
      const step = pg.evaluator.currentStep(); if (!step) break;
      while (pg.player.playing && step.time - pg.player.time > 0.35) await sleep(15);
      for (const p of step.pitches) tap(p);
      await sleep(40);
    }
  } else {
    document.querySelector('[data-a="play"]').click();
    const notes = pg.evaluator.userNotes;
    if (${accurate}) for (const n of notes) { while (pg.player.time < n.time - 0.01) await sleep(5); tap(n.pitch); }
  }
  for (let i = 0; i < 600 && !document.querySelector('.modal'); i++) await sleep(50); // fin du morceau → bilan
  return document.querySelector('.modal h3')?.textContent || 'pas de bilan';
})()`);

/** Mode Attente : deux fausses notes avant chaque bonne note (précision ≈ 33 %, exercice joué en entier). */
const playSloppy = () => cdp.ev(`(async () => {
  const ctx = window.pianomaster; const pg = ctx.page; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const tap = async (p) => { ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); await sleep(30); ctx.devices.emit('noteoff', { pitch: p }); await sleep(30); };
  for (let guard = 0; guard < 400; guard++) {
    const step = pg.evaluator.currentStep(); if (!step) break;
    while (pg.player.playing && step.time - pg.player.time > 0.35) await sleep(15);
    const p = [...step.pitches][0];
    await tap(p + 13); await tap(p + 14);
    for (const q of step.pitches) await tap(q);
    await sleep(40);
  }
  for (let i = 0; i < 600 && !document.querySelector('.modal'); i++) await sleep(50);
  return document.querySelector('.modal h3')?.textContent || 'pas de bilan';
})()`);

const clickModal = (labelPart) => cdp.ev(`(() => { const b = [...document.querySelectorAll('.modal-foot .btn')].find((x) => x.textContent.includes(${JSON.stringify(labelPart)})); if (b) b.click(); return Boolean(b); })()`);

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await cdp.ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  await cdp.ev("window.pianomaster.navigate('levels')");
  await sleep(600);
  let st = await cdp.ev("window.pm.call('levels:status')");
  R.check('Départ : niveau Découverte en cours, Débutant verrouillé', st.status.current === 'decouverte' && st.status.levels[1].unlocked === false);
  await shot('50-niveaux');

  // ——— Examen Découverte, 3 épreuves ———
  await cdp.clickSel('[data-exam="decouverte"]');
  await sleep(300);
  await clickModal('Commencer');
  await cdp.waitFor('!!window.pianomaster.page?.st?.exam', 8000);
  R.check('Épreuve 1 : lecteur verrouillé (mode, mains, vitesse imposés)', await cdp.ev("document.querySelector('[data-player]').classList.contains('exam-locked') && getComputedStyle(document.querySelector('.speed')).display === 'none'"));
  for (let part = 1; part <= 3; part++) {
    const title = await playCurrent(true);
    const body = await cdp.ev("document.querySelector('.modal')?.innerText || ''");
    R.check(`Épreuve ${part} jouée juste : réussie`, /réussie/.test(body) && !/non réussie/.test(body), body.slice(0, 160));
    if (part < 3) { await clickModal('Épreuve suivante'); await cdp.waitFor(`window.pianomaster.page?.st?.exam?.partIndex === ${part}`, 8000); await sleep(300); }
    else {
      R.check('Fin de l\'examen : niveau validé', /Découverte validé/.test(title + body), title);
      await shot('51-examen-reussi');
      await clickModal('Voir le bilan');
    }
  }
  await sleep(800);
  st = await cdp.ev("window.pm.call('levels:status')");
  R.check('Niveau Découverte validé, Débutant ouvert et en cours', st.status.levels[0].validated && st.status.levels[1].unlocked && st.status.current === 'debutant');
  R.check('Bilan affiché sur la page Niveaux', /Réussi — niveau validé/.test(await cdp.ev("document.getElementById('view').innerText")));
  await shot('52-bilan-examen');

  // ——— Évaluation de départ vers Élémentaire : 1re étape réussie, pause, reprise, 2e (rythme) non jouée ———
  await cdp.ev("window.pianomaster.navigate('levels')");
  await sleep(500);
  await cdp.clickSel('[data-placement]');
  await sleep(300);
  await cdp.ev("(() => { const s = document.querySelector('.modal [data-target]'); s.value = 'elementaire'; })()");
  await clickModal('Commencer');
  // partie 1 : théorie, sans jouer (2 questions par niveau inférieur : Découverte et Débutant)
  await cdp.waitFor("!!document.querySelector('.modal .theory-q')", 5000);
  const th = await cdp.ev("(() => { const q = [...document.querySelectorAll('.modal .theory-q')]; return { n: q.length, radios: q.every((f) => f.querySelectorAll('input[type=radio]').length >= 3), title: document.querySelector('.modal h3')?.textContent }; })()");
  R.check('Évaluation de départ, partie 1 : 4 questions de théorie à choix (souris / clavier), sans jouer', th.n === 4 && th.radios && /théorie/.test(th.title), th);
  await shot('54-theorie-positionnement');
  await cdp.ev("document.querySelectorAll('.modal .theory-q').forEach((f, i) => { if (i < 3) f.querySelector('input[type=radio]').click(); }); true");
  await clickModal('Valider');
  await cdp.waitFor("window.pianomaster.page?.st?.exam?.kind === 'placement'", 8000);
  const runId = await cdp.ev('window.pianomaster.page.st.exam.runId');
  const stored = await cdp.ev(`window.pm.call('exams:get', ${runId}).then((r) => r.result?.theory)`);
  R.check('Théorie enregistrée avec le passage : 4 questions, 3 réponses, 1 sans réponse, par niveau', stored && stored.total === 4 && stored.answered === 3 && stored.byLevel.map((x) => x.levelId).join() === 'decouverte,debutant', stored);
  await playCurrent(true);
  // évaluation de départ : présentée comme une étape (pas un examen), avec possibilité de pause puis de reprise
  const step1 = await cdp.ev("document.querySelector('.modal')?.innerText || ''");
  R.check('Évaluation de départ : « Étape », pause proposée, aucun vocabulaire d\'examen', /Étape 1 \/ 2/.test(step1) && /Faire une pause/.test(step1) && !/Examen/.test(step1), step1.slice(0, 160));
  await clickModal('Faire une pause');
  await cdp.waitFor("window.pianomaster.route === 'levels' && !!document.querySelector('[data-resume]')", 6000);
  R.check('Pause : l\'évaluation est « en pause » et peut reprendre', await cdp.ev("/En pause/.test(document.getElementById('view').innerText) && !!document.querySelector('[data-resume]')"));
  await cdp.ev("document.querySelector('[data-resume]').click(); true");
  await cdp.waitFor('window.pianomaster.page?.st?.exam?.partIndex === 1', 8000);
  await sleep(300);
  const t2 = await playCurrent(false);
  const body2 = await cdp.ev("document.querySelector('.modal')?.innerText || ''");
  R.check('Positionnement : reprise à l\'étape 2, arrêt à la difficulté, niveau conseillé Débutant', /Niveau de départ conseillé : Débutant/.test(body2) && /conseil, pas un verdict/.test(body2), (t2 + ' ' + body2).slice(0, 200));
  await clickModal('Voir le bilan');
  await sleep(700);
  R.check('Positionnement : exercices de rattrapage proposés', await cdp.ev("document.querySelectorAll('[data-remedy]').length >= 2"));
  R.check('Bilan : compétences démontrées / à travailler, choix laissé (niveau conseillé ou Découverte)', await cdp.ev("/Compétences démontrées/.test(document.getElementById('view').innerText) && /À travailler/.test(document.getElementById('view').innerText) && document.querySelectorAll('[data-startat]').length === 2"));
  const theoryShown = await cdp.ev("(() => { const t = document.getElementById('view').innerText; return { line: (t.match(/Théorie, sans jouer : \\d \\/ 4[^\\n]*/) || [''])[0], levels: /Découverte : \\d \\/ 2/.test(t) && /Débutant : \\d \\/ 2/.test(t), links: document.querySelectorAll('[data-golesson]').length }; })()");
  R.check('Bilan : théorie présentée à part des épreuves jouées (total et par niveau), conservée après la fin', theoryShown.line && theoryShown.levels && /1 sans réponse/.test(theoryShown.line), theoryShown);
  const adv = await cdp.ev("document.querySelector('[data-advice]')?.innerText || ''");
  R.check('Bilan : raison du point de départ expliquée (épreuve jouée concernée), sans jugement', /Point de départ conseillé : Débutant/.test(adv) && /Rythme et pulsation/.test(adv) && /ne dit pas que vous/.test(adv), adv.slice(0, 220));
  await shot('53-bilan-positionnement');

  // ——— Défi du jour ———
  const ch = await cdp.ev("window.pm.call('challenge:today')");
  const ch2 = await cdp.ev("window.pm.call('challenge:today')");
  R.check('Défi du jour stable (deux lectures identiques)', JSON.stringify(ch) === JSON.stringify(ch2), ch.title);
  await cdp.ev("window.pianomaster.navigate('home')");
  await sleep(600);
  R.check('Accueil : carte du défi du jour', /Défi (du jour|spécial)/.test(await cdp.ev("document.getElementById('view').innerText")));
  R.check('Menu : pastille « Défis » visible', await cdp.ev("!document.querySelector('[data-challenge-dot]').classList.contains('hidden')"));
  // 2.0 : le défi ne porte que sur des notions enseignées (profil préparé : Do-Ré-Mi, position de Do main droite)
  R.check('Défi du jour : entraînement sur une notion enseignée (jamais une découverte déguisée)', ch.kind !== 'lesson' && ch.category !== 'discover' && (ch.kind === 'piece' || /enseign|validée|apprise/.test(ch.why || '')), { kind: ch.kind, category: ch.category, why: ch.why });
  if (ch.game) {
    // le tirage du jour peut donner un jeu : la partie lancée depuis la carte est reconnue comme partie du défi
    await cdp.clickSel('[data-challenge]');
    await cdp.waitFor("window.pianomaster.route === 'games' && !!window.pianomaster.page?.state?.play", 8000);
    R.check('Défi de jeu : partie ouverte et reconnue comme partie de défi', await cdp.ev(`window.pianomaster.page.state.play.challengeTag === ${JSON.stringify(ch.game.challengeTag)}`));
  } else if (ch.kind !== 'improve') {
    // 1. essai manqué (deux fausses notes avant chaque bonne note) : compté, rattrapage proposé
    await cdp.clickSel('[data-challenge]');
    await cdp.waitFor('!!window.pianomaster.page?.st?.song', 8000);
    await sleep(400);
    await playSloppy();
    await sleep(600);
    const failed = await cdp.ev("window.pm.call('challenge:today')");
    R.check('Défi manqué : tentative et meilleur résultat enregistrés, défi non réussi', failed.attempts === 1 && failed.best > 0 && failed.best < ch.goal && !failed.completed, { attempts: failed.attempts, best: failed.best });
    await cdp.ev("document.querySelector('.modal-back') && [...document.querySelectorAll('.modal-foot .btn')].pop()?.click(); true");
    await cdp.ev("window.pianomaster.navigate('challenges')");
    await sleep(800);
    const page = await cdp.ev("document.getElementById('view').innerText");
    R.check('Page Défis : défi du jour, objectif, durée, compétences, niveau, essais', /Défi du jour|Défi spécial/.test(page) && /Objectif \d+ %/.test(page) && /≈ \d+ min/.test(page) && /1 essai/.test(page), page.slice(0, 160));
    R.check('Page Défis : rattrapage en 3 étapes (leçon, entraînement lent, nouvelle variante)', (await cdp.ev("document.querySelectorAll('[data-remed]').length")) === 3);
    await shot('54-defis-rattrapage');
    // 2. nouvelle variante (étape 3 du rattrapage) jouée juste : le défi est réussi
    await cdp.ev("document.querySelector('[data-remed=\"2\"]').click(); true");
    await cdp.waitFor('!!window.pianomaster.page?.st?.song', 8000);
    await sleep(400);
    const variantTag = await cdp.ev('window.pianomaster.page.st.exercise?.spec?.challengeTag');
    await playCurrent(true);
    await sleep(600);
    const done = await cdp.ev("window.pm.call('challenge:today')");
    R.check('Nouvelle variante jouée juste : défi réussi', done.completed === true && variantTag === ch.tag, { kind: ch.kind, mode: ch.mode, goal: ch.goal, variantTag });
    await cdp.ev("document.querySelector('.modal-back') && [...document.querySelectorAll('.modal-foot .btn')].pop()?.click(); true");
    // 3. défi de la semaine : une étape réussie
    await cdp.ev("window.pianomaster.navigate('challenges')");
    await sleep(800);
    await cdp.ev("document.querySelector('[data-step=\"0\"]').click(); true");
    await cdp.waitFor('!!window.pianomaster.page?.st?.song', 8000);
    await sleep(400);
    const stepMode = await cdp.ev('window.pianomaster.page.evaluator.mode');
    await playCurrent(true);
    await sleep(600);
    const wk = await cdp.ev("window.pm.call('challenge:week')");
    R.check('Défi de la semaine : première étape réussie et enregistrée', Boolean(wk.done[wk.steps[0].id]), { mode: stepMode, done: Object.keys(wk.done) });
    await cdp.ev("document.querySelector('.modal-back') && [...document.querySelectorAll('.modal-foot .btn')].pop()?.click(); true");
  }
  const badges = (await cdp.ev("window.pm.call('stats:bundle')")).badges.map((b) => b.badge_id);
  R.check('Récompenses : examen et niveau validé', badges.includes('examen-1') && badges.includes('niveau-1'), badges);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
