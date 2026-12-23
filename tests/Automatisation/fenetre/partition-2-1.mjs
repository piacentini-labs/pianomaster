// Vérification dans l'application réelle (données isolées) : version 2.1 — lancement et protection des
// données, puis partition défilante (prototype) : affichage, lien écrit ↔ attendu, mode Attente, fausse note, arrêt
// puis reprise (mode Jeu), passage d'un mode à l'autre, choix conservé, morceau sans partition vérifiée, fin de morceau.
// Les notes sont SIMULÉES (événements MIDI émis dans l'application) : ce n'est pas un essai sur un clavier physique.
// Lancement : node tests/Automatisation/fenetre/partition-2-1.mjs [dossier-captures]
import fs from 'node:fs';
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';
const VERSION = JSON.parse(fs.readFileSync('src/package.json', 'utf8')).version;

const out = process.argv[2] || null;
const R = reporter('Version 2.1 : lancement et partition défilante');
const cdp = await launch({ port: 9480 });
const ev = (x) => cdp.ev(x);
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `${name}.png`)); };
const PG = 'window.pianomaster.page';

/** Joue les étapes attendues (mode Attente) : `n` étapes, ou jusqu'à la fin. */
const playSteps = (n = 9999) => ev(`(async () => {
  const ctx = window.pianomaster; const pg = ctx.page; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let done = 0;
  for (; done < ${n}; done++) {
    const step = pg.evaluator.currentStep(); if (!step) break;
    while (pg.player.playing && step.time - pg.player.time > 0.35) await sleep(15);
    for (const p of step.pitches) ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null });
    await sleep(50);
    for (const p of step.pitches) ctx.devices.emit('noteoff', { pitch: p });
    await sleep(30);
  }
  return done;
})()`);
/** Pixels non vides dessinés sur le canevas de la partition (preuve que le dessin a lieu, pas seulement le calcul). */
const inked = () => ev(`(() => { const c = document.querySelector('[data-sheet]'); const g = c.getContext('2d'); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i] < 120 && d[i + 1] < 120 && d[i + 2] < 140) n++; return n; })()`);

