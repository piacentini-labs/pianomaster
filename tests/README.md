# Tests de PianoMaster

## Organisation

| Dossier | Contenu | Prérequis |
|---|---|---|
| `Unitaires/` | Fichiers `*.test.mjs` : fonctions pures et modules métier | Node.js ≥ 22, aucun écran, aucune base réelle |
| `Integration/` | 4 fichiers : catalogue, données (dossiers temporaires, vérifié) | Node.js ≥ 22 ; lancer depuis la racine du dépôt |
| `Distribution/` | `verifier-artefacts.mjs` : contrôle des fichiers d'une version (sans les exécuter) ; `essai-distribution.mjs` : démarrage, sauvegarde, restauration et déplacement d'une distribution ; `protection-donnees.mjs` : une version `-dev` n'ouvre pas les données personnelles | dossier de version construit |
| `Automatisation/` | scénarios qui pilotent **l'application réelle** par le débogage Chromium | Electron, écran, copie isolée |

## Commandes

Toujours depuis la **racine du dépôt** (plusieurs tests utilisent des chemins relatifs à la racine) :

```bash
# Tests unitaires : aucun accès à des données réelles
node --test "tests/Unitaires/*.test.mjs"

# Tests d'intégration : base temporaire
node --test "tests/Integration/*.test.mjs"
```

Éviter `node --test "tests/**/*.test.mjs"` sur un poste où des données réelles sont présentes : cette commande ne se limite pas aux tests unitaires.

Pour isoler davantage, redéfinir le dossier personnel pendant les tests :

```bash
HOME=$(mktemp -d) node --test "tests/Unitaires/*.test.mjs"
```

## Automatisation

Les scénarios de `Automatisation/` lancent l'exécutable avec un dossier de données temporaire et le drapeau `PIANOMASTER_ALLOW_REMOTE_DEBUG=1`. Ils ne doivent **jamais** être lancés sur un profil contenant des données importantes.

```bash
PIANOMASTER_EXE="<chemin de PianoMaster.exe ou de pianomaster>" node tests/Automatisation/tout-lancer.mjs
```

## Distributions

```bash
node tests/Distribution/verifier-artefacts.mjs distributions/2.1.0
```

Les essais d'installation, de désinstallation et de déplacement sont décrits dans `docs/rapport-de-tests-2.1.0.md`.
