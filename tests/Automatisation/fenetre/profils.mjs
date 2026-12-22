// Vérification dans l'application réelle (données isolées) : code facultatif des profils et séparation des données.
// Lancement : node tests/Automatisation/fenetre/profils.mjs
import { launch, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const R = reporter('Profils');
const cdp = await launch({ port: 9466 });
try {
  const r = await cdp.ev(`(async () => {
    const c = window.pm.call; const out = {};
    const first = (await c('profiles:list')).activeId;
    await c('compositions:save', { title: 'Composition du profil 1', bpm: 90, timeSignature: [4, 4], notes: [] });
    const id = await c('profiles:create', { name: 'Léa' });
    await c('profiles:setPin', id, { pin: '1234' });
    const list = await c('profiles:list');
    out.exposeHash = /pin_hash|pin_salt/.test(JSON.stringify(list));
    out.hasPin = list.profiles.find((p) => p.id === id).has_pin;
    try { await c('profiles:select', id, '0000'); out.wrong = 'accepté'; } catch (e) { out.wrong = e.message; }
    try { await c('profiles:select', id); out.none = 'accepté'; } catch (e) { out.none = e.message; }
    await c('profiles:select', id, '1234');
    out.right = (await c('profiles:list')).activeId === id;
    out.separated = (await c('compositions:list')).length === 0;
    try { await c('profiles:delete', id, '9999'); out.delWrong = 'accepté'; } catch (e) { out.delWrong = e.message; }
    await c('profiles:select', first);
    out.backToFirst = (await c('compositions:list')).length === 1;
    return out;
  })()`);
  R.check('Le code n\'est jamais transmis à l\'interface', r.exposeHash === false);
  R.check('Profil protégé signalé', r.hasPin === true);
  R.check('Mauvais code ou code absent : refusé', r.wrong === 'Code incorrect.' && r.none === 'Code incorrect.', r);
  R.check('Bon code : profil ouvert', r.right === true);
  R.check('Données séparées entre profils (compositions)', r.separated && r.backToFirst, r);
  R.check('Suppression d\'un profil protégé : code exigé', r.delWrong === 'Code incorrect.', r);
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
} finally {
  try { cdp.child.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(cdp.dataDir);
  R.done();
}
