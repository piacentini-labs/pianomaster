# Construire PianoMaster

Les quatre distributions se construisent avec Node.js seul, depuis Windows ou Linux. Il n'y a ni compilation, ni
dépendance npm : le script assemble les archives officielles d'Electron et le dossier `src`.

## 1. Prérequis

- Node.js 22 ou plus récent et Git.
- Archives officielles d'**Electron 44.13.3**, à placer dans `outils/Electron/v44.13.3/` (dossier ignoré par Git), depuis
  <https://github.com/electron/electron/releases/tag/v44.13.3> :
  `electron-v44.13.3-win32-x64.zip`, `electron-v44.13.3-linux-x64.zip` et `SHASUMS256.txt`.

## 2. Construire

```bash
node scripts/Build/construire-multiplateforme.mjs
```

Le script vérifie les archives d'Electron, lance les tests, puis écrit dans `distributions/<version>/` :

| Emplacement | Contenu |
|---|---|
| `publication/` | les quatre distributions et `SHA256SUMS.txt` |
| `decompresse/` | les dossiers Windows correspondants, comparés fichier par fichier aux archives |
| `artefacts.json` | description des fichiers construits |

Une version existante n'est jamais remplacée : supprimez vous-même le dossier d'un essai, ou utilisez `--sortie`.

| Option | Effet |
|---|---|
| `--cibles win32-x64,linux-x64` | limite les systèmes construits |
| `--electron <dossier>` | dossier des archives d'Electron |
| `--sortie <dossier>` | autre dossier de sortie |
| `--sans-tests` | ne lance pas les tests (à réserver aux essais) |

## 3. Vérifier

```bash
node tests/Distribution/verifier-artefacts.mjs distributions/2.2.0
```

Ce contrôle relit les fichiers construits : empreintes, exécutable Windows identique à celui d'Electron, droits sous
Linux, licences, manuel, et absence de fichiers de données ou de chemins personnels.

## 4. Essayer l'application construite

Scénarios automatiques, avec des données temporaires : voir [tests/README.md](tests/README.md).

## 5. Reconstruire la documentation

Les HTML et PDF sont produits à partir de `Documentation/sources` par le moteur d'impression d'Electron :

```bash
<electron 44.13.3> Documentation/outils/construire-manuels.cjs
```

Utilisez une copie d'Electron **sans dossier `resources/app`**. Sinon Electron ignore le script et ouvre PianoMaster avec
les données de votre compte.

## 6. Publier une version

1. Mettre à jour `src/package.json`, `CHANGELOG.md`, le README, INSTALLATION.md et la documentation.
2. Construire, vérifier, essayer **les fichiers construits** et compléter le rapport de tests dans `docs/`.
3. Publier exactement ces fichiers avec `SHA256SUMS.txt`, sans les reconstruire après les essais.
