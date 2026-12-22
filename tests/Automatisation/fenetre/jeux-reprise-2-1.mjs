// Vérification dans l'application réelle (données isolées) : 2.1 — chaque manche de jeu est enregistrée dès sa réponse ;
// une partie interrompue (changement de page) est proposée à la reprise, avec les mêmes questions, à la manche suivante ;
// aucune réponse n'est enregistrée deux fois. Notes simulées (événements MIDI émis dans l'application).
// Lancement : node tests/Automatisation/fenetre/jeux-reprise-2-1.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Jeux : manches enregistrées une à une et reprise');
const cdp = await launch({ port: 9482 });
const ev = (x) => cdp.ev(x);
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `${name}.png`)); };
const ST = 'window.pianomaster.page.state';

/** Répond juste à `n` manches du détective (note demandée), en attendant chaque fois la manche suivante. */
const answer = (n) => ev(`(async () => {
  const ctx = window.pianomaster; const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); let done = 0;
  for (; done < ${n}; done++) {
    const play = ctx.page.state.play; if (!play || play.done) break;
    const k = play.k; const st = play.rounds[k]; const p = st.pitch ?? 60 + st.pc;
    ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); await sleep(60); ctx.devices.emit('noteoff', { pitch: p });
    for (let i = 0; i < 80 && ctx.page.state.play && !ctx.page.state.play.done && ctx.page.state.play.k === k; i++) await sleep(50);
  }
  return done;
})()`);
const rows = async () => (await ev("window.pm.call('activity:list', { limit: 500 })")).filter((r) => r.activity === 'jeu:detective');

try {
  await ev("window.pianomaster.navigate('games', { game: 'detective', level: 1 })");
  await cdp.waitFor(`!!${ST}?.play && ${ST}.play.rounds.length > 0`, 8000);
  const prompts = await ev(`${ST}.play.rounds.map((r) => r.prompt)`);
  const seed = await ev(`${ST}.play.seed`);
  R.check('Partie du détective commencée (10 manches)', prompts.length === 10, { seed });
  const first = await answer(3);
  await sleep(300);
  const saved = await rows();
  R.check('Trois manches répondues : trois réponses déjà enregistrées, partie non terminée', first === 3 && saved.length === 3 && saved.every((r) => (r.detail?.savedAt ?? JSON.parse(r.detail || '{}').savedAt) === 'manche'), { first, saved: saved.length });

  // interruption : on quitte la partie en cours
  await ev("window.pianomaster.navigate('home')");
  await sleep(600);
  R.check('Interruption : les réponses restent enregistrées', (await rows()).length === 3);

  await ev("window.pianomaster.navigate('games')");
  const banner = await cdp.waitFor("!!document.querySelector('[data-pending] [data-resume=\"detective\"]')", 6000);
  const text = await ev("document.querySelector('[data-pending]')?.textContent || ''");
  R.check('Liste des jeux : la partie interrompue est proposée à la reprise', banner && /3 manches sur 10/.test(text), text.replace(/\s+/g, ' ').slice(0, 140));
  await shot('01-partie-interrompue');
  await ev("document.querySelector('[data-resume=\"detective\"]').click()");
  await cdp.waitFor(`!!${ST}?.play && ${ST}.play.resumed`, 5000);
  const resumed = await ev(`(() => { const p = ${ST}.play; return { k: p.k, seed: p.seed, same: JSON.stringify(p.rounds.map((r) => r.prompt)) === ${JSON.stringify(JSON.stringify(prompts))}, progress: document.querySelector('[data-progress]')?.textContent, correct: p.correct }; })()`);
  R.check('Reprise : mêmes questions (même graine), à la manche 4 / 10, score conservé', resumed.k === 3 && resumed.seed === seed && resumed.same && /Manche 4 \/ 10/.test(resumed.progress || '') && resumed.correct === 3, resumed);
  await shot('02-reprise');

  const rest = await answer(7);
  const end = await cdp.waitFor("!!document.querySelector('[data-summary]')", 8000);
  const summary = await ev("document.querySelector('[data-summary]')?.textContent || ''");
  R.check('Partie terminée après reprise : bilan sur les 10 manches', rest === 7 && end && /10 \/ 10/.test(summary), summary);
  await sleep(400);
  const all = await rows();
  const ks = all.map((r) => r.detail?.round ?? JSON.parse(r.detail || '{}').round).sort((a, b) => a - b);
  R.check('Chaque manche enregistrée exactement une fois (aucun doublon)', all.length === 10 && new Set(ks).size === 10, ks);
  const pending = await ev("window.pm.call('games:pending')");
  const games = (await ev("window.pm.call('games:list', {})")).filter((g) => g.game === 'detective');
  R.check('Partie terminée : plus de reprise proposée, un seul résultat de partie (10 / 10)', pending.length === 0 && games.length === 1 && games[0].score === 10 && games[0].total === 10, { pending: pending.length, games: games.map((g) => `${g.score}/${g.total}`) });
  await shot('03-bilan');
  R.check('Aucune erreur dans la console de l\'interface', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 3));
} catch (e) {
  R.check(`Scénario interrompu : ${e.message}`, false);
} finally {
  R.done();
  try { cdp.child.kill(); } catch { /* déjà fermé */ }
  await cdp.exited;
  removeTempData(cdp.dataDir);
}
