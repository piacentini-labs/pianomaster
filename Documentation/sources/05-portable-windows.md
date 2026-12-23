# Version portable Windows

*Version 2.2.0-dev · fichier PianoMaster-2.2.0-dev-Windows-portable.zip*

La version portable ne s'installe pas. Vos données restent dans le dossier `Donnees`, à côté du programme.

## 1. Lancer

1. Téléchargez le `.zip` et vérifiez son empreinte (`SHA256SUMS.txt`).
2. Clic droit › **Extraire tout…**, dans un dossier où vous pouvez écrire. Préférez un chemin court, par exemple `D:\Piano`.
3. Double-cliquez **PianoMaster.exe**.

En cas d'avertissement SmartScreen, suivez le § 3 de [Installation sous Windows](04-installation-windows.md).

## 2. Contenu du dossier

| Élément | Rôle |
|---|---|
| `PianoMaster.exe` | le programme |
| `PianoMaster-portable.txt` | active le mode portable ; ne pas supprimer |
| `Donnees` | progression, bibliothèque, réglages, sauvegardes, enregistrements |
| `Documentation` | le manuel en PDF |
| `LICENSE.txt`, `LICENCES` | licences |

## 3. Déplacer ou copier

Fermez PianoMaster, puis déplacez **tout le dossier**. La progression, les réglages et les morceaux du catalogue suivent, même si la lettre du lecteur change.

Les fichiers MIDI ajoutés depuis un autre emplacement de l'ordinateur ne sont pas dans `Donnees` : ils devront être retrouvés avec **Relocaliser**, ou copiés dans le dossier avant d'être ajoutés.

## 4. Sauvegarder et mettre à jour

- **Sauvegarder** : copiez le dossier `Donnees`.
- **Mettre à jour** : extrayez la nouvelle version ailleurs, puis copiez-y votre dossier `Donnees`. Gardez l'ancienne jusqu'à vérification.
- **Supprimer** : supprimez le dossier de PianoMaster. Vos données partent avec lui.

## 5. À savoir

- Un support en lecture seule ne convient pas.
- Sur une clé USB lente, le démarrage prend plus de temps. Fermez PianoMaster avant de retirer la clé.
- Ne partagez pas un dossier `Donnees` déjà utilisé : il contient votre progression.
- Windows peut garder ses propres traces d'un programme lancé, comme pour tout logiciel.
