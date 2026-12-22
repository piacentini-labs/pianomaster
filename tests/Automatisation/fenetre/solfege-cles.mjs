// Vérification dans l'application réelle (données isolées) : parcours progressif des clés (2.0).
// Page Solfège : ordre des leçons ; cle-01 (portée sans clé, numéros des lignes, question à l'écoute) suivie en entier
// et validée ; cle-02 (repères en clé de sol : touche marquée sur le clavier, notes jouées au clavier MIDI simulé) ;
// cle-07 (grande portée, une main puis l'autre : suites jouées) ; notions enseignées mises à jour ; aucune erreur.
// Lancement : node tests/Automatisation/fenetre/solfege-cles.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Solfège 2.0 : parcours des clés');
const cdp = await launch({ port: 9493 });
const ev = (e) => cdp.ev(e);
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `${name}.png`)); };
const step = () => ev('(() => { const s = window.pianomaster.page.state; const st = s.steps[s.index]; return st ? { index: s.index, total: s.steps.length, type: st.type, prompt: st.prompt, answer: st.answer, pitch: st.pitch, notes: st.notes, show: st.show || null, clef: st.staff?.clef || null, numbers: Boolean(st.staff?.lineNumbers), listen: Boolean(st.listen) } : null; })()');
const clickChoice = (c) => ev(`(() => { const b = [...document.querySelectorAll('[data-choice]')].find((x) => x.dataset.choice === ${JSON.stringify(c)}); b.click(); return true; })()`);
const play = (pitches) => ev(`(async () => { const ctx = window.pianomaster; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const p of ${JSON.stringify(pitches)}) { ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); await sleep(90); ctx.devices.emit('noteoff', { pitch: p }); await sleep(160); } return true; })()`);

