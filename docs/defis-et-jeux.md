# Défis adaptatifs, jeux après une erreur, mode entraînement et preuves de compétences (version 1.5)

Document de référence des chantiers pédagogiques de la 1.5. Code : `src/Learning/Progression/daily-adaptive.js`,
`learner-profile.js`, `evidence.js`, `recommend.js`, `competencies.js`, `src/Learning/Games/games.js`,
`src/UI/MainWindow/pages/games.js`, `pages/lessons.js`, `pages/challenges.js`.

## 1. Pourquoi un moteur adaptatif

Jusqu'à la version 1.4, un défi pouvait être trop difficile : échelles de niveaux mélangées, meilleur résultat calculé
sur quelques mesures, choix fondé sur le seul niveau, défi du jour figé même inadapté. Le moteur ne retient désormais
que les **passages complets** (≥ 90 % du morceau), refuse un niveau inconnu et ne propose jamais un morceau au-delà
d'un niveau au-dessus de celui de l'élève.

## 2. Moteur adaptatif (randomisation contrôlée)

1. **Profil** (`learner-profile.js`) construit sur les données réelles : niveau validé, leçons, état des 72
   compétences (leçons **et** jeux, exercices, défis, examens), exercices joués en entier (par type, main, niveau ;
   meilleur et moyenne des 3 derniers), morceaux (meilleur passage complet, passage complet à deux mains), jeux (taux de
   réussite du premier coup par niveau, confusions), aides utilisées, défis des 7 derniers jours, matériel (clavier
   MIDI, clavier d'ordinateur : notes simultanées possibles ?).
2. **Catalogue de 45 activités** (`ACTIVITIES` : 31 exercices du lecteur, 14 parties de jeu), chacune avec niveau du programme,
   **prérequis explicites** (groupes ET d'alternatives OU : leçon validée, compétence assurée, exercice réussi en
   entier, jeu réussi), mains, notes simultanées, objectif et mesure.
3. **Accessibilité** : prérequis prouvés par une donnée réelle (ou niveau déjà validé) ; jamais plus d'**un niveau
   au-dessus** du niveau en cours ; notes simultanées refusées à la souris seule.
4. **Morceaux** : niveau connu et ≤ au vôtre (un niveau au-dessus seulement en « un peu plus exigeant », si vous
   réussissez déjà un morceau de votre niveau à 85 % en entier) ; notes simultanées ≤ 2 (Découverte, Débutant), 3, 4, 6
   selon le niveau (+1 si les accords sont assurés) ; deux mains seulement si la coordination est démontrée, sinon
   **main droite seule** ; niveau inconnu : écarté.
5. **Catégories** : difficulté récurrente (≥ 2 passages complets < 70 %, ou un passage < 50 %) → version plus lente
   (80 % du tempo) et plus courte ; révision (réussi ≥ 85 % il y a ≥ 3 jours, ou compétence « à réviser ») ;
   consolidation ; nouveauté (jamais faite, pas trop facile pour le niveau) ; un peu plus exigeant. Une activité réussie
   à 95 % il y a moins de 3 jours n'est pas reproposée.
6. **Tirage** reproductible (profil + jour) : catégorie pondérée (difficulté 3, révision 3, consolidation 2,
   nouveauté 2, plus exigeant 1 ; moitié moins pour la catégorie de la veille), puis une des 3 activités les plus
   pertinentes ; jamais la même activité que les 4 derniers défis ni la même famille que les 2 derniers (si une autre
   convient).
7. **Repli** : position de Do, main droite, mode Attente — accessible à tout débutant.
8. Chaque défi affiche **« Pourquoi ce défi »** et **« Ce qui est mesuré »**.

### Objectifs (jamais un seuil unique)

Premier essai : objectif « découverte » de l'activité (lecture et cinq doigts 80 %, accords et deux mains 70 %, rythme
70 %, jeux 70 % de manches du premier coup). Ensuite : résultat récent + 5, borné par l'activité ; révision : jamais au
-dessus du meilleur résultat ; difficulté : résultat récent + 5 sur la version allégée (borne basse abaissée de 10).
Morceaux : meilleur passage complet + 5 (60 à 92 %), 60 % pour un morceau nouveau.

### Mesures

