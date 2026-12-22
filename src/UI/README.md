# UI — interface (processus de rendu)

Le rendu n'importe ni `electron` ni `node:` (vérifié par `tests/Unitaires/architecture-2-2.test.mjs`) : tout accès au
disque ou au système passe par `window.pm` (IPC).

| Dossier | Contenu |
|---|---|
| `MainWindow/` | `index.html` (CSP stricte), `app.js` (navigation, contexte partagé, MIDI, profils), `pages/` (une page par écran), `student.js` (affichage élève sur second écran) |
| `Components/` | composants partagés : fenêtres et notifications (`ui.js`), accessibilité (`a11y.js`), portée, petit clavier, écoutes, diagnostic, accueil progressif |
| `Themes/` | thèmes et contraste des couleurs |
| `Icons/` | icônes SVG en ligne et icône de l'application |

Règle du projet : toute donnée affichée dans un gabarit HTML passe par `esc(...)`.
