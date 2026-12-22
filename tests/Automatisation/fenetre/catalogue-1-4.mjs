// Vérification dans l'application réelle (données isolées) : pièces pour débutants (doigtés écrits transmis au lecteur,
// pièce à une main), lot n° 3 sourcé (Mozart K. 2, Petit livre d'Anna Magdalena Bach : attribution, licence, niveau),
// proposition de ces pièces depuis une leçon.
// Lancement : node tests/Automatisation/fenetre/catalogue-1-4.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Catalogue 1.4');
const cdp = await launch({ port: 9473 });
const ev = (x) => cdp.ev(x);

try {
  const list = await ev("window.pm.call('catalog:list')");
  R.check('Catalogue : 60 morceaux (6 démonstrations, 21 arrangements et pièces pour débutants, 33 sourcés)', list.length === 60 && list.filter((p) => p.sourced).length === 33 && list.filter((p) => p.demo).length === 6, { n: list.length });
  const r = await ev("window.pm.call('library:seedCatalog', ['deb-premiers-pas', 'deb-valse-do', 'mut-mozart-k2', 'mut-notebook-anh-114'])");
  await ev('window.pianomaster.refreshLibrary()');
  R.check('Ajout de 4 pièces, aucun fichier refusé', r.added.length === 4 && r.corrupted.length === 0, r);
  const pieces = await ev("window.pianomaster.pieces.filter((p) => String(p.source).startsWith('catalogue:')).map((p) => ({ id: p.id, source: p.source, level: p.level, composer: p.composer, license: p.license }))");
  const k2 = pieces.find((p) => p.source === 'catalogue:mut-mozart-k2');
  const anh = pieces.find((p) => p.source === 'catalogue:mut-notebook-anh-114');
  R.check('Mozart K. 2 : niveau « Débutant », Public Domain', k2?.level === 1 && /Public Domain/.test(k2.license), k2);
  R.check('Menuet BWV Anh. 114 : attribué à Christian Petzold, jamais à Bach seul', /Petzold/.test(anh?.composer || ''), anh?.composer);

  // pièce à une main avec doigtés écrits : doigtés lus par le lecteur
  const deb = pieces.find((p) => p.source === 'catalogue:deb-premiers-pas');
  await ev(`window.pianomaster.navigate('player', { pieceId: ${deb.id}, mode: 'wait' })`);
  await cdp.waitFor('!!window.pianomaster.page?.player?.song', 8000);
  await sleep(600);
  const song = await ev("(() => { const s = window.pianomaster.page.player.song; return { n: s.notes.length, fingered: s.notes.filter((n) => n.finger).length, hands: [...new Set(s.notes.map((n) => n.hand))], fingers: [...new Set(s.notes.map((n) => n.finger))].sort() }; })()");
  R.check('Premiers pas : main droite seule, doigtés écrits sur chaque note (1, 2, 3)', song.n === 22 && song.fingered === 22 && song.hands.join() === 'R' && song.fingers.join() === '1,2,3', song);
  if (out) await cdp.shot(path.join(out, '33-premiers-pas.png'));
  const valse = pieces.find((p) => p.source === 'catalogue:deb-valse-do');
  await ev(`window.pianomaster.navigate('player', { pieceId: ${valse.id}, mode: 'wait' })`);
  await sleep(1200);
  const v = await ev("(() => { const s = window.pianomaster.page.player.song; return { L: s.notes.filter((n) => n.hand === 'L' && n.finger).length, Ln: s.notes.filter((n) => n.hand === 'L').length }; })()");
  R.check('Petite valse : doigtés de la main gauche aussi', v.L === v.Ln && v.Ln === 8, v);

  // proposition depuis une leçon de débutant
  await ev("window.pianomaster.navigate('lessons', { lesson: 'cours-04' })");
  await sleep(900);
  const rep = await ev("document.querySelector('[data-repertoire]')?.innerText || ''");
  R.check('Leçon « Do, Ré, Mi… » : « Premiers pas » proposé dans le répertoire', /Premiers pas/.test(rep), rep.slice(0, 200));
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
