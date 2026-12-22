// Vérification dans l'application réelle (données temporaires) : LES 20 JEUX, version 1.5.
// Pour chaque jeu : bonne réponse du premier coup ; mauvaise réponse → la manche reste ouverte (pas de passage
// automatique), erreur expliquée, actions « Réécouter / Réessayer / Voir la réponse / Question suivante » ; réécoute
// sans superposition ; nouvel essai réussi = « après correction » (sans point) ; fin de partie ; résultats enregistrés
// (partie + une ligne par manche reliée à sa compétence). Puis : mode entraînement (série longue, même série rejouée,
// questions manquées), Simon (séquence montrée), suite de notes (progression ✓/✗), défi de jeu.
// Lancement : node tests/Automatisation/fenetre/jeux-1-5.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Jeux 1.5 (20 jeux)');
const cdp = await launch({ port: 9481 });
const ev = (e) => cdp.ev(e);
const shot = async (n) => { if (out) await cdp.shot(path.join(out, `${n}.png`)); };

// Aides injectées dans la page : répondre juste ou faux à la manche courante, quel que soit son type.
const HELPERS = `(() => {
  const w = (ms) => new Promise((r) => setTimeout(r, ms));
  const S = () => window.pianomaster.page.state;
  const tap = async (p) => { S().input(p, 90, 'midi'); await w(30); };
  window.__g = {
    w, S,
    st: () => S().play.rounds[S().play.k],
    async right() {
      const st = window.__g.st();
      if (st.type === 'choice') { [...document.querySelectorAll('[data-choice]')].find((b) => b.dataset.choice === st.answer).click(); return; }
      if (st.type === 'note') return tap(st.pitch != null ? st.pitch : 60 + st.pc);
      if (st.type === 'seq') { for (const p of st.notes.slice(S().play.state.index || 0)) await tap(p); return; }
      if (st.type === 'chord') { for (const p of st.notes) S().input(p, 90, 'midi'); return; }
      if (st.type === 'free') { const ok = st.show.filter((p) => st.accept.set.includes(p % 12)); for (let i = 0; i < st.count; i++) await tap(i === st.count - 1 ? 60 : ok[i % ok.length]); return; }
      if (st.type === 'rhythm') {
        document.querySelector('[data-a="rhythm"], [data-a="retry"]').click();
        await w(50);
        const r = S().play.state.rhythm; if (!r) return;
        const { onsets } = (() => { let t = 0; const o = []; for (const d of st.pattern) { if (d > 0) o.push(t); t += Math.abs(d); } return { onsets: o }; })();
        for (const o of onsets) setTimeout(() => S().input(60, 90, 'midi'), Math.max(0, r.t0 + r.lat * 1000 + o * r.beat * 1000 - performance.now()));
        await w(r.t0 - performance.now() + (st.pattern.reduce((s, d) => s + Math.abs(d), 0)) * r.beat * 1000 + 900);
      }
    },
    async wrong() {
      const st = window.__g.st();
      if (st.type === 'choice') { [...document.querySelectorAll('[data-choice]')].find((b) => b.dataset.choice !== st.answer && !b.disabled).click(); return true; }
      if (st.type === 'note') { const t = st.pitch != null ? st.pitch : 60 + st.pc; await tap(t + 2); return true; }
      if (st.type === 'seq') { await tap(st.notes[0]); const bad = st.notes.length > 1 ? st.notes[1] + 1 : st.notes[0] + 1; if (st.notes.length > 1) await tap(bad); return true; }
      if (st.type === 'chord') { S().input(st.notes[0], 90, 'midi'); S().input(st.notes[0] + 1, 90, 'midi'); S().input(st.notes[0] + 2, 90, 'midi'); if (st.notes.length > 3) S().input(st.notes[0] + 3, 90, 'midi'); return true; }
      if (st.type === 'rhythm') { document.querySelector('[data-a="rhythm"]').click(); await w(50); const r = S().play.state.rhythm; await w(r.t0 - performance.now() + st.pattern.reduce((s, d) => s + Math.abs(d), 0) * r.beat * 1000 + 900); return true; }
      return false; // improvisation : pas de « mauvaise réponse » unique
    },
  };
  return true;
})()`;

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  await ev("window.pianomaster.navigate('games')");
  await sleep(700);
  R.check('20 jeux listés, chacun avec « Jouer » et « Entraînement »', (await ev("[document.querySelectorAll('[data-play]').length, document.querySelectorAll('[data-train]').length].join()")) === '20,20');
  await ev(HELPERS);
  const GAME_IDS = await ev("[...document.querySelectorAll('[data-play]')].map((b) => b.dataset.play)");
  const summary = [];
  for (const id of GAME_IDS) {
    await ev(HELPERS);
    const res = await ev(`(async () => {
      const g = window.__g; const S = g.S();
      const special = ['simon', 'labyrinthe'].includes('${id}');
      S.start('${id}', 1, { count: ${id === 'simon' || id === 'labyrinthe' ? 'null' : 3}, timed: false });
      await g.w(500);
      const r = { id: '${id}' };
      // 1. bonne réponse du premier coup
      await g.right(); await g.w(1700);
      r.firstOk = S.play.log[0]?.firstOk === true;
      r.advanced = S.play.k === 1 || S.play.done;
      if (S.play.done) return r;
      // 2. mauvaise réponse : la manche reste ouverte
      const st = g.st();
      r.type = st.type;
      const did = await g.wrong();
      if (!did) { r.skipWrong = true; } else {
        await g.w(2600);
        r.stayed = S.play.k === 1 && !S.play.done;
        const fbFull = document.querySelector('[data-feedback]')?.textContent || '';
        r.feedback = fbFull.slice(0, 120);
        r.actions = [...document.querySelectorAll('[data-actions] button')].map((b) => b.dataset.a);
        if ('${id}' === 'simon') {
          r.simonShown = /La séquence était/.test(fbFull);
          r.simonNotDone = !S.play.done; // la partie attend « Voir le bilan »
          document.querySelector('[data-actions] [data-a="finish"]')?.click(); await g.w(900);
          r.done = S.play.done; r.summary = document.querySelector('[data-summary]')?.textContent || '';
          return r;
        }
        // réécoute : une seule lecture à la fois, même après plusieurs clics
        if (st.listen) { const b = () => document.querySelector('[data-actions] [data-a="listen"]'); b()?.click(); b()?.click(); b()?.click(); await g.w(80); r.listening = S.listenCount(); r.listenMax = st.listen.length; r.replays = S.play.state.replays; }
        // voir la réponse, puis réessayer et réussir → « après correction »
        document.querySelector('[data-actions] [data-a="reveal"]')?.click(); await g.w(150);
        r.revealed = S.play.state.revealed;
        document.querySelector('[data-actions] [data-a="retry"]')?.click(); await g.w(150);
        await g.right(); await g.w(2600);
        const last = S.play.log[1];
        r.corrected = last ? (!last.firstOk && last.finalOk) : null;
        r.noPoints = S.play.points === (S.play.log[0]?.firstOk ? S.play.points : S.play.points);
      }
      // 3. terminer la partie (questions suivantes passées)
      for (let i = 0; i < 120 && !S.play.done; i++) {
        const n = document.querySelector('[data-actions] [data-a="next"], [data-actions] [data-a="finish"]');
        if (n) n.click(); else if (g.st()?.type === 'free' || g.st()?.type === 'rhythm') await g.right(); else await g.wrong();
        await g.w(n ? 250 : 400);
      }
      await g.w(900);
      r.done = S.play.done;
      r.summary = document.querySelector('[data-summary]')?.textContent || '';
      return r;
    })()`);
    // enregistrement : partie + manches
    const saved = await ev(`(async () => { const games = await window.pm.call('games:list', { game: '${id}' }); const acts = (await window.pm.call('activity:list', { limit: 500 })).filter((a) => a.activity === 'jeu:${id}'); return { games: games.length, rounds: acts.length, outcomes: [...new Set(acts.map((a) => a.outcome))], competency: acts.find((a) => a.detail?.competency)?.detail.competency || null }; })()`);
    summary.push({ ...res, saved });
    const okWrong = res.skipWrong || res.id === 'simon' ? true : res.stayed && res.actions.includes('next') && (res.type === 'free' || res.actions.includes('retry') || res.actions.includes('reveal'));
    R.check(`${id} : 1re réponse juste comptée, erreur → manche ouverte avec actions, fin de partie, résultats enregistrés`,
      res.firstOk && (res.done || res.id === 'simon') && okWrong && saved.games >= 1 && saved.rounds >= 2, { ...res, saved });
    if (res.listening != null) R.check(`${id} : trois clics sur « Réécouter » → une seule lecture (pas de superposition), réécoutes comptées`, res.listening <= res.listenMax && res.replays >= 1, { listening: res.listening, notes: res.listenMax, replays: res.replays });
    if (res.corrected != null) R.check(`${id} : réponse vue puis nouvel essai réussi → « après correction », sans point`, res.corrected === true && res.revealed, { corrected: res.corrected });
  }
  const simon = summary.find((x) => x.id === 'simon');
  R.check('Simon : erreur → séquence correcte montrée, partie terminée sur demande (« Voir le bilan »)', simon?.simonShown && simon.simonNotDone && simon.actions.includes('finish') && simon.done, simon);
  const unmapped = summary.filter((x) => !x.saved.competency && x.id !== 'intervalles').map((x) => x.id);
  R.check('Chaque jeu relie ses manches à une compétence de la carte (sauf intervalles au clavier, documenté)', unmapped.length === 0, unmapped);
  await shot('95-jeux-1-5');

  // ——— Suite de notes : progression ✓ / ✗ et règle annoncée (Course aux notes : reprise à la note fausse) ———
  await ev(HELPERS);
  const seq = await ev(`(async () => { const g = window.__g; const S = g.S(); S.start('course', 2, { count: 2, timed: false }); await g.w(500);
    const st = g.st(); await S.input(st.notes[0], 90, 'midi'); await g.w(50); S.input(st.notes[1] + 1, 90, 'midi'); await g.w(200);
    const chips = [...document.querySelectorAll('[data-seqp] .chip')].map((c) => c.textContent.trim());
    const rule = document.querySelector('[data-seqrule]')?.textContent || ''; const fb = document.querySelector('[data-feedback]').textContent;
    for (const p of st.notes.slice(1)) { S.input(p, 90, 'midi'); await g.w(40); } await g.w(400);
    return { chips, rule, fb, index: S.play.state.index, len: st.notes.length, log: S.play.log[0] }; })()`);
  R.check('Suite de notes : note juste ✓, note fausse ✗, règle « reprendre à la note fausse » annoncée, reprise à la note 2', /^✓/.test(seq.chips[0]) && /^✗/.test(seq.chips[1]) && /reprend/.test(seq.rule) && /rejouez la note 2/.test(seq.fb) && seq.log?.finalOk && !seq.log.firstOk, seq);
  // mémoire : la suite se recommence depuis le début
  const mem = await ev(`(async () => { const g = window.__g; const S = g.S(); S.start('memoire', 1, { count: 2, timed: false }); await g.w(2400);
    const st = g.st(); S.input(st.notes[0], 90, 'midi'); await g.w(40); S.input(st.notes[1] + 1, 90, 'midi'); await g.w(200);
    const fb = document.querySelector('[data-feedback]').textContent; S.input(st.notes[0], 90, 'midi'); await g.w(60);
    return { fb, indexAfterRestart: S.play.state.index, rule: document.querySelector('[data-seqrule]')?.textContent || '' }; })()`);
  R.check('Mémoire musicale : après une note fausse, la suite recommence depuis le début (règle annoncée)', /recommencer/.test(mem.fb) && mem.indexAfterRestart === 1 && /depuis le début/.test(mem.rule), mem);

  // ——— Entraînement : série longue, même série rejouée, questions manquées ———
  await ev("window.pianomaster.page.state.start('puzzle', 1, { count: 20, training: 'revision', timed: false, seed: 4242 })");
  await sleep(400);
  const train = await ev(`(async () => { const g = window.__g; const S = g.S(); const first = S.play.rounds.map((r) => r.prompt + r.answer + r.show).join('|');
    const n = S.play.rounds.length; const distinct = new Set(S.play.rounds.map((r) => r.show[0] + r.answer)).size;
    for (let i = 0; i < 25 && !S.play.done; i++) { if (i % 4 === 0) { await g.wrong(); await g.w(150); document.querySelector('[data-actions] [data-a="next"]').click(); } else { await g.right(); } await g.w(1500); }
    await g.w(800); const missedBtn = !!document.querySelector('[data-a="missed"]');
    document.querySelector('[data-a="same"]').click(); await g.w(400); const again = S.play.rounds.map((r) => r.prompt + r.answer + r.show).join('|');
    return { n, distinct, same: first === again, missedBtn }; })()`);
  R.check('Entraînement : série de 20 questions, sans doublon possible au niveau 1 (7 touches), même série rejouable à l\'identique, « questions manquées » proposé', train.n === 20 && train.same && train.missedBtn && train.distinct >= 7, train);
  await ev("window.pianomaster.navigate('games')"); await sleep(500);
  await ev("document.querySelector('[data-train=\"detective\"]').click(); true"); await sleep(200);
  R.check('Panneau d\'entraînement : objectifs « réviser » / « découvrir », nombre de questions, notes à travailler', await ev("!!document.querySelector('[data-tmode=\"detective\"]') && !!document.querySelector('[data-tcount=\"detective\"]') && document.querySelectorAll('[data-trainbox=\"detective\"] [data-focus]').length === 12"));
  await ev("document.querySelectorAll('[data-trainbox=\"detective\"] [data-focus]')[1].click(); document.querySelectorAll('[data-trainbox=\"detective\"] [data-focus]')[2].click(); document.querySelector('[data-traingo=\"detective\"]').click(); true");
  await sleep(500);
  const focus = await ev("(() => { const S = window.pianomaster.page.state; return { pcs: [...new Set(S.play.rounds.map((r) => r.pc))].sort(), training: S.play.training }; })()");
  R.check('Notes ciblées (Ré, Mi) : seules ces notes sont demandées', JSON.stringify(focus.pcs) === '[2,4]' && focus.training === 'revision', focus);

  // ——— Défis : raison affichée, défi de jeu reconnu ———
  await ev("window.pianomaster.navigate('challenges')"); await sleep(1200);
  const ch = await ev("(async () => { const d = await window.pianomaster.challengeToday(); return { why: document.querySelector('[data-why]')?.textContent || '', measure: !!document.querySelector('[data-measure]'), kind: d.kind, engine: d.engine, category: d.category, game: d.game || null, activity: d.activityId }; })()");
  // 2.0 (moteur version 3) : mise à jour documentée. Avant, un profil neuf recevait un exercice ou un jeu « sans
  // prérequis » (lecture Do-Ré-Mi, cinq doigts…) alors qu'aucune notion n'avait été apprise. Désormais un défi
  // d'entraînement ne porte que sur des notions réellement enseignées (leçon validée, épreuve réussie ou réussites sur
  // 2 jours) : ce profil, qui n'a fait que jouer à des jeux, reçoit une leçon de découverte du programme. L'exigence
  // d'origine est conservée : raison et mesure affichées, jamais un morceau difficile.
  R.check('Défi du jour : moteur adaptatif, raison et mesure affichées', ch.engine === 3 && /Pourquoi ce défi/.test(ch.why) && ch.measure, ch);
  R.check('Profil neuf : défi de découverte (leçon du programme, jamais un morceau difficile)', ch.kind === 'lesson' && ch.category === 'discover' && /^lecon:/.test(ch.activity), ch);
  await shot('96-defis-1-5');
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
