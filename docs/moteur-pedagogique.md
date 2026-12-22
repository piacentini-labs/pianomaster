# PianoMaster 2.0 — Moteur pédagogique : règles explicites

Ce document décrit les règles **telles qu'elles sont implémentées** ; chaque
règle cite le module qui l'applique et les tests qui la vérifient. Il complète `competences-et-recommandations.md`
(carte des compétences) et `defis-et-jeux.md` (catalogue des activités).

## 1. Pourquoi une 2.0 : les causes identifiées

| Symptôme observé | Cause racine (1.5.1) | Correction 2.0 |
|---|---|---|
| Beaucoup d'XP et un titre proche de « pianiste confirmé » sans en avoir le niveau | Les XP servaient aussi de titre de compétence ; les points de jeu n'avaient pas de plafond (une série rejouée à l'identique rapportait à chaque fois) | XP = **engagement** seulement, paliers d'engagement sans vocabulaire de niveau ; rendements décroissants ; le niveau ne dépend que des épreuves réussies |
| Niveau « validé » par l'évaluation de départ après une seule épreuve | Une passe de positionnement validait le niveau entier | Un niveau est **validé** quand ses 3 épreuves sont réussies ; le positionnement donne « positionné, à confirmer » |
| Défi sur une notion jamais enseignée | Un prérequis « OU » pouvait être satisfait par un exercice libre réussi une fois ; contournement « niveau déjà validé » | Une notion doit être **introduite** (§ 3) ; contournement supprimé |
| Défi « deux mains » sans avoir appris la coordination | Une pièce jouée en mode Attente à deux mains valait coordination | Coordination = leçon dédiée validée, épreuve à deux mains, ou « mains ensemble » réussie sur 2 jours ET chaque main travaillée |
| Nouvelle tentative = mêmes questions | Graines fixes (Parcours, défis) | Banques de variantes, historique, graine reproductible par tentative (§ 6) |
| Examen : épreuves réussies à repasser | Validation par passage complet | État persistant par épreuve ; reprise à la première épreuve restante (§ 4) |
| « Continuer » propose de boucler les mesures 1, 2, 3 après une bonne séance | Mesures difficiles cumulées tous contextes confondus (main seule et deux mains, Attente et Jeu) | Difficulté « confirmée » seulement dans le contexte de la dernière séance (§ 7) |
| Bouton Réécouter : superpositions, aucun retour | Chaque page programmait ses propres minuteries | Composant de lecture unique (§ 8) |
| Retour arrière vers une page fixe | Destinations codées en dur | Historique de navigation réel (§ 9) |
| Flamme absente hors du lecteur | Effet dessiné seulement dans le canevas du lecteur | Effets de touches communs, liés aux vraies notes (§ 10) |

## 2. Quatre mesures distinctes, jamais confondues

1. **Expérience (XP) — engagement.** Module `Learning/Progression/experience.js` (`XP_RULES`). Récompense le temps de
   pratique (2 XP/min, plafond 60 XP/jour), les jours de pratique (5), les leçons validées (40), les étapes réussies
   (3 du premier coup, 2 après persévérance, au plus 12 étapes par activité et par jour), les manches de jeu (1 XP,
   puis ×0,5 et ×0,25 pour les parties suivantes du même jeu le même jour ; une série rejouée à l'identique : 0), les
   défis (30, semaine 80), les épreuves d'examen (30), les niveaux validés (100), les compétences consolidées (15).
   Paliers d'engagement : Premiers pas, Curieux, Assidu, Persévérant, Passionné, Infatigable, Pilier de la pratique,
   Légende de la pratique. **Aucun palier ne parle de niveau musical.**
   *Historique préservé* : le total affiché = XP calculés avec l'ancien barème jusqu'à la première ouverture de la 2.0
   (instantané figé dans la table `meta`, clé `xp-instantane-2.0:<profil>`) + XP gagnés depuis selon le barème 2.0.
   *XP jamais retirés* : le barème 2.0 ne repose que sur des faits qui ne disparaissent pas ; une compétence consolidée
   ou un niveau validé rapporte ses XP une fois (identifiants mémorisés dans `meta`, `awardedUnion`), même si son état
   redescend ensuite. Remarque : l'ancien calcul pouvait baisser avec le temps (série de jours en cours, maîtrise des
   notes) — c'est pourquoi un total vu un autre jour en 1.5.1 peut différer de l'instantané.
2. **Progression pédagogique.** Leçons validées, phases des notions (§ 3).
3. **Compétences démontrées.** Carte des compétences (77 compétences, 12 domaines), états calculés uniquement à partir
   des résultats enregistrés.
4. **Niveau annoncé.** Uniquement les épreuves d'examen (`levels.js`, `announcedLevel`) : « Niveau : Débutant — 2
   épreuves sur 3 ». Un niveau positionné par l'évaluation de départ est annoncé « positionné, à confirmer ».

La fenêtre **« Comprendre ma progression »** (accueil, page Niveaux) affiche ces quatre mesures côte à côte et
explique les écarts (ex. beaucoup d'XP, niveau Découverte : beaucoup de pratique, épreuves pas encore passées).

## 3. Notions introduites, phases, mains (module central `pedagogy.js`)

Une notion (compétence) est **introduite** si l'une de ces preuves existe :
- leçon qui l'enseigne **validée** (carte des compétences ou parcours) ;
- **épreuve d'examen réussie** qui la démontre ;
- réussites du premier coup sur **au moins 2 jours différents** (`EVIDENCE_RULES.demonstratedDays`).

Phases (`PHASES`) : À découvrir → Apprentissage guidé → Entraînement → Consolidation → Validée → Réemployée.

Mains : main droite (leçons de départ, ou toute compétence « jouer » enseignée), main gauche (leçons dédiées : position
de la main gauche…), **deux mains ensemble** = leçon de coordination validée, épreuve à deux mains réussie, ou
« mains ensemble » réussie sur deux jours — et chaque main elle-même travaillée. Lire la clé de fa ou alterner les
mains sur la grande portée (cle-03, cle-07) **ne vaut pas** coordination.

Quantité minimale de données (`EVIDENCE_RULES`) : une séance compte comme tentative à partir de 5 notes attendues ET
5 notes jouées et 50 % de l'exercice joué ; « complète » à 95 %. En dessous : ni réussite ni échec, l'élève en est
informé (« tentative trop courte »).

Tests : `tests/Unitaires/progression-2-0.test.mjs`.

## 4. Examens : état persistant de chaque épreuve (`levels.js`)

États : **non commencée**, **en cours** (dans un passage ouvert), **non réussie**, **réussie**, **à revalider**.
- Une épreuve réussie reste réussie : elle n'est jamais repassée d'office.
- « Reprendre l'examen » démarre à la **première épreuve restante** ; un passage ne contient que les épreuves
  restantes (sauf « tout repasser », choix explicite de l'élève, sans effacer les réussites).
- Le niveau est validé quand les 3 épreuves sont réussies (sur un ou plusieurs passages). Les passages d'examen
  complets réussis avant la 2.0 restent valides.
- Une nouvelle tentative d'une épreuve utilise une autre graine (`partSpecForAttempt` : graine + 7919 × tentative).

## 5. Défis du jour et de la semaine (`daily-adaptive.js`, moteur version 3)

- Un défi d'**entraînement** ne porte que sur des notions introduites (§ 3) et des mains travaillées.
- S'il n'en existe aucun : **défi de découverte**, annoncé comme tel = la prochaine leçon du programme dont les
  prérequis sont validés (jamais la même que la veille). Il est réussi quand la leçon est validée.
- Catégories affichées : Découverte, Première mise en pratique, Consolidation, Révision, Retravailler une difficulté.
- La justification (« Pourquoi ce défi ») cite la preuve (leçon validée, épreuve réussie…) et ce qui est mesuré.
- **Nouvelle tentative** après un échec : nouvelle variante de la même notion (même tonalité, même main), jamais la
  même série (§ 6).
- **Tentative trop courte** (§ 3) : non comptée, l'élève est prévenu.
- **Semaine** : une étape réussie reste réussie ; à l'ouverture, une étape restante qui ne convient plus (notion non
  enseignée, deux mains non apprises, version antérieure du moteur) est remplacée par une étape adaptée, avec la
  raison affichée. L'étape « deux mains » n'apparaît que si la coordination est apprise.
- Le défi du jour est figé dès sa première consultation ; un défi d'une version antérieure non tenté (ou qui ne
  convient plus) est recalculé, avec la raison.

## 6. Variété contrôlée des exercices (`variants.js`, `generator.js`)

Chaque famille d'exercice a une **banque de variantes** : formes de gamme (montée-descente, descente-montée, notes
doublées, groupes de trois), 8 motifs de cinq doigts, lecture par cellules de trois notes voisines, séries de graines.
Règles (`VARIANT_RULES`) : les 6 variantes les plus récentes (historique réel des séances) sont évitées ; la variante
est choisie par une graine reproductible (même étiquette + même numéro de tentative = même variante, utile pour
reproduire un problème) ; si la banque est épuisée, la moins récente est reprise et l'élève en est informé.
Le Parcours, les étapes de la semaine et les nouvelles tentatives passent par ce choix.

