// PianoMaster — génère docs/inventaire-dependances.md à partir des sources (catalogue, police, Electron).
// Usage : node scripts/Build/inventaire.mjs [--electron outils/Electron/v44.13.3]
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCED } from '../../src/MIDI/Library/sourced-catalog.js';
import { fullCatalog } from '../../src/MIDI/Library/catalog.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const i = process.argv.indexOf('--electron');
const electronDir = path.resolve(root, i > 0 ? process.argv[i + 1] : 'outils/Electron/v44.13.3');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'src/package.json'), 'utf8'));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const sums = fs.readFileSync(path.join(electronDir, 'SHASUMS256.txt'), 'utf8').split('\n');
const official = (n) => sums.find((l) => l.trim().endsWith(`*${n}`) || l.trim().endsWith(` ${n}`))?.split(/\s+/)[0];
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const licence = (l) => { const m = l.match(/\((CC [^)]+)\), (\S+)/); return m ? `[${m[1]}](${m[2]})` : 'Domaine public'; };
const originals = fullCatalog().filter((p) => !SOURCED.some((s) => s.id === p.id));
const font = path.join(root, 'src/UI/Fonts/NotoMusic-Regular.ttf');
const out = `# Inventaire des dépendances et des licences — PianoMaster ${pkg.version}

Document généré par \`scripts/Build/inventaire.mjs\`. Les textes et attributions sont dans
[THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md).

## 1. Logiciels distribués

| Composant | Version | Rôle | Licence | Origine |
|---|---|---|---|---|
| PianoMaster | ${pkg.version} | application | GPL-3.0-only | ce dépôt |
| Electron | 44.13.3 | moteur de l'application, archive officielle non modifiée | MIT | <https://github.com/electron/electron> |
| Chromium | intégré à Electron | affichage, Web MIDI, Web Audio | BSD-3-Clause et autres licences listées dans \`LICENSES.chromium.html\` | <https://www.chromium.org> |
| FFmpeg | intégré à Electron, bibliothèque séparée | codecs audio et vidéo | LGPL-2.1-or-later | <https://ffmpeg.org> |
| Compilateurs Direct3D (\`d3dcompiler_47.dll\`, \`dxil.dll\`, \`dxcompiler.dll\`), Windows seulement | intégrés à Electron | affichage graphique | bibliothèques redistribuables de Microsoft, fournies telles quelles par Electron | <https://github.com/microsoft/DirectXShaderCompiler> |
| Node.js | intégré à Electron | accès aux fichiers | MIT et licences de ses composants | <https://nodejs.org> |
| SQLite | intégré à Node.js | base de données | domaine public | <https://www.sqlite.org> |

Empreintes officielles des archives d'Electron utilisées :

| Archive | SHA-256 |
|---|---|
${['win32-x64', 'linux-x64'].map((t) => `| \`electron-v44.13.3-${t}.zip\` | \`${official(`electron-v44.13.3-${t}.zip`)}\` |`).join('\n')}

**Dépendances npm : aucune**, ni pour l'exécution, ni pour la construction, ni pour les tests.

## 2. Ressources

| Ressource | Licence | Remarque |
|---|---|---|
| Police Noto Music (\`${sha(font).slice(0, 16)}…\`) | SIL Open Font License 1.1 | texte joint : \`src/UI/Fonts/OFL.txt\` |
| Icônes de l'interface et icône de l'application | GPL-3.0-only | dessinées pour PianoMaster (SVG dans \`src/UI/Icons\`) |
| Sons | GPL-3.0-only | synthétisés par calcul ; aucun échantillon sonore |
| Leçons, exercices, jeux, textes | GPL-3.0-only | écrits pour PianoMaster |
| ${originals.length} pièces et arrangements | GPL-3.0-only | écrits pour PianoMaster d'après des œuvres du domaine public, ou compositions originales |

## 3. Fichiers MIDI du projet Mutopia (${SOURCED.length})

Fichiers distribués **sans modification**, chacun sous sa propre licence.

| Morceau | Compositeur | Licence | Graveur | Source |
|---|---|---|---|---|
${SOURCED.map((s) => `| ${cell(s.title)} | ${cell(s.composer)} | ${licence(s.license)} | ${cell(s.source.maintainer)} | [${cell(s.source.id)}](${s.source.url}) |`).join('\n')}

Empreintes, éditions et contrôles : [provenance-catalogue.md](provenance-catalogue.md).

## 4. Éléments facultatifs, non distribués

| Élément | Usage |
|---|---|
| Voix du système d'exploitation | lecture des leçons à voix haute |
| Piper et ses voix | autre synthèse vocale, à installer soi-même ; sa licence et celle de chaque voix s'appliquent |

## 5. Conclusion de l'audit

- Les composants inclus sont compatibles avec une distribution publique et avec la licence GPL-3.0-only de PianoMaster.
- Les fichiers CC BY-SA sont des œuvres distinctes, jointes sans modification : ils gardent leur licence et leur attribution.
- FFmpeg est une bibliothèque séparée et remplaçable, comme le demande la LGPL.
- Aucun composant dont la licence serait absente ou incompatible n'a été trouvé.

Cet inventaire est un relevé technique, pas un avis juridique.
`;
fs.writeFileSync(path.join(root, 'docs/inventaire-dependances.md'), out);
console.log(`docs/inventaire-dependances.md : ${SOURCED.length} fichiers Mutopia, ${originals.length} pièces originales.`);
