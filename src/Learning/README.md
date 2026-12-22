# Learning — moteur pédagogique

Fonctions en grande partie pures, testées dans `tests/Unitaires`.

| Dossier | Contenu |
|---|---|
| `Course/` | parcours et leçons (programme par modules A à N : `registry.js`), correction, erreurs fréquentes, questions de réserve, liens vers le répertoire |
| `Exercises/` | exercices générés (règles musicales, variantes, rattrapage, dextérité, doigtés adaptés) |
| `Evaluation/` | comparaison des notes jouées aux notes attendues (modes écoute, attente, jeu ; justesse et rythme) |
| `Progression/` | carte des compétences, preuves (`evidence.js`), niveaux et examens, défis, révision, recommandations, XP, récompenses, accueil progressif |
| `Statistics/` | statistiques et maîtrise |
| `Games/` | moteur commun des jeux musicaux, reprise des parties interrompues |
| `Activities/` | registre commun des activités |
| `Tutorials/` | tutoriels intégrés hors ligne |

Avant de modifier un contenu pédagogique, lancer `node scripts/Audit/audit-lecons.mjs`.
