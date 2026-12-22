// Vérification dans l'application réelle (données isolées) : une leçon faite au clavier simulé enregistre la capacité
// de chaque étape ; la carte des compétences et les propositions expliquées s'affichent (page Compétences, accueil) ;
// les propositions s'ouvrent à la souris et au clavier.
// Lancement : node tests/Automatisation/fenetre/competences.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Compétences et recommandations');
const cdp = await launch({ port: 9471 });

/** Répond juste à l'étape courante de la leçon ouverte (comme un élève : clic sur la réponse ou notes jouées). */
const ANSWER = `(async () => {
  const ctx = window.pianomaster; const pg = ctx.page; const st = pg.state.steps[pg.state.index];
  if (!st) return 'fin';
  const play = (p) => { ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); ctx.devices.emit('noteoff', { pitch: p }); };
  if (st.type === 'choice') { [...document.querySelectorAll('[data-choice]')].find((b) => b.dataset.choice === st.answer).click(); }
  else if (st.type === 'note') {
    const a = st.accept; let p = st.pitch ?? (st.pc != null ? 60 + st.pc : null);
    if (a) p = { white: 60, black: 61, above: a.pitch + 5, below: a.pitch - 5, group2: 61, group3: 66, octaveOf: a.pitch + 12 * (a.dir || 0), any: 60 }[a.kind];
    play(p);
  } else if (st.type === 'seq') { for (const p of st.notes) play(p); }
  else if (st.type === 'chord') { for (const p of st.notes) ctx.devices.emit('noteon', { pitch: p, velocity: 90, at: null }); for (const p of st.notes) ctx.devices.emit('noteoff', { pitch: p }); }
  else document.querySelector('[data-a="skip"]').click();
  return st.type;
})()`;

try {
  await cdp.ev("window.pianomaster.navigate('competences')");
  await sleep(900);
  let txt = await cdp.ev("document.getElementById('view').innerText");
  R.check('Menu : entrée « Compétences »', await cdp.ev("!!document.querySelector('.nav-item[data-route=\"competences\"]')"));
  R.check('Profil neuf : aucune conclusion tirée, départ du programme proposé', /aucune conclusion/i.test(txt) && /Ouvrir la leçon/.test(txt), txt.slice(0, 300));
  R.check('Profil neuf : toutes les compétences « non découvertes »', await cdp.ev("(async()=>{const d=await window.pm.call('competencies:map'); return d.map.every((c)=>c.state==='undiscovered') && d.map.length>=60})()"));

  // une leçon complète, réponses justes
  await cdp.ev("window.pianomaster.navigate('lessons', { lesson: 'cours-01' })");
  await sleep(700);
  const types = [];
  for (let i = 0; i < 20; i++) {
    const t = await cdp.ev(ANSWER);
    if (t === 'fin') break;
    types.push(t);
    await sleep(1150);
  }
  const acts = await cdp.ev("window.pm.call('activity:list', {})");
  R.check('Leçon jouée : chaque étape enregistre sa capacité', acts.length >= 6 && acts.every((a) => ['know', 'play'].includes(a.detail?.capacity)), { n: acts.length, caps: acts.map((a) => a.detail?.capacity) });
  R.check('Réponses justes du premier coup', acts.every((a) => a.outcome === 'immediate'), acts.map((a) => a.outcome));
  const map = await cdp.ev("window.pm.call('competencies:map')");
  const byId = Object.fromEntries(map.map.map((c) => [c.id, c]));
  R.check('Carte : comprendre et jouer le clavier progressent séparément', byId['clavier-savoir'].attempts === 2 && byId['clavier-jouer'].attempts === acts.length - 2, { savoir: byId['clavier-savoir'].attempts, jouer: byId['clavier-jouer'].attempts });
  R.check('Une seule séance : rien n\'est « consolidé » ni « récemment réussi »', map.map.every((c) => !['consolidated', 'succeeded'].includes(c.state)), map.map.filter((c) => c.attempts).map((c) => `${c.id}:${c.state}`));
  R.check('Recommandations : chacune a une raison', map.recommendations.items.length > 0 && map.recommendations.items.every((x) => x.reason.length > 20), map.recommendations.items.map((x) => x.title));

  await cdp.ev("window.pianomaster.navigate('competences')");
  await sleep(900);
  txt = await cdp.ev("document.getElementById('view').innerText");
  R.check('Page Compétences : état affiché avec symbole et libellé, détail des réponses', /Pratiquée|En apprentissage/.test(txt) && /du premier coup sur 1 jour/.test(txt), txt.slice(0, 500));
  R.check('Page Compétences : règles expliquées', /Comment les états sont calculés/.test(txt));
  if (out) await cdp.shot(path.join(out, '30-competences.png'));
  // filtre « déjà travaillées »
  await cdp.ev("(()=>{const s=document.querySelector('[data-filter]'); s.value='started'; s.dispatchEvent(new Event('change',{bubbles:true})); return true})()");
  await sleep(300);
  const rows = await cdp.ev("document.querySelectorAll('.competency-row').length");
  R.check('Filtre « Déjà travaillées » : seules les compétences pratiquées', rows === map.map.filter((c) => c.attempts).length, { rows });
  await cdp.ev("(()=>{const s=document.querySelector('[data-filter]'); s.value='all'; s.dispatchEvent(new Event('change',{bubbles:true})); return true})()");
  await sleep(300);
  // ouvrir la première proposition à la souris
  await cdp.clickSel('[data-rec="0"]');
  await sleep(800);
  const route = await cdp.ev('window.pianomaster.route');
  R.check('Proposition ouverte : page de la leçon', ['lessons', 'solfege', 'accords', 'doigtes'].includes(route), route);

  // accueil : carte « Votre programme », activable au clavier
  await cdp.ev("window.pianomaster.navigate('home')");
  await sleep(1200);
  txt = await cdp.ev("document.getElementById('view').innerText");
  R.check('Accueil : « Votre programme » avec raisons', /Votre programme/.test(txt), txt.slice(0, 300));
  const focusable = await cdp.ev("(()=>{const c=document.querySelector('[data-prog=\"0\"]'); return c && c.tabIndex===0 && c.getAttribute('role')==='button'})()");
  R.check('Accueil : propositions atteignables au clavier (Tab), comme les cartes du coach', focusable && await cdp.ev("(()=>{const c=document.querySelector('[data-card=\"0\"]'); return !c || c.tabIndex===0})()"));
  await cdp.ev("document.querySelector('[data-prog=\"0\"]').focus(); true");
  await cdp.key('Enter', 'Enter', 13);
  await sleep(800);
  R.check('Accueil : Entrée ouvre la proposition', (await cdp.ev('window.pianomaster.route')) !== 'home', await cdp.ev('window.pianomaster.route'));
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
