# Prochaines évolutions

État au 24 décembre 2026. Rien de ce document n'est annoncé comme disponible.

## 1. Avant de publier la 2.2.0

| Point | État | Ce qu'il faut |
|---|---|---|
| Electron | 44.7.0, à mettre à jour (§ 2) | accord pour télécharger la version corrigée, puis tous les essais |
| Anglais | traduit et contrôlé automatiquement | relecture par une personne qui enseigne le piano en anglais |
| Clavier MIDI | essais simulés seulement | essai avec un vrai clavier : branchement, débranchement, latence |
| Linux | construction vérifiée | essai sur un ordinateur, installation et version portable |
| macOS | paquet d'essai | essai sur un vrai Mac ([étude](etude-macos.md)) ; sinon, ne pas l'annoncer |

Sans relecture, la 2.2.0 peut sortir **en français uniquement** : l'anglais n'est visible que dans les versions `-dev`.

## 2. Mise à jour d'Electron

Electron 44.7.0 est concerné par un avis de sécurité classé élevé, [GHSA-jr5w-w6x2-84p9](https://github.com/advisories/GHSA-jr5w-w6x2-84p9)
(certificats intermédiaires compromis), corrigé en 44.9.1. Il concerne les connexions sécurisées. PianoMaster fonctionne
hors ligne et ouvre les liens dans le navigateur du système : l'exposition est faible, mais la prochaine version doit
partir d'un moteur corrigé.

- Version visée : la dernière de la même série, **44.13.3** (18 décembre 2026). La série 45 demanderait plus d'essais.
- À faire : placer les archives officielles et `SHASUMS256.txt` dans `outils/Electron/v44.13.3/` ; mettre à jour le numéro
  dans `scripts/Build/construire-multiplateforme.mjs`, `scripts/Build/inventaire.mjs`, `scripts/Utilities/lancer-dev.ps1`, `BUILD.md`, le guide de
  développement, l'étude macOS et le manuel « Licences et crédits » ; régénérer l'inventaire et les licences.
- À revérifier : son, MIDI, enregistrement, PDF, plein écran, deuxième fenêtre, sauvegarde et restauration.

## 3. Après la 2.2.0

1. **Allemand** : créer d'abord la notation H / B (Si = H, Si bémol = B), avec ses tests ; elle touche les notes, les
   gammes, les accords, la partition et la voix. Traduire ensuite.
2. **Espagnol, italien, portugais, néerlandais** : une langue à la fois, dans l'ordre où un relecteur est disponible.
3. **Manuels dans les autres langues**, après la relecture de l'interface.

Une langue n'est annoncée qu'une fois relue, une plateforme qu'une fois essayée sur un vrai ordinateur.
