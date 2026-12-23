# Étude : une distribution macOS

État : **étude**. PianoMaster n'est pas présenté comme compatible avec macOS : aucune version n'a été lancée sur un Mac.

## 1. Ce qui existe

- Le code contient déjà les adaptations d'interface : menu macOS, boutons de fenêtre, marges (`main.js`, `styles.css`).
- Aucun module natif à compiler : l'application se pose sur le moteur Electron officiel.
- Une ancienne chaîne de construction, non publiée, assemblait `PianoMaster.app` pour puces Apple (arm64) et Intel (x64).
- Version minimale : macOS 13, d'après le fichier `Info.plist` d'Electron 44.7.0.

## 2. Adaptations

| Point | État |
|---|---|
| Construction | fait : `--essai-macos --cibles darwin-arm64,darwin-x64` ; refusée sans cette option |
| Nom de l'exécutable | fait : il s'appelait encore « Electron », et l'application se serait crue en développement |
| Icône et textes d'autorisation | fait : icône PianoMaster jusqu'à 256 pixels ; 512 et 1024 pixels à ajouter |
| Identifiant | proposé : `io.github.piacentini-labs.pianomaster` ; à confirmer avant toute diffusion, car il ne doit plus changer |
| Signature | script `outils/Installers/macos/signer.sh` écrit, **jamais essayé** : il faut un Mac |
| Version portable | non proposée : les données se rangeraient dans `PianoMaster.app` et casseraient sa signature |
| Contrôle des fichiers | fait dans `verifier-artefacts.mjs` ; `essai-distribution.mjs` reste à adapter et à lancer sur un Mac |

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

1. Fait sur `developpement` : cible macOS reportée et corrigée, sans rien publier.
2. Exécuter tous les tests sur une machine macOS hébergée.
3. Faire essayer un paquet à au moins une personne équipée d'un Mac à puce Apple.
4. Décider ensuite de l'adhésion Apple. Sans elle, ne proposer qu'une version d'essai clairement signalée.
5. Donner la priorité aux puces Apple : la prise en charge d'Intel diminue.
