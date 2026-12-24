# Rapport de tests — PianoMaster 2.2.0

Essais du 24 décembre 2026, sur **les fichiers publiés** (mêmes empreintes que `SHA256SUMS.txt`). Données fictives et
dossiers temporaires uniquement.

## 1. Résumé

| Distribution | Contrôle des fichiers | Démarrage et usage | Installation ou déplacement |
|---|---|---|---|
| Windows, à installer | réussi | 18 / 18 | réussi |
| Windows, portable | réussi | 19 / 19 | réussi |
| Linux, `.deb` | réussi | 17 / 17, MIDI non vérifié | réussi |
| Linux, portable | réussi | 18 / 18, MIDI non vérifié | réussi |

Le contrôle des fichiers compte 51 vérifications pour les quatre distributions, toutes réussies.

## 2. Environnements

| Système | Détail |
|---|---|
| Windows | Windows 11 Pro 64 bits, ordinateur physique |
| Linux | Ubuntu 24.04 dans WSL 2, écran virtuel (Xvfb), utilisateur ordinaire |

Les notes sont simulées par le logiciel d'essai. **Aucun clavier MIDI physique ni ordinateur Linux physique** n'a été utilisé.

## 3. Moteur

Electron 44.13.3, archives officielles conformes à `SHASUMS256.txt` et aux empreintes publiées par le projet Electron. Il
corrige l'avis [GHSA-jr5w-w6x2-84p9](https://github.com/advisories/GHSA-jr5w-w6x2-84p9), qui concernait la 44.7.0.

## 4. Tests automatiques

| Suite | Windows | Linux |
|---|---|---|
| Tests unitaires et d'intégration (507) | 506 réussis, 1 ignoré | 506 réussis, 1 ignoré |
| Scénarios de l'application complète (29) | 526 / 526, voir ci-dessous | 525 / 525, voir ci-dessous |

Le test ignoré simule le programme externe Piper, non distribué.

Premier passage sous Windows : 523 / 526. Deux scénarios en anglais choisissaient la langue par une variable que les
distributions ignorent volontairement ; ils emploient maintenant le réglage, comme un utilisateur, et passent (3 / 3 et
25 / 25). Le logiciel n'a pas été modifié.

Premier passage sous Linux, sans gestionnaire de fenêtres : 522 / 525 ; plein écran, réduction et second écran en ont
besoin. Rejoués avec Openbox, ces deux scénarios passent (30 / 30 chacun, trois fois pour le plein écran). Sans gestionnaire
de fenêtres, la fermeture depuis le plein écran a aussi échoué une fois : ce cas n'est pas pris en charge.

## 5. Installation, mise à jour, déplacement

- **Windows** : installation sans droits administrateur, réinstallation, désinstallation ; données conservées ; dossier
  contenant d'autres fichiers refusé et laissé intact.
- **Mise à jour 2.1.0 → 2.2.0** : profil, réglages et 60 morceaux retrouvés ; passage à l'anglais après redémarrage.
- **Portable** : dossier renommé avec espaces et accents, données retrouvées. Au premier essai, Windows a refusé le
  renommage juste après la fermeture, sur un ordinateur très chargé ; un second essai a réussi. Si cela arrive, attendez
  quelques secondes puis recommencez.
- **Linux** : `apt install` réussi, `dpkg --verify` conforme, lanceur et menu présents ; désinstallation complète, données
  de l'utilisateur conservées.

## 6. Anglais

Traduction complète (7 666 textes), contrôlée automatiquement : textes manquants, variables, balises, réponses en double.
Une **revue linguistique complète** a porté sur la terminologie, les consignes, les notes, les mains et les abréviations ;
101 textes ont été corrigés. **Aucun professeur de piano anglophone n'a relu cette traduction** : elle est proposée à
l'essai. Affichage contrôlé sur 35 pages en 1280 × 720 : aucun débordement propre à l'anglais.

## 7. Fichiers abîmés et exports

MIDI, MusicXML, XML et MXL tronqués, corrompus ou démesurés : refus avec un message clair, sans blocage ni mémoire
excessive. Export CSV : un titre qui ressemble à une formule est neutralisé.

## 8. Ce qui n'a pas été vérifié

- **Clavier MIDI physique** : branchement, vélocité réelle, pédale, sortie MIDI, latence.
- **MIDI sous Linux** : l'environnement d'essai n'a pas de séquenceur ALSA.
- **Qualité du son** à l'oreille.
- **Ordinateur Linux physique**, et distributions autres qu'Ubuntu 24.04.
- **Windows 10**, et ordinateur Windows n'ayant jamais exécuté PianoMaster.
- **Raccourcis du Bureau et du menu Démarrer** : non créés pendant l'essai, pour préserver l'installation existante.
- **Avertissement SmartScreen** après un téléchargement par navigateur ; les fichiers ne sont pas signés.
- **Lecteur d'écran** réel.

Il n'existe pas de version macOS, ARM ou 32 bits.
