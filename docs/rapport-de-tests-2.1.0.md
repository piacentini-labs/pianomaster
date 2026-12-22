# Rapport de tests — PianoMaster 2.1.0

Essais du 22 décembre 2026, sur **les fichiers publiés** (mêmes empreintes que `SHA256SUMS.txt`).

## 1. Résumé

| Distribution | Contrôle des fichiers | Démarrage et usage | Installation ou déplacement |
|---|---|---|---|
| Windows, à installer | réussi | 18 / 18 | réussi |
| Windows, portable | réussi | 18 / 18 | réussi |
| Linux, `.deb` | réussi | 17 / 17, MIDI non vérifié | réussi |
| Linux, portable | réussi | 17 / 17, MIDI non vérifié | réussi |

Le contrôle des fichiers compte 51 vérifications pour les quatre distributions, toutes réussies.

## 2. Environnements

| Système | Détail |
|---|---|
| Windows | Windows 11 Pro 64 bits, ordinateur physique |
| Linux | Ubuntu 24.04.5 dans WSL 2, écran virtuel (Xvfb), utilisateur ordinaire, bac à sable de Chromium actif |

Les notes sont simulées par le logiciel d'essai. Aucun clavier MIDI physique n'a été utilisé.

## 3. Contrôle des fichiers

`tests/Distribution/verifier-artefacts.mjs` relit chaque distribution, sans l'exécuter :

- empreintes SHA-256 ; application identique aux sources ; exécutable identique à celui d'Electron 44.7.0 ;
- licence, notices, licence d'Electron et de Chromium, manuel PDF présents ;
- mode portable actif seulement dans les versions portables, dossier `Donnees` vierge ;
- aucune base de données, aucun journal, aucune clé ;
- aucun chemin personnel, aucune adresse électronique, aucun nom d'utilisateur ;
- sous Linux : droits d'exécution, bac à sable, contenu du paquet.

## 4. Démarrage et usage

`tests/Distribution/essai-distribution.mjs` lance le programme livré, sans réglage particulier, et vérifie :

1. démarrage, emplacement des données, absence de profil ou de résultat préexistant ;
2. affichage des 23 pages, sans texte manquant ;
3. ajout des 60 morceaux, lecture en mode Attente, contexte audio, accès MIDI ;
4. sauvegarde, modification, puis restauration du profil et des réglages, avec redémarrage automatique ;
5. fermeture normale, relance, données et 60 morceaux retrouvés, aucune erreur dans l'interface.

Pour les versions portables, le dossier est **renommé** entre l'étape 4 et l'étape 5, avec des espaces et un accent.

## 5. Installation et désinstallation

**Windows** (`Installer.ps1`, dossier et inscription d'essai) : installation sans droits administrateur ; inscription dans
« Applications installées » ; réinstallation avec données conservées ; désinstallation du programme et de l'inscription ;
données conservées ; dossier contenant d'autres fichiers refusé et laissé intact.

**Linux** (`apt install`, `apt remove`) : dépendances satisfaites, `dpkg --verify` conforme, lanceur et menu présents,
désinstallation complète, données de l'utilisateur conservées.

## 6. Tests automatiques

| Suite | Windows | Linux |
|---|---|---|
| Tests unitaires et d'intégration | 473 réussis, 1 ignoré | 473 réussis, 1 ignoré |
| Scénarios de l'application complète (26) | 491 / 491 | 492 / 492 |

Le test ignoré simule le programme externe Piper, non distribué.

Sous Linux, le plein écran et le second écran ont été essayés avec le gestionnaire de fenêtres Openbox, et la sortie du
plein écran répétée 160 fois sans échec avec une pause d'au moins 50 ms. Un clic simulé sans aucune pause pouvait partir
avant l'affichage du bouton ; un second clic suffisait. L'affichage par WSLg (fenêtres Linux dans Windows) n'est pas retenu
comme environnement d'essai : la bascule en plein écran du second écran n'y a pas été confirmée.

### Défauts trouvés et corrigés pendant ces essais

| Défaut | Correction |
|---|---|
| Second écran : clavier écrasé et touches décalées quand la barre de commandes change de hauteur | taille recalculée, contrôle ajouté |
| Linux, plein écran : commandes de fenêtre par-dessus la recherche | place réservée |
| Système sans voix installée : un écouteur gardé en mémoire à chaque visite d'une leçon | écouteur retiré |

Après ces corrections, les distributions ont été reconstruites et tous les essais de ce rapport rejoués.

Pendant les essais, un renommage du dossier portable a été refusé une fois par Windows, juste après la fermeture, sur un
ordinateur très chargé. Deux reprises ont réussi. Si cela arrive, attendez quelques secondes puis recommencez.

## 7. Ce qui n'a pas été vérifié

- **Clavier MIDI physique** : branchement, vélocité réelle, pédale, sortie MIDI.
- **MIDI sous Linux** : l'environnement d'essai n'a pas de séquenceur ALSA. L'accès Web MIDI y est impossible.
- **Qualité et latence du son** à l'oreille.
- **Ordinateur Linux physique**, autres distributions que Ubuntu 24.04, et processus d'autorisation du bac à sable
  imposé par AppArmor (seul le message du lanceur a été contrôlé).
- **Windows 10**, et ordinateur Windows n'ayant jamais exécuté PianoMaster.
- **Raccourcis du Bureau et du menu Démarrer** créés par l'installateur : non créés pendant l'essai, pour préserver une
  installation existante.
- **Avertissement SmartScreen** après un téléchargement par navigateur.
- **Lecteur d'écran** réel : seuls les noms des éléments et la navigation au clavier sont contrôlés automatiquement.

Il n'existe pas de version macOS, ARM ou 32 bits.

## 8. Reproduire les essais

```bash
node --test "tests/Unitaires/*.test.mjs" "tests/Integration/*.test.mjs"
node tests/Distribution/verifier-artefacts.mjs distributions/2.1.0
node tests/Distribution/essai-distribution.mjs portable <copie du dossier portable>
PIANOMASTER_EXE=<exécutable> node tests/Automatisation/tout-lancer.mjs
```
