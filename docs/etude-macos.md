# Étude : une distribution macOS

État : **étude**. PianoMaster n'est pas présenté comme compatible avec macOS : aucune version n'a été lancée sur un Mac.

## 1. Ce qui existe

- Le code contient déjà les adaptations d'interface : menu macOS, boutons de fenêtre, marges (`main.js`, `styles.css`).
- Aucun module natif à compiler : l'application se pose sur le moteur Electron officiel.
- Une ancienne chaîne de construction, non publiée, assemblait `PianoMaster.app` pour puces Apple (arm64) et Intel (x64).
- Version minimale : macOS 13, d'après le fichier `Info.plist` d'Electron 44.7.0.

## 2. Ce qu'il faut adapter

| Point | Travail |
|---|---|
| Script de construction | reporter la cible macOS dans `construire-multiplateforme.mjs`, avec les fichiers de licence actuels |
| Icône | l'ancien paquet affichait l'icône d'Electron : fournir un fichier `.icns` |
| Message du micro | l'ancien paquet gardait le texte anglais d'Electron : le remplacer |
| Identifiant | remplacer `fr.musicbuilder.pianomaster` par un identifiant Piacentini Labs, définitif |
| Version portable | les données se rangeraient à l'intérieur de `PianoMaster.app` : à revoir, ou ne pas proposer de version portable |
| Tests de distribution | ajouter macOS à `verifier-artefacts.mjs` et `essai-distribution.mjs` |

## 3. Signature et distribution

| Voie | Coût | Effet pour l'utilisateur |
|---|---|---|
| Signature *Developer ID* et notarisation par Apple | adhésion Apple Developer, 99 USD par an | ouverture normale |
| Signature locale « ad hoc » | gratuit | macOS bloque l'ouverture ; l'utilisateur doit l'autoriser dans Réglages Système |

- Depuis macOS 15, le clic droit › Ouvrir ne suffit plus pour une application non notariée.
- Une adhésion individuelle affiche le **nom légal** du titulaire dans le certificat. Afficher « Piacentini Labs » suppose
  une adhésion au nom d'une organisation reconnue juridiquement.
- La signature et la notarisation se font avec les outils d'Apple, sur un Mac ou une machine macOS hébergée.

## 4. Tester réellement

1. **Machine macOS hébergée par GitHub Actions** : gratuite pour un dépôt public, puces Apple et Intel. Elle permet de
   construire, de lancer l'application et d'exécuter les scénarios automatiques. Elle ne permet pas de contrôler le son
   à l'oreille ni un clavier MIDI physique.
2. **Un vrai Mac**, indispensable avant toute annonce : première ouverture, son, clavier MIDI USB, second écran, plein
   écran, mise à jour, désinstallation.

## 5. Recommandation

1. Reporter et corriger la cible macOS sur une branche, sans rien publier.
2. Exécuter tous les tests sur une machine macOS hébergée.
3. Faire essayer un paquet à au moins une personne équipée d'un Mac à puce Apple.
4. Décider ensuite de l'adhésion Apple. Sans elle, ne proposer qu'une version d'essai clairement signalée.
5. Donner la priorité aux puces Apple : la prise en charge d'Intel diminue.
