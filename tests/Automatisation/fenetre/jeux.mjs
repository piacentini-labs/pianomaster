// Vérification dans l'application réelle : jeux musicaux (partie complète, score enregistré, niveau débloqué, Simon,
// erreur corrigée), séance de révision, statistiques des jeux.
// Lancement : node tests/Automatisation/fenetre/jeux.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Jeux et révision');
const cdp = await launch({ port: 9474 });
const ev = (e) => cdp.ev(e);
const shot = async (n) => { if (out) await cdp.shot(path.join(out, `${n}.png`)); };
const tapJs = "const d = window.pianomaster.devices; const w = (ms) => new Promise((r) => setTimeout(r, ms)); const tap = async (p) => { d.emit('noteon', { pitch: p, velocity: 90 }); await w(40); d.emit('noteoff', { pitch: p }); await w(40); };";

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  await ev("window.pianomaster.navigate('games')");
  await sleep(600);
  R.check('Jeux : 20 jeux listés', (await ev("document.querySelectorAll('[data-play]').length")) === 20);
  await shot('90-jeux');
  // 1. Puzzle du clavier, niveau 1 : toutes les manches justes
  await ev("document.querySelector('[data-play=\"puzzle\"]').click(); true");
  await sleep(500);
  const puzzle = await ev(`(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); const S = window.pianomaster.page.state;
    // 1.5 : après une bonne réponse, l'explication reste affichée 1,3 s (0,9 s avant) pour pouvoir la lire
    for (let i = 0; i < 12 && !S.play.done; i++) { const st = S.play.rounds[S.play.k]; [...document.querySelectorAll('[data-choice]')].find((b) => b.dataset.choice === st.answer).click(); await w(1600); }
    await w(600); return { done: S.play.done, correct: S.play.correct, points: S.play.points }; })()`);
  R.check('Puzzle : partie complète, 10 / 10, points comptés', puzzle.done && puzzle.correct === 10 && puzzle.points === 100, puzzle);
  const res = await ev("window.pm.call('games:list', { game: 'puzzle' })");
  R.check('Résultat enregistré dans le profil', res.length === 1 && res[0].score === 10 && res[0].total === 10 && res[0].level === 1, res[0]);
  // 1.5 : le bouton du niveau suivant s'appelle « nextlevel » (« next » désigne désormais « Question suivante »)
  R.check('Niveau 2 débloqué (bouton « Niveau 2 »)', await ev("!!document.querySelector('[data-a=\"nextlevel\"]')"));
  await shot('91-jeu-fin');
  // 2. Détective : une erreur → correction expliquée. Hypothèse modifiée en 1.5 (demande explicite de l'utilisateur) :
  // la manche ne passe PLUS automatiquement à la suivante ; elle reste ouverte avec « Voir la réponse » (touche attendue
  // marquée), « Réessayer » et « Question suivante », et c'est l'élève qui décide de continuer.
  await ev("window.pianomaster.page.state.start('detective', 1)");
  await sleep(500);
  const det = await ev(`(async () => { ${tapJs} const S = window.pianomaster.page.state; const st = S.play.rounds[0];
    await tap(60 + ((st.pc + 1) % 12)); await w(300);
    const fb = document.querySelector('[data-feedback]').textContent;
    await w(2400); const stayed = S.play.k === 0;
    document.querySelector('[data-actions] [data-a="reveal"]').click(); await w(100);
    const mark = document.querySelectorAll('.mark-target').length;
    document.querySelector('[data-actions] [data-a="next"]').click(); await w(300);
    return { fb, mark, stayed, k: S.play.k, correct: S.play.correct }; })()`);
  R.check('Détective : erreur expliquée, manche maintenue, touche attendue marquée sur demande, suite au choix de l\'élève', /au lieu de/.test(det.fb) && det.stayed && det.mark >= 1 && det.k === 1 && det.correct === 0, det);
  // 3. Simon : trois séquences réussies puis une erreur → score 5 (la séquence est montrée ; « Voir le bilan » termine)
  await ev("window.pianomaster.page.state.start('simon', 1)");
  await sleep(400);
  const simon = await ev(`(async () => { ${tapJs} const S = window.pianomaster.page.state;
    for (let k = 0; k < 3; k++) { await w(2600 + k * 600); for (const p of S.play.rounds[S.play.k].notes) await tap(p); await w(1600); }
    await w(3400); await tap(S.play.rounds[S.play.k].notes[0] === 72 ? 60 : 72); await w(600);
    document.querySelector('[data-actions] [data-a="finish"]').click(); await w(1500);
    return { done: S.play.done, k: S.play.k }; })()`);
  const sres = await ev("window.pm.call('games:list', { game: 'simon' })");
  R.check('Simon : séquences de 3, 4 et 5 notes réussies, score 5 enregistré', simon.done && sres[0]?.score === 5, { simon, score: sres[0]?.score });
  // 4. Révision
  await ev("window.pianomaster.navigate('revision')");
  await sleep(800);
  const rev = await ev("({ n: document.querySelectorAll('.revision-item').length, kinds: [...document.querySelectorAll('.revision-item .chip:first-child')].map((c) => c.textContent) })");
  R.check('Révision : séance moyenne de 5 activités (mise en route … synthèse)', rev.n === 5 && /Pour commencer/.test(rev.kinds[0]) && /Synthèse/.test(rev.kinds[4]), rev);
  await ev("(() => { const s = document.querySelector('[data-o=\"duration\"]'); s.value = 'short'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await sleep(700);
  R.check('Révision : durée courte = 3 activités', (await ev("document.querySelectorAll('.revision-item').length")) === 3);
  await ev("document.querySelector('[data-go=\"0\"]').click(); true");
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 8000);
  R.check('Révision : la première activité s\'ouvre dans le lecteur', await ev("window.pianomaster.route === 'player' && /Révision/.test(window.pianomaster.page.st.title)"));
  await shot('92-revision');
  // 5. Statistiques : jeux
  await ev("window.pianomaster.navigate('stats')");
  await sleep(900);
  R.check('Statistiques : résultats des jeux affichés', await ev("/Le puzzle du clavier/.test(document.getElementById('view').innerText) && /Simon musical/.test(document.getElementById('view').innerText)"));
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
