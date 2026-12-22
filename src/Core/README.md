# Core — processus principal et services

| Dossier | Contenu |
|---|---|
| `Application/` | `main.js` (fenêtres, canaux IPC, cycle de vie), `preload.cjs` (pont isolé `window.pm`), `guards.js` (garde-fous de sécurité testés), `data-dir.js` (choix du dossier de données, refus du dossier personnel par une candidate), `mirror-input.js` (messages acceptés de la fenêtre élève) |
| `Configuration/` | `defaults.js` (valeurs par défaut et validation de chaque réglage), `settings-store.js` (fichier `settings.json`, écriture atomique), `child-mode.js`, `product.js` |
| `Events/` | émetteur d'événements |
| `Logging/` | journaux quotidiens (14 jours), anonymisation du rapport de diagnostic |
| `Services/` | bibliothèque MIDI (`library-service.js`), chemins de la version portable déplacée (`portable-paths.js`), liaison avec la MIDI Knowledge Base (`kb-service.js`) |

Tout objet reçu de l'interface est revalidé ici avant d'être écrit (réglages : `applyPatch` / `validateSettings` ;
base : `Database/SQLite/database.js`).
