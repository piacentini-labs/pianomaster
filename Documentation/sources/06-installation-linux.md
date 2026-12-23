# Installation sous Linux

*Version 2.2.0-dev · fichier PianoMaster-2.2.0-dev-Linux-installation.deb*

Paquet `.deb` pour Debian, Ubuntu et distributions dérivées, processeur x86-64. Il a été essayé sous Ubuntu 24.04 (voir le [rapport de tests](https://github.com/piacentini-labs/pianomaster/blob/main/docs/rapport-de-tests-2.1.0.md)). Pour une distribution sans paquets `.deb`, utilisez la [version portable](07-portable-linux.md).

## 1. Télécharger et vérifier

Téléchargez le `.deb` et `SHA256SUMS.txt` dans le même dossier, puis :

```bash
sha256sum -c SHA256SUMS.txt --ignore-missing
```

## 2. Installer

```bash
sudo apt install ./PianoMaster-2.2.0-dev-Linux-installation.deb
```

`apt` ajoute les bibliothèques manquantes. PianoMaster apparaît dans le menu des applications ; la commande est `pianomaster`.

Le programme est placé dans `/opt/pianomaster`. Le paquet donne à `chrome-sandbox` les droits nécessaires au bac à sable de sécurité de Chromium.

## 3. Mettre à jour

Installez le nouveau `.deb` avec la même commande. Vos données sont conservées.

## 4. Désinstaller

```bash
sudo apt remove pianomaster
```

Vos données restent dans `~/.config/PianoMaster`. Pour les effacer aussi, supprimez ce dossier : cette suppression est définitive.

## 5. Clavier MIDI

Branchez le clavier avant de lancer PianoMaster. S'il n'apparaît pas, vérifiez que votre compte appartient au groupe `audio` :

```bash
groups
sudo usermod -aG audio "$USER"
```

Fermez ensuite votre session et rouvrez-la.
