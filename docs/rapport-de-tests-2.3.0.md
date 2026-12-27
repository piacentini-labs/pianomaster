# Rapport de tests — PianoMaster 2.3.0

Essais du 27 décembre 2026, sur **les fichiers publiés** (mêmes empreintes que `SHA256SUMS.txt`). Données fictives et
dossiers temporaires uniquement.

## 1. Résumé

| Distribution | Contrôle des fichiers | Démarrage et usage | Installation ou déplacement |
|---|---|---|---|
| Windows, à installer | réussi | 18 / 18 | réussi |
| Windows, portable | réussi | 19 / 19, voir ci-dessous | réussi |
| Linux, `.deb` | réussi | 17 / 17, MIDI non vérifié | réussi |
| Linux, portable | réussi | 18 / 18, MIDI non vérifié | réussi |

Le contrôle des fichiers compte 51 vérifications pour les quatre distributions, toutes réussies.

Le premier essai de la version portable sous Windows, lancé en même temps qu'une autre fenêtre de PianoMaster, est resté
bloqué pendant la lecture automatique et a été arrêté au bout du délai. Refait seul, deux fois, sur des copies neuves, il
réussit entièrement. La cause exacte du blocage n'a pas été établie.

## 2. Environnements

| Système | Détail |
|---|---|
| Windows | Windows 11 Pro 64 bits, ordinateur physique |
| Linux | Ubuntu 24.04 dans WSL 2, écran virtuel (Xvfb), utilisateur ordinaire |

Les notes sont simulées par le logiciel d'essai. **Aucun clavier MIDI physique ni ordinateur Linux physique** n'a été utilisé.

## 3. Moteur

Electron 44.13.3, comme la 2.2.0 : archives officielles conformes à `SHASUMS256.txt`.

## 4. Tests automatiques

| Suite | Windows | Linux |
|---|---|---|
| Tests unitaires et d'intégration (543) | 542 réussis, 1 ignoré | 542 réussis, 1 ignoré |
| Scénarios de l'application complète | 677 / 677 (40 passages, dont les six traductions) | 534 / 537 (30 scénarios) |

Le test ignoré simule le programme externe Piper, non distribué. Sous Windows, les scénarios ont été joués sur les mêmes
sources avec le même moteur ; sous Linux, sur le paquet `.deb` installé.

Les 3 vérifications manquantes sous Linux concernent la réduction de la fenêtre et le plein écran du second écran. Elles
demandent un gestionnaire de fenêtres, absent de l'écran virtuel. Elles **n'ont pas pu être confirmées pour la 2.3.0**. Le
code des fenêtres n'a pas changé depuis la 2.2.0, où elles réussissaient avec Openbox.

## 5. Installation, mise à jour, déplacement

- **Windows** : installation sans droits administrateur, désinstallation ; données conservées ; dossier contenant d'autres
  fichiers refusé et laissé intact.
- **Mise à jour 2.2.0 → 2.3.0** (Windows) : profil, réglages et 60 morceaux retrouvés ; changement de langue conservé après
  redémarrage.
- **Portable** : dossier renommé avec espaces et accents, données retrouvées.
- **Linux** : installation par-dessus la 2.2.0 réussie, `dpkg --verify` conforme ; désinstallation complète, données de
  l'utilisateur conservées.
- **Protection des données** : une version de développement construite à partir des mêmes sources refuse le dossier de
  données personnel (5 / 5).

## 6. Langues

- 7 681 textes par langue : aucun manquant, aucun en trop ; variables et balises contrôlées.
- Relecture des six traductions : contrôle automatique de tous les textes (nombres, altérations, variables, vocabulaire,
  registre), puis lecture suivie de larges extraits. Environ 80 textes corrigés. Tout n'a pas été relu phrase par phrase.
- Textes coupés : 32 pages contrôlées dans chaque langue, à deux largeurs de fenêtre. Un bouton trop long en néerlandais,
  raccourci.

État de chaque traduction : [TRANSLATIONS.md](../TRANSLATIONS.md).

## 7. Ce qui n'a pas été vérifié

- **Clavier MIDI physique** : branchement, vélocité réelle, pédale, sortie MIDI, latence.
- **MIDI sous Linux** : l'environnement d'essai n'a pas de séquenceur ALSA.
- **Qualité du son** à l'oreille.
- **Ordinateur Linux physique**, et distributions autres qu'Ubuntu 24.04.
- **Windows 10**, et ordinateur Windows n'ayant jamais exécuté PianoMaster.
- **Raccourcis du Bureau et du menu Démarrer** : non créés pendant l'essai, pour préserver l'installation existante.
- **Avertissement SmartScreen** après un téléchargement par navigateur ; les fichiers ne sont pas signés.
- **Lecteur d'écran** réel.

Il n'existe pas de version macOS, ARM ou 32 bits.
