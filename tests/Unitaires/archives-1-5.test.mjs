// 1.5 — Archives de distribution sans dépendance : droits d'exécution, liens symboliques (paquet .app macOS),
// propriétaire root et setuid (chrome-sandbox), noms longs, paquet .deb lisible.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { readZip, treeFromZip, zipBuffer, tarBuffer, readTar, arBuffer, readAr, normalizeTree } from '../../scripts/Build/archives.mjs';

const sample = () => new Map([
  ['App.app/Contents/MacOS/Electron', { type: 'file', mode: 0o755, data: Buffer.from('binaire') }],
  ['App.app/Contents/Frameworks/X.framework/Versions/A/X', { type: 'file', mode: 0o755, data: Buffer.alloc(5000, 7) }],
  ['App.app/Contents/Frameworks/X.framework/Versions/Current', { type: 'link', target: 'A' }],
  ['App.app/Contents/Frameworks/X.framework/X', { type: 'link', target: 'Versions/Current/X' }],
  ['App.app/Contents/Resources/app/Learning/Progression/un-nom-de-fichier-vraiment-tres-long-pour-depasser-cent-caracteres-au-total.js', { type: 'file', mode: 0o644, data: Buffer.from('export {}') }],
  ['chrome-sandbox', { type: 'file', mode: 0o4755, data: Buffer.from('sandbox') }],
]);

test('zip Unix : droits et liens symboliques conservés à la relecture', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pm-zip-')), 'a.zip');
  fs.writeFileSync(file, zipBuffer(sample(), { unix: true }));
  const tree = treeFromZip(readZip(file));
  assert.equal(tree.get('App.app/Contents/MacOS/Electron').mode, 0o755);
  assert.equal(tree.get('App.app/Contents/Frameworks/X.framework/Versions/Current').type, 'link');
  assert.equal(tree.get('App.app/Contents/Frameworks/X.framework/Versions/Current').target, 'A');
  assert.deepEqual(tree.get('App.app/Contents/Frameworks/X.framework/Versions/A/X').data, Buffer.alloc(5000, 7));
  assert.equal(tree.get('chrome-sandbox').mode, 0o4755);
  assert.equal(tree.get('App.app/Contents').type, 'dir', 'dossiers parents ajoutés');
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
});

test('tar : nom long (GNU), lien, setuid et propriétaire root', () => {
  const entries = readTar(zlib.gunzipSync(zlib.gzipSync(tarBuffer(sample(), { root: './' }))));
  const long = entries.find((e) => e.name.endsWith('cent-caracteres-au-total.js'));
  assert.ok(long && long.name.length > 100);
  const link = entries.find((e) => e.name === './App.app/Contents/Frameworks/X.framework/X');
  assert.equal(link.type, '2');
  assert.equal(link.linkname, 'Versions/Current/X');
  const sb = entries.find((e) => e.name === './chrome-sandbox');
  assert.equal(sb.mode, 0o4755);
  assert.equal(sb.uid, 0);
  // les dossiers précèdent leur contenu
  const names = entries.map((e) => e.name);
  assert.ok(names.indexOf('./App.app/') < names.indexOf('./App.app/Contents/MacOS/Electron'));
});

test('ar : membres d\'un paquet .deb dans l\'ordre exigé par dpkg', () => {
  const members = readAr(arBuffer([{ name: 'debian-binary', data: Buffer.from('2.0\n') }, { name: 'control.tar.gz', data: Buffer.alloc(3, 1) }, { name: 'data.tar.gz', data: Buffer.alloc(4, 2) }]));
  assert.deepEqual(members.map((m) => m.name), ['debian-binary', 'control.tar.gz', 'data.tar.gz']);
  assert.equal(members[0].data.toString(), '2.0\n');
  assert.equal(members[1].data.length, 3, 'taille impaire : octet de remplissage ignoré à la relecture');
});

test('normalisation : parents créés, ordre stable', () => {
  const t = normalizeTree(new Map([['a/b/c.txt', { type: 'file', mode: 0o644, data: Buffer.from('x') }]]));
  assert.deepEqual([...t.keys()], ['a', 'a/b', 'a/b/c.txt']);
});
