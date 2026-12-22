# Contribuer à PianoMaster

Merci de votre intérêt. Les signalements précis sont aussi utiles que le code.

## Signaler une anomalie

Ouvrez un [ticket](https://github.com/piacentini-labs/pianomaster/issues/new/choose) avec la version, la distribution
(installée ou portable), le système, les étapes et le résultat attendu. Relisez tout rapport de diagnostic avant de le joindre.

## Proposer du code

1. Pour un changement important, ouvrez d'abord un ticket.
2. Créez une branche à partir de `main` ; un sujet par demande de fusion.
3. Travaillez avec un dossier de données d'essai ([guide de développement](docs/guide-developpement.md)).
4. Ajoutez un test pour chaque correction ou règle nouvelle, puis lancez :

```bash
node --test "tests/Unitaires/*.test.mjs" "tests/Integration/*.test.mjs"
```

## Règles du projet

- Aucune dépendance npm sans discussion préalable.
- Interface et documentation en français ; toute action doit rester possible au clavier.
- Aucun contenu dont la licence n'est pas établie. Un morceau ajouté doit avoir sa source, sa licence et son empreinte
  dans `docs/provenance-catalogue.md` : une œuvre du domaine public ne rend pas son édition libre.
- Jamais de données personnelles, de base de données ou de clé dans un commit.

## Licence des contributions

En proposant une contribution, vous acceptez qu'elle soit distribuée sous `GPL-3.0-only` et confirmez avoir le droit de
la proposer. Vous gardez vos droits d'auteur.
