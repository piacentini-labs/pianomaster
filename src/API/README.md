# API

Dossier réservé, **vide** : PianoMaster n'expose aucune API (ni réseau, ni locale). La communication entre l'interface
et le processus principal passe par l'IPC d'Electron (`Core/Application/preload.cjs`, `window.pm`).