| Type | Ce qui est compté |
|---|---|
| Mode Attente | notes justes / toutes les notes jouées (une fausse note fait baisser), au moins 95 % de l'exercice joué. Ne mesure PAS la régularité : le titre « Cinq doigts réguliers » est réservé à la version en mode Jeu |
| Mode Jeu | notes justes jouées à temps (fausses et manquées comptées), 95 % de l'exercice |
| Jeu | manches réussies du premier coup (réécoute permise ; un nouvel essai aide à apprendre mais ne compte pas) |
| Morceau | mode Attente sur au moins 95 % du morceau, main imposée respectée |

### Profils fictifs testés (`tests/Unitaires/defis-adaptatifs-1-5.test.mjs`, 28 jours simulés chacun)

Découverte sans historique · morceau joué sur une petite partie seulement · Débutant main droite · Débutant commençant la
coordination · Intermédiaire · Avancé · Virtuose · une seule séance · Intermédiaire validé mais en échec en lecture ·
souris seule. On vérifie le contenu : prérequis, mains, notes simultanées, niveau des morceaux, objectifs différenciés,
variété (jamais la même activité deux jours de suite), version longue du dimanche, défi de la semaine.

## 3. Après une erreur (jeux et leçons)

Avant : une mauvaise réponse faisait passer **automatiquement** à la question suivante après 2,2 s (jeux) ; dans une
suite de notes des leçons, l'élève restait bloqué sans savoir ce qui était validé.

