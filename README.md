<p align="center"><img src="src/UI/Icons/pianomaster.png" width="96" alt="Icône de PianoMaster"></p>

# PianoMaster

**Apprendre et pratiquer le piano avec un clavier MIDI, hors ligne, sous Windows et Linux.**

**Créateur et concepteur :** Jessy Piacentini · **Éditeur :** [Piacentini Labs](https://github.com/piacentini-labs)

*A Piacentini Labs product · Music*

PianoMaster est un logiciel libre d'apprentissage du piano. Il affiche les notes à jouer, attend la bonne touche, mesure
la justesse et le rythme, puis propose la leçon, l'exercice ou le morceau qui convient. Il fonctionne sans connexion
Internet et sans compte : vos données restent sur votre ordinateur.

![Version](https://img.shields.io/badge/version-2.3.0-2f6fd6) ![Licence](https://img.shields.io/badge/licence-GPL--3.0--only-2f6fd6) ![Plateformes](https://img.shields.io/badge/Windows%20%7C%20Linux-x64-2f6fd6)

![Accueil de PianoMaster](Documentation/sources/images/accueil.png)

## Fonctions

- **Lecteur** : notes descendantes, clavier à l'écran, partition simplifiée synchronisée ; modes Écoute, Attente et Jeu ;
  main gauche, main droite ou les deux ; boucle A–B et boucle intelligente ; vitesse de 0 à 200 % sans changer la hauteur.
- **Programme** : 132 leçons en 14 modules, solfège, accords, gammes et exercices générés, avec correction expliquée.
- **Suivi** : carte de compétences, six niveaux avec examens, statistiques, conseils fondés sur vos réponses réelles.
- **Jeux et défis** : 20 jeux musicaux, défis du jour et de la semaine adaptés à ce que vous savez déjà.
- **Bibliothèque** : 60 morceaux fournis, import de fichiers MIDI, partitions MusicXML dans le mode libre.
- **Composition et enregistrement** : mode libre, export MIDI, capture audio ou vidéo de la séance.
- **Accessibilité** : navigation au clavier, contraste élevé, palette pour le daltonisme, animations réductibles, mode enfant.

Sans clavier MIDI, on peut jouer avec le clavier de l'ordinateur ou la souris. Les fonctions sont détaillées dans
[Fonctionnalités](Documentation/sources/03-fonctionnalites.md).

![Le lecteur : notes descendantes et clavier](Documentation/sources/images/lecteur.png)

## Histoire du projet

PianoMaster est une création de **Jessy Piacentini**, à l'origine du concept et des fonctionnalités. Il en a défini les
besoins et les objectifs, oriente les choix fonctionnels et teste personnellement le logiciel.

- **L'idée** mûrit depuis plusieurs années.
- **La conception** occupe Jessy Piacentini sérieusement depuis environ deux ans. Il a étudié des applications
  d'apprentissage du piano, gratuites et payantes : leurs possibilités, leurs limites et ce qui lui semblait manquer.
  En les comparant à ses propres besoins, il a défini peu à peu les fonctions qu'il voulait trouver dans son logiciel.
- **La construction** progresse depuis environ un an et demi, fonction après fonction, avec des essais à chaque étape.

L'objectif est resté le même : réunir dans un seul environnement les outils qu'il juge importants pour apprendre,
pratiquer et progresser au piano. La version 2.1.0, publiée le 22 décembre 2026, a été la première version publique.

## Langues

PianoMaster est disponible en **français** (langue de référence, choisie par défaut), **anglais**, **néerlandais**, **allemand**,
**espagnol**, **italien** et **portugais** : interface, leçons, jeux et lexique. La langue se choisit dans
Paramètres › Affichage du piano › Langue.

Développeurs et contributeurs : l'état de validation des traductions et la façon de proposer une correction sont décrits
dans **[TRANSLATIONS.md](TRANSLATIONS.md)** (français et anglais).
*Translation status and how to help: see [TRANSLATIONS.md](TRANSLATIONS.md).*

Les manuels sont en français. Fonctionnement : [architecture multilingue](docs/architecture-multilingue.md).

## Télécharger

Fichiers sur la page **[Releases](https://github.com/piacentini-labs/pianomaster/releases/latest)** :

| Système | À installer | Portable (sans installation) |
|---|---|---|
| Windows 10 / 11, 64 bits | `PianoMaster-2.3.0-Windows-Installation.zip` | `PianoMaster-2.3.0-Windows-portable.zip` |
| Linux x86-64 | `PianoMaster-2.3.0-Linux-installation.deb` (Debian, Ubuntu) | `PianoMaster-2.3.0-Linux-portable.tar.gz` |

Procédure complète : [INSTALLATION.md](INSTALLATION.md). Ce qui a été essayé, et ce qui ne l'a pas été :
[rapport de tests](docs/rapport-de-tests-2.3.0.md).

**Les fichiers ne sont pas signés** par un certificat d'éditeur. Vérifiez leur empreinte avec `SHA256SUMS.txt` :

```powershell
Get-FileHash .\PianoMaster-2.3.0-Windows-portable.zip
```

```bash
sha256sum -c SHA256SUMS.txt --ignore-missing
```

## Documentation

| Document | PDF |
|---|---|
| [Présentation](Documentation/sources/01-presentation.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Presentation.pdf) |
| [Manuel de l'utilisateur](Documentation/sources/02-manuel-utilisateur.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Manuel-utilisateur.pdf) |
| [Fonctionnalités](Documentation/sources/03-fonctionnalites.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Fonctionnalites.pdf) |
| [Installation sous Windows](Documentation/sources/04-installation-windows.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Installation-Windows.pdf) |
| [Version portable Windows](Documentation/sources/05-portable-windows.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Portable-Windows.pdf) |
| [Installation sous Linux](Documentation/sources/06-installation-linux.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Installation-Linux.pdf) |
| [Version portable Linux](Documentation/sources/07-portable-linux.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Portable-Linux.pdf) |
| [Configuration](Documentation/sources/08-configuration.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Configuration.pdf) |
| [Dépannage](Documentation/sources/09-depannage.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Depannage.pdf) |
| [Licences et crédits](Documentation/sources/10-licences-et-credits.md) | [PDF](Documentation/pdf/PianoMaster-2.3.0-Licences-et-credits.pdf) |

Pour les développeurs : [construction](BUILD.md), [guide de développement](docs/guide-developpement.md),
[moteur pédagogique](docs/moteur-pedagogique.md), [compétences](docs/competences-et-recommandations.md),
[défis et jeux](docs/defis-et-jeux.md), [provenance du catalogue](docs/provenance-catalogue.md),
[journal des versions](CHANGELOG.md).

## Construire depuis les sources

Node.js 22 ou plus récent suffit ; le projet n'a aucune dépendance npm. Voir [BUILD.md](BUILD.md).

```bash
git clone https://github.com/piacentini-labs/pianomaster.git
cd pianomaster
node --test "tests/Unitaires/*.test.mjs" "tests/Integration/*.test.mjs"
```

## Aide et contributions

- Anomalie ou idée : [Issues](https://github.com/piacentini-labs/pianomaster/issues)
- Question d'utilisation : [Discussions](https://github.com/piacentini-labs/pianomaster/discussions)
- Faille de sécurité : [SECURITY.md](SECURITY.md), jamais dans un ticket public
- Contribuer : [CONTRIBUTING.md](CONTRIBUTING.md) · Traductions : [TRANSLATIONS.md](TRANSLATIONS.md) · Confidentialité : [PRIVACY.md](PRIVACY.md)

## Licence

PianoMaster est distribué sous licence [GNU GPL version 3 uniquement](LICENSE) (`GPL-3.0-only`), sans aucune garantie.
Les composants tiers et les fichiers MIDI gardent leur propre licence : [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)
et [inventaire](docs/inventaire-dependances.md). Le nom et le logo : [NOTICE.md](NOTICE.md).

PianoMaster a été créé et conçu par Jessy Piacentini. Il est édité par Piacentini Labs.

© 2026 Piacentini Labs
