// Vérification dans l'application réelle (données isolées) : une note manquée lors d'une première séance puis réussie
// lors des deux suivantes devient « acquise » ; l'historique conserve les erreurs ; la page Statistiques s'affiche.
// Lancement : node tests/Automatisation/fenetre/statistiques.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Statistiques et maîtrise');
const cdp = await launch({ port: 9463 });

/** Une séance en mode Attente sur « Ode à la joie », main droite : `wrongOn` = hauteur sur laquelle l'élève se trompe. */
async function session({ steps = 12, wrongOn = null, wrongTimes = 3 }) {
  return cdp.ev(`(async () => {
    const ctx = window.pianomaster;
    const id = ctx.pieces.find((p) => p.title.includes('Ode')).id;
    await ctx.navigate('player', { pieceId: id, mode: 'wait', hands: 'R' });
    const pg = ctx.page;
    pg.player.setSpeed(2);
    let wrong = 0;
    for (let i = 0; i < ${steps}; i++) {
      const step = pg.evaluator.currentStep(); if (!step) break;
      // comme un élève : on joue quand la note arrive (une note jouée très en avance n'est pas jugée)
      for (let w = 0; w < 100 && pg.player.playing && step.time - pg.player.time > 0.4; w++) await new Promise((r) => setTimeout(r, 30));
      if (${wrongOn ?? 'null'} != null && step.pitches.has(${wrongOn ?? -1}) && wrong < ${wrongTimes}) {
        for (let k = 0; k < ${wrongTimes}; k++) { ctx.devices.emit('noteon', { pitch: 30, velocity: 80, at: null }); ctx.devices.emit('noteoff', { pitch: 30 }); wrong++; }
      }
      for (const p of step.pitches) { ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); ctx.devices.emit('noteoff', { pitch: p }); }
      await new Promise((r) => setTimeout(r, 120));
    }
    await pg.flush();
    return { hits: pg.evaluator.stats.hits, wrong };
  })()`);
}

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await cdp.ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  const s1 = await session({ wrongOn: 64, wrongTimes: 3 });
  let m = await cdp.ev("window.pm.call('stats:mastery', {})");
  const e1 = m.pitches.find((x) => x.pitch === 64);
  R.check('Séance 1 (erreurs sur Mi4) : note signalée, pas acquise', e1 && e1.status !== 'mastered' && e1.historyErrors >= 1, { s1, status: e1?.status, recent: e1?.recent });
  await session({});
  m = await cdp.ev("window.pm.call('stats:mastery', {})");
  R.check('Séance 2 réussie : une seule réussite ne suffit pas', m.pitches.find((x) => x.pitch === 64).status !== 'mastered', m.pitches.find((x) => x.pitch === 64));
  await session({});
  m = await cdp.ev("window.pm.call('stats:mastery', {})");
  const e3 = m.pitches.find((x) => x.pitch === 64);
  R.check('Séance 3 réussie : Mi4 acquise, difficulté surmontée', e3.status === 'mastered' && e3.overcame, { status: e3.status, recent: e3.recent, overcame: e3.overcame });
  R.check('Historique conservé : les erreurs de la séance 1 restent comptées', e3.historyErrors >= 1, { historyErrors: e3.historyErrors });
  R.check('Main droite évaluée', m.hands.R.attempts === 3, m.hands.R);
  await cdp.ev("window.pianomaster.navigate('stats')");
  await sleep(800);
  const txt = await cdp.ev("document.getElementById('view').innerText");
  R.check('Page Statistiques : maîtrise actuelle et historique séparés', /Notes à travailler/.test(txt) && /Historique complet des erreurs/.test(txt) && /Précision récente/.test(txt));
  R.check('Page Statistiques : difficulté surmontée annoncée', /Difficultés surmontées : Mi4|Difficultés surmontées : Mi/.test(txt), txt.slice(0, 400));
  if (out) await cdp.shot(path.join(out, '20-statistiques.png'));
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
