// Vérification dans l'application réelle : parcours « Doigtés », doigts utilisables (Paramètres), doigté adapté et
// signalé dans le lecteur, version simplifiée, Lettre à Élise avec doigtés.
// Lancement : node tests/Automatisation/fenetre/doigtes.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Doigtés');
const cdp = await launch({ port: 9503 });
const ev = (e) => cdp.ev(e);
const shot = async (n) => { if (out) await cdp.shot(path.join(out, `${n}.png`)); };

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  // 1. parcours
  await ev("document.querySelector('[data-route=\"doigtes\"]').click(); true");
  await sleep(700);
  R.check('Menu « Doigtés » : 8 leçons', (await ev("document.querySelectorAll('[data-lesson]').length")) === 8);
  await ev("document.querySelector('[data-lesson=\"doig-07\"]').click(); true");
  await sleep(600);
  // Depuis les cours guidés (e93430c), l'explication est découpée en étapes « Explication i / n » affichées une à une :
  // on les parcourt toutes (le paragraphe « Alternatives » est dans une étape suivante, plus dans la première).
  const elise = await ev(`(async () => {
    const r = { title: document.querySelector('.lesson-body h2')?.textContent, texts: [...document.querySelectorAll('[data-kb] text')].map((t) => t.textContent).filter((t) => /^[1-5]$/.test(t)).length, steps: 0 };
    const n = document.querySelectorAll('[data-ls-go]').length;
    let text = '';
    for (let i = 0; i < n; i++) {
      const b = document.querySelector('[data-ls-go="' + i + '"]');
      if (!/^Explication/.test(b?.title || '')) continue;
      b.click(); await new Promise((ok) => setTimeout(ok, 150));
      text += (document.querySelector('[data-ls-content]')?.innerText || '') + '\\n'; r.steps++;
    }
    return { ...r, alt: /Alternatives/.test(text) };
  })()`);
  R.check('Lettre à Élise : leçon avec doigtés sur le clavier et alternatives expliquées', /Lettre à Élise/.test(elise.title) && elise.texts >= 5 && elise.alt, elise);
  await shot('80-doigtes-elise');
  // 2. pratique : morceau de démonstration avec doigtés
  await ev("document.querySelector('[data-practice=\"0\"]').click(); true");
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 10000);
  const f = await ev("(() => { const n = window.pianomaster.page.st.song.notes; return { total: n.length, withFinger: n.filter((x) => x.finger).length, hands: window.pianomaster.page.st.hands }; })()");
  R.check('Lettre à Élise dans le lecteur : doigtés présents sur les notes, main droite travaillée', f.withFinger === f.total && f.hands === 'R', f);
  // 3. doigts utilisables : main droite sans 4 ni 5 (réglage par les boutons)
  await ev("window.pianomaster.navigate('settings', { section: 'learning' })");
  await sleep(600);
  await ev("document.querySelector('[data-fingers=\"learning.fingersR\"][data-f=\"4\"]').click(); true");
  await sleep(400);
  await ev("document.querySelector('[data-fingers=\"learning.fingersR\"][data-f=\"5\"]').click(); true");
  await sleep(400);
  R.check('Paramètres : doigts utilisables de la main droite = 1, 2, 3', (await ev('window.pianomaster.settings.learning.fingersR')) === '123');
  for (const x of ['1', '2', '3']) { await ev(`document.querySelector('[data-fingers="learning.fingersR"][data-f="${x}"]').click(); true`); await sleep(250); }
  R.check('Au moins un doigt reste disponible (le dernier ne peut pas être retiré)', (await ev('window.pianomaster.settings.learning.fingersR')).length === 1);
  await ev("window.pianomaster.patchSettings({ 'learning.fingersR': '123' })");
  // 4. gamme : doigté adapté et signalé
  await ev("window.pianomaster.navigate('player', { exercise: { type: 'scale', key: 0, scale: 'major', hands: 'R', bpm: 60 } })");
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 8000);
  await sleep(500);
  const g = await ev("(() => { const st = window.pianomaster.page.st; return { maxFinger: Math.max(...st.song.notes.map((n) => n.finger || 0)), adapted: st.song.notes.filter((n) => n.adapted).length, card: document.querySelector('[data-panel]')?.innerText.includes('Doigté adapté'), msg: st.fingerAdapt?.message || '' }; })()");
  R.check('Gamme : doigts limités à 1–3, adaptation signalée (« pas le doigté original »)', g.maxFinger <= 3 && g.adapted > 0 && g.card && /pas le doigté original/.test(g.msg), g);
  await shot('81-doigte-adapte');
  // 5. position de cinq doigts : version simplifiée
  await ev("window.pianomaster.navigate('player', { exercise: { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60 } })");
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 8000);
  await sleep(500);
  await ev("document.querySelector('[data-a=\"simplified\"]').click(); true");
  await sleep(1200);
  const simp = await ev("(() => { const n = window.pianomaster.page.st.song.notes; return { pitches: [...new Set(n.map((x) => x.pitch))].sort((a, b) => a - b), fingers: [...new Set(n.map((x) => x.finger))].sort(), title: window.pianomaster.page.st.title }; })()");
  R.check('Version simplifiée : trois notes, doigts 1 2 3', JSON.stringify(simp.pitches) === '[60,62,64]' && JSON.stringify(simp.fingers) === '[1,2,3]', simp);
  await ev("window.pianomaster.patchSettings({ 'learning.fingersR': '12345' })");
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