Maintenant (jeux, `pages/games.js`) : la manche reste ouverte ; l'erreur est expliquée sans culpabiliser ; actions
**Réécouter** (le même son, jamais une nouvelle question), **Réessayer la même question** (rejouer directement vaut
aussi nouvel essai), **Voir la réponse**, **Question suivante** (au choix de l'élève). Pour 2–3 choix, la bonne réponse
est montrée tout de suite (sinon l'élimination suffirait). Seules les réussites du premier coup donnent des points ; le
bilan distingue « du premier coup », « après un nouvel essai », « non réussies ».

**Suites de notes** : pastilles ✓ (note jouée, nommée), ✗ (note fausse), note attendue encadrée, notes à venir
numérotées (masquées à l'oreille) ; règle annoncée par jeu : reprendre à la note fausse (course aux notes, gammes ; et
toutes les leçons, avec en plus « Recommencer la suite »), recommencer toute la suite (mémoire musicale), fin de partie
avec séquence montrée (Simon, règle du jeu).

**Réécoute** : une nouvelle lecture annule la précédente (notes programmées, voix en cours **et clics de métronome**
programmés — `synth.stopClicks()`, nouveau) ; trois clics rapides = une seule lecture (vérifié dans l'application).

## 4. Audit des 20 jeux et mode entraînement

Toutes les questions sont **générées** (aucune liste fixe), à partir d'une graine. Mesure : nombre de questions
différentes possibles par niveau (300 séries, script de l'audit).

| Jeu | Manches | Niv. 1 | 2 | 3 | 4 | 5 | Remarque |
|---|---|---|---|---|---|---|---|
| detective | 10 | 7 | 12 | 12 | 13 | 25 | répétitions inévitables au niveau 1 (7 touches blanches) : voulues |
| course | 8 | 343 | ≥1000 | ≥1000 | ≥1000 | ≥1000 | |
| puzzle | 10 | 7 | 12 | 36 | 36 | 36 | idem detective |
| rythme | 5 | 8 | 14 | 12 | 55 | 36 | **enrichi** en 1.5 (banque précédente, deux mesures aux niveaux 4–5 ; avant : 4 rythmes au niveau 5) |
| oreille | 10 | 40 | 56 | 40 | 40 | 40 | |
| accords | 8 | 10 | 10 | 20 | 10 | 20 | |
| erreurs | 6 | 207 | 207 | 977 | ≥1000 | ≥1000 | |
| chef | 4 | 2 | 2 | 2 | 2 | 2 | pulsation : seul le tempo varie, par conception |
| memoire | 6 | 7 | 19 | 789 | ≥1000 | ≥1000 | |
| simon | — | ≥1000 | | | | | |
| motif | 8 | 18 | 22 | 17 | 11 | 15 | motifs fixes transposés : limite de contenu documentée |
| fugitives | 10 | 9 | 9 | 18 | 22 | 22 | |
| doigtes | 8 | 5 | 20 | 18 | 36 | 72 | |
| gammes | 6 | 8 | 8 | 12 | 2 → **6** | 5 → **10** | **enrichi** (sens montant / descendant ; niveau 4 : 2 questions pour 6 manches avant) |
| atelier | 3 | 1 | 2 | 2 | 3 | 3 | improvisation : c'est l'élève qui invente |
| tempo | 4 | 1 | 2 | 2 | 2 | 2 | pulsation intérieure : voulu |
| intervalles | 8 | 20 | 20 | 40 | 25 | 40 | |
| labyrinthe | 25 | 97 | 142 | 163 | 163 | 163 | |
| quiz | 10 | 78 | | | | | banque de questions de réserve des leçons (contenu vérifié, non généré) |
| semaine | 8 | 117 | 165 | 601 | 754 | 806 | |

Dans une série, **aucune question n'est posée deux fois** tant que d'autres combinaisons existent (30 tirages au plus).

**Entraînement** (bouton sur chaque jeu) : objectif « Réviser » (plus haut niveau déjà réussi), « Découvrir » (niveau
suivant, présenté comme une nouveauté) ou niveau au choix ; 5, 10, 20 ou 50 questions ; **notes à travailler**
(jeux de notes) ; en fin de partie : nouvelle série, **même série** (même graine), **questions manquées** (partie
d'entraînement qui ne débloque pas de niveau), niveau suivant.

## 5. Les jeux, exercices, défis et examens comptent dans la carte des compétences

Avant : seules les leçons alimentaient la carte ; les jeux n'enregistraient qu'un total par partie. Maintenant
(`evidence.js`, table `activity_results` existante, **sans migration**) :

- **une ligne par manche de jeu** : jeu, niveau, manche, consigne, réponse attendue, première réponse, nombre de
  tentatives, réécoutes, réponse vue, durée, mode (partie, entraînement, défi), graine ; compétence + capacité ;
- **exercice du lecteur** joué à ≥ 95 % (pratique, défi, examen) : ≥ 90 % → réussi, 75–90 % → après correction,
  < 75 % → non réussi ; tempo ralenti sous 90 % = aide ; examen : le verdict de l'épreuve fait foi ;
- les morceaux du répertoire ne sont reliés à aucune compétence précise (limite) ; les intervalles repérés au clavier
  (jeu, niveaux 4–5) non plus ; les anciens totaux de parties ne sont pas détaillés rétroactivement.

Chaque manche est rattachée à une compétence **existante** (aucune compétence créée pour un jeu) : par ex. détective →
« Trouver au clavier une note nommée » (touches noires → notes altérées), puzzle → « Nommer les notes », oreille →
« Distinguer grave et aigu », notes fugitives → clé de sol / clé de fa, accords à l'oreille ≠ accords joués.

Résultats : réussi du premier coup (poids 1), après réécoute ou indice (0,6), après nouvel essai ou réponse vue (0,3),
non réussi (0). Une réussite isolée ne suffit pas (deux jours distincts pour « récemment réussie », trois sur une
semaine pour « consolidée »).

**Défaut corrigé** (`competencies.js`) : deux réussites suivies de deux erreurs faisaient passer une compétence
« à réviser » — état compté comme acquis — alors qu'elle n'avait jamais été réussie de façon stable. La règle vérifie
désormais que la compétence était au moins « pratiquée » avant ces erreurs.

## 6. Recommandations

Chaque proposition liée à une compétence indique le **jeu** qui l'entraîne (bouton « S'entraîner avec un jeu »).
Nouvelle règle **R6** : confusion répétée entre deux notes (au moins 2 fois parmi les 40 dernières réponses aux jeux de
notes) → « Réviser la reconnaissance des notes Ré et Mi, car les dernières tentatives montrent des confusions
fréquentes (3 fois sur les 12 dernières réponses…) », qui ouvre le jeu limité à ces deux notes. Aucune recommandation
sans donnée qui la justifie.

## 7. Limites restantes

Morceaux du répertoire non reliés aux compétences ; contenu des motifs et du quiz non généré (banques vérifiées) ;
régularité du jeu non mesurée en mode Attente ; écoute réelle et clavier MIDI physique à vérifier par vous.
