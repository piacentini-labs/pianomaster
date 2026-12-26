# Configuration

*Version 2.3.0*

Les réglages se trouvent dans **Paramètres**. Ils sont enregistrés aussitôt, séparément pour chaque profil.

![La page Paramètres](images/parametres.png)

## 1. Réglages à faire en premier

| Réglage | Où | Conseil |
|---|---|---|
| Notation des notes | Affichage du piano | Do Ré Mi, C D E, ou les deux |
| Langue | Affichage du piano | français par défaut ; six autres langues, après redémarrage de l'application |
| Entendre mon clavier | Clavier MIDI et son | à désactiver si votre piano produit déjà le son |
| Main travaillée par défaut | Apprentissage | main droite pour débuter |
| Thème et taille des textes | Apparence et Accessibilité | selon votre confort |

## 2. Les rubriques

| Rubrique | Contenu |
|---|---|
| Apparence | thème, couleurs, densité, animations |
| Affichage du piano | langue, notation, octaves, repères, doigtés, plage de notes, vitesse de défilement |
| Clavier MIDI et son | entrée et sortie, instrument, volumes, clavier de l'ordinateur |
| Apprentissage | mode proposé, tolérance rythmique, réaction aux erreurs, boucle intelligente, voix du professeur |
| Coach et tempo adaptatif | seuils d'accélération et de ralentissement |
| Enregistrements | format et dossier |
| Bibliothèque | dossier des morceaux et base MIDI Knowledge Base facultative |
| Objectifs et statistiques | objectif quotidien |
| Sauvegardes | sauvegarde automatique, dossier, restauration |
| Accessibilité | contraste, animations, repères sans couleur |
| Raccourcis clavier | toutes les touches |
| Avancé et à propos | diagnostic, version, licences |

## 3. Clavier MIDI

La page **Clavier et son** liste les claviers détectés. Jouez une touche : son nom, son numéro et sa force s'affichent. Un clavier rebranché est reconnu sans redémarrer.

Si le Do central n'a pas le numéro attendu, changez la **numérotation des octaves** : Do4 dans l'usage international, Do3 dans l'usage français.

## 4. Voix du professeur

La lecture des leçons utilise les voix installées sur le système. Une voix locale **Piper** peut aussi être utilisée : elle n'est pas fournie et s'installe séparément.

> ℹ Certaines voix dites « en ligne » transmettent le texte lu à leur éditeur. Choisissez une voix locale pour rester entièrement hors ligne.

## 5. Emplacement des données

| Version | Dossier |
|---|---|
| Installée, Windows | `%APPDATA%\PianoMaster` |
| Installée, Linux | `~/.config/PianoMaster` |
| Portable | `Donnees`, à côté du programme |

La variable d'environnement `PIANOMASTER_HOME` permet de choisir un autre dossier.

## 6. Passer de la version installée à la version portable

1. Dans la version installée : Paramètres › Sauvegardes › **Sauvegarder maintenant**, puis **Ouvrir le dossier**.
2. Copiez le dossier « sauvegarde-… » le plus récent.
3. Dans la version portable : Paramètres › Sauvegardes › **Restaurer depuis un autre dossier…**
4. Vérifiez vos profils et votre bibliothèque avant de supprimer quoi que ce soit.

> ⚠ La sauvegarde contient vos résultats et vos réglages, pas vos fichiers MIDI. Sur un autre ordinateur, ajoutez de nouveau les morceaux ou utilisez **Relocaliser**.
