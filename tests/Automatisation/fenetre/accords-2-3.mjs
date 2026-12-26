// 2.3 — nom des accords reconnus dans l'application réelle (données isolées) : page des appareils (notes tenues) et
// lecteur (accord attendu). Si♭ majeur = Si♭ – Ré – Fa, jamais « La♯ majeur » ; aucune erreur dans la console.
// Lancement : node tests/Automatisation/fenetre/accords-2-3.mjs [dossier-captures]
import path from 'node:path';
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const out = process.argv[2] || null;
const R = reporter('Accords reconnus : écriture exacte');
const cdp = await launch({ port: 9569, lang: 'fr' });
const shot = async (name) => { if (out) await cdp.shot(path.join(out, `${name}.png`)); };
const hold = (pitches, on) => cdp.ev(`for (const p of ${JSON.stringify(pitches)}) window.pianomaster.devices.emit('${on ? 'noteon' : 'noteoff'}', { pitch: p, velocity: 90, at: null }); true`);
const text = (sel) => cdp.ev(`document.querySelector('${sel}')?.textContent.trim() || ''`);
try {
  // solfège choisi, comme dans les Paramètres (l'affichage de départ emploie la notation internationale)
  await cdp.ev("window.pianomaster.patchSettings({ 'general.noteNames': 'fr' }).then(() => true)");
  await cdp.ev("window.pianomaster.navigate('devices')");
  await cdp.waitFor("!!document.querySelector('[data-chord]')");
  for (const [pitches, name, held] of [
    [[58, 62, 65], 'Si♭ majeur', ['Si♭', 'Ré', 'Fa']], [[60, 63, 67], 'Do mineur', ['Do', 'Mi♭', 'Sol']],
    [[62, 66, 69], 'Ré majeur', ['Ré', 'Fa♯', 'La']], [[63, 67, 72], 'Do mineur / Mi♭', ['Mi♭', 'Sol', 'Do']],
  ]) {
    await hold(pitches, true); await sleep(150);
    const chord = await text('[data-chord]');
    const notes = await text('[data-held]');
    if (name === 'Si♭ majeur') await shot('accord-tenu');
    await hold(pitches, false); await sleep(100);
    R.check(`Appareils : ${name}`, chord.endsWith(name) && held.every((n) => notes.includes(n)), `${chord} ; ${notes}`);
  }
  await cdp.ev("window.pianomaster.navigate('player', { exercise: { type: 'progression', key: 10, hands: 'R', seed: 1 } })");
  await cdp.waitFor("!!document.querySelector('[data-next]')?.textContent.trim()", 15000);
  const next = await text('[data-next]');
  const sub = await text('[data-nextsub]');
  await shot('accord-lecteur');
  R.check('Lecteur : accord attendu en Si♭ majeur', /^(Si♭|Mi♭|Fa|Sol|Do|Ré)/.test(next) && / \+ /.test(sub) && !/♯/.test(next + sub), `${next} ; ${sub}`);
  // armure de l'exercice : en Si majeur, les accords gardent leurs dièses
  await cdp.ev("window.pianomaster.navigate('home')");
  await cdp.waitFor("!document.querySelector('[data-next]')");
  await cdp.ev("window.pianomaster.navigate('player', { exercise: { type: 'progression', key: 11, hands: 'R', seed: 1 } })");
  await cdp.waitFor("!!document.querySelector('[data-next]')?.textContent.trim()", 15000);
  const inB = `${await text('[data-next]')} ; ${await text('[data-nextsub]')}`;
  R.check('Lecteur : accord attendu en Si majeur', /♯/.test(inB) && !/♭/.test(inB), inB);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 3).join(' | '));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
