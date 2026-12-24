# Inventaire des dépendances et des licences — PianoMaster 2.2.0-dev

Document généré par `scripts/Build/inventaire.mjs`. Les textes et attributions sont dans
[THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md).

## 1. Logiciels distribués

| Composant | Version | Rôle | Licence | Origine |
|---|---|---|---|---|
| PianoMaster | 2.2.0-dev | application | GPL-3.0-only | ce dépôt |
| Electron | 44.13.3 | moteur de l'application, archive officielle non modifiée | MIT | <https://github.com/electron/electron> |
| Chromium | intégré à Electron | affichage, Web MIDI, Web Audio | BSD-3-Clause et autres licences listées dans `LICENSES.chromium.html` | <https://www.chromium.org> |
| FFmpeg | intégré à Electron, bibliothèque séparée | codecs audio et vidéo | LGPL-2.1-or-later | <https://ffmpeg.org> |
| Compilateurs Direct3D (`d3dcompiler_47.dll`, `dxil.dll`, `dxcompiler.dll`), Windows seulement | intégrés à Electron | affichage graphique | bibliothèques redistribuables de Microsoft, fournies telles quelles par Electron | <https://github.com/microsoft/DirectXShaderCompiler> |
| Node.js | intégré à Electron | accès aux fichiers | MIT et licences de ses composants | <https://nodejs.org> |
| SQLite | intégré à Node.js | base de données | domaine public | <https://www.sqlite.org> |

Empreintes officielles des archives d'Electron utilisées :

| Archive | SHA-256 |
|---|---|
| `electron-v44.13.3-win32-x64.zip` | `0f3c0bc3c1b41eece303c88aa87755c7368b3394cba0d643079a45b4d5b23ced` |
| `electron-v44.13.3-linux-x64.zip` | `a0d99f3d753967b721265ecdd6d53ce57877604add9e63e345559a22e5d28bf2` |

**Dépendances npm : aucune**, ni pour l'exécution, ni pour la construction, ni pour les tests.

## 2. Ressources

| Ressource | Licence | Remarque |
|---|---|---|
| Police Noto Music (`e913be269fe16723…`) | SIL Open Font License 1.1 | texte joint : `src/UI/Fonts/OFL.txt` |
| Icônes de l'interface et icône de l'application | GPL-3.0-only | dessinées pour PianoMaster (SVG dans `src/UI/Icons`) |
| Sons | GPL-3.0-only | synthétisés par calcul ; aucun échantillon sonore |
| Leçons, exercices, jeux, textes | GPL-3.0-only | écrits pour PianoMaster |
| 27 pièces et arrangements | GPL-3.0-only | écrits pour PianoMaster d'après des œuvres du domaine public, ou compositions originales |

## 3. Fichiers MIDI du projet Mutopia (33)

Fichiers distribués **sans modification**, chacun sous sa propre licence.

