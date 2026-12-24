# Guide de développement — PianoMaster

Public : développeur ou contributeur.

## 1. Prérequis

| Outil | Version | Vérification |
|---|---|---|
| Node.js | **≥ 22** (`node:sqlite`, `node --test`) | `node --version` |
| Git | 2.x | `git --version` |
| Electron | **44.13.3** (archive officielle) | voir §3 |
| PowerShell | 5.1 ou 7 (Windows uniquement) | `$PSVersionTable.PSVersion` |

Aucun `npm install` n'est nécessaire : le projet n'a pas de dépendance npm.

## 2. Obtenir le code

```bash
git clone https://github.com/piacentini-labs/pianomaster.git
cd pianomaster
```

## 3. Electron 44.13.3

1. Télécharger sur <https://github.com/electron/electron/releases/tag/v44.13.3> l'archive `electron-v44.13.3-win32-x64.zip` et `SHASUMS256.txt` (version 44.13.3).
2. Les placer dans `outils/Electron/v44.13.3/` (dossier ignoré par git).
3. Vérifier l'empreinte : `lancer-dev.ps1` le fait automatiquement et s'arrête en cas de différence.

## 4. Lancer les sources (Windows)

```powershell
powershell -ExecutionPolicy Bypass -File "scripts\Utilities\lancer-dev.ps1" -Donnees ".dev\essai"
```

- `-Donnees` : dossier de données d'essai. Sans cette option, le script utilise `.dev\essai` (jamais le dossier personnel).
- `-PortCDP 9444` : active le débogage distant (pose les deux variables requises).

Le script crée une jonction `resources\app` vers `src` dans `.dev\electron-dev`. Aucun fichier du dossier `src` n'est copié.

## 5. Tests

Depuis la **racine** du dépôt :

```bash
node --test "tests/Unitaires/*.test.mjs"
node --test "tests/Integration/*.test.mjs"
```

Tous les tests doivent réussir.

Isolement supplémentaire (recommandé) :

```bash
HOME=$(mktemp -d) node --test "tests/Unitaires/*.test.mjs"
```

## 6. Construction

Voir [BUILD.md](../BUILD.md).

Entre deux publications, la branche `developpement` porte un numéro en `-dev`. Une version `-dev` range ses données dans
`%APPDATA%\PianoMaster-dev` et refuse d'ouvrir le dossier personnel `%APPDATA%\PianoMaster`.
Cette protection est contrôlée à chaque construction `-dev`, même avec `--sans-tests`, par les tests unitaires puis sur le
programme construit (`tests/Distribution/protection-donnees.mjs`) ; un échec annule la construction.

À la publication : retirer `-dev` dans `src/package.json` et
`Documentation/sources`, régénérer les PDF, puis mettre à jour les fichiers et liens du `README.md`.

## 7. Variables d'environnement

| Variable | Usage | Précaution |
|---|---|---|
| `PIANOMASTER_HOME` | dossier de données | toujours un dossier d'essai |
| `PIANOMASTER_CDP_PORT` | port de débogage | inactif sans `PIANOMASTER_ALLOW_REMOTE_DEBUG=1` |
| `PIANOMASTER_ALLOW_REMOTE_DEBUG` | active le débogage distant | valeur `1` uniquement pour les automatisations |
| `PIANOMASTER_KB` | dossier de la base MIDI Knowledge Base | optionnel |
| `PIANOMASTER_TEST_APPDATA` | simule un autre `%APPDATA%` (tests du refus de la version candidate) | ne jamais utiliser sur un poste de production |

## 8. Dépannage

| Symptôme | Cause probable | Action |
|---|---|---|
| `Archive Electron introuvable` | archive non placée | §3 |
| `Empreinte de l'archive Electron non conforme` | archive corrompue ou autre version | retélécharger ; ne pas contourner la vérification |
| « Cette base de données provient d'une version plus récente » | base créée par une version plus récente | installer cette version ; ne pas supprimer la base |
| Test `glyphes-1-5` en échec | lancé depuis un sous-dossier | relancer depuis la racine |
| « Ce dossier ne peut pas être ouvert » | dossier hors des dossiers de l'application | normal |
