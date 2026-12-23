# Dépannage

*Version 2.2.0-dev*

## 1. Démarrage

| Problème | Solution |
|---|---|
| Windows affiche « Windows a protégé votre ordinateur » | vérifiez l'empreinte, puis Informations complémentaires › Exécuter quand même |
| Rien ne se passe depuis le `.zip` | extrayez d'abord le dossier complet |
| Version portable : données non enregistrées | placez le dossier là où vous pouvez écrire, pas dans `C:\Program Files` |
| Linux : message sur le bac à sable | exécutez une fois la commande affichée, ou installez le `.deb` |
| Linux : bibliothèque manquante (`.so`) | voir [Version portable Linux](07-portable-linux.md), § 3 |
| « Base provenant d'une version plus récente » | installez la version la plus récente ; ne supprimez pas la base |

## 2. Clavier MIDI

| Problème | Solution |
|---|---|
| Clavier non détecté | ouvrez **Clavier et son** › **Rechercher à nouveau** ; essayez un autre câble ou un autre port |
| Clavier détecté mais muet | fermez les autres logiciels de musique ; choisissez « Tous les claviers connectés » |
| Notes décalées d'une octave | vérifiez la transposition du clavier, puis la numérotation des octaves |
| Linux : aucun clavier | vérifiez l'appartenance au groupe `audio` |

Certains câbles USB ne servent qu'à la recharge : ils ne transmettent pas les notes.

## 3. Son

| Problème | Solution |
|---|---|
| Aucun son | touche `M`, volumes, puis **Clavier et son** › **Tester la musique** |
| Son en double | désactivez « Entendre mon clavier » |
| Retard entre la touche et le son | utilisez une sortie filaire : le Bluetooth ajoute un retard |
| Le professeur ne parle pas | installez une voix française dans le système, ou choisissez une autre voix |

## 4. Lecture et bibliothèque

| Problème | Solution |
|---|---|
| Fichier introuvable | Bibliothèque › recherche des fichiers déplacés, ou fiche du morceau › **Relocaliser** |
| Les deux mains sont mélangées | réglez le partage des mains (Paramètres › Apprentissage) |
| Partition défilante indisponible | le fichier n'a pas de structure exploitable ; utilisez les notes qui tombent |
| Le jeu est jugé trop sévèrement | augmentez la tolérance rythmique ou réduisez la vitesse |
| Affichage saccadé | réduisez les animations et fermez les autres programmes |

## 5. Données

- **Revenir en arrière** : Paramètres › Sauvegardes › Restaurer.
- **Base endommagée** : PianoMaster le signale et propose une sauvegarde valide. L'ancien fichier est conservé.
- **Repartir de zéro** : créez un nouveau profil plutôt que de supprimer vos données.

## 6. Signaler un problème

1. Notez la version (menu Aide, en bas), le système et la distribution utilisée.
2. Paramètres › Avancé : créez un rapport de diagnostic, puis relisez-le.
3. Ouvrez un ticket : <https://github.com/piacentini-labs/pianomaster/issues>.

> ⚠ Un ticket est public. N'y joignez ni sauvegarde, ni dossier `Donnees`.

Une faille de sécurité se signale en privé : <https://github.com/piacentini-labs/pianomaster/security>.
