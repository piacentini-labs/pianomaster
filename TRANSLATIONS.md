# Traductions de PianoMaster · PianoMaster translations

[Français](#français) · [English](#english)

## Français

### État des traductions

- **La version française est la version de référence. Elle a été vérifiée.**
- Les autres traductions (anglais, néerlandais, allemand, espagnol, italien et portugais) ont été réalisées à l'aide
  d'outils logiciels de traduction.
- Ces traductions n'ont **pas encore fait l'objet d'une validation humaine complète**.
- Elles ont été relues et corrigées, mais des erreurs ou des formulations perfectibles peuvent subsister.
- **Toute contribution humaine est la bienvenue** pour vérifier, corriger ou améliorer une traduction.

| Langue | Code | Variante | Validation humaine complète |
|---|---|---|---|
| Français | `fr` | France | référence, vérifiée |
| Anglais | `en` | États-Unis | pas encore |
| Néerlandais | `nl` | Belgique | pas encore |
| Allemand | `de` | Allemagne | pas encore |
| Espagnol | `es` | Espagne | pas encore |
| Italien | `it` | Italie | pas encore |
| Portugais | `pt` | Portugal | pas encore |

### Proposer une correction

- **Sans programmer** : ouvrez un [ticket](https://github.com/piacentini-labs/pianomaster/issues/new/choose) avec la langue,
  la phrase affichée, l'écran où elle se trouve et votre proposition.
- **Dans les fichiers** : modifiez `src/Resources/Langues/<code>/textes.json`. Le texte français est à gauche, la traduction
  à droite : ne changez que la traduction. Gardez les variables (`{0}`, `{0#singulier|pluriel}`) et les balises
  (`<strong>`). Lancez ensuite le contrôle, puis proposez une demande de fusion vers `developpement` :

  ```bash
  node --expose-internals scripts/Langues/textes.mjs --details
  ```

- **Une relecture plus longue** : `node --expose-internals scripts/Langues/relecture.mjs <code> --exporter <dossier>` crée des
  tableaux avec une colonne « Correction ».

Pour le vocabulaire musical, préférez le terme employé par les professeurs de piano du pays. Conventions de chaque langue :
[architecture multilingue](docs/architecture-multilingue.md).

## English

### Status of the translations

- **The French version is the reference version. It has been checked.**
- The other translations (English, Dutch, German, Spanish, Italian and Portuguese) were produced with the help of
  translation software.
- These translations have **not yet undergone a complete human validation**.
- They have been reviewed and corrected, but errors or awkward wording may remain.
- **Any human contribution is welcome** to check, correct or improve a translation.

| Language | Code | Variant | Complete human validation |
|---|---|---|---|
| French | `fr` | France | reference, checked |
| English | `en` | United States | not yet |
| Dutch | `nl` | Belgium | not yet |
| German | `de` | Germany | not yet |
| Spanish | `es` | Spain | not yet |
| Italian | `it` | Italy | not yet |
| Portuguese | `pt` | Portugal | not yet |

### Suggesting a correction

- **Without programming**: open an [issue](https://github.com/piacentini-labs/pianomaster/issues/new/choose) with the language,
  the sentence as displayed, the screen where it appears and your suggestion. You may write in English.
- **In the files**: edit `src/Resources/Langues/<code>/textes.json`. The French text is on the left, the translation on the
  right: change only the translation. Keep the variables (`{0}`, `{0#singular|plural}`) and the tags (`<strong>`). Then run
  the check and open a pull request against `developpement`:

  ```bash
  node --expose-internals scripts/Langues/textes.mjs --details
  ```

- **For a longer review**: `node --expose-internals scripts/Langues/relecture.mjs <code> --exporter <folder>` creates tables
  with a “Correction” column.

For musical vocabulary, prefer the term used by piano teachers in your country. Conventions for each language (in French):
[multilingual architecture](docs/architecture-multilingue.md).
