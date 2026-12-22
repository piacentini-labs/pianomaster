// Vérification dans l'application réelle (données isolées) : métronome des rythmes à taper (accent du premier temps
// selon la mesure), anacrouse et triolets tapés à la barre d'espace au bon moment, écoutes de la leçon « forme d'une
// pièce » (notes réellement jouées = phrases de la question). Les frappes sont simulées (timing calculé), le son est
// intercepté au niveau du synthétiseur : l'écoute réelle sur haut-parleurs reste un contrôle manuel.
// Lancement : node tests/Automatisation/fenetre/rythme-1-4.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Rythme et forme (1.4)');
const cdp = await launch({ port: 9504 });
const ev = (x) => cdp.ev(x);

/** Avance dans la leçon ouverte (réponses justes aux questions) jusqu'à la première étape qui vérifie `pred`. */
async function advanceTo(pred) {
  for (let i = 0; i < 15; i++) {
    await cdp.waitFor('!!window.pianomaster.page?.state?.steps?.length', 5000);
    const ok = await ev(`(()=>{const pg=window.pianomaster.page; const st=pg.state.steps[pg.state.index]; return !!st && (${pred})(st)})()`);
    if (ok) return true;
    const moved = await ev(`(()=>{const pg=window.pianomaster.page; const st=pg.state.steps[pg.state.index]; if(!st) return false;
      if (st.type==='choice') { [...document.querySelectorAll('[data-choice]')].find((b)=>b.dataset.choice===st.answer).click(); return true; }
      document.querySelector('[data-a="skip"]').click(); return true; })()`);
    if (!moved) return false;
    await sleep(1200);
  }
  return false;
}

/** Tape le rythme de l'étape courante à la barre d'espace, aux instants exacts ; retourne clics du métronome et retour. */
const TAP = (shiftMs = 0) => `(async () => {
  const ctx = window.pianomaster; const pg = ctx.page; const idx = pg.state.index; const st = pg.state.steps[idx];
  const actx = ctx.synth.ensure(); const lat = (actx.baseLatency || 0) + (actx.outputLatency || 0);
  const beat = 60 / st.bpm;
  const clicks = []; const orig = ctx.synth.click; ctx.synth.click = function (a, w) { clicks.push([a, w]); return orig.call(this, a, w); };
  document.querySelector('[data-a="rhythm"]').click();
  const start = performance.now();
  ctx.synth.click = orig;
  // la première frappe attendue tombe après le décompte : instant du (n+1)e clic, n = clics de décompte
  const every = st.clickEvery || 1;
  const bar = st.timeSignature ? (st.timeSignature[0] * 4) / st.timeSignature[1] : (st.barBeats || 4);
  const perBar = Math.max(1, Math.round(bar / every)); const n = perBar >= 3 ? perBar : perBar * 2;
  const t0 = start + n * every * beat * 1000 + 150;
  let b = 0; const onsets = []; for (const d of st.pattern) { if (d > 0) onsets.push(b); b += Math.abs(d); }
  const key = (type) => document.body.dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', bubbles: true }));
  for (const o of onsets) setTimeout(() => { key('keydown'); key('keyup'); }, t0 + o * beat * 1000 + lat * 1000 + ${shiftMs} - performance.now());
  await new Promise((r) => setTimeout(r, (n * every + b) * beat * 1000 + 900));
  return { clicks: clicks.map((c) => c[0]), n, perBar, feedback: document.querySelector('[data-feedback]')?.textContent || '', result: pg.state.results[idx] || null, onsets: onsets.length };
})()`;

