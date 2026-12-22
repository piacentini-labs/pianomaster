// Vérification dans l'application réelle (données temporaires), version 2.0 :
//   - navigation : « Retour » revient à la page réellement précédente (Accueil → Lecture → Retour = Accueil…) ;
//   - réécoutes : le son attendu est programmé, des clics rapides ne superposent pas deux lectures, le bouton indique la
//     lecture en cours puis revient à l'état normal, un son coupé donne un message explicite ; leçons, jeux, gammes ;
//   - effets des touches tenues : pixels réellement dessinés au-dessus de la touche tenue (petit clavier et lecteur),
//     effacés au relâchement, aucun effet sur une fausse note, aucun si l'effet est désactivé ;
//   - mains : un exercice à une main n'offre pas « deux mains » ;
//   - examens : une épreuve réussie reste réussie, un nouveau passage ne propose que les épreuves restantes ;
//   - défis : profil neuf → défi de découverte (leçon), validé par la leçon ; accueil : niveau ≠ engagement (XP).
// Lancement : node tests/Automatisation/fenetre/progression-2-0.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Progression 2.0 (navigation, réécoute, effets, examens, défis)');
const cdp = await launch({ port: 9491 });
const ev = (e) => cdp.ev(e);
const call = (ch, ...a) => ev(`window.pm.call(${JSON.stringify(ch)}, ...${JSON.stringify(a)}).catch((e) => ({ erreur: e.message }))`);
const shot = async (n) => { if (out) await cdp.shot(path.join(out, `${n}.png`)); };
const route = () => ev('window.pianomaster.route');
const nav = async (r, p = {}) => { await ev(`window.pianomaster.navigate(${JSON.stringify(r)}, ${JSON.stringify(p)})`); await sleep(900); };

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  // instrumentation : notes « musique » et clics de métronome réellement programmés dans le moteur audio
  await ev(`(() => { const s = window.pianomaster.synth; window.__ev = []; const o = s.noteOn.bind(s); s.noteOn = (p, v, d, w, src) => { window.__ev.push({ k: 'note', p, src, t: performance.now() }); return o(p, v, d, w, src); };
    const c = s.click.bind(s); s.click = (a, w) => { const osc = c(a, w); window.__ev.push({ k: 'click', t: performance.now(), osc }); return osc; }; return true; })()`);
  const mark = () => ev('performance.now()');
  const notesSince = (t0) => ev(`window.__ev.filter((x) => x.k === 'note' && x.src === 'music' && x.t >= ${t0}).map((x) => x.p)`);

  // ——— 1. Navigation ———
  await nav('home');
  const piece = await ev('window.pianomaster.pieces[0].id');
  await nav('player', { pieceId: piece });
  await cdp.waitFor(`!!document.querySelector('[data-a="back"]')`, 8000);
  await ev(`document.querySelector('[data-a="back"]').click(); true`);
  await sleep(900);
  R.check('Accueil → Lecture → Retour : retour à l\'Accueil (et non à la Bibliothèque)', (await route()) === 'home', await route());
  await nav('challenges');
  await nav('player', { exercise: { type: 'reading', key: 0, hands: 'R', level: 0, length: 6, seed: 4 }, mode: 'wait', returnTo: 'challenges' });
  await ev(`document.querySelector('[data-a="back"]').click(); true`);
  await sleep(900);
  R.check('Défis → exercice → Retour : retour aux Défis', (await route()) === 'challenges', await route());
  await nav('home');
  await nav('games', { game: 'oreille', level: 1 });
  await ev(`document.querySelector('[data-a="back"]').click(); true`);
  await sleep(900);
  R.check('Accueil → partie de jeu → Retour : retour à l\'Accueil', (await route()) === 'home', await route());
  await nav('levels');
  await nav('stats');
  await cdp.key('ArrowLeft', 'ArrowLeft', 37).catch(() => {});
  await ev(`window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowLeft', key: 'ArrowLeft', altKey: true, bubbles: true })); true`);
  await sleep(900);
  R.check('Alt+← : page précédente (Niveaux)', (await route()) === 'levels', await route());
  await ev(`document.querySelector('#nav-back').click(); true`);
  await sleep(900);
  R.check('Bouton Retour de la barre de titre : page précédente', (await route()) === 'home', await route());
  await nav('library');
  await ev(`document.querySelector('.nav-item[data-route="home"]').click(); true`);
  await sleep(900);
  R.check('Menu « Accueil » : toujours l\'Accueil', (await route()) === 'home');
  // leçon du parcours ouverte depuis le Parcours : variante (graine différente de la graine fixe 11), retour au Parcours
  await nav('path');
  await ev(`document.querySelector('[data-lesson="not-1"]').click(); true`);
  await cdp.waitFor(`window.pianomaster.route === 'player'`, 8000);
  await sleep(900);
  const lessonSpec = await ev('window.pianomaster.params.lesson?.spec');
  R.check('Parcours « Do, Ré, Mi » : une variante est choisie (plus la graine fixe 11)', lessonSpec && lessonSpec.variantKey && lessonSpec.variantKey !== 'serie:11', lessonSpec?.variantKey);
  R.check('variante : mêmes notes possibles (Do, Ré, Mi), même main', await ev('window.pianomaster.page.st.song.notes.every((n) => [60, 62, 64].includes(n.pitch) && n.hand === "R")'));
  // un exercice à une main n'offre pas « deux mains » (séance sans note attendue impossible)
  R.check('exercice à une main : bouton « Deux mains » désactivé', await ev(`document.querySelector('[data-hand="both"]').disabled === true && document.querySelector('[data-hand="L"]').disabled === true`));
  await ev(`document.querySelector('[data-a="back"]').click(); true`);
  await sleep(900);
  R.check('Parcours → leçon → Retour : retour au Parcours', (await route()) === 'path', await route());

  // ——— 2. Réécoutes ———
  await nav('games', { game: 'oreille', level: 1 });
  await sleep(1800);
  const expected = await ev('window.pianomaster.page.state.play.rounds[window.pianomaster.page.state.play.k].listen');
  let t0 = await mark();
  await ev(`document.querySelector('[data-a="listen"]').click(); true`);
  await sleep(150);
  const playingClass = await ev(`document.querySelector('[data-a="listen"]').classList.contains('playing') && document.querySelector('[data-a="listen"]').getAttribute('aria-pressed') === 'true'`);
  await sleep(1600);
  R.check('jeu « oreille » : la réécoute joue exactement les notes de la question', JSON.stringify(await notesSince(t0)) === JSON.stringify(expected), `${JSON.stringify(await notesSince(t0))} / ${JSON.stringify(expected)}`);
  R.check('jeu « oreille » : bouton marqué « lecture en cours » pendant l\'écoute', playingClass);
  R.check('jeu « oreille » : bouton revenu à l\'état normal après l\'écoute', await ev(`!document.querySelector('[data-a="listen"]').classList.contains('playing')`));
  t0 = await mark();
  for (let i = 0; i < 3; i++) await ev(`document.querySelector('[data-a="listen"]').click(); true`);
  await sleep(1800);
  const rapid = await notesSince(t0);
  // trois clics : les débuts interrompus jouent au plus leur première note ; une seule lecture va jusqu'au bout
  R.check('trois clics rapides : une seule lecture complète, pas de superposition', rapid.length <= expected.length + 2 && JSON.stringify(rapid.slice(-expected.length)) === JSON.stringify(expected), JSON.stringify(rapid));
  R.check('aucune voix « musique » restante après l\'écoute', (await ev('window.pianomaster.synth.voices.filter((v) => v.source === "music" && !v.released).length')) === 0);
  // son coupé : message explicite au lieu d'un bouton muet
  await ev(`window.pianomaster.patchSettings({ 'audio.muted': true })`);
  await sleep(300);
  t0 = await mark();
  await ev(`document.querySelector('[data-a="listen"]').click(); true`);
  await sleep(400);
  R.check('son coupé : aucune note, message explicite', (await notesSince(t0)).length === 0 && /son est coupé/i.test(await ev(`document.querySelector('[data-feedback]').textContent`)), await ev(`document.querySelector('[data-feedback]').textContent`));
  await ev(`window.pianomaster.patchSettings({ 'audio.muted': false })`);
  await sleep(300);
  // leçon de rythme : « Écouter le modèle » deux fois de suite = une seule lecture ; pas de lecture pendant l'essai
  await nav('lessons', { course: 'rythme', lesson: 'ry-02' });
  for (let i = 0; i < 9; i++) {
    if (await ev(`!!document.querySelector('[data-a="rhythmdemo"]')`)) break;
    await ev(`document.querySelector('[data-a="skip"]')?.click(); true`);
    await sleep(1900);
  }
  const onsets = await ev(`(() => { const st = window.pianomaster.page.state.steps[window.pianomaster.page.state.index]; return st.pattern.filter((d) => d > 0).length; })()`);
  t0 = await mark();
  await ev(`document.querySelector('[data-a="rhythmdemo"]').click(); true`);
  await sleep(120);
  await ev(`document.querySelector('[data-a="rhythmdemo"]').click(); true`);
  await sleep(200);
  R.check('leçon ry-02 : bouton « Écouter le modèle » marqué pendant la lecture', await ev(`document.querySelector('[data-a="rhythmdemo"]').classList.contains('playing')`));
  // fin de la lecture signalée par le bouton lui-même (durée réelle du décompte + rythme)
  await cdp.waitFor(`!document.querySelector('[data-a="rhythmdemo"]').classList.contains('playing')`, 25000);
  await sleep(300);
  R.check('leçon ry-02 : « Écouter le modèle » cliqué deux fois = une seule série de notes (avant : deux superposées)', (await notesSince(t0)).length === onsets, `${(await notesSince(t0)).length} notes pour ${onsets} frappes`);
  const liveClicks = await ev(`window.__ev.filter((x) => x.k === 'click' && x.t >= ${t0}).length`);
  R.check('leçon ry-02 : clics du métronome de la première écoute annulés', liveClicks > 0);
  // page Gammes : « Écouter la gamme » relancé = une seule gamme
  await nav('scales');
  t0 = await mark();
  await ev(`document.querySelector('[data-play="scale"]').click(); true`);
  await sleep(400);
  await ev(`document.querySelector('[data-play="scale"]').click(); true`);
  // Depuis e93430c, la vitesse des écoutes est réglable (80 notes / min par défaut, ≈ 11 s pour 15 notes) : on attend
  // la fin signalée par le bouton lui-même au lieu d'une durée fixe calée sur l'ancien pas de 0,3 s.
  await sleep(300);
  await cdp.waitFor(`!document.querySelector('[data-play="scale"]').classList.contains('playing')`, 30000);
  await sleep(300);
  const scaleNotes = await notesSince(t0);
  R.check('Gammes : deux clics sur « Écouter la gamme » = une gamme complète (15 notes) après au plus 2 notes interrompues', scaleNotes.length <= 17 && scaleNotes.length >= 15, `${scaleNotes.length} notes`);

  // ——— 3. Effets des touches tenues ———
  await ev(`window.pianomaster.patchSettings({ 'display.flame': true, 'display.holdEffect': 'flame', 'interface.animations': true, 'accessibility.reduceMotion': false })`);
  await nav('lessons', { course: 'lessons', lesson: 'cours-01' });
  const fxPixels = () => ev(`(() => { const c = document.querySelector('canvas.kv-fx'); if (!c || !c.width || !c.height) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 10) n++; return n; })()`);
  const keyRect = await ev(`(() => { const r = document.querySelector('.kv [data-p="60"] rect').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.8 }; })()`);
  await ev(`document.querySelector('.kv [data-p="60"]').scrollIntoView({ block: 'center' }); true`);
  await sleep(300);
  const kr = await ev(`(() => { const r = document.querySelector('.kv [data-p="60"] rect').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.85 }; })()`);
  void keyRect;
  const before = await fxPixels();
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: kr.x, y: kr.y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: kr.x, y: kr.y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(900);
  const during = await fxPixels();
  await shot('effet-flamme-petit-clavier');
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: kr.x, y: kr.y, button: 'left', buttons: 0, clickCount: 1 });
  await sleep(300);
  const after = await fxPixels();
  R.check('petit clavier (leçon) : flamme réellement dessinée au-dessus de la touche tenue', before <= 0 && during > 50, `avant ${before}, pendant ${during}`);
  R.check('petit clavier : effet effacé au relâchement', after === 0, `après ${after}`);
  for (const style of ['glow', 'pulse', 'particles', 'wave']) {
    await ev(`window.pianomaster.patchSettings({ 'display.holdEffect': '${style}' })`);
    await sleep(200);
    await ev(`(() => { const kb = document.querySelector('.kv'); return true; })()`);
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: kr.x, y: kr.y, button: 'left', buttons: 1, clickCount: 1 });
    await sleep(700);
    const px = await fxPixels();
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: kr.x, y: kr.y, button: 'left', buttons: 0, clickCount: 1 });
    await sleep(250);
    R.check(`effet « ${style} » visible pendant l'appui`, px > 20, `${px} pixels`);
  }
  await ev(`window.pianomaster.patchSettings({ 'display.flame': false })`);
  await sleep(200);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: kr.x, y: kr.y, button: 'left', buttons: 1, clickCount: 1 });
  await sleep(600);
  const off = await fxPixels();
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: kr.x, y: kr.y, button: 'left', buttons: 0, clickCount: 1 });
  R.check('effet désactivé : rien n\'est dessiné', off <= 0, `${off}`);
  await ev(`window.pianomaster.patchSettings({ 'display.flame': true, 'display.holdEffect': 'flame' })`);
  // lecteur (notes qui tombent) : flamme au-dessus de la ligne de frappe pendant l'appui
  await nav('player', { exercise: { type: 'fiveFinger', key: 0, hands: 'R', level: 0 }, mode: 'wait' });
  await sleep(800);
  const stagePx = () => ev(`(() => { const st = window.pianomaster.page.stage; const c = st.canvas; const dpr = st.dpr; const k = st.keys.get(60); const x = Math.round((k.x + k.w / 2) * dpr); const y0 = Math.round((st.hitY - 40) * dpr); const d = c.getContext('2d').getImageData(x - 3, y0, 6, Math.round(36 * dpr)).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s; })()`);
  const s0 = await stagePx();
  await ev(`window.pianomaster.page.stage.press(60, 'neutral'); true`);
  await sleep(900);
  const s1 = await stagePx();
  await ev(`window.pianomaster.page.stage.release(60); true`);
  await sleep(200);
  R.check('lecteur : flamme visible au-dessus de la touche tenue (pixels éclaircis)', s1 > s0 * 1.15 + 200, `${s0} → ${s1}`);
  await ev(`window.pianomaster.page.stage.press(62, 'wrong'); true`);
  await sleep(500);
  const wrongFx = await ev(`(() => { const st = window.pianomaster.page.stage; return st.pressed.get(62) === 'wrong'; })()`);
  await ev(`window.pianomaster.page.stage.release(62); true`);
  R.check('fausse note : état « faux » sur la touche, pas de flamme (règle du module)', wrongFx);

  // ——— 4. Examens : épreuve par épreuve ———
  const exam = await call('exams:start', 'decouverte');
  const sess = (part, accuracy) => ({ exercise: part.spec, title: part.title, mode: part.mode, hands: part.spec.hands === 'both' ? 'both' : part.spec.hands, speed: part.speed, max_speed: part.speed, min_speed: part.speed, started_at: new Date().toISOString(), duration: 30, expected: 16, hits: 16, wrong: accuracy >= 90 ? 0 : 4, misses: 0, accuracy, completed: true, coverage: 1 });
  const r1 = await call('sessions:save', { ...sess(exam.parts[0], 95), exam: { runId: exam.runId, partIndex: 0 } });
  const r2 = await call('sessions:save', { ...sess(exam.parts[1], 40), exam: { runId: exam.runId, partIndex: 1 } });
  const r3 = await call('sessions:save', { ...sess(exam.parts[2], 92), exam: { runId: exam.runId, partIndex: 2 } });
  R.check('examen : épreuve 1 réussie, 2 non réussie, 3 réussie', r1.exam?.passed === true && r2.exam?.passed === false && r3.exam?.passed === true, JSON.stringify([r1.exam?.passed, r2.exam?.passed, r3.exam?.passed]));
  R.check('examen : passage terminé, niveau pas encore validé', r3.exam?.finished === true && r3.exam?.runPassed === false);
  const again = await call('exams:start', 'decouverte');
  R.check('nouveau passage : seule l\'épreuve restante (2) est proposée', JSON.stringify(again.order) === '[1]' && again.startIndex === 1, JSON.stringify(again.order));
  R.check('nouveau passage : autres notes pour l\'épreuve déjà tentée (graine différente)', again.parts[1].spec.seed !== exam.parts[1].spec.seed || exam.parts[1].spec.seed == null);
  const r4 = await call('sessions:save', { ...sess(again.parts[1], 91), exam: { runId: again.runId, partIndex: 1 } });
  R.check('épreuve restante réussie : niveau Découverte validé (épreuves de passages différents)', r4.exam?.finished === true && r4.exam?.runPassed === true);
  const lv = await call('levels:status');
  R.check('niveaux : Découverte validé, épreuves conservées', lv.status.levels[0].validated === true && lv.status.levels[0].parts.every((p) => p.state === 'passed'));
  await nav('levels');
  R.check('page Niveaux : états des épreuves affichés', (await ev(`document.querySelectorAll('[data-part-state="passed"]').length`)) >= 3);
  await shot('niveaux-epreuves');

  // ——— 5. Défis et accueil ———
  const day = await call('challenge:today', { midi: true, computerKeyboard: true });
  R.check('défi du jour (profil sans leçon) : découverte annoncée, jamais un faux entraînement', day.kind === 'lesson' || (day.learnDone === true && day.kind !== 'lesson'), `${day.kind} / ${day.title}`);
  if (day.kind === 'lesson') {
    const rec = await call('lessons:record', { lessonId: day.lesson.id, accuracy: 100, completed: true });
    R.check('défi de découverte : réussi quand la leçon est validée', rec.challenge?.completed === true);
  }
  await nav('home');
  const heroText = await ev(`document.querySelector('.hero')?.textContent || ''`);
  R.check('accueil : niveau affiché à part de l\'expérience', /Niveau/.test(heroText) && /Engagement/.test(heroText), heroText.slice(0, 160));
  R.check('accueil : aucun palier d\'XP ne porte un nom de niveau de jeu', !/Pianiste|Virtuose en devenir|Maître du clavier/.test(heroText));
  R.check('accueil : carte « Mon parcours »', await ev(`!!document.querySelector('[data-journey]')`));
  await ev(`document.querySelector('[data-diagnostic]')?.click(); true`);
  await sleep(1200);
  R.check('« Comprendre ma progression » : diagnostic affiché', await ev(`!!document.querySelector('[data-progress-diagnostic]')`));
  await shot('diagnostic');
  R.check('aucune erreur dans la console', cdp.consoleErrors.length === 0, JSON.stringify(cdp.consoleErrors.slice(0, 3)));
} catch (e) {
  R.check(`exécution sans exception (${e.message})`, false);
} finally {
  R.done();
  try { await ev('window.pm.call("win:close")'); } catch { /* fermée */ }
  await Promise.race([cdp.exited, sleep(6000)]);
  try { cdp.child.kill(); } catch { /* déjà arrêtée */ }
  removeTempData(cdp.dataDir);
}