## 7. « Continuer » et boucles de mesures (`mastery.js`, `coach.js`)

- Une mesure n'est « difficile » que si la difficulté est **confirmée** **dans le contexte de la dernière séance**
  (mêmes mains, même famille de mode : Attente ou en mesure). `DIFFICULTY_RULES` : on regarde les 4 derniers passages
  de la mesure dans ce contexte (au moins 3 notes jouées dans la mesure) ; un passage est « manqué » sous 70 % avec au
  moins 2 erreurs, « réussi » à 85 % ou plus. Confirmée : dernier passage manqué, ou deux derniers passages non
  réussis dont un manqué. Statuts affichés : À retravailler (confirmée), À confirmer (réussie après des difficultés),
  Réussie, À observer (données insuffisantes ou mitigées).
- Après une bonne séance, « Continuer » propose l'étape suivante (autre main, deux mains si apprises, mode Jeu, tempo)
  et jamais une boucle sur des mesures résolues.
- Les conseils après une séance ne proposent « deux mains » que si le morceau a deux mains et si la coordination est
  apprise ; sinon l'autre main seule ou une leçon de coordination.

## 8. Réécoute et lecture (`UI/Components/playback.js`)

Un seul lecteur par page : un clic pendant une lecture l'arrête puis relance proprement (aucune superposition) ; le
bouton passe à l'état « en lecture » (classe `playing`, `aria-pressed`, `aria-busy`) ; changer d'étape ou de page
arrête tout (notes, clics, minuteries). Avant de jouer, une vérification explicite signale le son coupé, un volume à 0
ou une sortie MIDI absente. Utilisé par les leçons, les jeux, les gammes, la composition.

