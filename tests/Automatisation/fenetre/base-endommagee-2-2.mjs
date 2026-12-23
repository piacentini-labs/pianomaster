// PianoMaster 2.2 — Base RÉELLE endommagée puis restaurée, dans l'application réelle (dossier d'essai neuf) :
// 1. bibliothèque remplie (catalogue), sauvegarde manuelle, fermeture propre (la base est entièrement écrite) ;
// 2. fichier de base tronqué au milieu d'une page, comme après une copie interrompue ;
// 3. relance : base mise de côté (copie identique), base neuve, avertissement affiché ;
// 4. restauration de la sauvegarde depuis l'application (redémarrage automatique) : bibliothèque retrouvée.
// Lancement : node tests/Automatisation/fenetre/base-endommagee-2-2.mjs
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { launch, connect, reporter, sleep, removeTempData } from './lib-cdp.mjs';

const PORT = 9469;
const R = reporter('Base endommagée puis restaurée');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
let cdp = await launch({ port: PORT });
const dataDir = cdp.dataDir;
const dbFile = path.join(dataDir, 'pianomaster.db');
const closeApp = async (session) => {
  // la fenêtre peut se fermer avant d'avoir répondu : on n'attend pas la réponse indéfiniment
  await Promise.race([session.ev("window.pm.call('win:close').catch(() => true)").catch(() => true), sleep(3000)]);
  session.close();
  await sleep(2500);
};
try {
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  await cdp.ev("window.pm.call('library:seedCatalog').then(() => window.pianomaster.refreshLibrary())");
  await sleep(1500);
  const before = await cdp.ev('window.pianomaster.pieces.length');
  const backup = await cdp.ev("window.pm.call('backup:create')");
  R.check('Bibliothèque remplie et sauvegarde manuelle créée', before > 20 && Boolean(backup), { morceaux: before });
  await closeApp(cdp);
  const code = await Promise.race([cdp.exited, sleep(10000).then(() => 'délai')]);
  R.check('Fermeture propre (base entièrement écrite, aucun journal WAL restant)', code === 0 && !fs.existsSync(`${dbFile}-wal`), { code });

  const full = fs.readFileSync(dbFile);
  fs.writeFileSync(dbFile, full.subarray(0, Math.floor(full.length / 2 / 4096) * 4096 + 100));
  const cut = sha(dbFile);

  cdp = await launch({ port: PORT, home: dataDir, keepWelcome: true });
  await sleep(2500);
  const info = await cdp.ev("window.pm.call('app:info')");
  const aside = fs.readdirSync(dataDir).find((f) => /^pianomaster\.db\.endommagee-\d+$/.test(f));
  R.check('Relance : base endommagée mise de côté, copie identique octet pour octet', Boolean(info.dbRecovered) && aside && sha(path.join(dataDir, aside)) === cut, aside);
  R.check('Relance : avertissement affiché avec la marche à suivre', /endommagée.*Sauvegardes/s.test(await cdp.ev("document.getElementById('toasts').innerText")));
  const integrity = (await cdp.ev("window.pm.call('diag:run')")).database.integrity;
  R.check('Relance : base neuve intègre', integrity === 'ok', integrity);

  const list = await cdp.ev("window.pm.call('backup:list')");
  const manual = list.find((b) => b.check?.ok && /manuelle/.test(JSON.stringify(b)));
  R.check('Sauvegarde manuelle listée et valide', Boolean(manual), list.map((b) => ({ kind: b.kind ?? b.reason, ok: b.check?.ok })));
  await cdp.ev(`window.pm.call('backup:restore', ${JSON.stringify(manual.path)})`);
  cdp.close();
  await Promise.race([cdp.exited, sleep(10000)]);
  // l'application se relance d'elle-même (même dossier d'essai, même port de débogage)
  cdp = await connect(PORT, 40000);
  await cdp.waitFor('!!(window.pianomaster && window.pianomaster.route)', 30000);
  await cdp.waitFor('window.pianomaster.pieces.length > 0', 15000);
  const after = await cdp.ev('window.pianomaster.pieces.length');
  const info2 = await cdp.ev("window.pm.call('app:info')");
  R.check('Après restauration : bibliothèque retrouvée', after === before, { avant: before, apres: after });
  R.check('Après restauration : base intègre, restauration signalée', (await cdp.ev("window.pm.call('diag:run')")).database.integrity === 'ok' && Boolean(info2.restored), info2.restored);
  R.check('Copie endommagée toujours conservée', fs.existsSync(path.join(dataDir, aside)));
  R.check('Aucune erreur dans la console', cdp.consoleErrors.length === 0, cdp.consoleErrors.slice(0, 5));
  await closeApp(cdp);
} catch (e) {
  R.check('Exécution du scénario', false, e.message);
  try { await closeApp(cdp); } catch { /* déjà fermée */ }
} finally {
  try { cdp.child?.kill(); } catch { /* déjà fermée */ }
  await sleep(800);
  removeTempData(dataDir);
  R.done();
}
