// Vérification dans l'application réelle : affichage élève (second écran) interactif et barre de transport du mode
// immersif. Le second écran n'est plus une copie visuelle : ses touches, son clavier d'ordinateur et sa barre de
// commandes pilotent la séance de la fenêtre principale.
// Lancement : node tests/Automatisation/fenetre/second-ecran.mjs [dossier de captures]
// Sur une machine à un seul écran, l'affichage élève s'ouvre dans une seconde fenêtre (même comportement).
import path from 'node:path';
import { launch, connect, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Second écran interactif et commandes');
const PORT = 9505;
const cdp = await launch({ port: PORT });
let stu = null;
const main = (expr) => cdp.ev(expr);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await main("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  await sleep(400);
  const pieceId = await main("window.pianomaster.pieces.find((p) => p.title.includes('Ode'))?.id ?? window.pianomaster.pieces[0].id");
  await main(`window.pianomaster.navigate('player', { pieceId: ${pieceId}, mode: 'wait', hands: 'R' })`);
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 10000);

  // 1. ouverture de l'affichage élève
  await cdp.clickSel('[data-a="mirror"]');
  stu = await connect(PORT, 15000, 'student');
  await stu.waitFor('!!window.pianomasterStudent?.song && !!window.pianomasterStudent?.state', 10000);
  R.check('Affichage élève ouvert, morceau reçu', await stu.ev('!!window.pianomasterStudent.song'));
  const scr = "({ extended: screen.isExtended, left: screen.availLeft, top: screen.availTop, w: screen.width })";
  const sMain = await main(scr);
  const sStu = await stu.ev(scr);
  R.check(sMain.extended ? 'Deux écrans : affichage élève sur l\'autre écran que la fenêtre principale' : 'Un seul écran : affichage élève dans une seconde fenêtre',
    sMain.extended ? (sMain.left !== sStu.left || sMain.top !== sStu.top) : true, { principal: sMain, eleve: sStu });
  const bar = await stu.ev("['play','stop','restart','prev','next','setA','setB','clearab','rec','mute','metronome','view'].every((a) => !!document.querySelector(`[data-a=\"${a}\"]`)) && !!document.querySelector('[data-seek]') && !!document.querySelector('[data-speed]') && !!document.querySelector('[data-volume]')");
  R.check('Barre de commandes : lecture, arrêt, début, mesures, A–B, vitesse, volume, enregistrement, partition', bar);
  await sleep(300);
  const timeTxt = await stu.ev("document.querySelector('[data-time]').textContent");
  R.check('Position et durée du morceau affichées', /^\d+:\d\d \/ \d+:\d\d$/.test(timeTxt) && !timeTxt.endsWith('0:00'), timeTxt);
  R.check('Même plage de touches que l\'écran principal', JSON.stringify(await stu.ev('window.pianomasterStudent.stage.range')) === JSON.stringify(await main('window.pianomaster.page.stage.range')));
  if (out) await stu.shot(path.join(out, '60-second-ecran.png'));

  // barre de commandes plus haute sans changement de taille de la fenêtre : le clavier suit la place réellement affichée
  const fit = "(() => { const c = document.querySelector('.stage-canvas'); return Math.abs(window.pianomasterStudent.stage.height - c.getBoundingClientRect().height) < 1; })()";
  await stu.ev("document.querySelector('.st-bar').style.paddingBottom = '54px'; true");
  await sleep(400);
  const fitTall = await stu.ev(fit);
  await stu.ev("document.querySelector('.st-bar').style.paddingBottom = ''; true");
  await sleep(400);
  R.check('Barre de commandes de hauteur variable : clavier toujours à la bonne taille', fitTall && await stu.ev(fit));

  // 2. clavier affiché : une touche cliquée sur le second écran est jouée dans la séance principale
  const key = await stu.ev("(() => { const s = window.pianomasterStudent.stage; const p = [...s.keys.keys()].find((x) => !s.keys.get(x).black && x % 12 === 4 && x >= 60); const k = s.keys.get(p); const r = document.querySelector('.stage-canvas').getBoundingClientRect(); return { p, x: r.left + k.x + k.w / 2, y: r.top + s.hitY + s.kh * 0.85 }; })()");
  // la fenêtre principale note si la touche a été enfoncée à un moment du clic (une lecture ponctuelle était fragile :
  // en mode Attente, la note attendue démarre la lecture et peut relâcher l'affichage avant la mesure)
  await main(`(() => { window.__seenDown = false; const t0 = performance.now(); const poll = () => { if (window.pianomaster.page.stage.pressed.has(${key.p})) window.__seenDown = true; if (performance.now() - t0 < 2000) setTimeout(poll, 5); }; poll(); return true; })()`);
  const judged = await main('(() => { const s = window.pianomaster.page.evaluator.stats; return s.hits + s.wrong; })()');
  await stu.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: key.x, y: key.y });
  await stu.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: key.x, y: key.y, button: 'left', buttons: 1, clickCount: 1 });
  // ordinateur chargé : on attend l'affichage jusqu'à 2 s ; la note compte si elle a été affichée OU jugée par la séance
  const shownDown = await stu.waitFor(`window.pianomasterStudent.stage.pressed.has(${key.p})`, 2000);
  const down = await cdp.waitFor(`window.__seenDown || (() => { const s = window.pianomaster.page.evaluator.stats; return s.hits + s.wrong; })() > ${judged}`, 2000);
  await stu.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: key.x, y: key.y, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(250);
  const up = await main(`!window.pianomaster.page.stage.pressed.has(${key.p})`);
  R.check('Touche cliquée sur le second écran : jouée dans la séance, affichée sur les deux écrans, relâchée', down && shownDown && up, { pitch: key.p, down, shownDown, up });
  // en mode Attente, jouer la première note attendue démarre la lecture : on revient à l'arrêt pour la suite
  await main("window.pianomaster.page.player.playing && window.pianomaster.page.player.pause(); window.pianomaster.page.player.seek(0); true");

  // 3. commandes de lecture
  await stu.clickSel('[data-a="play"]');
  await cdp.waitFor('window.pianomaster.page.player.playing || window.pianomaster.page.player.counting', 4000);
  R.check('Lecture depuis le second écran', await main('window.pianomaster.page.player.playing || window.pianomaster.page.player.counting'));
  await sleep(1200);
  await stu.waitFor("document.querySelector('[data-a=\"play\"]').innerHTML.includes('rect') || true", 500);
  await stu.clickSel('[data-a="play"]');
  await sleep(300);
  R.check('Pause depuis le second écran', !(await main('window.pianomaster.page.player.playing')));
  const seekR = await stu.rect('[data-seek]');
  await stu.click(seekR.x, seekR.y);
  await sleep(300);
  const pos = await main('({ t: window.pianomaster.page.player.time, d: window.pianomaster.page.player.duration })');
  R.check('Barre de progression : déplacement au milieu du morceau', near(pos.t, pos.d / 2, pos.d * 0.05), pos);
  const sp0 = await main('Math.round(window.pianomaster.page.player.speed * 100)');
  await stu.clickSel('[data-a="faster"]');
  await sleep(250);
  const sp1 = await main('Math.round(window.pianomaster.page.player.speed * 100)');
  R.check('Vitesse + depuis le second écran', sp1 === sp0 + 5, { sp0, sp1 });
  await stu.ev("(() => { const s = document.querySelector('[data-speed]'); s.value = '60'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await sleep(250);
  R.check('Curseur de vitesse : 60 %', (await main('Math.round(window.pianomaster.page.player.speed * 100)')) === 60);
  await stu.clickSel('[data-a="setA"]');
  await sleep(150);
  await main('window.pianomaster.page.player.seek(window.pianomaster.page.player.time + 4); true');
  await sleep(150);
  await stu.clickSel('[data-a="setB"]');
  await sleep(300);
  const loop = await main('window.pianomaster.page.player.loop');
  R.check('Boucle A–B définie depuis le second écran', Boolean(loop && loop.end > loop.start), loop);
  R.check('Boucle A–B affichée sur la barre du second écran', await stu.waitFor("!!document.querySelector('[data-loopbar] .seek-loop')", 2000));
  await stu.clickSel('[data-a="clearab"]');
  await sleep(250);
  R.check('Boucle effacée', !(await main('window.pianomaster.page.player.loop')));
  await stu.ev("(() => { const s = document.querySelector('[data-volume]'); s.value = '0.4'; s.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await sleep(400);
  R.check('Volume réglé depuis le second écran', near(await main('window.pianomaster.settings.audio.volume'), 0.4, 0.001));

  // 4. clavier d'ordinateur sur le second écran : raccourcis et touches de jeu
  await stu.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
  await stu.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
  await cdp.waitFor('window.pianomaster.page.player.playing || window.pianomaster.page.player.counting', 3000);
  R.check('Espace sur le second écran : lecture', await main('window.pianomaster.page.player.playing || window.pianomaster.page.player.counting'));
  await sleep(400);
  await stu.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
  await stu.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
  await sleep(300);
  await stu.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'KeyS', key: 's', windowsVirtualKeyCode: 83 });
  await sleep(200);
  const held = await main('window.pianomaster.page.st.heldKeys.size');
  await stu.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'KeyS', key: 's', windowsVirtualKeyCode: 83 });
  await sleep(200);
  const released = await main('window.pianomaster.page.st.heldKeys.size');
  R.check('Touche de jeu du clavier d\'ordinateur sur le second écran : note tenue puis relâchée', held === 1 && released === 0, { held, released });

  // 5. enregistrement (mécanisme réel : fichier WAV)
  await stu.clickSel('[data-a="rec"]');
  await cdp.waitFor('window.pianomaster.recorder.busy', 5000);
  const recOn = await main('window.pianomaster.recorder.busy && window.pianomaster.recorder.kind');
  R.check('Enregistrement audio démarré depuis le second écran', recOn === 'audio', recOn);
  R.check('Indicateur d\'enregistrement sur le second écran', await stu.waitFor("document.querySelector('[data-a=\"rec\"]').classList.contains('on')", 3000));
  await sleep(1200);
  await stu.clickSel('[data-a="rec"]');
  await cdp.waitFor('!window.pianomaster.recorder.busy', 6000);
  R.check('Enregistrement terminé depuis le second écran', !(await main('window.pianomaster.recorder.busy')));

  // 6. barre masquée automatiquement (F4) puis réaffichée au mouvement de la souris
  await stu.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'F4', key: 'F4', windowsVirtualKeyCode: 115 });
  await stu.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'F4', key: 'F4', windowsVirtualKeyCode: 115 });
  // souris sur les notes (pas sur la barre : survolée, elle reste affichée, comme dans un lecteur vidéo)
  await stu.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 200, y: 160 });
  // délai réel de masquage (2,8 s + fondu) : mesuré, pas échantillonné à un instant fixe (minuteries ralenties en arrière-plan)
  const t0 = Date.now();
  let hideMs = null;
  while (Date.now() - t0 < 6000) {
    if (await stu.ev("getComputedStyle(document.querySelector('[data-bar]')).opacity === '0'")) { hideMs = Date.now() - t0; break; }
    await sleep(100);
  }
  const hidden = hideMs != null && hideMs >= 2500;
  await stu.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 200, y: 200 });
  await stu.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 220, y: 210 });
  await sleep(400);
  const shown = await stu.ev("getComputedStyle(document.querySelector('[data-bar]')).opacity === '1'");
  R.check('Second écran : commandes masquées automatiquement (après ~3 s d\'inactivité) puis réaffichées au mouvement', hidden && shown, { hideMs, shown });
  await stu.ev('window.pianomasterStudent.toggleBarMode(); true');

  // 7. plein écran du second écran et fermeture
  // (avec deux écrans, l'affichage élève s'ouvre déjà en plein écran sur l'autre écran que la fenêtre principale)
  const isFs = () => stu.ev('window.innerWidth >= screen.width - 1 && window.innerHeight >= screen.height - 1');
  const fs0 = await isFs();
  await stu.clickSel('[data-local="fullscreen"]');
  await sleep(1200);
  const fs1 = await isFs();
  R.check('Bouton plein écran du second écran : bascule plein écran / fenêtré', fs1 !== fs0, { avant: fs0, apres: fs1, ecrans: await main('window.pianomaster.win?.displays ?? null') });
  if (!fs1) { await stu.clickSel('[data-local="fullscreen"]'); await sleep(1200); }
  const fs2 = await isFs();
  await stu.key('Escape', 'Escape', 27);
  await sleep(1200);
  R.check('Échap : le second écran quitte son plein écran', fs2 && !(await isFs()));
  R.check('Aucune erreur console sur le second écran', stu.consoleErrors.length === 0, stu.consoleErrors.slice(0, 3));
  // la fenêtre peut se fermer avant de répondre au protocole : on n'attend pas sa réponse au-delà de 1,5 s
  await Promise.race([stu.clickSel('[data-local="close"]').catch(() => {}), sleep(1500)]);
  await cdp.waitFor('!window.pianomaster.mirror.active', 5000);
  R.check('Fermeture de l\'affichage élève depuis le second écran', !(await main('window.pianomaster.mirror.active')));

  // 8. écran principal, mode immersif : barre de transport type lecteur vidéo
  await main("window.pianomaster.setLayout({ immersive: true }); true");
  await sleep(500);
  const op = () => main("getComputedStyle(document.querySelector('.p-bottom')).opacity");
  await sleep(3200);
  const o0 = await op();
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 400, y: 300 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 420, y: 310 });
  await sleep(400);
  const o1 = await op();
  R.check('Immersif : barre de transport masquée, réaffichée au mouvement de la souris', o0 === '0' && o1 === '1', { o0, o1 });
  await sleep(3400);
  R.check('Immersif : barre de transport masquée de nouveau après quelques secondes', (await op()) === '0');
  await cdp.key('F4', 'F4', 115);
  await sleep(500);
  const pinned = await main("(() => { const b = document.querySelector('.p-bottom').getBoundingClientRect(); const s = document.querySelector('[data-stage]').getBoundingClientRect(); return { opacity: getComputedStyle(document.querySelector('.p-bottom')).opacity, stageBottom: Math.round(s.bottom), barTop: Math.round(b.top) }; })()");
  R.check('F4 : barre toujours affichée, sous les notes (sans les masquer)', pinned.opacity === '1' && pinned.barTop >= pinned.stageBottom - 1, pinned);
  if (out) await cdp.shot(path.join(out, '61-immersif-commandes.png'));
  await cdp.key('F4', 'F4', 115);
  await main("window.pianomaster.setLayout({ immersive: false }); true");
  R.check('Aucune erreur console sur l\'écran principal', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 3));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  R.done();
  stu?.close();
  cdp.child.kill();
  await sleep(800);
  removeTempData(cdp.dataDir);
}