| Morceau | Compositeur | Licence | Graveur | Source |
|---|---|---|---|---|
| La Candeur (op. 100 n° 1) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-202](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=202) |
| L'Arabesque (op. 100 n° 2) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-203](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=203) |
| La Pastorale (op. 100 n° 3) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-218](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=218) |
| La Petite Réunion (op. 100 n° 4) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-219](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=219) |
| Innocence (op. 100 n° 5) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-214](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=214) |
| Progrès (op. 100 n° 6) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-215](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=215) |
| Le Courant limpide (op. 100 n° 7) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-216](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=216) |
| La Gracieuse (op. 100 n° 8) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-217](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=217) |
| La Chasse (op. 100 n° 9) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-220](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=220) |
| Tendre fleur (op. 100 n° 10) | Johann Friedrich Franz Burgmüller (1806-1874) | Domaine public | Bas Wassink | [Mutopia-2013/01/12-221](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=221) |
| Mélodie (Album pour la jeunesse, op. 68 n° 1) | Robert Schumann (1810-1856) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | Philippe Hézaine | [Mutopia-2007/02/11-647](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=647) |
| Marche militaire (Album pour la jeunesse, op. 68 n° 2) | Robert Schumann (1810-1856) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | Philippe Hézaine | [Mutopia-2007/02/11-650](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=650) |
| Petite pièce (Album pour la jeunesse, op. 68 n° 5) | Robert Schumann (1810-1856) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | Philippe Hézaine | [Mutopia-2007/02/11-653](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=653) |
| Le Cavalier sauvage (Album pour la jeunesse, op. 68 n° 8) | Robert Schumann (1810-1856) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | Philippe Hézaine | [Mutopia-2007/02/11-655](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=655) |
| Étude mélodique n° 1 (50 Études mélodiques, op. 840) | Carl Czerny (1791-1857) | Domaine public | Manuela | [Mutopia-2016/11/15-2146](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2146) |
| Étude mélodique n° 2 (50 Études mélodiques, op. 840) | Carl Czerny (1791-1857) | Domaine public | Manuela | [Mutopia-2016/11/15-2147](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2147) |
| Étude mélodique n° 3 (50 Études mélodiques, op. 840) | Carl Czerny (1791-1857) | Domaine public | Manuela | [Mutopia-2016/11/16-2148](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2148) |
| Polonaise en fa majeur (BWV Anh. 117a) | Attribuée à Johann Sebastian Bach (1685-1750) — catalogue BWV, annexe (attribution incertaine) | Domaine public | Steven McDougall | [Mutopia-2007/07/26-1013](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1013) |
| Gnossienne n° 1 | Erik Satie (1866-1925) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Knute Snortum | [Mutopia-2015/07/23-2035](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=2035) |
| Menuet en fa majeur (BWV Anh. 113) | Anonyme — Petit livre d'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach | Domaine public | Allen Garvin | [Mutopia-2013/01/06-74](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=74) |
| Menuet en sol majeur, version originale (BWV Anh. 114) | Christian Petzold (1677-1733) — Petit livre d'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach | Domaine public | Allen Garvin | [Mutopia-2017/01/19-75](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=75) |
| Menuet en sol mineur (BWV Anh. 115) | Christian Petzold (1677-1733) — Petit livre d'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach | Domaine public | Allen Garvin | [Mutopia-2015/08/21-76](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=76) |
| Menuet en sol majeur (BWV Anh. 116) | Anonyme — Petit livre d'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach | Domaine public | Allen Garvin | [Mutopia-2013/01/06-77](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=77) |
| Menuet en si bémol majeur (BWV Anh. 118) | Anonyme — Petit livre d'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach | Domaine public | Steven McDougall | [Mutopia-2007/07/30-1014](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1014) |
| Menuet en la mineur (BWV Anh. 120) | Anonyme — Petit livre d'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach | Domaine public | Steven McDougall | [Mutopia-2009/01/06-1612](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1612) |
| Menuet en do mineur (BWV Anh. 121) | Anonyme — Petit livre d'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach | Domaine public | Steven McDougall | [Mutopia-2011/06/15-1613](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1613) |
| Musette en ré majeur (BWV Anh. 126) | Anonyme — Petit livre d'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach | Domaine public | Allen Garvin | [Mutopia-2013/01/06-79](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=79) |
| Menuet en fa majeur (K. 2) | Wolfgang Amadeus Mozart (1756-1791), pièce d'enfance (1762) | Domaine public | Nicolas Morant | [Mutopia-2016/11/30-1770](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1770) |
| Chanson fredonnée (Album pour la jeunesse, op. 68 n° 3) | Robert Schumann (1810-1856) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Philippe Hézaine | [Mutopia-2011/09/18-651](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=651) |
| Un choral (Album pour la jeunesse, op. 68 n° 4) | Robert Schumann (1810-1856) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | Philippe Hézaine | [Mutopia-2007/02/11-782](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=782) |
| Pauvre orpheline (Album pour la jeunesse, op. 68 n° 6) | Robert Schumann (1810-1856) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | Philippe Hézaine | [Mutopia-2007/02/11-687](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=687) |
| Le Gai Laboureur (Album pour la jeunesse, op. 68 n° 10) | Robert Schumann (1810-1856) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | Philippe Hézaine | [Mutopia-2007/02/11-659](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=659) |
| Premier chagrin (Album pour la jeunesse, op. 68 n° 16) | Robert Schumann (1810-1856) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) | Philippe Hézaine | [Mutopia-2007/02/11-676](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=676) |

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
