# Scripts de développement

| Fichier | Rôle | Modifie quelque chose ? |
|---|---|---|
| `Utilities/lancer-dev.ps1` | Lance les **sources** avec Electron (archive officielle vérifiée par SHA256), données dans un dossier d'essai | Crée une jonction dans `.dev` ; ne touche pas aux données personnelles |
| `Audit/audit-lecons.mjs` | Audit mesuré du programme de leçons (anomalies certaines, avertissements) | Non (lecture seule) |
| `Audit/carte-competences.mjs` | Génère la table Markdown de la carte des compétences à partir des données | Non (affiche sur la sortie standard) |
| `Langues/textes.mjs` | Relève les textes à traduire et contrôle les catalogues | `--ecrire` : met à jour `traductions/` |
| `Langues/relecture.mjs` | Tableaux CSV pour la relecture humaine d'une traduction, puis reprise des corrections | `--exporter` : crée des CSV sans en remplacer ; `--reprendre … --ecrire` : modifie le catalogue |
| `Build/construire-multiplateforme.mjs` | Construit les distributions Windows et Linux depuis les archives officielles d'Electron (voir `BUILD.md`) | Écrit dans `distributions` (refus si la version existe déjà) ; `--sortie <dossier>` pour un essai hors du projet |
| `Build/archives.mjs` | Lecture et écriture zip, tar.gz, ar/.deb sans dépendance (utilisé par la construction et `tests/Distribution`) | Non (module) |
| `Build/inventaire.mjs` | Génère `docs/inventaire-dependances.md` | Oui (ce document) |
| `Build/generer-icone.ps1` | Régénère `pianomaster.png` et `pianomaster.ico` | Oui (remplace les deux icônes) |

Usage type :

```bash
node scripts/Audit/audit-lecons.mjs
node scripts/Audit/carte-competences.mjs
node scripts/Build/construire-multiplateforme.mjs --sortie <dossier-vide>
```

`lancer-dev.ps1` : voir l'en-tête du script et `docs/guide-developpement.md`.

## Aperçu de l'interface sans Electron (`Apercu/`)

Exécute le vrai processus principal dans Node (faux module `electron`) avec un **dossier de données temporaire neuf**,
et sert l'interface en HTTP : l'application complète s'ouvre dans Chrome ou Edge, sans construction.

```bash
node scripts/Apercu/serveur.mjs . 8765      # puis ouvrir l'adresse affichée
W=1280 H=720 node scripts/Apercu/capture.mjs http://127.0.0.1:8765/UI/MainWindow/index.html <dossier> home library
node scripts/Apercu/lecteur.mjs http://127.0.0.1:8765/UI/MainWindow/index.html <dossier> "Ode à la joie" portable 1280 720
```

Limites : pas de son ni de MIDI réels (Web Audio et Web MIDI du navigateur), dialogues de fichiers inactifs. Les captures
utilisent Playwright (non fourni).
