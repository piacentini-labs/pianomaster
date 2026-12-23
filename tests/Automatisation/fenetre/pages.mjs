// Parcours de toutes les pages de l'application réelle (données isolées) : chaque page s'affiche sans erreur,
// les fenêtres « À propos » et « clavier d'ordinateur » s'ouvrent, les réglages de plage du clavier agissent.
// Lancement : node tests/Automatisation/fenetre/pages.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Pages et fenêtres');
const cdp = await launch({ port: 9464 });
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `${name}.png`)); };

try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await cdp.ev("document.querySelector('.modal-back') && document.querySelector('.modal-foot .btn.primary')?.click(); true");
  for (const route of ['home', 'challenges', 'modules', 'doigtes', 'library', 'player', 'lessons', 'solfege', 'accords', 'path', 'levels', 'exercises', 'scales', 'stats', 'kb', 'devices', 'settings', 'help']) {
    await cdp.ev(`window.pianomaster.navigate('${route}')`);
    await sleep(500);
    const r = await cdp.ev("({ len: document.getElementById('view').innerText.length, failed: /n'a pas pu s'afficher/.test(document.getElementById('view').innerText) })");
    R.check(`Page « ${route} » affichée`, r.len > 40 && !r.failed, r);
  }
  // Programme : 14 modules ; chaque nouveau parcours s'ouvre dans le moteur des leçons
  await cdp.ev("window.pianomaster.navigate('modules')");
  await sleep(500);
  R.check('Programme : 14 modules A à N', (await cdp.ev("document.querySelectorAll('[data-module]').length")) === 14);
  for (const [course, lesson] of [['oreille', 'or-05'], ['rythme', 'ry-09'], ['symboles', 'sy-05'], ['gammes', 'ga-02'], ['bases', 'ba-01'], ['impro', 'im-01']]) {
    await cdp.ev(`window.pianomaster.navigate('lessons', { course: '${course}', lesson: '${lesson}' })`);
    await sleep(500);
    const ok = await cdp.ev(`(() => { const s = window.pianomaster.page.state; return s?.lesson === '${lesson}' && s.steps.length > 1 && !!document.querySelector('[data-step] .step-q'); })()`);
    R.check(`Parcours « ${course} » : leçon ${lesson} ouverte, première étape affichée`, ok);
  }
  // improvisation : 8 notes sur les touches noires (une note blanche est signalée sans effacer le compte)
  await cdp.ev("window.pianomaster.navigate('lessons', { course: 'impro', lesson: 'im-01' })");
  await sleep(500);
  const imp = await cdp.ev(`(async () => {
    const d = window.pianomaster.devices; const w = (ms) => new Promise((r) => setTimeout(r, ms));
    const tap = async (p) => { d.emit('noteon', { pitch: p, velocity: 80 }); await w(30); d.emit('noteoff', { pitch: p }); await w(40); };
    for (const p of [66, 68, 70]) await tap(p);
    await tap(60);
    const mid = document.querySelector('[data-seqp]').textContent;
    for (const p of [73, 75, 78, 80, 82]) await tap(p);
    await w(1200);
    return { mid, index: window.pianomaster.page.state.index, first: window.pianomaster.page.state.results[0] };
  })()`);
  R.check('Improvisation guidée : notes noires comptées, note blanche signalée, étape réussie (une note hors cadre tolérée sur quatre)', imp.mid === '3 / 8' && imp.index === 1 && imp.first?.errors === 1 && imp.first?.firstTry === true, imp);
  // Solfège : une portée est dessinée pour chaque question de lecture
  await cdp.ev("window.pianomaster.navigate('solfege', { lesson: 'solf-01' })");
  await sleep(600);
  // bonne réponse de la 1re question (l'ordre des réponses est mélangé : on ne peut plus cliquer « la première »)
  await cdp.ev("(() => { const s = window.pianomaster.page.state; const a = s.steps[s.index].answer; [...document.querySelectorAll('[data-choice]')].find((b) => b.dataset.choice === a)?.click(); return true; })()");
  await sleep(1800);
  R.check('Solfège : portée affichée', await cdp.ev("document.querySelectorAll('.staff').length >= 1"));
  // Exercices : nouveaux types (enchaînement d'accords, mélodie accompagnée)
  await cdp.ev("window.pianomaster.navigate('exercises')");
  await sleep(500);
  await cdp.ev("document.querySelector('[data-type=\"accompanied\"]').click()");
  await sleep(300);
  R.check('Exercices : mélodie accompagnée générée (choix de l\'enchaînement)', await cdp.ev("!!document.querySelector('[data-k=\"prog\"]') && /Mélodie accompagnée/.test(document.getElementById('view').innerText)"));
  await cdp.ev("localStorage.removeItem('pm-exercise'); true");
  // Mode libre et composition : enregistrement au clavier MIDI (simulé), sauvegarde, envoi au lecteur
  await cdp.ev("window.pianomaster.navigate('compose')");
  await sleep(500);
  await cdp.ev("document.querySelector('[data-metro]').checked = false; document.querySelector('[data-a=\"rec\"]').click(); true");
  await sleep(2900); // décompte de 4 temps à 90 bpm (2,67 s)
  await cdp.ev(`(async () => { const d = window.pianomaster.devices; for (const p of [60, 62, 64, 65, 67]) { d.emit('noteon', { pitch: p, velocity: 90 }); await new Promise((r) => setTimeout(r, 300)); d.emit('noteoff', { pitch: p }); await new Promise((r) => setTimeout(r, 60)); } return true; })()`);
  await cdp.ev("document.querySelector('[data-a=\"rec\"]').click(); true");
  await sleep(400);
  const recorded = await cdp.ev("document.querySelectorAll('.rr-note').length");
  R.check('Composition : 5 notes enregistrées et affichées dans la grille', recorded === 5, { recorded });
  await cdp.ev("document.querySelector('[data-a=\"chord\"]').click(); true");
  await sleep(300);
  const modalTitle = await cdp.ev("document.querySelector('.modal h3')?.textContent || 'aucune fenêtre'");
  await cdp.ev("[...document.querySelectorAll('.modal-foot .btn')].find((b) => b.textContent.includes('Ajouter'))?.click(); true");
  await sleep(400);
  const withChord = await cdp.ev("document.querySelectorAll('.rr-note').length");
  const detail = await cdp.ev("[...document.querySelectorAll('.rr-note title')].map((t) => t.textContent).join(' | ')");
  R.check('Composition : accord ajouté au point d\'insertion', withChord === 8, { modalTitle, withChord, detail });
  await cdp.ev("document.querySelector('[data-a=\"save\"]').click(); true");
  await sleep(600);
  R.check('Composition : sauvegardée dans le profil', (await cdp.ev("window.pm.call('compositions:list')")).length === 1);
  await cdp.ev("document.querySelector('[data-a=\"learn\"]').click(); true");
  await cdp.waitFor("window.pianomaster.route === 'player' && !!window.pianomaster.page?.st?.song", 8000);
  R.check('Composition : ouverte dans le lecteur (bibliothèque)', (await cdp.ev('window.pianomaster.page.st.song.notes.length')) === 8);
  // Import d'une partition MusicXML (le sélecteur de fichier Windows est remplacé pour l'essai par un fichier en mémoire)
  await cdp.ev("window.pianomaster.navigate('compose')");
  await sleep(500);
  const xml = '<?xml version="1.0"?><score-partwise version="3.1"><work><work-title>Essai import</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes><note><grace/><pitch><step>D</step><octave>5</octave></pitch><staff>1</staff></note><note><pitch><step>C</step><octave>5</octave></pitch><duration>2</duration><staff>1</staff></note><note><pitch><step>E</step><octave>5</octave></pitch><duration>2</duration><staff>1</staff></note><backup><duration>4</duration></backup><note><pitch><step>C</step><octave>3</octave></pitch><duration>4</duration><staff>2</staff></note></measure></part></score-partwise>';
  const imported = await cdp.ev(`(async () => {
    const ctx = window.pianomaster; const orig = ctx.api;
    ctx.api = async (ch, ...a) => (ch === 'compositions:pickScore' ? { name: 'essai', bytes: new TextEncoder().encode(${JSON.stringify(xml)}) } : orig.call(ctx, ch, ...a));
    document.querySelector('[data-a="importscore"]').click();
    await new Promise((r) => setTimeout(r, 900));
    ctx.api = orig;
    return { notes: document.querySelectorAll('.rr-note').length, modal: document.querySelector('.modal')?.innerText || '' };
  })()`);
  R.check('Mode libre : partition MusicXML importée (3 notes, mains par portée), limites signalées (ornement)', imported.notes === 3 && /3 notes/.test(imported.modal) && /ornement/.test(imported.modal) && /pas modifié/.test(imported.modal), imported);
  await cdp.ev("document.querySelector('.modal-foot .btn')?.click(); true");
  // Catalogue libre de droits
  await cdp.ev("window.pianomaster.navigate('library')");
  await sleep(500);
  await cdp.ev("document.querySelector('[data-act=\"catalog\"]').click(); true");
  await sleep(500);
  R.check('Bibliothèque : catalogue libre de droits listé avec licences', await cdp.ev("document.querySelectorAll('.modal [data-cat]').length >= 28 && /domaine public/i.test(document.querySelector('.modal').innerText)"));
  const burg = await cdp.ev("(() => { const r = document.querySelector('.modal [data-catrow=\"mut-burgmuller-100-01\"]'); return r ? r.innerText : ''; })()");
  R.check('Catalogue : étude de Burgmüller listée comme pièce originale sourcée, avec niveau estimé, licence et provenance Mutopia', /La Candeur/.test(burg) && /fichier sourcé/.test(burg) && /estimation/.test(burg) && /Public Domain/.test(burg) && /Mutopia-2013\/01\/12-202/.test(burg), burg.slice(0, 200));
  await cdp.ev("[...document.querySelectorAll('.modal-foot .btn')].find((b) => b.textContent.includes('Tout ajouter')).click(); true");
  await cdp.waitFor("window.pianomaster.pieces.filter((p) => String(p.source).startsWith('catalogue:')).length >= 54", 30000);
  const cat = await cdp.ev("(() => { const c = window.pianomaster.pieces.filter((p) => String(p.source).startsWith('catalogue:')); const src = c.filter((p) => String(p.source).startsWith('catalogue:mut-')); const b = src.filter((p) => /Burgmüller/.test(p.composer)); return { n: c.length, sourced: src.length, b: b.length, levels: [...new Set(src.map((p) => p.level))].sort(), lic: src.every((p) => /Public Domain|CC BY-SA/.test(p.license)), bysa: src.filter((p) => /CC BY-SA/.test(p.license)).every((p) => /gravure de/.test(p.license)) }; })()");
  // 1.4 : 21 arrangements et pièces pour débutants + 33 pièces sourcées (lot n° 3) ; le Menuet K. 2 est « Débutant » (1)
  R.check('Bibliothèque : catalogue ajouté (21 arrangements + 33 pièces sourcées dont 10 Burgmüller ; niveaux 1 à 4 ; licences et attributions conservées)', cat.n === 54 && cat.sourced === 33 && cat.b === 10 && cat.levels.join() === '1,2,3,4' && cat.lic && cat.bysa, cat);
  // une étude ouverte dans le lecteur : fichier lu, deux mains, notes
  await cdp.ev("document.querySelector('.modal-back') && [...document.querySelectorAll('.modal-foot .btn')].pop()?.click(); true");
  const candeurId = await cdp.ev("window.pianomaster.pieces.find((p) => p.source === 'catalogue:mut-burgmuller-100-01').id");
  await cdp.ev(`window.pianomaster.navigate('player', { pieceId: ${candeurId} })`);
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 10000);
  await sleep(600);
  const played = await cdp.ev("(() => { const s = window.pianomaster.page.st.song; return { notes: s.notes.length, R: s.notes.filter((n) => n.hand === 'R').length, L: s.notes.filter((n) => n.hand === 'L').length, title: document.getElementById('page-title').textContent }; })()");
  R.check('Lecteur : « La Candeur » ouverte depuis la bibliothèque, 241 notes réparties sur les deux mains', played.notes === 241 && played.R > 100 && played.L > 50, played);
  // Tri : en-tête cliqué une fois (sens par défaut), deux fois (sens inversé) ; indicateur ▲ / ▼ ; toute la liste
  await cdp.ev("document.querySelector('.modal-back') && [...document.querySelectorAll('.modal-foot .btn')].pop()?.click(); window.pianomaster.navigate('library')");
  await sleep(700);
  const rows = (field) => cdp.ev(`(() => { const ids = [...document.querySelectorAll('.vlist .trow')].map((r) => Number(r.dataset.id)); return ids.map((id) => window.pianomaster.piece(id)?.${field} ?? null); })()`);
  const sorted = (a, dir) => a.every((v, i) => i === 0 || (dir === 'asc' ? a[i - 1] <= v : a[i - 1] >= v));
  await cdp.ev("[...document.querySelectorAll('[data-sorthead]')].find((b) => b.dataset.sorthead === 'tempo').click(); true");
  await sleep(300);
  const t1 = await rows('tempo');
  const h1 = await cdp.ev("document.querySelector('[data-sorthead=\"tempo\"]').textContent");
  await cdp.ev("document.querySelector('[data-sorthead=\"tempo\"]').click(); true");
  await sleep(300);
  const t2 = await rows('tempo');
  const h2 = await cdp.ev("document.querySelector('[data-sorthead=\"tempo\"]').textContent");
  R.check('Tri par tempo : lent → rapide puis rapide → lent au second clic, indicateur ▲ / ▼', t1.length > 10 && sorted(t1, 'asc') && sorted(t2, 'desc') && /▲/.test(h1) && /▼/.test(h2), { h1, h2, t1: t1.slice(0, 5), t2: t2.slice(0, 5) });
  await cdp.ev("document.querySelector('[data-sorthead=\"composer\"]').click(); true");
  await sleep(300);
  const c1 = await rows('composer');
  const firstEmpty = c1.findIndex((c) => !c);
  R.check('Tri par compositeur : morceaux sans compositeur regroupés à la fin', firstEmpty === -1 || c1.slice(firstEmpty).every((c) => !c), { firstEmpty, n: c1.length });
  await cdp.ev("document.querySelector('[data-sortdir]').click(); true");
  await sleep(300);
  const c2 = await rows('composer');
  const firstEmpty2 = c2.findIndex((c) => !c);
  R.check('Bouton « sens du tri » : Z → A, sans compositeur toujours à la fin', (await cdp.ev('window.pianomaster.settings.library.sortDir')) === 'desc' && (firstEmpty2 === -1 || c2.slice(firstEmpty2).every((c) => !c)), { firstEmpty2 });
  await cdp.ev("(() => { const s = document.querySelector('[data-origin]'); s.value = 'catalog'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await sleep(300);
  await cdp.ev("(() => { const s = document.querySelector('[data-hands]'); s.value = '2'; s.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await sleep(300);
  const combo = await cdp.ev("[...document.querySelectorAll('.vlist .trow')].map((r) => window.pianomaster.piece(Number(r.dataset.id))).map((p) => ({ s: p.source, h: p.hands_info }))");
  R.check('Filtres combinés : catalogue libre + deux mains', combo.length > 0 && combo.every((x) => String(x.s).startsWith('catalogue:') && /deux/i.test(x.h)), combo.length);
  await cdp.ev("document.querySelector('[data-clear]').click(); true");
  await sleep(300);
  // (liste virtualisée : seules les lignes visibles existent ; le compteur porte sur toute la liste)
  const count = await cdp.ev("({ txt: document.querySelector('[data-count]').textContent, n: window.pianomaster.pieces.length })");
  R.check('« Effacer les filtres » : tous les morceaux de nouveau', parseInt(count.txt, 10) === count.n, count);
  await cdp.ev("window.pianomaster.patchSettings({ 'library.sort': 'title', 'library.sortDir': 'asc' })");
  // Paramètres : chaque section
  await cdp.ev("window.pianomaster.navigate('settings')");
  await sleep(400);
  const sections = await cdp.ev("[...document.querySelectorAll('[data-sec]')].map((b) => b.dataset.sec)");
  for (const sec of sections) {
    await cdp.ev(`document.querySelector('[data-sec="${sec}"]').click()`);
    await sleep(250);
  }
  R.check(`Paramètres : ${sections.length} sections parcourues`, sections.length >= 12, sections);
  await cdp.ev("document.querySelector('[data-sec=\"display\"]').click()");
  await sleep(300);
  const display = await cdp.ev("document.querySelector('[data-section]').innerText");
  R.check('Paramètres › Affichage : notation, numérotation, repères, noms dans les exercices, largeur', /Notation des notes/.test(display) && /Numérotation des octaves/.test(display) && /Repères sur le clavier/.test(display) && /exercices et leçons/.test(display) && /Largeur occupée/.test(display));
  await shot('40-parametres-affichage');
  // Fenêtres
  await cdp.ev("document.getElementById('brand').click()");
  await sleep(300);
  R.check('Logo : « À propos de PianoMaster » avec le créateur et l\'éditeur', await cdp.ev("/Créé par Jessy Piacentini · Édité par Piacentini Labs/.test(document.querySelector('.modal')?.innerText || '')"));
  await cdp.ev("document.querySelector('.modal [data-x]').click()");
  await cdp.ev("document.querySelector('[data-sec=\"midi\"]').click()");
  await sleep(300);
  await cdp.ev("document.querySelector('[data-ckeys]').click()");
  await sleep(500);
  const ck = await cdp.ev("({ keys: document.querySelectorAll('.ck-key:not(.ck-gap)').length, text: document.querySelector('.ck')?.innerText.slice(0, 80) })");
  R.check('Schéma du clavier d\'ordinateur : 18 touches de jeu', ck.keys === 18, ck);
  await shot('41-schema-clavier-ordinateur');
  await cdp.ev("document.querySelector('.modal [data-x]').click()");
  // Diagnostic complet (lecture seule)
  await cdp.ev("document.querySelector('[data-sec=\"advanced\"]').click(); true");
  await sleep(300);
  await cdp.ev("document.querySelector('[data-diag]').click(); true");
  await sleep(1200);
  const diag = await cdp.ev("document.querySelector('.modal')?.innerText || ''");
  R.check('Diagnostic : base, sauvegardes, MIDI, audio, logiciel', ['Base de données', 'Sauvegardes', 'Entrée MIDI', 'Sortie MIDI', 'Audio', 'Logiciel'].every((k) => diag.includes(k)) && /intégrité « ok »/.test(diag), diag.slice(0, 300));
  await cdp.ev("document.querySelector('.modal [data-x]')?.click(); true");
  await sleep(200);
  // Plage du clavier
  const id = await cdp.ev("window.pianomaster.pieces.find((p) => p.title.includes('Ode')).id");
  await cdp.ev(`window.pianomaster.navigate('player', { pieceId: ${id} })`);
  await cdp.waitFor('!!window.pianomaster.page?.st?.song', 8000);
  await cdp.clickSel('[data-a="range"]');
  await sleep(300);
  await cdp.ev("document.querySelector('.popover [data-preset=\"88\"]').click()");
  await sleep(500);
  R.check('Plage : « Clavier complet » = 88 touches (La0 à Do8)', JSON.stringify(await cdp.ev('window.pianomaster.page.stage.range')) === '[21,108]', await cdp.ev('window.pianomaster.page.stage.range'));
  await cdp.ev("document.querySelector('.popover [data-preset=\"custom\"]').click()");
  await sleep(500);
  await cdp.ev("(() => { const i = document.querySelector('.popover [data-keys]'); i.value = '25'; i.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await sleep(500);
  const r = await cdp.ev('window.pianomaster.page.stage.range');
  R.check('Plage : « Nombre de touches » = 25 touches à partir de la première note', r[1] - r[0] + 1 === 25, r);
  await cdp.ev("(() => { const s = document.querySelector('.popover [data-o=\"display.keyboardWidth\"]'); s.value = '70'; s.dispatchEvent(new Event('input', { bubbles: true })); })()");
  await sleep(500);
  const st = await cdp.ev('({ x0: window.pianomaster.page.stage.x0, usable: window.pianomaster.page.stage.usable, width: window.pianomaster.page.stage.width })');
  R.check('Largeur occupée 70 % : clavier centré', Math.abs(st.usable / st.width - 0.7) < 0.01 && Math.abs(st.x0 - (st.width - st.usable) / 2) < 1, st);
  await shot('42-plage-25-touches-largeur-70');
  await cdp.ev("document.querySelector('.popover [data-preset=\"auto\"]').click()");
  await sleep(400);
  R.check('Plage : retour à l\'automatique', (await cdp.ev('window.pianomaster.settings.display.keyboardRange')) === 'auto');
  // Flamme des notes tenues : dessinée tant que la touche est maintenue, plus haute avec la durée, absente une fois coupée,
  // jamais sur une fausse note. Appui direct sur la scène (une note du clavier MIDI serait jugée par l'évaluateur).
  const flame = await cdp.ev(`(async () => {
    const s = window.pianomaster.page.stage;
    const d = { emit: (type, e) => (type === 'noteon' ? s.press(e.pitch, e.state || 'neutral') : s.release(e.pitch)) };
    const heights = []; const orig = s.drawFlames;
    s.drawFlames = function (now) {
      const c = this.ctx; const q = c.quadraticCurveTo; let top = null;
      c.quadraticCurveTo = function (cx, cy, x, y) { if (top === null || y < top) top = y; return q.call(this, cx, cy, x, y); };
      try { orig.call(this, now); } finally { c.quadraticCurveTo = q; }
      if (top !== null) heights.push(this.hitY - 1 - top);
    };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const enabled = s.options.flame === window.pianomaster.settings.display.flame;
    d.emit('noteon', { pitch: 60, velocity: 90 }); await wait(250); const early = heights.length ? heights[heights.length - 1] : 0;
    await wait(1600); const late = heights.length ? heights[heights.length - 1] : 0;
    d.emit('noteoff', { pitch: 60 }); await wait(150);
    const n0 = heights.length;
    d.emit('noteon', { pitch: 61, state: 'wrong' }); await wait(300); d.emit('noteoff', { pitch: 61 });
    const wrong = heights.length - n0;
    s.setOptions({ flame: false }); const n1 = heights.length;
    d.emit('noteon', { pitch: 62 }); await wait(300); d.emit('noteoff', { pitch: 62 });
    const off = heights.length - n1; s.setOptions({ flame: true }); s.drawFlames = orig;
    return { enabled, frames: n0, early: Math.round(early), late: Math.round(late), wrong, off };
  })()`);
  R.check('Flamme : apparaît sur la note tenue et grandit avec la durée, absente sur fausse note et si désactivée', flame.enabled && flame.frames > 5 && flame.late > flame.early * 1.8 && flame.wrong === 0 && flame.off === 0, flame);
  // Jeu sans aide (performance) : noms, doigtés et notes attendues masqués
  await cdp.ev("document.querySelector('[data-a=\"options\"]').click(); true");
  await sleep(300);
  await cdp.ev("(() => { const c = document.querySelector('.popover [data-nohelp]'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); })()");
  await sleep(500);
  const nh = await cdp.ev("({ names: window.pianomaster.page.stage.options.showNoteNames, fingers: window.pianomaster.page.stage.options.showFingers, expected: window.pianomaster.page.stage.expected.size, chip: /Jeu sans aide/.test(document.querySelector('[data-panel]').innerText) })");
  R.check('Jeu sans aide : noms, doigtés et notes attendues masqués', nh.names === false && nh.fingers === false && nh.expected === 0 && nh.chip, nh);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
