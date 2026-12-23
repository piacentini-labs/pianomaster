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

## 6. Procédure de validation sur un vrai Mac

À faire sur un Mac à puce Apple (fichier `arm64`), macOS 13 ou plus récent. Rien n'est publié à l'issue de cet essai.
Le paquet, `signer.sh` et `entitlements.plist` doivent être dans le même dossier.

Le paquet conservé date du 23 décembre 2026, avant les dernières modifications : le reconstruire avec
`node scripts/Build/construire-multiplateforme.mjs --essai-macos --cibles darwin-arm64 --sortie <dossier neuf>` avant l'essai.

**Préparer**

1. Noter le modèle du Mac et la version de macOS ; faire une sauvegarde Time Machine.
2. Installer les outils de signature si besoin : `xcode-select --install`.
3. Comparer l'empreinte : `shasum -a 256 -c SHA256SUMS.txt` (le fichier de l'autre processeur peut manquer).
4. Décompresser avec le Finder ou `ditto -x -k <fichier>.zip .`, qui conservent les liens internes de l'application.
5. Retirer la marque de téléchargement puis signer pour ce Mac seulement :
   `xattr -dr com.apple.quarantine PianoMaster.app`, puis `sh signer.sh PianoMaster.app`.
   Ne désactiver ni Gatekeeper ni aucune autre protection de macOS.

**Contrôler** (noter réussi ou échec, avec une capture en cas de défaut)

| N° | Contrôle | Attendu |
|---|---|---|
| 1 | `codesign --verify --deep --strict PianoMaster.app` | aucun message |
| 2 | Première ouverture | fenêtre complète, icône et nom « PianoMaster », pas « Electron » |
| 3 | Données | `~/Library/Application Support/PianoMaster-dev` (version `-dev`) créé ; rien ailleurs |
| 4 | Menus et raccourcis | ⌘Q, ⌘W, ⌘M, copier-coller, plein écran, retour |
| 5 | Son | synthétiseur, métronome, changement de sortie audio |
| 6 | Voix du professeur | voix françaises de macOS proposées et audibles |
| 7 | Clavier MIDI USB | branché avant puis après l'ouverture, débranché en jouant ; notes, vélocité, pédale |
| 8 | Clavier de l'ordinateur | touches justes en AZERTY |
| 9 | Micro ou caméra | aucune demande d'autorisation sans action de l'utilisateur |
| 10 | Une leçon, un jeu, un morceau en mode Attente | résultats enregistrés, retrouvés après redémarrage |
| 11 | Import MIDI et MusicXML, export, sauvegarde, restauration | fichiers lisibles |
| 12 | Second écran, mise en veille puis réveil | affichage et son rétablis |
| 13 | Scénarios automatiques | `PIANOMASTER_EXE=<…>/PianoMaster.app/Contents/MacOS/PianoMaster node tests/Automatisation/tout-lancer.mjs` |
| 14 | Désinstallation | application à la Corbeille ; données conservées |

**Décider** : la compatibilité ne peut être annoncée que si tous les contrôles réussissent sur un Mac à puce Apple, si le
paquet essayé est celui qui sera publié, et si la question de la signature (§ 3) est tranchée. Intel : même procédure sur
un Mac Intel, sinon ne pas proposer le fichier `x64`.
