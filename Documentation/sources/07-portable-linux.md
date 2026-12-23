# Version portable Linux

*Version 2.2.0-dev · fichier PianoMaster-2.2.0-dev-Linux-portable.tar.gz*

Pour Linux x86-64, sans installation. Vos données restent dans le dossier `Donnees`, à côté du programme.

## 1. Lancer

```bash
sha256sum -c SHA256SUMS.txt --ignore-missing
tar xzf PianoMaster-2.2.0-dev-Linux-portable.tar.gz
./PianoMaster-2.2.0-dev-portable/lancer-pianomaster.sh
```

Placez le dossier sur un disque au format Linux (ext4, btrfs…). Une clé en FAT ou exFAT ne conserve pas les droits d'exécution nécessaires.

## 2. Bac à sable de sécurité

Ubuntu 24.04 et des systèmes proches limitent une fonction utilisée par le bac à sable de Chromium. Le lanceur affiche alors une commande à exécuter une seule fois :

```bash
sudo chown root:root PianoMaster-2.2.0-dev-portable/chrome-sandbox
sudo chmod 4755 PianoMaster-2.2.0-dev-portable/chrome-sandbox
```

PianoMaster ne désactive jamais cette protection. Le [paquet .deb](06-installation-linux.md) règle ce point à l'installation. Après une copie du dossier, la commande peut être à refaire.

## 3. Bibliothèques nécessaires

Elles sont présentes sur la plupart des bureaux Linux. Si le démarrage signale une bibliothèque absente, sous Ubuntu 24.04 :

```bash
sudo apt install libgtk-3-0t64 libnss3 libasound2t64 libgbm1 libxss1 libxtst6 libnotify4 libsecret-1-0
```

Sous Ubuntu 22.04 et Debian 12, retirez `t64` des noms.

## 4. Déplacer, sauvegarder, mettre à jour

- **Déplacer** : fermez PianoMaster et déplacez tout le dossier. Progression et morceaux du catalogue suivent.
- **Sauvegarder** : copiez le dossier `Donnees`.
- **Mettre à jour** : extrayez la nouvelle version ailleurs, puis copiez-y votre dossier `Donnees`.
- **Supprimer** : supprimez le dossier. Vos données partent avec lui.

Ne partagez pas un dossier `Donnees` déjà utilisé : il contient votre progression.
