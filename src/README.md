# src — code de PianoMaster

Code de l'application Electron (JavaScript ES modules, un fichier CommonJS pour le preload).

## Points d'entrée

| Fichier | Rôle |
|---|---|
| `Core/Application/main.js` | Processus principal : fenêtres, IPC (`handle(...)`), services, cycle de vie |
| `Core/Application/preload.cjs` | Pont isolé : expose `window.pm` (appel IPC et écouteurs) au rendu |
| `UI/MainWindow/index.html` | Fenêtre principale (CSP stricte : scripts du même dossier uniquement) |
| `UI/MainWindow/app.js` | Routage des pages et état de l'interface |

`package.json` n'a pas de dépendance npm : Electron est fourni par l'archive officielle (voir `docs/guide-developpement.md`).

## Organisation

- `Core/` : cycle de vie, configuration, journalisation, services (bibliothèque, base de connaissances), garde-fous (`Application/guards.js`).
- `Database/` : base SQLite (`SQLite/database.js`) et sauvegardes (`Backup/backup.js`). Voir `Database/README.md`.
- `Learning/` : cours, exercices, progression, statistiques, jeux.
- `MIDI/` : analyse des fichiers, bibliothèque, lecteur, partition.
- `Piano/` : notes, gammes, accords, notation et visualisation.
- `Recording/` : enregistrement WAV.
- `UI/` : interface (pages, composants, thèmes, icônes, polices).

## Lancer les sources

Voir `docs/guide-developpement.md` et `scripts/Utilities/lancer-dev.ps1` (Windows).
Pour les tests, voir `tests/README.md`.
