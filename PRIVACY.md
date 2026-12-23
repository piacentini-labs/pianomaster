# Confidentialité

PianoMaster fonctionne hors ligne. Il ne demande pas de compte, ne contient ni publicité, ni mesure d'audience, ni
rapport d'erreur automatique, et n'envoie pas vos données à Piacentini Labs.

## Données enregistrées sur votre ordinateur

Profils, réglages, bibliothèque, résultats, compositions, enregistrements, sauvegardes et journaux techniques.

| Version | Emplacement |
|---|---|
| Installée, Windows | `%APPDATA%\PianoMaster` |
| Installée, Linux | `~/.config/PianoMaster` |
| Portable | dossier `Donnees`, à côté du programme |

À partir de la 2.2.0, une version de développement (`-dev`) utilise un dossier séparé, `PianoMaster-dev`, et n'ouvre pas
celui de la version installée.

Le dossier `Donnees` d'une version portable qui a servi contient votre progression : ne le partagez pas.

## Micro, voix et fichiers

- Le micro n'est utilisé que pendant un enregistrement, si vous le cochez.
- La « voix du professeur » utilise les voix du système. Certaines voix dites « en ligne » sont fournies par le système
  d'exploitation et peuvent transmettre le texte lu à leur éditeur : choisissez une voix installée localement, ou « aucune voix ».
- Vos fichiers MIDI ne sont lus que lorsque vous les ajoutez, et ne sont jamais envoyés.

## Diagnostic

Le rapport de diagnostic est créé à votre demande, dans un fichier texte que vous pouvez relire. Les noms
d'utilisateur, chemins personnels et adresses reconnus y sont masqués. Relisez-le avant de le joindre à un ticket public.

## Supprimer vos données

Supprimez le dossier indiqué ci-dessus. La désinstallation ne l'efface pas, pour éviter une perte involontaire.
