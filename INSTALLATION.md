# Installer PianoMaster 2.1.0

Fichiers officiels : <https://github.com/piacentini-labs/pianomaster/releases/latest>

## Quelle version choisir ?

| Besoin | Fichier |
|---|---|
| Windows, usage habituel | `PianoMaster-2.1.0-Windows-Installation.zip` |
| Windows, clé USB ou essai sans installation | `PianoMaster-2.1.0-Windows-portable.zip` |
| Debian, Ubuntu et dérivées | `PianoMaster-2.1.0-Linux-installation.deb` |
| Linux sans installation, ou sans paquets `.deb` | `PianoMaster-2.1.0-Linux-portable.tar.gz` |

Processeur 64 bits (x86-64) nécessaire. Il n'existe pas de version macOS, ARM ou 32 bits.

## Windows, version à installer

1. Clic droit sur le `.zip` › **Extraire tout…**
2. Double-cliquez **Installer.bat** dans le dossier extrait. Aucun droit administrateur n'est demandé.

Détails, mise à jour et désinstallation : [Installation sous Windows](Documentation/sources/04-installation-windows.md).

## Windows, version portable

1. Extrayez le `.zip` dans un dossier où vous pouvez écrire.
2. Double-cliquez **PianoMaster.exe**.

Détails : [Version portable Windows](Documentation/sources/05-portable-windows.md).

## Linux, paquet .deb

```bash
sudo apt install ./PianoMaster-2.1.0-Linux-installation.deb
pianomaster
```

Détails : [Installation sous Linux](Documentation/sources/06-installation-linux.md).

## Linux, version portable

```bash
tar xzf PianoMaster-2.1.0-Linux-portable.tar.gz
./PianoMaster-2.1.0-portable/lancer-pianomaster.sh
```

Détails : [Version portable Linux](Documentation/sources/07-portable-linux.md).

## Vérifier un téléchargement

Comparez l'empreinte du fichier avec `SHA256SUMS.txt`, publié avec chaque version :

```powershell
Get-FileHash .\PianoMaster-2.1.0-Windows-Installation.zip
```

```bash
sha256sum -c SHA256SUMS.txt --ignore-missing
```