## 9. Navigation (`UI/Components/nav-history.js`, `app.js`)

Historique réel (50 pages au plus) : le bouton Retour de la barre de titre, Alt+← et le bouton « précédent » de la
souris reviennent à la page précédente **avec ses paramètres** ; « Accueil » mène toujours à l'accueil ; changer de
profil vide l'historique. Les pages qui avaient un retour codé en dur (lecteur, jeux) utilisent l'historique, avec la
destination d'origine en repli.

## 10. Effets des touches (`Piano/Visualisation/key-effects.js`)

Effets au choix (Paramètres › Affichage du piano) : flamme, halo, impulsion, particules, onde. Ils sont déclenchés par
l'appui réel (note on) et s'arrêtent au relâchement (note off), sur le grand clavier du lecteur **et** sur les claviers
des leçons, jeux et exercices. Ils respectent « réduire les animations ».

## 11. Solfège : parcours progressif des clés (`Learning/Course/solfege.js`)

| Ordre | Leçon | Contenu | Capacités |
|---|---|---|---|
| 1 | cle-01 La portée : lignes et interlignes | portée **sans clé**, lignes numérotées (aide retirée ensuite), ligne / interligne, plus haut = plus aigu, pas et sauts, direction à l'oreille | comprendre, lire, entendre |
| 2 | solf-01 La portée et la clé de sol | (existante) | |
| 3 | cle-02 Repères en clé de sol | repères (Do central, Sol, Do aigu, Mi, Fa), lire en comptant depuis un repère, mélodie entendue = écrite ?, jouer la note écrite (main droite), touche → place sur la portée | lire, entendre, lire puis jouer |
| 4 | solf-02 La clé de fa | (existante) | |
| 5 | cle-03 Repères en clé de fa | repères (Fa, Do grave, Do central, Sol, La), même place / autre clé (deux noms plus loin), main gauche | lire, entendre, lire puis jouer |
| 6 | solf-03 Lignes supplémentaires et Do central | (existante) | |
| 7 | cle-04 Du clavier à la portée | quelle clé pour quelle touche, place d'une touche dans chaque clé, notes autour du Do central dans les deux clés | comprendre, lire, lire puis jouer |
| 8 | cle-05 Noms français et internationaux | Do = C… La = A, numéros d'octave international (C4) et français (Do3), jouer une note nommée dans chaque usage — indépendant de la notation choisie | comprendre, lire, jouer |
| 9 | cle-06 Lire et entendre | mélodie entendue = écrite ? (deux clés), quelle note diffère, jouer la mélodie lue | entendre, lire puis jouer |
| … | (altérations, valeurs…) | | |
| avant le-03 / solf-11 | cle-07 Une main puis l'autre sur la grande portée | lecture alternée des deux portées, chaque note de la bonne main ; prépare les deux mains ensemble (le-03, solf-11) | comprendre, lire puis jouer |

Chaque question générée est vérifiée sur 40 graines et 3 notations (`solfege-cles-2-0.test.mjs`) : la réponse se
déduit de ce qui est écrit ou entendu. Nouvelles compétences : `portee-lire`, `lecture-oreille`, `touche-portee`,
`noms-portee`, `alterner-cles`. Les leçons `solf-01` à `solf-11` et leur progression enregistrée sont inchangées.

## 12. Organisation de l'interface

Menu regroupé par objectifs : Accueil · **Apprendre** (Programme, Cours, Solfège et clés, Doigtés, Parcours) ·
**S'entraîner** (Défis, Révision, Exercices, Gammes, Accords) · **Jouer** (Jeux musicaux) · **Musique**
(Bibliothèque, Lecteur, Composer) · **Ma progression** (Niveaux, Compétences, Statistiques) · **Application**.
L'accueil présente « Mon parcours » : étape actuelle (avec l'état de chaque épreuve), déjà validé (leçons, niveaux,
notions, mains), prochaine étape, ce qu'il faut pour valider le niveau.

## 13. Tests

Automatiques : `node --test "tests/**/*.test.mjs"` (297 tests au 2026-10-14, dont 274 unitaires). Application réelle (données isolées) :
`node tests/Automatisation/tout-lancer.mjs` (18 scénarios dont `progression-2-0.mjs`, `solfege-cles.mjs`).
Les vérifications matérielles (clavier MIDI physique, son sur haut-parleurs, macOS, Linux) restent à faire par une
personne : voir le rapport de la version.
