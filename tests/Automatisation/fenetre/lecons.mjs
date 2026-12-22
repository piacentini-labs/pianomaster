// Vérification dans l'application réelle : correction pédagogique des leçons. Une réponse fausse montre la réponse
// donnée et la réponse attendue, ferme la question, puis propose une NOUVELLE question de la même notion ; l'indice
// retire deux réponses ; chaque résultat (immédiat, avec indice, après correction) est enregistré par profil.
// Lancement : node tests/Automatisation/fenetre/lecons.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Leçons : correction et nouvelles tentatives');
const cdp = await launch({ port: 9472 });
const ev = (e) => cdp.ev(e);
const step = () => ev('(() => { const s = window.pianomaster.page.state; const st = s.steps[s.index]; return { index: s.index, type: st?.type, prompt: st?.prompt, answer: st?.answer, choices: st?.choices, staff: JSON.stringify(st?.staff || null), variant: Boolean(st?.variant), pitch: st?.pitch, pc: st?.pc }; })()');
const clickChoice = (c) => ev(`(() => { const b = [...document.querySelectorAll('[data-choice]')].find((x) => x.dataset.choice === ${JSON.stringify(c)}); b.click(); return true; })()`);

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  await ev("window.pianomaster.navigate('solfege', { lesson: 'solf-01' })");
  await cdp.waitFor('!!window.pianomaster.page?.state?.steps?.length', 8000);
  await sleep(400);
  // avancer jusqu'à une question « Quelle est cette note ? » (générée : des variantes existent)
  for (let i = 0; i < 6; i++) {
    const s = await step();
    if (s.type === 'choice' && /Quelle est cette note/.test(s.prompt)) break;
    if (s.type === 'choice') await clickChoice(s.answer); else await ev("document.querySelector('[data-a=\"skip\"]').click(); true");
    await sleep(1200);
  }
  const q1 = await step();
  R.check('Question de lecture de note atteinte', q1.type === 'choice' && /Quelle est cette note/.test(q1.prompt), q1.prompt);
  const wrong = q1.choices.find((c) => c !== q1.answer);
  await clickChoice(wrong);
  await sleep(300);
  const corr = await ev("({ txt: document.querySelector('.correction')?.innerText || '', disabled: [...document.querySelectorAll('[data-choice]')].every((b) => b.disabled), okShown: !!document.querySelector('[data-choice].ok'), btn: document.querySelector('[data-a=\"variant\"]')?.textContent || '' })");
  R.check('Réponse fausse : réponse donnée et réponse attendue affichées', corr.txt.includes(wrong) && corr.txt.includes(q1.answer) && /Votre réponse/.test(corr.txt) && /Réponse attendue/.test(corr.txt), corr.txt.slice(0, 120));
  R.check('Question close : réponses désactivées, bonne réponse mise en évidence (pas de nouvel essai sur la même question)', corr.disabled && corr.okShown);
  R.check('Bouton « nouvelle question » proposé', /Nouvelle question|essai guidé|vérification/.test(corr.btn), corr.btn);
  if (out) await cdp.shot(path.join(out, '70-correction.png'));
  await ev("document.querySelector('[data-a=\"variant\"]').click(); true");
  await sleep(300);
  const q2 = await step();
  R.check('Nouvelle question de la même notion, différente de la première', q2.variant && q2.type === 'choice' && (q2.staff !== q1.staff || q2.answer !== q1.answer || q2.prompt !== q1.prompt), { avant: q1.answer, apres: q2.answer });
  await clickChoice(q2.answer);
  await sleep(1400);
  let acts = await ev("window.pm.call('activity:list', {})");
  R.check('Variante réussie : étape enregistrée « réussie après correction »', acts.some((a) => a.outcome === 'corrected' && a.activity === 'lecon:solf-01'), acts.map((a) => a.outcome));
  // indice sur la question suivante (si c'est un choix à 4 réponses)
  for (let i = 0; i < 4; i++) {
    const s = await step();
    if (s.type === 'choice' && s.choices.length >= 4) break;
    if (s.type === 'choice') await clickChoice(s.answer); else await ev("document.querySelector('[data-a=\"skip\"]').click(); true");
    await sleep(1200);
  }
  const q3 = await step();
  await ev("document.querySelector('[data-a=\"hint\"]').click(); true");
  await sleep(200);
  const removed = await ev("document.querySelectorAll('[data-choice].removed').length");
  R.check('Indice : deux réponses fausses retirées', removed === 2, removed);
  await clickChoice(q3.answer);
  await sleep(1400);
  acts = await ev("window.pm.call('activity:list', {})");
  R.check('Réussite avec indice enregistrée comme telle', acts.some((a) => a.outcome === 'hint'), acts.map((a) => a.outcome));
  // touche fausse sur une étape « jouez la note » : correction sur le clavier
  for (let i = 0; i < 8; i++) {
    const s = await step();
    if (s.type === 'note' || s.type == null) break;
    if (s.type === 'choice') await clickChoice(s.answer); else await ev("document.querySelector('[data-a=\"skip\"]').click(); true");
    await sleep(1200);
  }
  const n1 = await step();
  if (n1.type === 'note') {
    const wrongPitch = (n1.pitch ?? 60) + 2;
    await ev(`(() => { window.pianomaster.devices.emit('noteon', { pitch: ${wrongPitch}, velocity: 90 }); setTimeout(() => window.pianomaster.devices.emit('noteoff', { pitch: ${wrongPitch} }), 80); return true; })()`);
    await sleep(400);
    const nc = await ev("({ txt: document.querySelector('.correction')?.innerText || '', mark: document.querySelectorAll('.kv-key.mark-target, .mark-target').length })");
    R.check('Note fausse : correction (jouée / attendue) et touche attendue marquée sur le clavier', /Votre réponse/.test(nc.txt) && nc.mark >= 1, nc);
    if (out) await cdp.shot(path.join(out, '71-correction-note.png'));
  } else R.check('Étape « jouez la note » atteinte', false, n1);
  // modules H, I, M : leçons présentes dans le programme, ouverture, question sur la portée, liens conservés
  await ev("window.pianomaster.navigate('modules', { module: 'H' })");
  await sleep(600);
  const mod = await ev("({ h: [...document.querySelectorAll('[data-module=\"H\"] .lesson')].map((x) => x.innerText), m: document.querySelector('[data-module=\"M\"]')?.innerText || '', mLinks: document.querySelectorAll('[data-module=\"M\"] [data-route-go]').length, mGo: !!document.querySelector('[data-module=\"M\"] [data-go]') })");
  R.check('Programme : module H avec les nouvelles leçons de lecture', mod.h.some((t) => /Lire par intervalles/.test(t)) && mod.h.some((t) => /Lire à deux mains/.test(t)), mod.h.length);
  R.check('Programme : module M avec leçons ET liens vers les outils (exercices, examens, gammes)', mod.mGo && mod.mLinks === 3 && /Gagner en vitesse|Commencer/.test(mod.m), mod);
  await ev("document.querySelector('[data-module=\"H\"] .lesson:nth-child(2)').click(); true");
  await cdp.waitFor("window.pianomaster.page?.state?.lesson === 'le-02'", 6000);
  await sleep(500);
  const opened = await ev("({ lesson: window.pianomaster.page?.state?.lesson, steps: window.pianomaster.page?.state?.steps?.length || 0, svg: !!document.querySelector('.page svg') })");
  R.check('Leçon « Lire par intervalles » ouverte depuis le programme', opened.lesson === 'le-02' && opened.steps > 0, opened);
  const pre = await ev("[...document.querySelectorAll('[data-prereqs] [data-prereq]')].map((b) => b.dataset.prereq + ':' + b.textContent.trim())");
  R.check('Prérequis conseillés affichés (leçon précédente du module + « Les intervalles » du solfège)', pre.some((x) => x.startsWith('le-01:')) && pre.some((x) => x.startsWith('solf-08:')), pre);
  const mis = await ev("(() => { const d = document.querySelector('[data-mistakes]'); if (!d) return null; d.open = true; return { items: d.querySelectorAll('li').length, text: d.innerText.slice(0, 120) }; })()");
  R.check('Erreurs fréquentes de la leçon affichées (section dépliable)', mis && mis.items >= 1 && /demi-tons|tierce/.test(mis.text), mis);
  await ev("document.querySelector('[data-prereq=\"solf-08\"]').click(); true");
  await cdp.waitFor("window.pianomaster.page?.state?.lesson === 'solf-08'", 5000);
  R.check('Clic sur un prérequis : la leçon correspondante s\'ouvre (page Solfège)', (await ev('window.pianomaster.page?.state?.lesson')) === 'solf-08');
  await ev("window.pianomaster.navigate('lessons', { course: 'lecture', lesson: 'le-02' })");
  await cdp.waitFor("window.pianomaster.page?.state?.lesson === 'le-02'", 5000);
  await sleep(400);
  if (!opened.steps) await ev("document.querySelector('[data-a=\"start\"]')?.click(); true");
  await sleep(400);
  const iq = await step();
  R.check('Question d\'intervalle avec portée affichée', iq.type === 'choice' && /intervalle/.test(iq.prompt) && iq.staff !== 'null' && await ev("!!document.querySelector('.staff svg, svg.staff, .step svg')"), iq.prompt);
  await clickChoice(iq.answer);
  await sleep(300);
  const okTxt = await ev("(() => { const f = document.querySelector('[data-feedback]'); return f ? f.className + ' | ' + f.textContent : ''; })()");
  R.check('Bonne réponse acceptée avec explication', /\bok\b/.test(okTxt) && /Exact/.test(okTxt) && /noms de notes/.test(okTxt), okTxt.slice(0, 160));
  if (out) await cdp.shot(path.join(out, '72-lecture-intervalles.png'));
  // lecture rythmique : rythme écrit sur la portée, sans les valeurs en texte
  await ev("window.pianomaster.navigate('lessons', { course: 'lecture', lesson: 'le-07' })");
  await cdp.waitFor("window.pianomaster.page?.state?.lesson === 'le-07'", 6000);
  await sleep(500);
  if (!(await ev('window.pianomaster.page?.state?.steps?.length || 0'))) await ev("document.querySelector('[data-a=\"start\"]')?.click(); true");
  for (let i = 0; i < 6; i++) {
    const s = await step();
    if (s.type === 'rhythm') break;
    if (s.type === 'choice') await clickChoice(s.answer); else await ev("document.querySelector('[data-a=\"skip\"]').click(); true");
    await sleep(1200);
  }
  const rs = await ev("({ type: window.pianomaster.page.state.steps[window.pianomaster.page.state.index]?.type, svg: document.querySelectorAll('.staff-host svg ellipse, .staff-host svg text').length, chips: !!document.querySelector('[title=\"Rythme à taper\"]'), start: !!document.querySelector('[data-a=\"rhythm\"]') })");
  R.check('Lecture rythmique : rythme écrit sur la portée, sans valeurs en texte, bouton Commencer', rs.type === 'rhythm' && rs.svg >= 3 && !rs.chips && rs.start, rs);
  if (out) await cdp.shot(path.join(out, '73-lecture-rythmique.png'));
  await ev("window.pianomaster.navigate('lessons', { course: 'rythme', lesson: 'ry-03' })");
  await sleep(800);
  if (!(await ev('window.pianomaster.page?.state?.steps?.length || 0'))) await ev("document.querySelector('[data-a=\"start\"]')?.click(); true");
  for (let i = 0; i < 4; i++) {
    const s = await step();
    if (s.type === 'rhythm') break;
    if (s.type === 'choice') await clickChoice(s.answer); else await ev("document.querySelector('[data-a=\"skip\"]').click(); true");
    await sleep(1200);
  }
  const rr = await ev("({ type: window.pianomaster.page.state.steps[window.pianomaster.page.state.index]?.type, svg: !!document.querySelector('.staff-host svg'), chips: !!document.querySelector('[title=\"Rythme à taper\"]') })");
  R.check('Leçons de rythme : portée ajoutée, valeurs en texte conservées', rr.type === 'rhythm' && rr.svg && rr.chips, rr);
  // leçon ↔ répertoire : morceaux proposés avec la raison ; « Ajouter et ouvrir » ajoute au catalogue puis ouvre le lecteur
  await ev("window.pianomaster.navigate('lessons', { course: 'lecture', lesson: 'le-03' })");
  await cdp.waitFor("window.pianomaster.page?.state?.lesson === 'le-03'", 5000);
  await sleep(500);
  const rep = await ev("(() => { const s = document.querySelector('[data-repertoire]'); return s ? { text: s.innerText, ids: [...s.querySelectorAll('[data-reppiece]')].map((b) => b.dataset.reppiece) } : null; })()");
  R.check('Leçon « Lire les deux clés » : morceaux du répertoire proposés, avec la compétence travaillée', rep && rep.ids.length >= 1 && /Travaille : /i.test(rep.text) && /lignes supplémentaires|Deux mains/.test(rep.text), rep && rep.ids);
  const target = rep?.ids.find((id) => id.startsWith('mut-')) || rep?.ids[0];
  const before = await ev(`window.pianomaster.pieces.some((p) => p.source === 'catalogue:${target}')`);
  await ev(`document.querySelector('[data-reppiece="${target}"]').click(); true`);
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 15000);
  await sleep(500);
  const opened2 = await ev(`({ added: window.pianomaster.pieces.some((p) => p.source === 'catalogue:${target}'), notes: window.pianomaster.page.st.song.notes.length, route: window.pianomaster.route })`);
  R.check('« Ajouter et ouvrir » : morceau ajouté à la bibliothèque puis ouvert dans le lecteur', before === false && opened2.added && opened2.route === 'player' && opened2.notes > 100, { target, ...opened2 });
  // leçon non réussie (toutes les étapes passées) : bilan avec leçons de consolidation (prérequis non validés)
  await ev("window.pianomaster.navigate('lessons', { course: 'lecture', lesson: 'le-04' })");
  await cdp.waitFor("window.pianomaster.page?.state?.lesson === 'le-04'", 5000);
  await sleep(400);
  for (let i = 0; i < 20 && !(await ev("!!document.querySelector('[data-a=\"restart\"].btn:not(.ghost)')")); i++) {
    await ev("document.querySelector('[data-a=\"skip\"]')?.click(); true");
    await sleep(250);
  }
  const rem = await ev("(() => { const d = document.querySelector('[data-remediate]'); return d ? [...d.querySelectorAll('[data-prereq]')].map((b) => b.dataset.prereq) : null; })()");
  R.check('Leçon non réussie : prérequis non validés proposés pour consolider (le-03 pour le-04)', Array.isArray(rem) && rem.includes('le-03'), rem);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
