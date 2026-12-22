# Base de données et sauvegardes

## Base SQLite

- Fichier `pianomaster.db` dans le dossier de données de l'application ; ouverture par `node:sqlite` (`DatabaseSync`).
- Réglages : `journal_mode = WAL`, `foreign_keys = ON`, `synchronous = NORMAL`.
- Les **fichiers MIDI ne sont jamais stockés dans la base** : seulement leurs métadonnées, la progression et les statistiques.
- Version du schéma : `PRAGMA user_version`, égale au nombre de migrations (`SCHEMA_VERSION` dans `SQLite/database.js`).

### Migrations

- Migrations **additives et ordonnées** (`MIGRATIONS`, de la v1 à la v4).
- Chaque migration s'exécute dans une transaction ; en cas d'erreur, `ROLLBACK` et la version reste inchangée.
- Ouverture : seule une corruption (SQLITE_CORRUPT 11, SQLITE_NOTADB 26) met le fichier de côté (`.endommagee-…`). Un accès impossible (verrou, droits, dossier) arrête le démarrage sans toucher au fichier.
- Une base dont la version dépasse celle de l'application est **refusée** (`SCHEMA_TOO_NEW`) : aucune migration, aucune copie, aucune mise de côté. Le démarrage s'arrête avec un message (2.2, test `schema-version-2-2.test.mjs`). La version est lue avant tout réglage : le fichier reste identique octet pour octet (commit 6f70e9e).
- Toute nouvelle migration doit être testée sur une **base temporaire** et ne jamais être lancée sur une base réelle sans sauvegarde.

## Sauvegardes (`Backup/backup.js`)

- Une sauvegarde contient la base, `settings.json`, le dossier `Exercices` et un fichier descriptif `sauvegarde.json`.
- Elle est vérifiée (`validateBackup`) lorsque l'option de vérification est active.
- La restauration est **programmée** : elle s'applique au démarrage suivant, base fermée. L'ancienne base est **mise de côté**, pas supprimée.
- Une sauvegarde `avant restauration` est créée avant chaque restauration.
- Une sauvegarde provenant d'une version plus récente est refusée.
- Seuls les dossiers `sauvegarde-*` reconnus sont supprimés par la rotation.

## Règles pour les contributeurs

- Ne jamais supprimer de données utilisateur, ni de sauvegarde, pour « nettoyer ».
- Les tests qui écrivent dans la base utilisent un dossier temporaire (`os.tmpdir()`), jamais le dossier de données réel.
- Les écritures qui viennent de l'interface (résultats de jeu, compositions, annotations, profils) passent par
  `SQLite/sanitize.js` : les valeurs produites par l'application sont conservées à l'identique, les valeurs invalides
  sont refusées (`INVALID_DATA`) ou ramenées à la valeur par défaut existante. Test : `donnees-validation-2-2.test.mjs`.
