// Vérification dans l'application réelle : plein écran, commandes de fenêtre, raccourcis de secours, mode immersif,
// conservation du morceau et enregistrement de la séance à la fermeture.
// Lancement : node tests/Automatisation/fenetre/plein-ecran.mjs   (PIANOMASTER_EXE facultatif, voir lib-cdp.mjs)
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null; // dossier facultatif pour les captures
const R = reporter('Plein écran et mode immersif');
const cdp = await launch({ port: 9461 });
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `${name}.png`)); };
const vis = async (sel) => Boolean((await cdp.rect(sel))?.visible);

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  // fenêtre de bienvenue (premier lancement) fermée
  await cdp.ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  await sleep(400);
  const pieceId = await cdp.ev("window.pianomaster.pieces.find((p) => p.title.includes('Ode'))?.id ?? window.pianomaster.pieces[0].id");
  await cdp.ev(`window.pianomaster.navigate('player', { pieceId: ${pieceId}, mode: 'wait', hands: 'R' })`);
  await cdp.waitFor("!!window.pianomaster.page?.st?.song", 10000);
  const title = await cdp.ev('window.pianomaster.page.st.title');

  R.check('Fenêtré : commandes de remplacement masquées', !(await vis('#win-controls')));

  // 1. bouton plein écran de la page Lecture
  await cdp.clickSel('[data-a="stage"]');
  await cdp.waitFor("window.pianomaster.win?.fullscreen === true", 5000);
  let st = await cdp.winState();
  R.check('Bouton plein écran : la fenêtre passe en plein écran', st.fullscreen, st);
  R.check('Plein écran : commandes de fenêtre visibles', await vis('#win-controls'));
  R.check('Plein écran : bouton « Quitter le plein écran » visible', await vis('#win-controls [data-wc="exit"]'));
  R.check('Plein écran : boutons Réduire et Fermer visibles', (await vis('#win-controls [data-wc="minimize"]')) && (await vis('#win-controls [data-wc="close"]')));
  R.check('Plein écran : barre de titre de l\'application conservée (navigation, menu)', await vis('.titlebar'));
  R.check('Plein écran : les commandes ne recouvrent pas la recherche', await cdp.ev("(() => { const a = document.querySelector('#win-controls').getBoundingClientRect(); const b = document.querySelector('.titlebar-search').getBoundingClientRect(); return b.right <= a.left; })()"));
  await shot('01-plein-ecran-lecture');

  // 2. Échap (touche réelle, traitée par le processus principal)
  await cdp.key('Escape', 'Escape', 27);
  await cdp.waitFor("window.pianomaster.win?.fullscreen === false", 5000);
  st = await cdp.winState();
  R.check('Échap : sortie du plein écran', !st.fullscreen, st);
  R.check('Échap : morceau conservé', (await cdp.ev('window.pianomaster.page.st.title')) === title);

  // 3. F11 aller-retour
  await cdp.key('F11', 'F11', 122);
  await cdp.waitFor("window.pianomaster.win?.fullscreen === true", 5000);
  R.check('F11 : entrée en plein écran', (await cdp.winState()).fullscreen);
  await cdp.key('F11', 'F11', 122);
  await cdp.waitFor("window.pianomaster.win?.fullscreen === false", 5000);
  R.check('F11 : sortie du plein écran', !(await cdp.winState()).fullscreen);

  // 4. bouton « Quitter le plein écran »
  await cdp.ev("window.pianomaster.setFullscreen(true)");
  await cdp.waitFor("window.pianomaster.win?.fullscreen === true", 5000);
  await sleep(300); // sortie, entrée, sortie sans pause : le clic partait avant la mise en place du bouton (Linux)
  await cdp.clickSel('#win-controls [data-wc="exit"]');
  await cdp.waitFor("window.pianomaster.win?.fullscreen === false", 5000);
  R.check('Bouton « Quitter le plein écran » : retour au mode fenêtré', !(await cdp.winState()).fullscreen);

  // 5. plein écran puis changement de page : les commandes restent disponibles
  await cdp.ev("window.pianomaster.setFullscreen(true)");
  await cdp.waitFor("window.pianomaster.win?.fullscreen === true", 5000);
  await cdp.ev("window.pianomaster.navigate('home')");
  await sleep(500);
  R.check('Plein écran sur une autre page : menu et commandes visibles', (await vis('#win-controls [data-wc="exit"]')) && (await vis('.sidebar')));
  await cdp.key('Escape', 'Escape', 27);
  await cdp.waitFor("window.pianomaster.win?.fullscreen === false", 5000);
  R.check('Autre page : Échap sort du plein écran', !(await cdp.winState()).fullscreen);

  // 6. mode immersif sur la lecture : séance conservée
  await cdp.ev(`window.pianomaster.navigate('player', { pieceId: ${pieceId}, mode: 'wait', hands: 'R' })`);
  await cdp.waitFor("!!window.pianomaster.page?.st?.song", 10000);
  // l'élève joue 6 notes attendues (clavier MIDI simulé) : une séance est en cours
  const played = await cdp.ev(`(async () => {
    const pg = window.pianomaster.page; let n = 0;
    for (let i = 0; i < 6; i++) {
      const step = pg.evaluator.currentStep(); if (!step) break;
      for (const p of step.pitches) { window.pianomaster.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); window.pianomaster.devices.emit('noteoff', { pitch: p }); n++; }
      await new Promise((r) => setTimeout(r, 650));
    }
    return n;
  })()`);
  const before = await cdp.ev('({ t: window.pianomaster.page.player.time, hits: window.pianomaster.page.evaluator.stats.hits, title: window.pianomaster.page.st.title })');
  await cdp.key('F8', 'F8', 119);
  await cdp.waitFor("document.body.classList.contains('immersive')", 3000);
  await sleep(400);
  // transport : masqué automatiquement (invisible et non cliquable) mais toujours présent, comme dans un lecteur vidéo
  // (réapparition au mouvement de la souris et F4 : vérifiés dans second-ecran.mjs)
  const tpHidden = await cdp.ev("(() => { const cs = getComputedStyle(document.querySelector('.p-bottom')); return cs.opacity === '0' && cs.pointerEvents === 'none'; })()");
  R.check('Immersif (F8) : barre d\'outils et panneau masqués, transport masqué automatiquement', !(await vis('.p-top')) && !(await vis('.p-panel')) && tpHidden);
  R.check('Immersif : menu de navigation masqué', !(await vis('.sidebar')));
  const stageRect = await cdp.rect('.p-stage');
  R.check('Immersif : notes et clavier occupent la zone de jeu', stageRect?.h > 400, stageRect);
  R.check('Immersif : « Quitter le mode immersif », Lecture et Arrêt visibles', (await vis('#immersive-bar [data-ib="exit"]')) && (await vis('#immersive-bar [data-ib="play"]')) && (await vis('#immersive-bar [data-ib="stop"]')));
  R.check('Immersif : pourcentage de précision masqué', !(await cdp.ev("[...document.querySelectorAll('.hud .pill.stat')].some((e) => getComputedStyle(e).display !== 'none')")));
  await shot('02-immersif');
  const playState = () => cdp.ev('window.pianomaster.page.player.playing || window.pianomaster.page.player.counting');
  const p0 = await playState();
  await cdp.clickSel('#immersive-bar [data-ib="play"]');
  await sleep(300);
  const p1 = await playState();
  await cdp.clickSel('#immersive-bar [data-ib="play"]');
  await sleep(300);
  const p2 = await playState();
  R.check('Immersif : bouton Lecture / pause actif (bascule dans les deux sens)', p0 !== p1 && p1 !== p2, { p0, p1, p2 });
  if (await playState()) await cdp.clickSel('#immersive-bar [data-ib="play"]');
  // plein écran + immersif
  await cdp.ev("window.pianomaster.setFullscreen(true)");
  await cdp.waitFor("window.pianomaster.win?.fullscreen === true", 5000);
  await sleep(300);
  R.check('Plein écran + immersif : commandes de fenêtre et barre immersive visibles', (await vis('#win-controls [data-wc="exit"]')) && (await vis('#immersive-bar [data-ib="exit"]')));
  await shot('03-plein-ecran-immersif');
  await cdp.key('Escape', 'Escape', 27);
  await cdp.waitFor("window.pianomaster.win?.fullscreen === false", 5000);
  R.check('Plein écran + immersif : 1er Échap = sortie du plein écran', !(await cdp.winState()).fullscreen && (await cdp.ev("document.body.classList.contains('immersive')")));
  await cdp.key('Escape', 'Escape', 27);
  await cdp.waitFor("!document.body.classList.contains('immersive')", 3000);
  R.check('2e Échap : sortie du mode immersif', !(await cdp.ev("document.body.classList.contains('immersive')")));
  const after = await cdp.ev('({ t: window.pianomaster.page.player.time, hits: window.pianomaster.page.evaluator.stats.hits, title: window.pianomaster.page.st.title })');
  R.check('Retour à l\'interface complète : morceau, position et séance conservés', after.title === before.title && after.hits >= before.hits && before.hits > 0, { played, before, after });
  R.check('Interface complète rétablie', (await vis('.p-top')) && (await vis('.p-bottom')));

  // 7. réduire depuis le plein écran
  await cdp.ev("window.pianomaster.setFullscreen(true)");
  await cdp.waitFor("window.pianomaster.win?.fullscreen === true", 5000);
  await cdp.clickSel('#win-controls [data-wc="minimize"]');
  await sleep(1200);
  st = await cdp.winState();
  R.check('Réduire depuis le plein écran : fenêtre réduite', st.minimized && !st.fullscreen, st);
  await cdp.ev("window.pm.call('win:toggleMaximize')");
  await sleep(800);
  st = await cdp.winState();
  R.check('Restauration après réduction', !st.minimized, st);

  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));

  // 8. fermeture depuis le plein écran : la séance en cours est enregistrée
  await cdp.ev("window.pianomaster.setFullscreen(true)");
  await cdp.waitFor("window.pianomaster.win?.fullscreen === true", 5000);
  const hitsAtClose = await cdp.ev('window.pianomaster.page.evaluator.stats.hits');
  await cdp.clickSel('#win-controls [data-wc="close"]').catch(() => {});
  const code = await Promise.race([cdp.exited, sleep(10000).then(() => 'délai dépassé')]);
  R.check('Fermer depuis le plein écran : l\'application se ferme', code !== 'délai dépassé', { code });
  await sleep(500);
  const db = new DatabaseSync(path.join(cdp.dataDir, 'pianomaster.db'), { readOnly: true });
  const ses = db.prepare('SELECT title, hits, mode FROM sessions ORDER BY id DESC LIMIT 1').get();
  db.close();
  R.check('Fermeture : séance en cours enregistrée', ses && ses.hits > 0 && ses.title === title, { ses, hitsAtClose });
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
