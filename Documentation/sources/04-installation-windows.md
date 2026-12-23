# Installation sous Windows

*Version 2.2.0-dev · fichier PianoMaster-2.2.0-dev-Windows-Installation.zip*

Windows 10 ou 11, 64 bits. Aucun droit administrateur n'est nécessaire.

## 1. Télécharger et vérifier

1. Ouvrez <https://github.com/piacentini-labs/pianomaster/releases/latest>.
2. Téléchargez `PianoMaster-2.2.0-dev-Windows-Installation.zip`.
3. Comparez l'empreinte avec celle de `SHA256SUMS.txt` :

```powershell
Get-FileHash .\PianoMaster-2.2.0-dev-Windows-Installation.zip
```

## 2. Installer

1. Clic droit sur le fichier `.zip` › **Extraire tout…**
2. Ouvrez le dossier extrait et double-cliquez **Installer.bat**.
3. Un raccourci apparaît sur le Bureau et dans le menu Démarrer.

Le programme est copié dans `%LOCALAPPDATA%\Programs\PianoMaster`. Vous pouvez ensuite supprimer le `.zip` et le dossier extrait.

> ⚠ Ne lancez pas `Installer.bat` depuis l'intérieur du `.zip` : extrayez d'abord le dossier.

## 3. Si Windows affiche un avertissement

PianoMaster n'est pas signé par un certificat d'éditeur. SmartScreen peut afficher « Windows a protégé votre ordinateur ». Vérifiez l'empreinte, puis choisissez **Informations complémentaires** › **Exécuter quand même**.

Ne désactivez aucune protection de Windows pour PianoMaster. Si elle bloque le programme malgré tout, signalez-le.

## 4. Mettre à jour

Fermez PianoMaster, puis installez la nouvelle version de la même façon. Le programme est remplacé et vos données sont conservées.

## 5. Désinstaller

**Paramètres › Applications › Applications installées › PianoMaster › Désinstaller**, ou menu Démarrer › PianoMaster › Désinstaller PianoMaster.

Vos données restent dans `%APPDATA%\PianoMaster`. Pour les effacer aussi, supprimez ce dossier : cette suppression est définitive.

## 6. Options de l'installateur

`Installer.ps1` accepte `-Cible <dossier>` pour choisir l'emplacement et `-SansRaccourcis`. Par sécurité, il refuse un dossier qui contient d'autres fichiers que ceux de PianoMaster.