try {
  // ——— A. Lancement et protection des données ———
  R.check('Interface principale atteinte (accueil)', await cdp.waitFor("window.pianomaster.route === 'home' && !!document.querySelector('#view')", 10000));
  const info = await ev("window.pm.call('app:info')");
  R.check('Version du projet annoncée par l\'application', info.candidate === false && info.version === VERSION, info.version);
  R.check('Données dans le dossier d\'essai isolé (jamais %APPDATA%\\PianoMaster)', path.resolve(info.dataDir) === path.resolve(cdp.dataDir), info.dataDir);
  const badge = await ev("document.querySelector('.candidate-badge')?.textContent || ''");
  R.check('Aucune mention « Version d\'essai »', badge === '', badge);
  const logs = fs.readdirSync(path.join(cdp.dataDir, 'Journaux')).map((f) => fs.readFileSync(path.join(cdp.dataDir, 'Journaux', f), 'utf8')).join('\n');
  R.check('Journal de démarrage écrit (version, dossier, données personnelles non utilisées)', logs.includes(`Démarrage de PianoMaster ${VERSION} `) && /"personalData":false/.test(logs), logs.split('\n').find((l) => /Démarrage/.test(l))?.slice(0, 160));
  const res = await ev("(async () => { await document.fonts.ready; await document.fonts.load('20px \"Noto Music\"'); const icon = await fetch(document.querySelector('link[rel~=icon]')?.href || 'about:blank').then((r) => r.ok).catch(() => null); return { font: document.fonts.check('20px \"Noto Music\"'), css: [...document.styleSheets].length, icon }; })()");
  R.check('Ressources chargées : police musicale Noto Music, feuille de style', res.font === true && res.css > 0, res);
  await shot('01-accueil');

  // ——— B. Partition défilante : morceau à deux mains (pièce PianoMaster) ———
  const seed = await ev("window.pm.call('library:seedCatalog', ['deb-valse-do', 'mut-mozart-k2'])");
  await ev('window.pianomaster.refreshLibrary()');
  const pieces = await ev("window.pianomaster.pieces.filter((p) => String(p.source).startsWith('catalogue:')).map((p) => ({ id: p.id, source: p.source }))");
  const valse = pieces.find((p) => p.source === 'catalogue:deb-valse-do');
  const k2 = pieces.find((p) => p.source === 'catalogue:mut-mozart-k2');
  R.check('Deux morceaux du catalogue ajoutés aux données d\'essai', Boolean(valse && k2), seed);
  await ev(`window.pianomaster.navigate('player', { pieceId: ${valse.id}, mode: 'wait', hands: 'both', view: 'sheet' })`);
  await cdp.waitFor(`!!${PG}?.player?.song && !!${PG}?.sheet?.doc`, 8000);
  await sleep(700);
  const view = await ev(`(() => { const s = document.querySelector('[data-stage]'); const r = (q) => document.querySelector(q).getBoundingClientRect(); const sv = ${PG}.sheet; const g = sv.geometry(); return { sheet: s.classList.contains('with-sheet'), sheetH: r('[data-sheet]').height, stageH: r('.stage-canvas').height, overlap: r('[data-sheet]').bottom - r('.stage-canvas').top, lowestStaff: g.bottom + 3 * g.s, canvasH: sv.height, keyboardOnly: ${PG}.stage.options.keyboardOnly, note: document.querySelector('[data-scorenote]').textContent }; })()`);
  R.check('Mode partition défilante : partition en grand, clavier seul en bas (aucune note qui tombe)', view.sheet && view.sheetH > view.stageH * 1.5 && view.keyboardOnly === true && view.stageH > 100, view);
  R.check('La partition n\'est pas recouverte par le clavier et les deux portées tiennent dans sa hauteur', view.overlap <= 1 && view.lowestStaff <= view.canvasH, { overlap: view.overlap, lowestStaff: view.lowestStaff, canvasH: view.canvasH });
  const link = await ev(`(() => { const pg = ${PG}; const steps = pg.evaluator.steps; return { steps: steps.length, linked: steps.every((s) => s.notes.every((n) => pg.sheet.doc.eventOfNote.has(n.id))), events: pg.sheet.doc.events.length, rests: pg.sheet.doc.events.filter((e) => e.rest).length, staves: pg.sheet.doc.staves.map((s) => s.clef) }; })()`);
  R.check('Chaque note attendue par l\'évaluateur a sa note écrite (deux portées)', link.linked && link.steps > 10 && link.staves.join() === 'treble,bass', link);
  R.check('La partition est réellement dessinée (encre sur le canevas)', (await inked()) > 400);
  R.check('Morceau généré par PianoMaster : partition signalée comme reconstituée depuis le MIDI', /reconstituée depuis le fichier MIDI/.test(view.note), view.note);
  await shot('02-partition-attente-debut');

  // mode Attente : la lecture s'arrête sur l'accord attendu et repart quand il est joué
  const t0 = await ev(`${PG}.player.time`);
  const played = await playSteps(6);
  // après la dernière étape jouée, la lecture avance jusqu'à l'étape suivante puis s'y arrête : on attend cet arrêt
  await cdp.waitFor(`${PG}.player.held === true`, 4000);
  await sleep(200);
  const st1 = await ev(`(() => { const pg = ${PG}; const s = pg.evaluator.currentStep(); return { time: pg.player.time, held: pg.player.held, stepTime: s?.time, hits: pg.evaluator.stats.hits, awaited: pg.evaluator.awaitedStep() === s }; })()`);
  R.check('Mode Attente : six étapes jouées, la lecture avance puis attend l\'étape suivante', played === 6 && st1.time > t0 && st1.held && Math.abs(st1.time - st1.stepTime) < 0.05 && st1.awaited, st1);
  const hitIds = await ev(`(() => { const pg = ${PG}; return [...pg.evaluator.judgments].filter(([, j]) => j === 'hit').every(([id]) => pg.sheet.doc.eventOfNote.has(id)); })()`);
  R.check('Notes jouées : jugées justes et retrouvées sur la partition', hitIds && st1.hits >= 6, st1.hits);
  await shot('03-partition-attente-en-cours');

  // fausse note : refusée, montrée, la lecture reste arrêtée
  const wrong = await ev(`(async () => { const ctx = window.pianomaster; const pg = ctx.page; const before = pg.player.time; const w0 = pg.evaluator.stats.wrong; const p = [...pg.evaluator.currentStep().pitches][0] + 1; ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); await new Promise((r) => setTimeout(r, 300)); ctx.devices.emit('noteoff', { pitch: p }); return { wrong: pg.evaluator.stats.wrong - w0, flashed: pg.sheet.wrong?.pitch === p, still: Math.abs(pg.player.time - before) < 0.02 }; })()`);
  R.check('Fausse note : comptée, dessinée en rouge sur la partition, la lecture reste arrêtée', wrong.wrong === 1 && wrong.flashed && wrong.still, wrong);
  await shot('04-fausse-note');

  // ——— C. Arrêt puis reprise (mode Jeu) ———
  await ev("window.pianomaster.patchSettings({ 'learning.errorBehavior': 'retry' })");
  await ev(`window.pianomaster.navigate('player', { pieceId: ${valse.id}, mode: 'play', hands: 'both', view: 'sheet', speed: 1 })`);
  await cdp.waitFor(`!!${PG}?.evaluator && ${PG}.evaluator.mode === 'play'`, 8000);
  await sleep(500);
  await ev("document.querySelector('[data-a=\"play\"]').click()");
  const held = await cdp.waitFor(`!!${PG}.evaluator.holdStep`, 15000);
  const h1 = await ev(`${PG}.player.time`);
  await sleep(500);
  const h2 = await ev(`${PG}.player.time`);
  R.check('Note non jouée : la partition s\'arrête sur elle (lecture retenue)', held && Math.abs(h2 - h1) < 0.02, { h1, h2 });
  const resumed = await ev(`(async () => { const ctx = window.pianomaster; const pg = ctx.page; const s = pg.evaluator.holdStep; for (const p of s.pitches) ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); await new Promise((r) => setTimeout(r, 80)); for (const p of s.pitches) ctx.devices.emit('noteoff', { pitch: p }); const t = pg.player.time; await new Promise((r) => setTimeout(r, 500)); return { free: !pg.evaluator.holdStep || pg.evaluator.holdStep !== s, moved: pg.player.time > t + 0.2, recovered: pg.evaluator.stats.recovered, misses: pg.evaluator.stats.misses }; })()`);
  R.check('Notes manquées jouées : la lecture repart seule ; la note reste comptée manquée', resumed.free && resumed.moved && resumed.recovered >= 1 && resumed.misses >= 1, resumed);
  await ev(`${PG}.player.pause()`);
  await shot('05-arret-puis-reprise');
  await ev("window.pianomaster.patchSettings({ 'learning.errorBehavior': 'wait' })");

  // ——— D. Passage d'un mode à l'autre, choix conservé ———
  const cycle = [];
  for (let i = 0; i < 3; i++) {
    await ev("document.querySelector('[data-a=\"view\"]').click()");
    await sleep(350);
    cycle.push(await ev("(() => { const s = document.querySelector('[data-stage]'); return s.classList.contains('with-sheet') ? 'sheet' : s.classList.contains('with-score') ? 'score' : 'roll'; })()"));
  }
  R.check('Bouton de mode : partition défilante → vue partagée → notes qui tombent → partition défilante', cycle.join() === 'score,roll,sheet', cycle);
  const kbBack = await ev(`(async () => { document.querySelector('[data-a="view"]').click(); await new Promise((r) => setTimeout(r, 300)); document.querySelector('[data-a="view"]').click(); await new Promise((r) => setTimeout(r, 300)); return { keyboardOnly: ${PG}.stage.options.keyboardOnly, view: window.pianomaster.settings.display.readerView }; })()`);
  R.check('Notes qui tombent rétablies (clavier et notes) et choix enregistré', kbBack.keyboardOnly === false && kbBack.view === 'roll', kbBack);
  await ev("document.querySelector('[data-a=\"view\"]').click()");
  await sleep(300);
  const saved = await ev('window.pianomaster.settings.display.readerView');
  const file = JSON.parse(fs.readFileSync(path.join(cdp.dataDir, 'settings.json'), 'utf8'));
  R.check('Choix « partition défilante » conservé dans les réglages (fichier)', saved === 'sheet' && JSON.stringify(file).includes('"readerView":"sheet"'), saved);

  // ——— E. Morceau sans partition vérifiée (fichier MIDI Mutopia), mode conservé à l'ouverture ———
  await ev(`window.pianomaster.navigate('player', { pieceId: ${k2.id}, mode: 'wait', hands: 'both' })`);
  await cdp.waitFor(`!!${PG}?.sheet?.doc && ${PG}.player.song`, 8000);
  await sleep(700);
  const mut = await ev(`(() => ({ sheet: document.querySelector('[data-stage]').classList.contains('with-sheet'), note: document.querySelector('[data-scorenote]').textContent, approx: ${PG}.sheet.doc.approximate, linked: ${PG}.evaluator.steps.every((s) => s.notes.every((n) => ${PG}.sheet.doc.eventOfNote.has(n.id))) }))()`);
  R.check('Mozart K. 2 (MIDI) : ouvert directement en partition défilante (choix conservé)', mut.sheet, mut);
  R.check('Partition signalée comme reconstituée, jamais présentée comme exacte ; notes toutes reliées', mut.approx && /reconstituée/.test(mut.note) && mut.linked, mut.note);
  R.check('Dessin de la partition Mutopia', (await inked()) > 400);
  await shot('06-mozart-k2-partition');

  // ——— F. Fin de morceau en partition défilante ———
  await ev("window.pianomaster.navigate('player', { exercise: { type: 'fiveFinger', key: 0, hands: 'R', bpm: 100 }, mode: 'wait', view: 'sheet' })");
  await cdp.waitFor(`!!${PG}?.sheet?.doc && ${PG}.evaluator?.steps?.length > 0`, 8000);
  await sleep(500);
  await playSteps();
  const end = await cdp.waitFor("!!document.querySelector('.modal')", 12000);
  R.check('Exercice joué jusqu\'au bout en partition défilante : bilan affiché', end, await ev("document.querySelector('.modal h3')?.textContent || ''"));
  await shot('07-fin-exercice');
  R.check('Aucune erreur dans la console de l\'interface', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 3));
} catch (e) {
  R.check(`Scénario interrompu : ${e.message}`, false);
} finally {
  R.done();
  try { cdp.child.kill(); } catch { /* déjà fermé */ }
  await cdp.exited;
  removeTempData(cdp.dataDir);
}
