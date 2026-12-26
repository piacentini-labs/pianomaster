# Architecture multilingue

État au 25 décembre 2026, version en développement 2.3.0-dev (la 2.2.0 publiée propose le français et l'anglais) :

| Langue | État |
|---|---|
| Français | référence, disponible |
| Anglais (américain) | 7 682 textes sur 7 682 traduits et contrôlés automatiquement ; revue linguistique complète faite, **sans relecture par un professeur anglophone** ; proposé dans les Paramètres, signalé « essai », jamais choisi automatiquement |
| Néerlandais | 7 682 textes sur 7 682 traduits et contrôlés automatiquement, écrans vérifiés ; **sans relecture par une personne néerlandophone** ; proposé dans les Paramètres de la version en développement, signalé « essai », jamais choisi automatiquement |
| Allemand | 7 682 textes sur 7 682 traduits et contrôlés automatiquement, notation allemande, écrans vérifiés ; **sans relecture par une personne germanophone** ; proposé dans les Paramètres de la version en développement, signalé « essai », jamais choisi automatiquement |
| Espagnol | 7 682 textes sur 7 682 traduits et contrôlés automatiquement, écrans vérifiés ; **sans relecture par une personne hispanophone** ; proposé dans les Paramètres de la version en développement, signalé « essai », jamais choisi automatiquement |
| Italien | 7 682 textes sur 7 682 traduits et contrôlés automatiquement, écrans vérifiés ; **sans relecture par une personne italophone** ; proposé dans les Paramètres de la version en développement, signalé « essai », jamais choisi automatiquement |
| Portugais (Portugal) | 7 682 textes sur 7 682 traduits et contrôlés automatiquement, écrans vérifiés ; **sans relecture par une personne lusophone** ; proposé dans les Paramètres de la version en développement, signalé « essai », jamais choisi automatiquement |

La version 2.1.0 est en français uniquement.

## 1. Point de départ

Estimation par analyse automatique de `src` (ordre de grandeur, commentaires exclus) : environ 7 000 textes et
61 000 mots, écrits directement dans le code.

| Partie | Textes | Mots |
|---|---|---|
| Leçons (`Learning/Course`) | 3 050 | 32 300 |
| Pages (`UI/MainWindow`) | 1 170 | 11 600 |
| Lexique (`Learning/Glossary`) | 450 | 4 500 |
| Progression, conseils, défis | 740 | 4 000 |
| Catalogue et bibliothèque | 560 | 1 900 |
| Le reste | 1 000 | 6 600 |

Déjà en place : noms des notes en Do-Ré-Mi ou C-D-E, numérotation des octaves réglable.

## 2. Principes

1. **Le français est la référence et le repli.** Un texte non traduit s'affiche en français, jamais vide.
2. **Des identifiants, pas des phrases.** Aucune logique ne dépend d'un texte affiché.
3. **Aucune dépendance npm**, fonctionnement hors ligne, fichiers JSON lisibles par un traducteur.
4. **Langue de l'interface et noms des notes sont deux réglages distincts.**
5. **Les données de l'élève ne changent pas** : elles sont rattachées à des identifiants, dans toutes les langues.

## 3. Fonctionnement

Le texte français reste dans le code et sert de clé, comme avec gettext.

```js
tx('Leçon validée')                      // texte simple
tx`Étape ${n} sur ${total}`              // clé : « Étape {0} sur {1} »
txc('silence', 'Pause')                  // mot à plusieurs sens ; clé : « silence::Pause »
```

- En français, `tx` rend exactement le texte écrit : aucune lecture de catalogue, aucun changement visible.
- Dans une traduction : `{0}`, `{0#singulier|pluriel}`, `{0?si non vide|si vide}`.
- Un texte non traduit s'affiche en français.
- La langue est fixée au démarrage ; en changer redémarre l'application (la fenêtre le demande).

| Fichier | Rôle |
|---|---|
| `src/Core/I18n/i18n.js`, `langues.js` | traduction, nombres, dates ; liste des langues (`available`, `trial`) |
| `src/Resources/Langues/<code>/` | catalogues livrés : `interface.json`, `textes.json` |
| `traductions/reference-fr.json` | tous les textes à traduire, avec leur emplacement |
| `traductions/<code>.json` | langue en préparation, non livrée |

Commandes : `node --expose-internals scripts/Langues/textes.mjs` contrôle les catalogues, `--details` montre les défauts,
`--ecrire` les met à jour après une modification du français.

**Faire relire** : `node --expose-internals scripts/Langues/relecture.mjs en --exporter <dossier>` crée quatre tableaux CSV
(interface, leçons, lexique, progression). Le relecteur remplit la colonne « Correction ». `--reprendre <fichier>` contrôle ses
corrections, puis `--ecrire` les applique ; une correction qui perd une variable ou une balise est refusée.

**Ajouter une langue** : remplir `traductions/<code>.json` ; contrôler ; le placer dans `src/Resources/Langues/<code>/textes.json` ;
déclarer `trial: true` ; faire relire ; ne passer à `available: true` qu'après la relecture.

## 4. Aucune logique ne dépend d'un texte affiché

Les valeurs enregistrées (genre, tonalité, nom de piste, notions du catalogue) restent en français dans la base et sont
traduites à l'affichage. Défis et étapes sont reconnus par identifiant. Un défi non tenté est réécrit dans la nouvelle
langue ; un défi commencé garde ses textes.

## 5. Particularités musicales

- **Allemand** : Si se dit **H**, et **B** désigne Si bémol ; altérations dans le nom (*Cis*, *Es*, *As*), tonalités *C-Dur* et *a-Moll*.
  Notation `de` dans `Piano/Notes/notes.js`. Un nom commun garde sa majuscule : `lower()` ne baisse que les mots de
  `GERMAN_LOWER` (`Core/I18n/i18n.js`) ; compléter cette liste si un nouveau libellé passe par `lower()`.
- **Italien, espagnol, portugais** : Do-Re-Mi, avec d'autres graphies que le français (*Re*, *Si* ; *Dó*, *Fá*, *Lá* en portugais) : fonction `solfege` de `Piano/Notes/notes.js`.
- **Espagnol** : tutoiement, espagnol d'Espagne. Ordinaux *1.er*, *2.º*, et *1.ª* devant *inversión* ; « Jouer » se dit *tocar*
  (un instrument) ou *jugar* (un jeu) : contextes `jeux::` et `défi::` dans le catalogue.
- **Italien** : tutoiement, guillemets «collés». Ordinaux *1º* et *1ª* ; *taglio addizionale* est masculin. L'article s'élide
  devant une valeur qui commence par une voyelle à l'oral (*l'8%*, *all'11%*) : fonction `elide` de `i18n.js`.
- **Portugais** : portugais du Portugal, orthographe de 1990, tutoiement, guillemets «collés». Ordinaux *1.º* et *1.ª*. La
  préposition se contracte avec l'article qui ouvre une valeur insérée (*de* + *o acorde* → *do acorde*) : fonction `contract`
  de `i18n.js`. « Jouer » se dit *tocar* (un instrument) ou *jogar* (un jeu).
- **Néerlandais** : lettres A à G par défaut, altérations écrites avec ♯ et ♭ (*cis*, *des* sont cités dans la leçon). En
  Flandre, Do-Re-Mi est aussi courant : le réglage existe, mais les textes rédigés des leçons restent en lettres.
- **Langues qui emploient les lettres** : « majeur » et « mineur » à côté d'une note suivent la langue (`modeName`, `Piano/Notes/notes.js`).
- La leçon « Notation française et anglaise » (`cours-05`) doit être **adaptée**, pas traduite mot à mot.
- Les titres traditionnels gardent leur nom d'origine, avec une traduction éventuelle.

## 6. Reste à faire

1. Les six langues à l'essai : relecture complète par une personne qui enseigne le piano dans la langue, puis `available: true`.
2. Manuels, voix du professeur et site : à traduire séparément.

## 7. Contrôles automatiques

- `langues-essai-2-2` : 10 000 contenus comparés entre le français et chaque langue à l'essai (étapes, notes, nombre de choix, place de la
  bonne réponse) ; aucun choix en double ; catalogue complet, mêmes balises et variables.
- `accords-ecriture-2-3` : notes des accords écrites en tierces (*Do – Mi♭ – Sol* pour Do mineur, *C – Es – G* en allemand) dans
  les leçons d'écoute, le défi des accords et les messages après une erreur ; nom de l'accord reconnu pendant le jeu
  (*Si♭ majeur*), selon l'armure du morceau. Application réelle : `tests/Automatisation/fenetre/accords-2-3.mjs`.
- `langue-morceaux-2-2` : genre, tonalité et anciens défis enregistrés de la même façon dans les deux langues.
- `tests/Automatisation/fenetre/langue-*.mjs` : application réelle en anglais, en néerlandais, en allemand, en espagnol, en italien ou en portugais (`en`, `nl`, `de`, `es`, `it`, `pt` en second paramètre), recherche de français restant.
