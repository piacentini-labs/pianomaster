# Architecture multilingue — proposition

État : **étape 1 faite** sur la branche `developpement` ; première extraction commencée (menus, fenêtre principale,
« À propos », menu macOS, dates). PianoMaster reste en français uniquement : aucune traduction n'est disponible.

Langue de référence : français. Langues envisagées : anglais, néerlandais, allemand, espagnol, italien, portugais.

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

## 3. Structure

```
src/Core/I18n/i18n.js          t(clé, variables), pluriels (Intl.PluralRules), nombres et dates (Intl)
src/Resources/Langues/fr/      interface.json · progression.json · jeux.json · lexique.json · lecons/<module>.json
src/Resources/Langues/en/      mêmes fichiers, mêmes clés
```

- `general.language` dans les réglages : `auto` (langue du système) ou un code ; français si la langue manque.
- Le processus principal (menus, boîtes de dialogue) et l'interface utilisent le même module.
- Les textes à variables emploient des paramètres nommés (`{note}`), pas des morceaux de phrase assemblés.
- Une langue n'apparaît dans les Paramètres que lorsqu'elle est complète et relue.

## 4. Points à corriger avant de traduire

Ces passages comparent des textes. Traduits tels quels, ils casseraient des fonctions :

| Endroit | Risque | État |
|---|---|---|
| `Learning/Exercises/dexterity.js` | étape reconnue par son titre | fait : `dexterityId` ; titre gardé pour les anciennes séances |
| `Learning/Progression/challenges.js`, `daily-adaptive.js` | défi ou activité retrouvé par son titre | déjà réglé : identifiants ; le titre ne sert qu'aux données d'avant la 1.3 et la 2.1, en français |
| `Piano/Scales/theory.js` | qualité d'accord comparée à « mineur », « diminué » | fait : codes `maj`, `min`, `dim`, `aug` |
| `MIDI/Library/sorting.js`, `analysis.js`, `pages/library.js` | style « À trier » enregistré comme donnée | fait : constante `UNSORTED`, valeur enregistrée inchangée |
| `MIDI/Library/midi-writer.js` | main reconnue par le nom de la piste | fait : constante interne `HAND_TRACKS` |
| Questions à choix | la réponse juste est un texte | à faire à l'extraction des leçons : réponse et choix issus du même catalogue, contrôlés par un test |
| `Learning/Glossary` | termes repérés par des expressions françaises | à faire : une expression par langue |
| `UI/Components/voice.js` | seules les voix françaises sont proposées en premier | à faire avec la deuxième langue |
| `MIDI/Library/sorting.js` | tri alphabétique français, nombre de mains lu dans un texte | à faire avec la deuxième langue |

## 5. Particularités musicales

- **Allemand** : Si se dit **H**, et **B** désigne Si bémol. Il faut une notation allemande en plus des deux existantes.
- **Italien, espagnol, portugais** : Do-Re-Mi, avec d'autres graphies que le français (*Re*, *Si*).
- **Néerlandais** : lettres A à G, avec des altérations propres (*cis*, *bes*).
- La leçon « Notation française et anglaise » (`cours-05`) doit être **adaptée**, pas traduite mot à mot.
- Les titres traditionnels gardent leur nom d'origine, avec une traduction éventuelle.

## 6. Étapes

1. Module `i18n`, réglage de langue et tests ; français seul, aucun changement visible.
2. Corrections du § 4, avec essai de reprise des données d'un profil existant.
3. Extraction des textes de l'interface, puis des jeux et de la progression, puis des leçons et du lexique.
4. Fausse langue de contrôle (textes allongés et accentués) pour repérer les oublis et les débordements.
5. Anglais complet, relu par une personne qui connaît le vocabulaire du piano.
6. Autres langues, une par une, avec la même relecture.

## 7. Contrôles à automatiser

- Mêmes clés et mêmes variables dans toutes les langues ; aucun texte vide.
- Aucun texte français nouveau écrit hors des fichiers de langue.
- Progression, résultats et défis identiques quand on change de langue.
- Tous les scénarios de l'application réussis en français, puis dans chaque langue publiée.
