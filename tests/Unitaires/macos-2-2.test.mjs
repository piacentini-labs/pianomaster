// 2.2 — paquet macOS d'essai : Info.plist, icône, nom de l'exécutable (sans moteur Electron ni Mac)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { macApp, infoPlist, icnsFromIco, BUNDLE_ID } from '../../scripts/Build/macos.mjs';

const PLIST = `<?xml version="1.0"?><plist version="1.0">
<dict>
	<key>CFBundleExecutable</key>
	<string>Electron</string>
	<key>CFBundleIdentifier</key>
	<string>com.github.Electron</string>
	<key>NSMicrophoneUsageDescription</key>
	<string>This app needs access to the microphone</string>
	<key>ElectronAsarIntegrity</key>
	<dict>
		<key>Resources/default_app.asar</key>
		<dict><key>algorithm</key><string>SHA256</string></dict>
	</dict>
	<key>LSMinimumSystemVersion</key>
	<string>13.0</string>
</dict>
</plist>
`;
const ico = fs.readFileSync('ressources/Icons/pianomaster.ico');

test('Info.plist : identité PianoMaster, version numérique, textes en français, empreinte d\'Electron retirée', () => {
  const p = infoPlist(PLIST, { version: '2.2.0-dev', copyright: '© 2026 <A> & B' });
  const value = (k) => p.match(new RegExp(`<key>${k}</key>\\s*<string>([^<]*)</string>`))?.[1];
  assert.equal(value('CFBundleExecutable'), 'PianoMaster');
  assert.equal(value('CFBundleIdentifier'), BUNDLE_ID);
  assert.equal(value('CFBundleShortVersionString'), '2.2.0');
  assert.match(value('NSMicrophoneUsageDescription'), /seulement si vous/);
  assert.equal(value('NSHumanReadableCopyright'), '© 2026 &lt;A&gt; &amp; B');
  assert.equal(value('LSMinimumSystemVersion'), '13.0');
  assert.doesNotMatch(p, /ElectronAsarIntegrity|default_app/);
  assert.equal(p.match(/<dict>/g).length, p.match(/<\/dict>/g).length);
});

test('icône .icns : taille annoncée exacte, image de 256 pixels présente', () => {
  const b = icnsFromIco(ico);
  assert.equal(b.toString('ascii', 0, 4), 'icns');
  assert.equal(b.readUInt32BE(4), b.length);
  const types = [];
  for (let i = 8; i < b.length; i += b.readUInt32BE(i + 4)) types.push(b.toString('ascii', i, i + 4));
  assert.ok(types.includes('ic08') && types.includes('ic07'), types.join());
});

test('application : exécutable renommé (app.isPackaged), droits conservés, démonstration retirée', () => {
  const f = (s, mode = 0o644) => ({ type: 'file', mode, data: Buffer.from(s) });
  const tree = macApp(new Map([['Contents/MacOS/Electron', f('bin', 0o755)], ['Contents/Info.plist', f(PLIST)], ['Contents/Resources/default_app.asar', f('x')], ['Contents/Resources/electron.icns', f('x')]]), { version: '2.2.0', copyright: 'c', ico });
  assert.equal(tree.get('Contents/MacOS/PianoMaster').mode, 0o755);
  for (const k of ['Contents/MacOS/Electron', 'Contents/Resources/default_app.asar', 'Contents/Resources/electron.icns']) assert.ok(!tree.has(k), k);
  assert.ok(tree.has('Contents/Resources/pianomaster.icns'));
});

test('construction : macOS refusé sans l\'option d\'essai, avant toute écriture', () => {
  const r = spawnSync(process.execPath, ['scripts/Build/construire-multiplateforme.mjs', '--sans-tests', '--cibles', 'darwin-arm64', '--sortie', 'build/refus-macos'], { encoding: 'utf8' });
  assert.equal(r.status, 2, r.stderr);
  assert.match(r.stderr, /pas une plateforme publiée/);
  assert.ok(!fs.existsSync('build/refus-macos'));
});
