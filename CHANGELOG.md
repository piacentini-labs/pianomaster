# Journal des versions

Les versions suivent la [gestion sémantique](https://semver.org/lang/fr/).

## À venir (2.2.0, en préparation)

- Multilingue : tous les textes de l'interface et des 132 leçons passent par un catalogue. Traduction anglaise à l'essai,
  à relire : proposée seulement dans les versions de développement. Le français ne change pas.
- Une version de développement (`-dev`) n'ouvre plus les données personnelles : elle a son propre dossier. Cette
  protection est contrôlée à chaque construction.
- Fichiers abîmés : une partition MusicXML coupée ne bloque plus le logiciel ; une archive `.mxl` endommagée ou
  anormalement volumineuse donne un message clair ; un fichier MIDI aux valeurs absurdes ne remplit plus la mémoire.
- Leçon sur les armures : l'explication de Si♭, Mi♭ indique bien Si♭ majeur.
- Programme de dextérité : étapes reconnues par un identifiant, et non plus par leur titre ; les séances déjà
  enregistrées restent reconnues.
- Construction : cible macOS d'essai, réservée aux vérifications. macOS n'est pas une plateforme prise en charge.
- Attribution rétablie dans le logiciel et dans les crédits de ses 27 pièces et arrangements : créé et conçu par Jessy
  Piacentini, édité par Piacentini Labs.
- Autres langues envisagées : néerlandais, allemand, espagnol, italien et portugais. La version 2.1.0 reste en français
  uniquement.

## 2.1.0 — 22 décembre 2026

Première version publique, éditée par Piacentini Labs sous licence GPL-3.0-only.

### Nouveautés
- Partition défilante dans le lecteur, synchronisée avec les notes descendantes.
- Leçons rédigées pour être suivies seul, reprise des jeux interrompus, page « Lexique ».
- **Version portable** pour Windows et Linux : les données restent dans le dossier `Donnees`, à côté du programme.
- Licence, inventaire des composants et manuels joints à chaque distribution.

### Corrections
- Version portable déplacée : les morceaux du catalogue et les enregistrements suivent le dossier. Auparavant, ils
  devenaient « introuvables » après un changement d'emplacement.
- Installateur Windows : refuse de remplacer un dossier existant qui ne contient pas PianoMaster.
- Second écran : le clavier garde la bonne taille quand la barre de commandes change de hauteur ; ses touches pouvaient être décalées sous le pointeur.
- Linux, plein écran : les commandes de la fenêtre ne recouvrent plus la recherche.
- Système sans voix installée : la recherche des voix ne laisse plus d'écouteur en mémoire à chaque visite d'une leçon.
- Aide intégrée : nombre de leçons et de thèmes exact.

### Modifications
- La recherche automatique de la base MIDI Knowledge Base ne porte plus sur des emplacements propres à un poste : le
  dossier se choisit dans les Paramètres.

## Versions antérieures

Les versions 1.0 à 2.0 n'ont pas été diffusées dans ce dépôt. Étapes principales : lecteur, modes Attente et Jeu,
bibliothèque (1.0) ; solfège, accords et niveaux (1.2 et 1.3) ; carte de compétences et catalogue sourcé (1.4) ; jeux et
défis adaptatifs, compatibilité Linux (1.5) ; nouveau moteur de progression et parcours des clés (2.0).
