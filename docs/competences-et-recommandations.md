# PianoMaster — Compétences et recommandations (1.4)

Document de référence de la carte des compétences et du parcours adaptatif. Code : `src/Learning/Progression/competencies.js`
(carte, capacités, états), `src/Learning/Progression/recommend.js` (propositions), page `src/UI/MainWindow/pages/competences.js`,
carte « Votre programme » de l'accueil (`pages/home.js`). Tests : `tests/Unitaires/competences.test.mjs` (15) et scénario
`tests/Automatisation/fenetre/competences.mjs` (16 vérifications, application réelle, données isolées).

## 1. Principe : une compétence = un domaine + une capacité

Une même notion se travaille par des **capacités distinctes**, qui ne se prouvent pas l'une l'autre :

| Capacité | Étapes qui la prouvent (détection automatique, `stepCapacity`) |
|---|---|
| Comprendre | question sans support (ni portée, ni son) |
| Lire | question avec une portée (reconnaître une note, une figure, un signe écrit) |
| Jouer | trouver ou jouer au clavier ; « lire puis jouer » (note, suite ou accord d'après une portée ; rythme écrit à taper) |
| Entendre | question à l'écoute (notes, accord, rythme joués) |
| Reproduire d'oreille | rejouer ou retaper ce qui vient d'être entendu, sans partition |

Exemples : *Lire les notes en clé de sol* (`lire-cle-sol`) et *Lire une note en clé de sol et la jouer* (`jouer-cle-sol`) sont deux
compétences ; *Reconnaître à l'écoute quel rythme est joué* (`rythme-entendre`), *Lire et taper des rythmes simples*
(`rythme-simple-jouer`) et *Reproduire d'oreille un rythme* (`rythme-reproduire`) sont trois compétences. Le test vérifie que des
réponses « lire » ne font jamais progresser « jouer », ni « entendre » le fait de « taper ».

**Granularité (limite assumée)** : la preuve est rattachée à la leçon et à la capacité de l'étape, pas à chaque notion d'une
question. Les jeux, examens et exercices du lecteur ne sont **pas encore** comptés dans la carte (leurs résultats sont agrégés par
partie ou par séance, sans le détail par question) : ils gardent leurs propres statistiques.

## 2. États (règles explicites, `COMPETENCY_RULES`)

Calculés **uniquement** à partir des réponses enregistrées dans les leçons (`activity_results`). Lire une explication ou valider une
leçon ne suffit pas ; aucune donnée n'est inventée. Les plus récentes réponses pèsent davantage (fenêtre de 10, décroissance 0,8).

| État | Règle |
|---|---|
| ○ Non découverte | aucune réponse |
| ◔ En apprentissage | moins de 2 réussites du premier coup, ou résultat récent < 60 % |
| ◑ Pratiquée | au moins 2 réussites du premier coup et résultat récent ≥ 60 %, mais un seul jour (ou résultat récent < 80 %) |
| ● Récemment réussie | réussie du premier coup sur au moins 2 jours différents, résultat récent ≥ 80 %, dernière réponse juste du premier coup |
| ★ Consolidée | réussie du premier coup sur au moins 3 jours répartis sur 7 jours ou plus, résultat récent ≥ 85 %, dernière réponse juste |
| ↻ À réviser | déjà réussie (≥ 2 réussites) **et** soit deux réponses de suite fausses ou corrigées, soit pas pratiquée depuis l'intervalle de révision |

Intervalle de révision selon le nombre de jours réussis : 1 jour → 2 jours ; 2 → 4 ; 3 → 7 ; 4 → 14 ; 5 et plus → 30 (répétition
espacée, cohérente avec la séance de révision). **Une erreur isolée ne change jamais l'état.** Les réponses avec indice ou après
correction comptent (0,6 et 0,3) mais ne rendent jamais une compétence « consolidée ». L'historique n'est jamais effacé.

Réponses antérieures à la 1.4 (sans capacité enregistrée) : la capacité est **estimée** (capacité la plus fréquente du type d'étape
dans la leçon) et signalée comme telle à l'écran. Depuis la 1.4, chaque réponse enregistre sa capacité (`detail.capacity`), sans
changement de schéma (champ JSON existant).

## 3. Recommandations (règles ordonnées, `recommend.js`)

| Règle | Déclencheur | Proposition | Raison affichée |
|---|---|---|---|
| R0 | moins de 6 réponses enregistrées | ordre du programme (première leçon non validée) ; évaluation de départ si l'on joue déjà | « aucune conclusion n'est tirée » |
| R1 | compétence « à réviser » (déclin d'abord, puis le plus grand retard) | la leçon la plus simple de la compétence | règle de l'état (deux erreurs de suite, ou N jours sans pratique) |
| R2 | ≥ 4 essais, ≥ 2 non réussis ou aidés, résultat récent < 50 % | un prérequis pas encore assuré → sa leçon (« préparer ») ; sinon la leçon la plus simple de la compétence (« plus simple ») | faits mesurés et prérequis concerné |
| R3 | « pratiquée » un seul jour, au moins un jour après | la refaire un autre jour (« confirmer ») | règle de l'état |
| R4 | compétence non découverte dont **tous** les prérequis sont assurés | la plus facile, en variant les domaines (2 au plus) | prérequis cités |
| R5 | compétence récemment réussie ou consolidée | un morceau du catalogue qui la met en pratique (`repertoire.js`) | compétence réussie et ce que travaille le morceau |

Profils fictifs testés (aucune base) : profil neuf ; deux réponses seulement ; débutant qui progresse ; difficulté persistante avec
prérequis non assuré, puis avec prérequis assurés ; erreur isolée ; compétence qui décline ; compétence réussie → morceau.

## 4. Carte (générée par `node scripts/Audit/carte-competences.mjs`)
77 compétences, 12 domaines.

**Clavier et repères**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `clavier-savoir` | Comprendre l'organisation du clavier : grave et aigu, groupes de touches noires, octaves | Comprendre | 0 | — | cours-01 : comprendre · cours-02 : comprendre · cours-03 : comprendre |
| `clavier-jouer` | Se repérer et jouer au clavier : touches, groupes, octaves, Do central | Jouer | 0 | — | cours-01 : jouer · cours-02 : jouer · cours-03 : jouer · or-01 : jouer · ba-02 : jouer |

**Noms des notes**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `notes-noms` | Nommer les notes (Do à Si) et les traduire (C à B) | Comprendre | 0 | `clavier-savoir` | cours-04 : comprendre · cours-05 : comprendre · cle-05 : comprendre |
| `notes-clavier` | Trouver au clavier une note nommée, sans compter | Jouer | 0 | `clavier-jouer`, `notes-noms` | cours-04 : jouer · cours-05 : jouer · cours-07 : jouer · cle-05 : jouer |
| `alterations-savoir` | Comprendre dièse, bémol, bécarre et notes enharmoniques | Comprendre | 1 | `notes-noms` | cours-06 : comprendre · solf-04 : comprendre |
| `alterations-clavier` | Trouver au clavier les notes altérées | Jouer | 1 | `notes-clavier`, `alterations-savoir` | cours-06 : jouer |

**Solfège et partition**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `portee-savoir` | Comprendre la portée et les clés | Comprendre | 0 | `notes-noms` | cle-01 : comprendre · solf-01 : comprendre · cle-04 : comprendre · cle-07 : comprendre |
| `portee-lire` | Situer une note sur la portée : ligne ou interligne, plus haut ou plus bas, pas ou saut | Lire | 0 | `portee-savoir` | cle-01 : lire |
| `lecture-oreille` | Relier ce qu'on entend à ce qui est écrit : direction, mélodie identique ou note différente | Entendre | 0 | `hauteurs-entendre`, `portee-lire` | cle-01 : entendre · cle-02 : entendre · cle-03 : entendre · cle-06 : entendre |
| `lire-cle-sol` | Lire les notes en clé de sol | Lire | 0 | `portee-savoir` | solf-01 : lire · cle-02 : lire · le-01 : lire |
| `jouer-cle-sol` | Lire une note en clé de sol et la jouer | Jouer | 0 | `lire-cle-sol`, `notes-clavier` | solf-01 : lire puis jouer · cle-02 : lire puis jouer · cle-06 : lire puis jouer · le-01 : lire puis jouer |
| `lire-cle-fa` | Lire les notes en clé de fa | Lire | 1 | `lire-cle-sol` | solf-02 : lire · cle-03 : lire |
| `jouer-cle-fa` | Lire une note en clé de fa et la jouer | Jouer | 1 | `lire-cle-fa`, `jouer-cle-sol` | solf-02 : lire puis jouer · cle-03 : lire puis jouer |
| `lire-lignes-sup` | Lire les lignes supplémentaires et le Do central sur les deux clés | Lire | 1 | `lire-cle-fa` | solf-03 : lire |
| `jouer-lignes-sup` | Jouer les notes écrites sur lignes supplémentaires (et sous 8va / 8vb) | Jouer | 1 | `lire-lignes-sup`, `jouer-cle-fa` | solf-03 : lire puis jouer · cle-04 : lire puis jouer · sy-07 : lire puis jouer |
| `touche-portee` | Situer sur la portée une touche du clavier, dans la bonne clé | Lire | 1 | `lire-lignes-sup`, `notes-clavier` | cle-04 : lire |
| `noms-portee` | Nommer une note écrite en solfège et en lettres, avec son numéro d'octave (international et français) | Lire | 1 | `lire-cle-fa`, `notes-noms` | cle-05 : lire |
| `alterner-cles` | Lire la grande portée en passant d'une clé à l'autre, chaque note de la bonne main | Jouer | 2 | `jouer-cle-fa`, `cinq-doigts-jouer` | cle-07 : lire puis jouer |
| `jouer-alterations-portee` | Lire et jouer les altérations écrites | Jouer | 1 | `jouer-cle-sol`, `alterations-clavier` | solf-04 : lire puis jouer |
| `lire-valeurs` | Reconnaître sur la portée les figures de notes et les silences | Lire | 1 | `valeurs-savoir`, `portee-savoir` | solf-05 : lire · solf-06 : lire · le-07 : lire |
| `lire-mesures` | Lire les mesures et les chiffrages | Lire | 2 | `lire-valeurs`, `mesures-savoir` | solf-07 : lire |
| `lire-armures` | Lire les gammes et les armures sur la portée | Lire | 2 | `lire-cle-sol`, `alterations-savoir` | solf-09 : lire |
| `signes-savoir` | Comprendre les signes : pédale, 8va, point d'orgue, ornements | Comprendre | 2 | `valeurs-savoir` | sy-07 : comprendre · sy-08 : comprendre |
| `structure-savoir` | Suivre la structure d'une pièce : reprises, 1re / 2e fois, D.C., D.S., Coda, formes | Comprendre | 2 | `portee-savoir` | sy-04 : comprendre · sy-05 : comprendre · sy-11 : comprendre |

**Rythme**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `mesures-savoir` | Comprendre pulsation, tempo, mesures et chiffrages | Comprendre | 0 | — | ry-01 : comprendre · cours-09 : comprendre · solf-07 : comprendre · ry-08 : comprendre · ry-09 : comprendre · ry-12 : comprendre |
| `valeurs-savoir` | Connaître les durées : valeurs, silences, points, liaisons, syncopes | Comprendre | 0 | `mesures-savoir` | cours-08 : comprendre · ry-02 : comprendre · ry-03 : comprendre · ry-04 : comprendre · ry-05 : comprendre · ry-06 : comprendre · ry-07 : comprendre · ry-10 : comprendre · ry-13 : comprendre |
| `pulsation-jouer` | Taper régulièrement sur la pulsation, avec le métronome | Jouer | 0 | — | ry-01 : lire puis jouer · cours-09 : lire puis jouer |
| `rythme-simple-jouer` | Lire et taper des rythmes simples (rondes à croches, silences, mesures à 2, 3, 4 temps) | Jouer | 0 | `pulsation-jouer`, `valeurs-savoir` | cours-08 : lire puis jouer · ry-02 : lire puis jouer · ry-03 : lire puis jouer · ry-05 : lire puis jouer · ry-08 : lire puis jouer · solf-05 : lire puis jouer · solf-06 : lire puis jouer · solf-07 : lire puis jouer · le-07 : lire puis jouer · ry-12 : lire puis jouer |
| `rythme-avance-jouer` | Lire et taper des rythmes élaborés (doubles croches, pointées, liaisons, 6/8, syncopes) | Jouer | 2 | `rythme-simple-jouer` | ry-04 : lire puis jouer · ry-06 : lire puis jouer · ry-07 : lire puis jouer · ry-09 : lire puis jouer · ry-10 : lire puis jouer · ry-13 : lire puis jouer · cours-19 : lire puis jouer |
| `rythme-entendre` | Reconnaître à l'écoute quel rythme est joué | Entendre | 0 | `valeurs-savoir` | ry-02 : entendre · ry-03 : entendre · ry-04 : entendre · ry-05 : entendre · ry-06 : entendre · ry-08 : entendre · ry-10 : entendre · ry-12 : entendre · ry-13 : entendre |
| `rythme-reproduire` | Reproduire d'oreille un rythme entendu, sans partition | Reproduire d'oreille | 0 | `pulsation-jouer` | ry-02 : reproduire d'oreille · ry-03 : reproduire d'oreille · ry-05 : reproduire d'oreille · ry-06 : reproduire d'oreille · ry-13 : reproduire d'oreille · cours-19 : reproduire d'oreille |

**Oreille musicale**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `hauteurs-entendre` | Distinguer grave et aigu, comparer deux notes | Entendre | 0 | — | or-01 : entendre · or-02 : entendre |
| `contours-entendre` | Reconnaître le dessin d'une mélodie : monte, descend, par pas ou par sauts | Entendre | 1 | `hauteurs-entendre` | or-03 : entendre · or-04 : entendre |
| `intervalles-entendre` | Reconnaître les intervalles à l'écoute | Entendre | 2 | `contours-entendre` | solf-08 : entendre · or-05 : entendre · or-06 : entendre |
| `accords-entendre` | Reconnaître la couleur d'un accord : majeur, mineur, diminué, augmenté | Entendre | 2 | `intervalles-entendre` | cours-14 : entendre · solf-10 : entendre · acc-06 : entendre · acc-09 : entendre · or-07 : entendre · or-08 : entendre |
| `gammes-entendre` | Distinguer à l'écoute une gamme majeure et les gammes mineures | Entendre | 2 | `accords-entendre` | or-09 : entendre |
| `forme-entendre` | Comparer deux phrases et reconnaître une forme à l'écoute (AB, ABA, AABA) | Entendre | 2 | `contours-entendre`, `structure-savoir` | sy-11 : entendre |
| `memoire-reproduire` | Rejouer de mémoire une note ou un court motif entendu | Reproduire d'oreille | 0 | `hauteurs-entendre`, `clavier-jouer` | or-02 : reproduire d'oreille · or-03 : reproduire d'oreille · or-04 : reproduire d'oreille · or-10 : reproduire d'oreille · im-02 : reproduire d'oreille · im-04 : reproduire d'oreille · sy-11 : reproduire d'oreille |
| `dictee` | Dictée : retrouver au clavier une mélodie, un intervalle ou un accord entendus | Reproduire d'oreille | 2 | `memoire-reproduire` | or-05 : reproduire d'oreille · or-06 : reproduire d'oreille · or-07 : reproduire d'oreille · or-11 : reproduire d'oreille |
| `ecoute-savoir` | Méthode d'écoute et de dictée | Comprendre | 3 | `memoire-reproduire` | or-11 : comprendre |

**Technique et doigtés**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `posture-savoir` | Posture, installation du clavier, échauffement et prévention | Comprendre | 0 | — | ba-01 : comprendre · ba-02 : comprendre · ba-03 : comprendre |
| `doigts-numeros` | Numéros des doigts et position de Do | Comprendre | 0 | `posture-savoir` | doig-01 : comprendre · doig-02 : comprendre · doig-08 : comprendre |
| `cinq-doigts-jouer` | Jouer en position de cinq doigts, main droite et main gauche | Jouer | 0 | `clavier-jouer` | ba-01 : jouer · ba-03 : jouer · doig-01 : jouer · doig-02 : jouer · cours-10 : jouer · cours-11 : jouer |
| `doigtes-savoir` | Choisir un doigté : positions, passage du pouce, doigtés des gammes | Comprendre | 1 | `doigts-numeros` | doig-03 : comprendre · doig-04 : comprendre · doig-05 : comprendre · doig-06 : comprendre · doig-07 : comprendre |
| `doigtes-jouer` | Changer de position : passage du pouce, croisements, extensions | Jouer | 1 | `cinq-doigts-jouer`, `doigtes-savoir` | doig-03 : jouer · doig-04 : jouer · doig-05 : jouer · doig-07 : jouer |

**Gammes et arpèges**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `gamme-majeure-savoir` | Tons, demi-tons et construction de la gamme majeure | Comprendre | 1 | `alterations-savoir` | ga-01 : comprendre · ga-02 : comprendre |
| `tonalites-savoir` | Armures et tonalités, majeures et relatives | Comprendre | 2 | `gamme-majeure-savoir` | ga-03 : comprendre · ga-07 : comprendre |
| `gammes-mineures-savoir` | Gammes mineures naturelle, harmonique et mélodique | Comprendre | 2 | `gamme-majeure-savoir` | ga-04 : comprendre · ga-05 : comprendre · ga-06 : comprendre |
| `gammes-particulieres-savoir` | Gammes pentatonique et chromatique, arpèges | Comprendre | 2 | `gamme-majeure-savoir` | ga-08 : comprendre · cours-16 : comprendre |
| `gamme-majeure-jouer` | Jouer les gammes majeures | Jouer | 1 | `gamme-majeure-savoir`, `cinq-doigts-jouer` | ga-01 : jouer · ga-02 : jouer · ga-03 : jouer · doig-05 : jouer · solf-09 : lire puis jouer |
| `gammes-mineures-jouer` | Jouer les gammes mineures, pentatonique et chromatique | Jouer | 2 | `gamme-majeure-jouer`, `gammes-mineures-savoir` | ga-04 : jouer · ga-05 : jouer · ga-06 : jouer · ga-07 : jouer · ga-08 : jouer |
| `arpeges-jouer` | Enchaîner gammes et arpèges | Jouer | 3 | `gamme-majeure-jouer`, `doigtes-jouer` | cours-16 : jouer |

**Accords**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `triades-savoir` | Construire un accord de trois sons et passer de l'un à l'autre | Comprendre | 0 | `notes-noms` | acc-01 : comprendre · acc-02 : comprendre · acc-03 : comprendre |
| `accords-avances-savoir` | Renversements, septièmes et enchaînements | Comprendre | 3 | `triades-savoir` | cours-15 : comprendre · acc-07 : comprendre · acc-08 : comprendre |
| `accords-jouer` | Plaquer les accords majeurs et mineurs | Jouer | 0 | `triades-savoir`, `cinq-doigts-jouer` | acc-01 : lire puis jouer · cours-14 : jouer · solf-10 : lire puis jouer · acc-06 : lire puis jouer |
| `enchainements-jouer` | Enchaîner des accords sans s'arrêter, avec renversements | Jouer | 1 | `accords-jouer` | acc-02 : lire puis jouer · acc-03 : lire puis jouer · acc-07 : lire puis jouer · cours-15 : jouer |
| `accords-avances-jouer` | Jouer les accords de septième, diminués, augmentés et suspendus | Jouer | 3 | `enchainements-jouer`, `accords-avances-savoir` | acc-08 : lire puis jouer · acc-09 : lire puis jouer |

**Coordination et indépendance des mains**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `deux-mains-savoir` | Principes du jeu à deux mains : alternance, mouvements, mélodie accompagnée | Comprendre | 1 | `doigts-numeros` | cours-12 : comprendre · co-01 : comprendre · co-02 : comprendre · co-03 : comprendre · co-04 : comprendre · co-05 : comprendre · acc-04 : comprendre · acc-10 : comprendre |
| `mains-ensemble` | Jouer à deux mains : alterner, ensemble, mouvements parallèle et contraire | Jouer | 1 | `cinq-doigts-jouer` | co-01 : jouer · cours-12 : jouer · co-02 : jouer · cours-13 : jouer |
| `melodie-accompagnee` | Jouer une mélodie à une main et l'accompagnement à l'autre | Jouer | 2 | `mains-ensemble`, `accords-jouer` | co-03 : lire puis jouer · acc-04 : lire puis jouer · acc-05 : lire puis jouer · acc-10 : lire puis jouer |
| `independance-mains` | Indépendance : des rythmes différents à chaque main | Jouer | 3 | `melodie-accompagnee`, `rythme-simple-jouer` | co-04 : jouer · co-04 : lire puis jouer · co-05 : jouer |

**Lecture à vue**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `lecture-methode` | Méthode de lecture et de déchiffrage | Comprendre | 1 | `lire-cle-sol` | le-01 : comprendre · le-02 : comprendre · le-05 : comprendre · le-06 : comprendre · cours-17 : comprendre · solf-11 : comprendre |
| `lire-intervalles` | Lire par intervalles et par motifs, sur les deux clés | Lire | 2 | `lire-cle-fa` | le-02 : lire · le-03 : lire · le-04 : lire |
| `dechiffrer-phrase` | Lire et jouer un intervalle, puis une courte phrase | Jouer | 2 | `lire-intervalles`, `jouer-cle-sol` | solf-08 : lire puis jouer · le-02 : lire puis jouer · le-03 : lire puis jouer · le-04 : lire puis jouer |
| `lecture-vue` | Lire à vue, à deux mains, sur la grande portée | Jouer | 3 | `dechiffrer-phrase`, `mains-ensemble` | solf-11 : lire puis jouer · cours-17 : jouer · le-05 : lire puis jouer · le-06 : lire puis jouer |

**Interprétation : nuances, articulation, tempo**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `nuances-savoir` | Nuances, crescendo et decrescendo | Comprendre | 1 | — | sy-01 : comprendre · sy-02 : comprendre |
| `nuances-jouer` | Jouer piano, forte, crescendo *(Mesuré seulement avec un clavier MIDI sensible à la vélocité (la souris et le clavier d'ordinateur jouent toujours à la même force).)* | Jouer | 1 | `nuances-savoir` | sy-01 : jouer · sy-02 : jouer · sy-10 : jouer · cours-20 : jouer |
| `articulation-savoir` | Articulations : legato, staccato, accent, tenuto *(Le jeu correspondant n'est pas mesuré automatiquement : écoutez-vous ou enregistrez-vous (Lecture › Enregistrer) pour vous auto-évaluer.)* | Comprendre | 1 | `valeurs-savoir` | sy-03 : comprendre |
| `tempo-savoir` | Termes de tempo, accelerando et ritardando | Comprendre | 1 | `mesures-savoir` | sy-06 : comprendre · ry-11 : comprendre |
| `tempo-jouer` | Tenir un tempo indiqué et en changer | Jouer | 1 | `pulsation-jouer`, `tempo-savoir` | sy-06 : lire puis jouer · ry-11 : lire puis jouer · sy-10 : lire puis jouer |
| `caractere-savoir` | Caractère, phrasé et choix d'interprétation *(Le jeu correspondant n'est pas mesuré automatiquement : écoutez-vous ou enregistrez-vous (Lecture › Enregistrer) pour vous auto-évaluer.)* | Comprendre | 2 | `nuances-savoir`, `articulation-savoir`, `tempo-savoir` | sy-09 : comprendre · sy-10 : comprendre · cours-20 : comprendre |
| `phrase-jouer` | Jouer une phrase et ses ornements | Jouer | 3 | `signes-savoir` | sy-08 : jouer · sy-09 : jouer |

**Pratique autonome et création**

| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |
|---|---|---|---|---|---|
| `pratique-savoir` | Organiser son travail : apprendre un morceau, vitesse, précision, endurance, évaluation | Comprendre | 3 | `posture-savoir` | cours-18 : comprendre · en-01 : comprendre · en-02 : comprendre · en-03 : comprendre · en-04 : comprendre |
| `travail-morceau` | Travailler un morceau par passages, puis les assembler | Jouer | 3 | `notes-clavier` | cours-18 : jouer |
| `vitesse-precision` | Gagner en vitesse sans perdre en précision | Jouer | 3 | `doigtes-jouer` | en-01 : jouer · en-01 : lire puis jouer · en-02 : jouer · en-03 : jouer · en-04 : jouer · en-04 : lire puis jouer |
| `creation-savoir` | Principes d'improvisation et de composition | Comprendre | 0 | — | im-01 : comprendre · im-02 : comprendre · im-03 : comprendre · im-04 : comprendre · im-05 : comprendre · im-06 : comprendre |
| `improviser` | Improviser dans un cadre : touches noires, questions-réponses, basse, blues | Jouer | 0 | `clavier-jouer` | im-01 : jouer · im-02 : jouer · im-03 : jouer · im-04 : jouer · im-05 : jouer |


## Mise à jour 1.5 — preuves hors leçons

Depuis la 1.5, la carte n'est plus alimentée seulement par les leçons : les manches des jeux, les exercices du lecteur
joués en entier (y compris ceux des défis) et les épreuves d'examen enregistrent leur compétence dans `activity_results`
(`detail.competency`, `detail.capacity`, `src/Learning/Progression/evidence.js`), sans migration. Chaque
compétence affiche l'origine de ses preuves (leçons, jeux, exercices, défis, examens). Correction de la règle « à
réviser » : la compétence doit avoir été au moins « pratiquée » avant la série d'erreurs. Règles, correspondances jeu →
compétence et limites : `defis-et-jeux.md` § 5 ; nouvelle règle de recommandation R6 : § 6.
