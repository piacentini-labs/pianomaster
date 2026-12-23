// PianoMaster — Paquet macOS d'ESSAI (fonctions pures, testées). PianoMaster n'est pas annoncé comme compatible macOS.
// L'application se pose sur le moteur Electron officiel, sans recompilation. Différences avec l'ancien essai (2.0) :
//  - l'exécutable principal est renommé : nommé « Electron », app.isPackaged vaudrait false (Electron se croirait en
//    développement) ; les programmes auxiliaires « Electron Helper » gardent leur nom, qu'Electron recherche aussi ;
//  - icône, textes d'autorisation et identifiant propres à PianoMaster ;
//  - licences et manuel dans Contents/Resources : rien ne doit être ajouté à la racine d'une application signée.
export const BUNDLE_ID = 'io.github.piacentini-labs.pianomaster';

const BLUETOOTH = 'PianoMaster utilise le Bluetooth seulement pour un clavier MIDI sans fil.';
const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Remplace ou ajoute des clés texte de premier niveau dans un Info.plist XML. */
export function setPlistStrings(plist, values) {
  let out = plist;
  for (const [k, v] of Object.entries(values)) {
    const re = new RegExp(`(<key>${k}</key>\\s*<string>)[^<]*(</string>)`);
    if (re.test(out)) out = out.replace(re, (_, a, b) => a + xml(v) + b);
    else out = out.replace(/<\/dict>\s*<\/plist>\s*$/, () => `\t<key>${k}</key>\n\t<string>${xml(v)}</string>\n</dict>\n</plist>\n`);
  }
  return out;
}

export function infoPlist(source, { version, copyright }) {
  // empreinte de l'archive de démonstration d'Electron, qui est retirée du paquet
  const plist = source.replace(/\s*<key>NSCameraUsageDescription<\/key>\s*<string>[^<]*<\/string>/, '') // caméra : jamais utilisée
    .replace(/\s*<key>ElectronAsarIntegrity<\/key>\s*<dict>[\s\S]*?<\/dict>\s*<\/dict>/, '');
  const base = version.replace(/-.*$/, ''); // Apple n'accepte que des nombres
  return setPlistStrings(plist, {
    CFBundleName: 'PianoMaster', CFBundleDisplayName: 'PianoMaster', CFBundleExecutable: 'PianoMaster',
    CFBundleIdentifier: BUNDLE_ID, CFBundleIconFile: 'pianomaster.icns',
    CFBundleShortVersionString: base, CFBundleVersion: base, NSHumanReadableCopyright: copyright,
    NSMicrophoneUsageDescription: 'PianoMaster utilise le micro seulement si vous choisissez de l\'inclure dans un enregistrement.',
    NSAudioCaptureUsageDescription: 'PianoMaster utilise la capture audio seulement pour enregistrer votre séance.',
    NSBluetoothAlwaysUsageDescription: BLUETOOTH, NSBluetoothPeripheralUsageDescription: BLUETOOTH,
  });
}

/** Icône .icns à partir des images PNG d'un fichier .ico. */
export function icnsFromIco(ico) {
  const types = { 16: 'icp4', 32: 'icp5', 64: 'icp6', 128: 'ic07', 256: 'ic08' };
  const parts = [];
  for (let i = 0; i < ico.readUInt16LE(4); i++) {
    const at = 6 + 16 * i;
    const type = types[ico[at] || 256];
    const data = ico.subarray(ico.readUInt32LE(at + 12), ico.readUInt32LE(at + 12) + ico.readUInt32LE(at + 8));
    if (!type || data.readUInt32BE(0) !== 0x89504e47) continue;
    const head = Buffer.alloc(8);
    head.write(type, 0, 'ascii');
    head.writeUInt32BE(data.length + 8, 4);
    parts.push(head, data);
  }
  const body = Buffer.concat(parts);
  const head = Buffer.alloc(8);
  head.write('icns', 0, 'ascii');
  head.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([head, body]);
}

/** Transforme l'arborescence d'Electron.app (sans ce préfixe) en PianoMaster.app ; `addApp` y pose l'application. */
export function macApp(tree, { version, copyright, ico }) {
  const file = (data, mode = 0o644) => ({ type: 'file', mode, data });
  const R = 'Contents/Resources';
  tree.set('Contents/MacOS/PianoMaster', tree.get('Contents/MacOS/Electron'));
  tree.delete('Contents/MacOS/Electron');
  tree.delete(`${R}/default_app.asar`);
  tree.delete(`${R}/electron.icns`);
  tree.set(`${R}/pianomaster.icns`, file(icnsFromIco(ico)));
  tree.set('Contents/Info.plist', file(Buffer.from(infoPlist(tree.get('Contents/Info.plist').data.toString('utf8'), { version, copyright }), 'utf8')));
  return tree;
}