try {
  // 1. ry-08 : mesure à 3 temps — l'accent tombe tous les trois clics (défaut corrigé)
  await ev("window.pianomaster.navigate('lessons', { course: 'rythme', lesson: 'ry-08' })");
  await sleep(700);
  await advanceTo("(st)=>st.type==='rhythm' && st.timeSignature && st.timeSignature[0]===3");
  let r = await ev(TAP());
  const acc3 = r.clicks.map((a, i) => a === ((i % 3) === 0)).every(Boolean);
  R.check('3/4 : premier temps accentué tous les trois clics (décompte d\'une mesure)', acc3 && r.n === 3, { clicks: r.clicks.map((a) => (a ? 'X' : '.')).join(''), n: r.n });
  R.check('3/4 : frappes au bon moment acceptées', r.result?.firstTry === true, r.feedback);

  // 2. ry-12 : anacrouse — levée écrite seule, frappes à partir de la levée
  await ev("window.pianomaster.navigate('lessons', { course: 'rythme', lesson: 'ry-12' })");
  await sleep(700);
  await advanceTo("(st)=>st.type==='rhythm' && st.anacrusis");
  const staff = await ev("(()=>{const st=window.pianomaster.page.state.steps[window.pianomaster.page.state.index]; const svg=document.querySelector('.staff-host svg'); return { svg: !!svg, chips: !!document.querySelector('[title=\"Rythme à taper\"]'), first: st.pattern[0] } })()");
  R.check('Anacrouse : rythme écrit sur la portée seulement (silences du début non écrits)', staff.svg && !staff.chips && staff.first < 0, staff);
  if (out) await cdp.shot(path.join(out, '31-anacrouse.png'));
  r = await ev(TAP());
  R.check('Anacrouse : levée tapée sur le dernier temps puis la suite — réussie', r.result?.firstTry === true, r.feedback);
  // la même chose avec une mesure de retard sur toute la ligne : refusée (la levée ne tombe pas « n'importe quand »)
  await ev("document.querySelector('[data-a=\"restart\"]').click()");
  await sleep(500);
  await advanceTo("(st)=>st.type==='rhythm' && st.anacrusis");
  r = await ev(TAP(450));
  R.check('Anacrouse : frappes décalées d\'un demi-temps refusées', r.result === null || r.result.firstTry === false, r.feedback);
  await ev("document.querySelector('[data-a=\"skip\"]')?.click()");

  // 3. ry-13 : triolets écrits sous un « 3 », tapés régulièrement
  await ev("window.pianomaster.navigate('lessons', { course: 'rythme', lesson: 'ry-13' })");
  await sleep(700);
  await advanceTo("(st)=>st.type==='rhythm' && !st.byEar");
  const three = await ev("[...document.querySelectorAll('.staff-host svg text')].filter((t)=>t.textContent==='3').length");
  R.check('Triolets : « 3 » écrit au-dessus de chaque groupe', three >= 1, { three });
  if (out) await cdp.shot(path.join(out, '32-triolets.png'));
  r = await ev(TAP());
  R.check('Triolets : trois frappes égales par temps acceptées', r.result?.firstTry === true, r.feedback);

  // 4. sy-11 : les notes réellement jouées à l'écoute sont celles de la question (phrases et silence)
  await ev("window.pianomaster.navigate('lessons', { course: 'symboles', lesson: 'sy-11' })");
  await sleep(700);
  await advanceTo("(st)=>st.type==='choice' && !!st.listen && /forme/.test(st.prompt)");
  const heard = await ev(`(async () => {
    const ctx = window.pianomaster; const st = ctx.page.state.steps[ctx.page.state.index];
    const played = []; const orig = ctx.sound.noteOn; ctx.sound.noteOn = function (p, ...a) { played.push([p, performance.now()]); return orig.call(this, p, ...a); };
    document.querySelector('[data-a="listen"]').click();
    await new Promise((r) => setTimeout(r, st.listen.length * 900 + 800));
    ctx.sound.noteOn = orig;
    const gaps = played.slice(1).map((x, i) => Math.round(x[1] - played[i][1]));
    return { want: st.listen.filter((p) => p != null), got: played.map((x) => x[0]), maxGap: Math.max(...gaps), minGap: Math.min(...gaps), silences: st.listen.filter((p) => p == null).length, answer: st.answer };
  })()`);
  R.check('Forme : notes jouées = phrases de la question, dans l\'ordre', JSON.stringify(heard.want) === JSON.stringify(heard.got), heard);
  R.check('Forme : un silence audible sépare les phrases (≈ 1,8 s au lieu de 0,9 s)', heard.silences >= 1 && heard.maxGap > heard.minGap * 1.6, { min: heard.minGap, max: heard.maxGap });
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
