// Vérification dans l'application réelle : accessibilité au clavier et aux lecteurs d'écran. Touches RÉELLES (Tab,
// Entrée, Espace, Échap) envoyées par le protocole de débogage : éléments cliquables atteignables et activables,
// boutons-icônes nommés, page active annoncée, fenêtre modale (Tab confiné, Échap, retour du focus), rythme tapé
// à l'Espace après un démarrage au clavier, raccourcis de page intacts après un clic de souris.
// Lancement : node tests/Automatisation/fenetre/accessibilite.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Accessibilité : clavier et lecteurs d\'écran');
const cdp = await launch({ port: 9501 });
const ev = (e) => cdp.ev(e);
const KEYS = { Tab: ['Tab', 'Tab', 9, ''], Enter: ['Enter', 'Enter', 13, '\r'], Space: ['Space', ' ', 32, ' '], Escape: ['Escape', 'Escape', 27, ''] };
/** Touche réelle complète (keyDown avec caractère, puis keyUp) : active les boutons comme un vrai clavier. */
async function press(name, { shift = false } = {}) {
  const [code, key, vk, text] = KEYS[name];
  const modifiers = shift ? 8 : 0;
  await cdp.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', code, key, text: text || undefined, unmodifiedText: text || undefined, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, modifiers });
  await sleep(120);
}
const active = () => ev("(() => { const a = document.activeElement; return a ? { tag: a.tagName, cls: a.className?.baseVal ?? a.className, a11y: a.dataset?.a11y || null, fv: a.matches(':focus-visible'), text: (a.innerText || a.getAttribute('aria-label') || '').slice(0, 40) } : null; })()");
/** Boutons sans nom accessible (ni texte, ni aria-label, ni title). */
const unnamed = () => ev("[...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && !b.textContent.trim() && !b.getAttribute('aria-label') && !b.getAttribute('title')).map((b) => b.outerHTML.slice(0, 90))");
const namedIcons = () => ev("[...document.querySelectorAll('button')].filter((b) => b.offsetParent !== null && !b.textContent.trim()).every((b) => b.getAttribute('aria-label'))");

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  await sleep(300);

  // 1. Page active annoncée et boutons nommés sur plusieurs pages
  const missing = {};
  for (const route of ['home', 'library', 'lessons', 'modules', 'games', 'settings', 'stats', 'player']) {
    await ev(`window.pianomaster.navigate('${route}')`);
    await sleep(900);
    const cur = await ev("[...document.querySelectorAll('[aria-current=\"page\"]')].map((b) => b.dataset.route)");
    if (route !== 'player' && !(cur.length === 1 && cur[0] === route)) missing[`${route}:aria-current`] = cur;
    const u = await unnamed();
    if (u.length) missing[route] = u;
    if (!(await namedIcons())) missing[`${route}:aria-label`] = true;
  }
  R.check('Page active annoncée (aria-current) et tous les boutons-icônes nommés, sur 8 pages', Object.keys(missing).length === 0, missing);

  // 2. Bibliothèque : lignes atteignables et activables au clavier
  await ev("window.pianomaster.navigate('library')");
  await sleep(900);
  const rows = await ev("(() => { const r = [...document.querySelectorAll('.trow[data-id], .pcard[data-id]')]; return { n: r.length, ok: r.every((x) => x.tabIndex === 0 && x.getAttribute('role') === 'button') }; })()");
  R.check('Bibliothèque : chaque morceau est un élément focalisable (Tab) de rôle « bouton »', rows.n > 0 && rows.ok, rows);
  await press('Tab');
  await ev("document.querySelector('.trow[data-id], .pcard[data-id]').focus(); true");
  const f1 = await active();
  await press('Enter');
  await sleep(500);
  const sel = await ev("({ sel: !!document.querySelector('.trow.sel, .pcard.sel'), drawer: !!document.querySelector('.drawer') })");
  R.check('Entrée sur un morceau atteint au clavier : morceau sélectionné, fiche ouverte', f1?.fv && (sel.sel || sel.drawer), { f1, sel });
  if (out) await cdp.shot(path.join(out, '80-clavier-bibliotheque.png'));
  await ev("document.querySelector('.drawer [data-close]')?.click(); true");

  // 3. Programme : leçon ouverte avec Entrée
  await ev("window.pianomaster.navigate('modules', { module: 'H' })");
  await sleep(700);
  await press('Tab');
  await ev("document.querySelector('[data-module=\"H\"] .lesson[data-go]').focus(); true");
  await press('Enter');
  await cdp.waitFor("window.pianomaster.page?.state?.lesson === 'le-01'", 5000);
  R.check('Programme : Entrée sur une leçon l\'ouvre', (await ev('window.pianomaster.page?.state?.lesson')) === 'le-01');

  // 4. Fenêtre modale : nom, Tab confiné, Échap, retour du focus
  await ev("window.pianomaster.navigate('home')");
  await sleep(700);
  await ev("window.__opener = document.querySelector('.nav-item[data-route=\"library\"]'); window.__opener.focus(); import('../Components/ui.js').then((m) => { window.__m = m.modal({ title: 'Essai clavier', body: '<p>Texte</p>', actions: [{ label: 'Annuler', value: false }, { label: 'Valider', kind: 'primary', value: true }] }); }); true");
  await sleep(400);
  const dlg = await ev("(() => { const d = document.querySelector('[role=\"dialog\"]'); const t = d && document.getElementById(d.getAttribute('aria-labelledby')); return { name: t?.textContent, inside: d?.contains(document.activeElement) }; })()");
  let escaped = false;
  for (let i = 0; i < 6; i++) {
    await press('Tab', { shift: i % 2 === 1 });
    if (!(await ev("document.querySelector('[role=\"dialog\"]').contains(document.activeElement)"))) escaped = true;
  }
  R.check('Fenêtre modale nommée par son titre ; Tab et Maj+Tab restent dans la fenêtre', dlg.name === 'Essai clavier' && dlg.inside && !escaped, { dlg, escaped });
  if (out) await cdp.shot(path.join(out, '81-clavier-modale.png'));
  await press('Escape');
  await sleep(200);
  const back = await ev("({ closed: !document.querySelector('[role=\"dialog\"]'), focus: document.activeElement === window.__opener })");
  R.check('Échap ferme la fenêtre et le focus revient à l\'élément d\'origine', back.closed && back.focus, back);

  // 5. Rythme : démarré au clavier (Entrée), puis tapé à l'Espace
  await ev("window.pianomaster.navigate('lessons', { course: 'rythme', lesson: 'ry-01' })");
  await cdp.waitFor("window.pianomaster.page?.state?.lesson === 'ry-01'", 5000);
  for (let i = 0; i < 4; i++) {
    const s = await ev('(() => { const s = window.pianomaster.page.state; const st = s.steps[s.index]; return { type: st?.type, answer: st?.answer }; })()');
    if (s.type === 'rhythm') break;
    if (s.type === 'choice') await ev(`[...document.querySelectorAll('[data-choice]')].find((b) => b.dataset.choice === ${JSON.stringify(s.answer)}).click()`);
    await sleep(1300);
  }
  await press('Tab');
  await ev("document.querySelector('[data-a=\"rhythm\"]').focus(); true");
  const fStart = await active();
  await press('Enter');
  await sleep(300);
  const started = await ev('window.pianomaster.page.state.rhythmTaps');
  const afterStart = await active();
  for (let i = 0; i < 3; i++) await press('Space');
  const taps = await ev('window.pianomaster.page.state.rhythmTaps');
  R.check('Rythme démarré avec Entrée (focus clavier) puis 3 frappes à l\'Espace : comptées comme frappes, sans redémarrer', fStart?.fv && started === 0 && afterStart?.tag === 'BODY' && taps === 3, { fStart, started, afterStart, taps });

  // 6. Après un clic de souris sur un bouton, l'Espace reste le raccourci de la page (pas de nouveau clic)
  await cdp.waitFor('window.pianomaster.page.state.rhythmTaps === null', 25000); // fin du rythme en cours
  await sleep(1500);
  const r2 = await ev("(() => { const s = window.pianomaster.page.state; return s.steps[s.index]?.type; })()");
  if (r2 === 'rhythm') {
    await cdp.clickSel('[data-a="rhythm"]');
    await sleep(200);
    const fm = await active();
    await press('Space');
    await press('Space');
    const t2 = await ev('window.pianomaster.page.state.rhythmTaps');
    R.check('Rythme démarré à la souris : l\'Espace tape le rythme', t2 === 2 && !(fm?.fv), { fm, t2 });
  } else R.check('Étape rythme toujours affichée', false, r2);
  // 7. Préférence Windows « moins d'animations » (prefers-reduced-motion), appliquée en direct
  const before = await ev("document.documentElement.classList.contains('reduce-motion')");
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await sleep(400);
  const during = await ev("document.documentElement.classList.contains('reduce-motion')");
  await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await sleep(400);
  const after = await ev("document.documentElement.classList.contains('reduce-motion')");
  R.check('Windows demande moins d\'animations : appliqué en direct, puis levé quand la préférence revient', before === false && during === true && after === false, { before, during, after });
  // 8. Sélecteurs de couleur nommés (Paramètres › Apparence)
  await ev("window.pianomaster.navigate('settings', { section: 'appearance' })");
  await sleep(800);
  const colors = await ev("(() => { const c = [...document.querySelectorAll('input[type=color]')]; return { n: c.length, named: c.every((x) => x.getAttribute('aria-label')) }; })()");
  R.check('Couleurs personnalisées (dont main droite / main gauche) : chaque sélecteur a un nom accessible', colors.n > 0 && colors.named, colors);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
