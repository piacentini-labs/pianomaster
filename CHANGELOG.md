# Journal des versions

Les versions suivent la [gestion sémantique](https://semver.org/lang/fr/).

## 2.3.0 — en développement, non publiée

- **Néerlandais à l'essai**, à choisir dans les Paramètres : traduction complète, sans relecture par une personne
  néerlandophone.
- **Allemand à l'essai**, à choisir dans les Paramètres : traduction complète et notation allemande (H pour Si, B pour Si♭,
  Cis, Es, C-Dur, a-Moll), sans relecture par une personne germanophone.
- **Espagnol à l'essai**, à choisir dans les Paramètres : traduction complète (Do, Re, Mi), sans relecture par une personne
  hispanophone.
- **Italien à l'essai**, à choisir dans les Paramètres : traduction complète (Do, Re, Mi), sans relecture par une personne
  italophone.
- **Portugais à l'essai** (portugais du Portugal), à choisir dans les Paramètres : traduction complète (Dó, Ré, Mi, Fá, Sol,
  Lá, Si), sans relecture par une personne lusophone.
- Accords : les notes sont écrites avec leur orthographe exacte dans les leçons d'écoute, les jeux et les messages après une
  erreur, dans toutes les langues. Do mineur se lit Do – Mi♭ – Sol, et non plus Do – Ré♯ – Sol.
- Accord reconnu pendant le jeu, dans le lecteur et la page des appareils : Si♭ majeur au lieu de La♯ majeur. L'écriture
  suit l'armure du morceau ou de l'exercice ; les notes affichées à côté du nom sont écrites de la même façon.
- Bilan 6 des leçons : les réponses « tierce » et « quinte » restaient en français dans toutes les autres langues.
- Anglais : deux mots restés en français corrigés, dans la leçon sur la forme des morceaux (« puis ») et dans la durée des
  séries de l'accueil et des statistiques (« j »).
- Durées de notes : « 2,5 temps » au lieu de « 2.5 temps » en français et en néerlandais.

## 2.2.0 — 24 décembre 2026

- Multilingue : tous les textes de l'interface et des 132 leçons passent par un catalogue. **Anglais à l'essai**, à
  choisir dans les Paramètres : traduction complète, revue linguistique faite, sans relecture par un professeur de piano
  anglophone. Le français reste la langue par défaut.
- Moteur : Electron 44.13.3, qui corrige l'avis de sécurité GHSA-jr5w-w6x2-84p9.
- Export CSV de la bibliothèque : un titre commençant par `=`, `+`, `-` ou `@` n'est plus pris pour une formule par un
  tableur.
- Une version de développement (`-dev`) n'ouvre plus les données personnelles : elle a son propre dossier. Cette
  protection est contrôlée à chaque construction.
- Fichiers abîmés : une partition MusicXML coupée ne bloque plus le logiciel ; une archive `.mxl` endommagée ou
  anormalement volumineuse donne un message clair ; un fichier MIDI aux valeurs absurdes ne remplit plus la mémoire.
- Leçon sur les armures : l'explication de Si♭, Mi♭ indique bien Si♭ majeur. Octave : sept touches blanches plus loin, et
  non huit.
- Programme de dextérité : étapes reconnues par un identifiant, et non plus par leur titre ; les séances déjà
  enregistrées restent reconnues.
- Construction : cible macOS d'essai, réservée aux vérifications. macOS n'est pas une plateforme prise en charge.
- Attribution rétablie dans le logiciel et dans les crédits de ses 27 pièces et arrangements : créé et conçu par Jessy
  Piacentini, édité par Piacentini Labs.
- Autres langues envisagées, non disponibles : néerlandais, allemand, espagnol, italien et portugais.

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