/** Suit la leçon ouverte jusqu'au bilan en répondant juste ; `inspect(s)` est appelé sur chaque étape avant la réponse. */
async function completeLesson(inspect = async () => {}) {
  for (let guard = 0; guard < 30; guard++) {
    const s = await step();
    if (!s) break;
    await inspect(s);
    if (s.type === 'choice') await clickChoice(s.answer);
    else if (s.type === 'note') await play([s.pitch]);
    else if (s.type === 'seq') await play(s.notes);
    else await ev("document.querySelector('[data-a=\"skip\"]').click(); true");
    for (let i = 0; i < 40 && (await ev('window.pianomaster.page.state.index')) === s.index; i++) await sleep(100);
  }
  await sleep(600);
  return ev("document.querySelector('[data-step]')?.innerText || ''");
}

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");

  // ——— Page Solfège : la portée d'abord, les repères juste après chaque clé ———
  await ev("window.pianomaster.navigate('solfege')");
  await sleep(800);
  const listText = await ev("document.getElementById('view').innerText");
  const pos = (t) => listText.indexOf(t);
  R.check('Solfège : la portée (cle-01) avant la clé de sol, les repères après chaque clé', pos('La portée : lignes et interlignes') >= 0 && pos('La portée : lignes et interlignes') < pos('La portée et la clé de sol')
    && pos('La portée et la clé de sol') < pos('Repères en clé de sol') && pos('La clé de fa') < pos('Repères en clé de fa') && pos('Une main puis l\'autre') < pos('Lire à deux mains sur la grande portée'));

  // ——— cle-01 : portée sans clé ———
  await ev("window.pianomaster.navigate('solfege', { lesson: 'cle-01' })");
  await cdp.waitFor('!!window.pianomaster.page?.state?.steps?.length', 8000);
  await sleep(400);
  const seen = { bare: 0, clefDrawn: 0, numbers: 0, hear: 0, replay: 0 };
  const end1 = await completeLesson(async (s) => {
    if (s.clef === 'none') {
      seen.bare++;
      const svg = await ev("document.querySelector('.staff-host svg')?.outerHTML || ''");
      if (svg.includes('\u{1D11E}') || svg.includes('\u{1D122}')) seen.clefDrawn++;
      if (s.numbers && ['1', '2', '3', '4', '5'].every((n) => svg.includes(`text-anchor="middle">${n}</text>`))) { seen.numbers++; await shot('110-portee-sans-cle'); }
    }
    if (s.listen) { seen.hear++; if (await ev("!!document.querySelector('[data-a=\"listen\"]')")) seen.replay++; }
  });
  R.check('cle-01 : portées sans clé (aucune clé dessinée), numéros des lignes à la première question', seen.bare >= 6 && seen.clefDrawn === 0 && seen.numbers === 1, seen);
  R.check('cle-01 : question à l\'écoute, avec bouton « Réécouter »', seen.hear === 1 && seen.replay === 1, seen);
  R.check('cle-01 : leçon suivie en entier et validée', /Leçon validée/.test(end1), end1.slice(0, 120));

  // ——— cle-02 : repères en clé de sol, du clavier à la portée et retour ———
  await ev("window.pianomaster.navigate('solfege', { lesson: 'cle-02' })");
  await cdp.waitFor("window.pianomaster.page?.state?.steps?.length && window.pianomaster.page.state.current?.id === 'cle-02'", 8000).catch(() => {});
  await sleep(400);
  const marks = { keyStep: 0, marked: 0, played: 0, treble: 0 };
  const end2 = await completeLesson(async (s) => {
    if (s.clef === 'treble') marks.treble++;
    if (s.show?.length && s.type === 'choice') {
      marks.keyStep++;
      if (await ev(`!!document.querySelector('.kv-key.mark-target[data-p="${s.show[0]}"]')`)) marks.marked++;
      await shot('111-touche-vers-portee');
    }
    if (s.type === 'note') marks.played++;
  });
  R.check('cle-02 : touche marquée sur le clavier, à situer sur la portée', marks.keyStep === 1 && marks.marked === 1, marks);
  R.check('cle-02 : notes écrites jouées au clavier (MIDI simulé), toutes en clé de sol', marks.played === 3 && marks.treble >= 8, marks);
  R.check('cle-02 : leçon validée', /Leçon validée/.test(end2), end2.slice(0, 120));

  // ——— cle-07 : grande portée, une main puis l'autre ———
  await ev("window.pianomaster.navigate('solfege', { lesson: 'cle-07' })");
  await sleep(1200);
  let grand = 0;
  const end7 = await completeLesson(async (s) => {
    if (s.clef === 'grand' && s.type === 'seq') {
      const staves = await ev("(document.querySelector('.staff-host svg')?.outerHTML.match(/\\u{1D11E}|\\u{1D122}/gu) || []).length");
      if (staves === 2) grand++;
      if (grand === 1) await shot('112-grande-portee-alternance');
    }
  });
  R.check('cle-07 : suites sur la grande portée (deux clés dessinées), jouées une main après l\'autre', grand === 3, grand);
  R.check('cle-07 : leçon validée', /Leçon validée/.test(end7), end7.slice(0, 120));

  // ——— Progression enregistrée et notions enseignées ———
  const lp = (await ev("window.pm.call('stats:bundle')")).lessonProgress;
  R.check('Progression enregistrée : cle-01, cle-02, cle-07 validées', ['cle-01', 'cle-02', 'cle-07'].every((id) => lp[id]?.completed), Object.keys(lp));
  const notions = await ev("window.pm.call('notions:summary')");
  const ids = notions.introduced.map((x) => x.id);
  R.check('Notions enseignées : portée, clé de sol, alternance des clés', ['portee-lire', 'lire-cle-sol', 'jouer-cle-sol', 'alterner-cles'].every((id) => ids.includes(id)), ids);
  R.check('Deux mains ensemble : toujours « pas encore apprises » (l\'alternance n\'est pas la simultanéité)', notions.hands.both === false, notions.hands);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
