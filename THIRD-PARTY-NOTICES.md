# Composants tiers de PianoMaster

PianoMaster, créé et conçu par Jessy Piacentini, est publié par Piacentini Labs sous licence GPL-3.0-only. Les éléments ci-dessous appartiennent à leurs
auteurs et gardent **leur propre licence**. Liste détaillée : `docs/inventaire-dependances.md` dans le dépôt
<https://github.com/piacentini-labs/pianomaster>.

## Electron 44.13.3

Moteur de l'application, distribué sans modification (sous Windows, `electron.exe` est seulement renommé
`PianoMaster.exe` ; sous Linux, `electron` devient `pianomaster`). Site : <https://www.electronjs.org>.

```text
Copyright (c) Electron contributors
Copyright (c) 2013-2020 GitHub Inc.

Permission is hereby granted, free of charge, to any person obtaining
a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including
without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to
permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be
included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE
LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION
OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION
WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## Chromium, Node.js, SQLite et FFmpeg

Ces composants font partie d'Electron. Leurs notices et licences complètes se trouvent dans le fichier
`LICENSES.chromium.html`, joint à chaque distribution de PianoMaster.

- **Chromium** : licence BSD à trois clauses pour le projet, et licences de ses composants.
- **Node.js** : licence MIT et licences de ses composants. **SQLite** : domaine public.
- **FFmpeg** : GNU LGPL version 2.1 ou ultérieure. Il s'agit d'une bibliothèque séparée (`ffmpeg.dll`,
  `libffmpeg.so`), que vous pouvez remplacer par une version compatible. Son code source et les options de construction
  sont publiés par le projet Electron : <https://github.com/electron/electron/releases/tag/v44.13.3>.
- **Bibliothèques Direct3D** (Windows) : composants redistribuables de Microsoft, fournis par Electron.

## Noto Music

Police des symboles musicaux. Copyright 2022 The Noto Project Authors
(<https://github.com/notofonts/music>). SIL Open Font License 1.1 ; texte complet dans
`LICENCES/NotoMusic-OFL.txt` et `resources/app/UI/Fonts/OFL.txt`.

## Fichiers MIDI du projet Mutopia

33 fichiers MIDI du [projet Mutopia](https://www.mutopiaproject.org/), distribués **sans modification**. Les œuvres
musicales sont dans le domaine public ; la licence ci-dessous est celle de l'édition numérique.

| Fichiers | Graveur | Licence |
|---|---|---|
| Burgmüller, op. 100, n° 1 à 10 | Bas Wassink | domaine public |
| Czerny, op. 840, n° 1 à 3 | Manuela | domaine public |
| Petit livre d'Anna Magdalena Bach, 9 pièces | Allen Garvin, Steven McDougall | domaine public |
| Mozart, K. 2 | Nicolas Morant | domaine public |
| Schumann, op. 68, n° 1, 2, 4, 5, 6, 8, 10 et 16 | Philippe Hézaine | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5/) |
| Schumann, op. 68, n° 3 | Philippe Hézaine | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Satie, Gnossienne n° 1 | Knute Snortum | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |

La source exacte de chaque fichier est indiquée dans la fiche du morceau (Bibliothèque) et dans l'inventaire. Les
auteurs de ces éditions n'approuvent ni PianoMaster ni l'usage qui en est fait.

## Non inclus

Piper (synthèse vocale) et les voix du système ne sont pas distribués avec PianoMaster.
