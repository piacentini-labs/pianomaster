# PianoMaster — Registre de provenance et de licences du catalogue

Tout morceau distribué avec PianoMaster figure ici avec sa source, sa licence, l'édition, le contributeur, la date de
récupération et l'empreinte du fichier. La liberté d'une **composition** ne suffit pas : on vérifie aussi les droits
de l'**édition** (gravure, fichier MIDI) d'où provient le fichier.

Statuts utilisés : *à examiner* · *en cours de validation* · *validé* · **intégré** (fichier dans
`src/Resources/Catalogue/`, données dans `MIDI/Library/sourced-catalog.js`, testé) · *rejeté* · *en attente
juridique*. Contrôle automatique permanent : `tests/Integration/catalogue-source.test.mjs`.

## 1. Arrangements et pièces originales écrits pour PianoMaster (27 morceaux)

Source : `src/MIDI/Library/catalog.js`, `demo-pieces.js` et (1.4) `beginner-pieces.js`. Œuvres du domaine
public (airs traditionnels, compositeurs décédés depuis plus de 70 ans), **arrangées note à note pour PianoMaster**
(Jessy Piacentini, 2026) ; le fichier MIDI est généré par le logiciel. Aucun fichier tiers. Licence de chaque
morceau : champ `license` du catalogue (cas particulier : *Joyeux anniversaire*, domaine public dans l'Union
européenne depuis 2017).

**1.4 — pièces pour débutants absolus** (`beginner-pieces.js`, 9 morceaux, doigtés écrits et transmis au lecteur) :
- 7 **compositions originales** écrites pour PianoMaster (aucun droit de tiers), chacune centrée sur un objectif :
  *Premiers pas* (main droite, Do Ré Mi), *Le jeu de l'écho* (mains alternées), *Petite valse en Do* (3/4, basse
  tenue), *Marche à l'unisson* (deux mains à l'octave), *Sur les touches noires* (pentatonique), *Promenade en Sol*
  (position de Sol), *Berceuse en La mineur* (mode mineur, legato).
- 2 **airs traditionnels** dont la mélodie est connue avec certitude : *Petits pains chauds (Hot Cross Buns)*,
  *Yankee Doodle*. D'autres comptines (françaises notamment) ont été **écartées faute de certitude sur la mélodie
  exacte** : rien n'est publié « de mémoire » sans vérification.
- Niveau : décision pédagogique (0 ou 1), contrôlée par le test `catalogue-source.test.mjs` : un niveau d'écart au
  plus avec le niveau calculé par le profil de difficulté (règle ci-dessous).

## 2. Lot Mutopia n° 1 — Burgmüller, *25 Études faciles et progressives*, op. 100, n° 1 à 10

**État : INTÉGRÉ (1.3.3, 12/10/2026)** — 10 examinés, 10 validés, 10 intégrés, 0 rejeté, 0 en attente.

- Source : The Mutopia Project, <https://www.mutopiaproject.org/> (fichiers MIDI produits par LilyPond à partir de
  gravures libres). Conditions générales : <https://www.mutopiaproject.org/legal.html>.
- Licence de **chacun des 10 fichiers**, vérifiée sur sa page Mutopia ET dans sa source LilyPond (`copyright =
  "Public Domain"`) : **Public Domain** (« CC: No rights reserved », dédicace au domaine public) : redistribution et
  modification libres, attribution non obligatoire (conservée ici et dans chaque fiche, par honnêteté).
- Compositeur : Johann Friedrich Franz Burgmüller (1806-1874) — œuvre du domaine public.
- Édition source déclarée : Collection Litolff, XIXe siècle. Gravure et maintenance : Bas Wassink (LilyPond 2.16.1).
  Dernière mise à jour Mutopia : 12/01/2013. Récupération : 12/10/2026,
  `https://www.mutopiaproject.org/ftp/BurgmullerJFF/O100/25EF-NN/25EF-NN.mid`.
- **Correspondance identifiants ↔ fichiers** (10 identifiants parmi 202–221, non consécutifs ; vérifiée sur la page
  de chaque pièce ET dans le pied de page `footer` de chaque source LilyPond) : n° 1 → 202, 2 → 203, 3 → 218,
  4 → 219, 5 → 214, 6 → 215, 7 → 216, 8 → 217, 9 → 220, 10 → 221. Les identifiants 204–213 ne font pas partie du lot.

| N° | Titre (source .ly) | Mutopia ID | Fichier | SHA-256 | \time / \key / \tempo (.ly) | Mesuré dans le MIDI | Niveau |
|---|---|---|---|---|---|---|---|
| 1 | La Candeur | Mutopia-2013/01/12-202 | 25EF-01.mid (2564 o) | ad185dbf3cb7e3e187cbe6e38c5ead706cf375b9d441f7191429027436b2a8e4 | 4/4, do majeur, ♩ = 152 | 4/4, Do majeur, 152, 241 notes, 36 s | 2 |
| 2 | l'Arabesque | Mutopia-2013/01/12-203 | 25EF-02.mid (2643 o) | 9b689a9b3f178e7bb2b5899d0559e223e9d8de7081d83fc087760ac2b4d378e1 | 2/4, la mineur, ♩ = 152 | 2/4, La mineur, 152, 283 notes, 26 s | 3 |
| 3 | La Pastorale | Mutopia-2013/01/12-218 | 25EF-03.mid (3416 o) | 192500ee12358537bf92811064ee4ad0b680c78302d5762175a3c32fe573a577 | 6/8, sol majeur, ♩ = 100 | 6/8, Sol majeur, 100, 355 notes, 51 s | 3 |
| 4 | La Petite Réunion | Mutopia-2013/01/12-219 | 25EF-04.mid (3860 o) | c88010cace8858c30ca95e3075cf5e4afdde19b5ad7c37cceb96159f6c55326c | 4/4, do majeur, ♩ = 152 | 4/4, Do majeur, 152, 395 notes, 47 s | 2 |
| 5 | Innocence | Mutopia-2013/01/12-214 | 25EF-05.mid (2139 o) | 39768b50abb623d24986b0e3993518ca92a6f1340d6154fc092f218cb6b97fee | 3/4, fa majeur, ♩ = 112 | 3/4, Fa majeur, 112, 215 notes, 27 s | 3 |
| 6 | Progrès | Mutopia-2013/01/12-215 | 25EF-06.mid (2148 o) | d28e280d333d8a97262a4ffeba00fab251d382cd9a17e45a517d6613cb03f722 | 4/4, do majeur, ♩ = 132 | 4/4, Do majeur, 132, 213 notes, 29 s | 2 |
| 7 | Le Courant Limpide | Mutopia-2013/01/12-216 | 25EF-07.mid (2293 o) | 9547c21afbaa004cd95174752098bf6997a541d97759d2ef34f499432c5ecab5 | 4/4, sol majeur, ♩ = 176 | 4/4, Sol majeur, 176, 219 notes, 22 s | 2 |
| 8 | La Gracieuse | Mutopia-2013/01/12-217 | 25EF-08.mid (2958 o) | f103bc6cb67cdbbad517170d6a7c51428e9a8481c74eec10258ea34a58b832fd | 3/4, fa majeur, ♩ = 100 | 3/4, Fa majeur, 100, 318 notes, 29 s | 3 |
| 9 | La Chasse | Mutopia-2013/01/12-220 | 25EF-09.mid (5072 o) | eb2d52c7df1681e23b8dc258d6933060984c7013d32c1a140c121fda48801848 | 6/8, do majeur, ♩ = 200 | 6/8, Do majeur, 200, 525 notes, 51 s | 2 |
| 10 | Tendre Fleur | Mutopia-2013/01/12-221 | 25EF-10.mid (2773 o) | 58dd9eec57bfcb7fb8a924530e8f6c1e1599a02fc10cc4f79ae6d1ef6e2a0c85 | 4/4, ré majeur, ♩ = 152 | 4/4, Ré majeur, 152, 269 notes, 37 s | 2 |

### Contrôles techniques (MIDI/Library/midi-quality.js, MIDI/Parser/midi-parser.js › inspectMidi)

Pour chaque fichier : signature `MThd`, format 1, trois pistes (contrôle + portée haute « up » + portée basse
« down »), marqueur de fin sur chaque piste, nombre de pistes conforme à l'en-tête, **0 note jamais relâchée, 0 note de
durée nulle, 0 relâchement orphelin**, canaux 1 et 2 (aucun canal de percussion), un tempo écrit sans changement,
chiffrage et armure écrits, notes toutes dans le clavier de 88 touches, aucun avertissement. Armure écrite =
tonalité estimée par l'analyse (contrôle croisé). Lecture et import dans PianoMaster : vérifiés (test
d'intégration sur une bibliothèque isolée ; scénario `tests/Automatisation/fenetre/pages.mjs`).

Mains : le fichier ne nomme pas les mains ; la portée « up » (plus aiguë) est attribuée à la main droite, « down » à la
main gauche, **par la hauteur moyenne des pistes** (limite connue : un passage où les mains se croisent reste attribué
selon la portée). Limites documentées dans chaque fiche : reprises non déroulées (durées courtes), tempo = indication
métronomique de la gravure (réglable), pas de doigtés. Aucune modification des fichiers d'origine.

### Classement (estimation, révisable)

- L'analyse globale existante classait ces pièces de 3 à 5 (« Intermédiaire » à « Virtuose »). **Cause** : la moitié
  de son score repose sur la densité de notes **par seconde au tempo écrit** ; les tempos de ces gravures sont vifs
  (♩ = 152 avec des doubles croches), alors qu'un élève travaille plus lentement. L'analyse globale n'est pas modifiée
  (elle classe aussi les fichiers personnels de l'utilisateur).
- Profil en sept dimensions **calculées à partir du fichier**, indépendantes du tempo (densités par temps) :
  `MIDI/Library/difficulty-profile.js` (lecture, rythme, technique, coordination, étendue, voix, déplacements) ;
  tempo et longueur **écrits** ; interprétation **non évaluée**.
- Règle de niveau (**déduite**, documentée dans `sourced-catalog.js`) : synthèse (moyenne lecture / rythme / technique /
  coordination) ≤ 3,0 → **2 « Facile »** ; au-delà → **3 « Intermédiaire »**. Repère d'étalonnage : *Lettre à Élise
  (début)* du catalogue, niveau 2, synthèse 3,0.
- Compétences (**déduites par règles** des mesures : `skillsFromProfile`) : tonalité et mesure écrites, valeur la plus
  fine régulièrement jouée (5e centile des écarts entre attaques, pour ne pas confondre ornements et figuration),
  agilité, coordination, accords, lecture hors portée, touches noires.

## 3. Lot Mutopia n° 2 — répertoire pour enfants, études, baroque, XXe siècle

**État : INTÉGRÉ (1.3.3, 12/10/2026)** — 9 examinés, 9 validés, 9 intégrés, 0 rejeté. Sélection : combler des
catégories absentes (pièces originales pour enfants, études d'agilité, danse baroque, pièce sans barres de mesure).

Licences (vérifiées sur la page de chaque pièce) :
- **Public Domain** : Czerny n° 1 à 3, Polonaise BWV Anh. 117a.
- **CC BY-SA 2.5** (Schumann, gravure Philippe Hézaine) et **CC BY-SA 4.0** (Satie, gravure Knute Snortum) : la
  redistribution, y compris commerciale, est permise à condition de **citer le graveur** et de conserver le fichier
  **sous la même licence**. PianoMaster distribue le fichier **sans modification**, avec la licence et l'attribution
  dans sa fiche (champ `license` : nom du graveur et lien vers la licence) ; le logiciel lui-même n'est pas une œuvre
  dérivée du fichier (simple agrégation). Les compositions sont du domaine public (Schumann † 1856, Satie † 1925).

| Pièce | Mutopia ID | Licence | Graveur · édition | Fichier (Resources/Catalogue/Mutopia/…) | SHA-256 | Mesuré | Niveau |
|---|---|---|---|---|---|---|---|
| Schumann, *Mélodie*, op. 68 n° 1 | Mutopia-2007/02/11-647 | CC BY-SA 2.5 | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-01-melodie.mid | f05a2e1f1fa397f4617d13d6b7bf679550ad9ae8032ed8c6b0f8446d519f5419 | Do majeur, 4/4, ♩ 60, 303 notes, 96 s | 2 |
| Schumann, *Marche militaire*, op. 68 n° 2 | Mutopia-2007/02/11-650 | CC BY-SA 2.5 | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-02-marche-militaire.mid | 7af6c1c20db09d34963adf9e18d99266e51b6b26c361f0ba8d0d09d001a46bb7 | Sol majeur, 2/4, ♩ 120, 312 notes, 47 s | 2 |
| Schumann, *Petite pièce*, op. 68 n° 5 | Mutopia-2007/02/11-653 | CC BY-SA 2.5 | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-05-petite-piece.mid | 85e286ab96e4929d6d2c1fd340f57ce9452f21cedfed84504e9ad01d05577193 | Do majeur, 4/4, ♩ 68, 279 notes, 86 s | 2 |
| Schumann, *Le Cavalier sauvage*, op. 68 n° 8 | Mutopia-2007/02/11-655 | CC BY-SA 2.5 | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-08-cavalier-sauvage.mid | 197f870dea372a09c7905b9b02c6ed3b4c6b10b18a3b79c421ca01947dc45991 | La mineur, 6/8, ♩ 152, 417 notes, 38 s | 2 |
| Czerny, *Étude mélodique* op. 840 n° 1 | Mutopia-2016/11/15-2146 | Public Domain | Manuela · Schott [1855], cotage 13253 (IMSLP) | CzernyC-O840/op840-1.mid | 6ee0bf432211a3e3372ea67266a255d99b0cf9db5ad35ba6dd2787e06b087f14 | Do mineur, 4/4, ♩ 140, 450 notes, 55 s | 3 |
| Czerny, *Étude mélodique* op. 840 n° 2 | Mutopia-2016/11/15-2147 | Public Domain | Manuela · Schott [1855] | CzernyC-O840/op840-2.mid | 7d8ba07e3836e2a5fac7f7ce3eabc94238b63ed0435b3927f14807677ef64f5a | Fa majeur, 6/8, ♩ 118, 498 notes, 49 s | 4 |
| Czerny, *Étude mélodique* op. 840 n° 3 | Mutopia-2016/11/16-2148 | Public Domain | Manuela · Schott [1855] | CzernyC-O840/op840-3.mid | 8bbe2f4e99c5cffc46904c927e326e1ec084f580fe142fb5397131a896fb7399 | Do mineur, 3/8, ♩ 78, 410 notes, 55 s | 4 |
| Polonaise en fa majeur, BWV Anh. 117a (attribuée à J.-S. Bach, attribution incertaine) | Mutopia-2007/07/26-1013 | Public Domain | Steven McDougall · Bach-Gesellschaft vol. 43 (1894) | BachJS-BWVAnh117a/BWV-117a.mid | 46ea4fbc4812fb97ca05294a80704fa242e2cdd707804ea545d94a6b4e457b36 | Fa majeur, 3/4, ♩ 60, 235 notes, 48 s | 3 |
| Satie, *Gnossienne n° 1* | Mutopia-2015/07/23-2035 | CC BY-SA 4.0 | Knute Snortum · Salabert, Paris, 1913 | SatieE-Gnossiennes/satie-gnossienne-1.mid (nom d'origine : no_1.mid) | f49fc6c6653295e09350d64479d09b4c31091aa5dade81f2494383ab7e71708a | Fa mineur, ♩ 100, 832 notes, 197 s | 2 |

Contrôles : identiques au lot n° 1 (aucune erreur). **Avertissement documenté** : *Gnossienne n° 1* contient 20
relâchements de note orphelins (sans effet à la lecture : ignorés) ; sa partition n'a **ni chiffrage ni barres de
mesure** : le 4/4 du fichier est technique, la compétence « Mesure à 4/4 » est donc exclue de sa fiche (exclusion
justifiée, contrôlée par le test). Armures écrites conformes (nombre d'altérations) ; le fichier du *Cavalier sauvage*
écrit l'armure de La mineur sans l'indicateur « mineur » (mode retrouvé par l'analyse).

Classement : règle étendue à trois paliers (synthèse ≤ 3,0 → 2 « Facile » ; ≤ 3,7 → 3 « Intermédiaire » ; au-delà →
4 « Avancé ») ; le lot n° 1 n'en est pas affecté (synthèse maximale 3,4). Constat honnête : les études de Czerny
op. 840 sont **intermédiaires à avancées** (synthèses 3,5 à 4,0), pas des pièces pour débutants ; la catégorie
« débutant, pièce originale » reste à compléter (§ 4).

## 4. Lot Mutopia n° 3 — premières pièces originales du répertoire (1.4)

**État : INTÉGRÉ (1.4, 12/10/2026)** — 14 examinés, 14 validés, 14 intégrés, 0 rejeté, 0 en attente. Objectif :
la catégorie « pièces originales faciles » (vide hors arrangements en 1.3.3). Téléchargés un par un depuis les
pages Mutopia (aucune collection entière), dans un dossier temporaire, puis contrôlés avant copie.

Vérifications, pour **chaque** fichier : licence lue sur la page de la pièce **et** dans la source LilyPond
(champ `copyright` ou `license`), identifiant Mutopia de la page = pied de page `footer` de la source, titre et
catalogue (BWV / KV / opus) concordants, mesure et armure de la source (`\time`, `\key`) = fichier MIDI, contrôle
qualité MIDI sans erreur **ni avertissement**, deux mains, doublons musicaux exclus (empreinte), empreinte SHA-256
recalculée après copie (identique). Récupération : 12/10/2026, `https://www.mutopiaproject.org/ftp/…`.

Attribution : les pièces du *Petit livre d'Anna Magdalena Bach* (1725) portent un numéro BWV de l'annexe car elles
furent attribuées à J.-S. Bach ; elles sont **anonymes** (Anh. 114 et 115 : Christian Petzold, attribution
indiquée dans la source LilyPond). PianoMaster ne les présente jamais comme des œuvres de Bach. Note : le *Menuet
en sol* (Anh. 114) existait déjà en **arrangement simplifié** (`cat-menuet`) ; la pièce sourcée est la **version
originale** (titre distinct, contenu musical différent : contrôlé).

| Pièce | Mutopia ID | Licence | Graveur · édition | Fichier (Resources/Catalogue/Mutopia/…) | SHA-256 | Mesuré | Niveau |
|---|---|---|---|---|---|---|---|
| Menuet en fa majeur, BWV Anh. 113 (anonyme) | Mutopia-2013/01/06-74 | Public Domain | Allen Garvin · Bach-Gesellschaft | BachJS-NotenbuchAMB/anna-magdalena-03.mid | aef4b7f879bec1feb9970df6ac8b8f69314a3ba0ad69512be8d0834acd54c499 | Fa majeur, 3/4, ♩ 120, 259 notes, 48 s | 2 |
| Menuet en sol majeur, BWV Anh. 114 (C. Petzold) | Mutopia-2017/01/19-75 | Public Domain | Allen Garvin · Bach-Gesellschaft | BachJS-NotenbuchAMB/anna-magdalena-04.mid | fd87a6673e18104047842a1c858d2c9d8eb9ad845d7a8fa46e3664b17642cb75 | Sol majeur, 3/4, ♩ 140, 204 notes, 41 s | 2 |
| Menuet en sol mineur, BWV Anh. 115 (C. Petzold) | Mutopia-2015/08/21-76 | Public Domain | Allen Garvin · Bach-Gesellschaft | BachJS-NotenbuchAMB/anna-magdalena-05.mid | 6584a133df31cc3635af7c616b14e8c67f8d99df96a91371c54daf3745d4f444 | Sol mineur, 3/4, ♩ 140, 199 notes, 41 s | 2 |
| Menuet en sol majeur, BWV Anh. 116 (anonyme) | Mutopia-2013/01/06-77 | Public Domain | Allen Garvin · Bach-Gesellschaft | BachJS-NotenbuchAMB/anna-magdalena-07.mid | d304586f42030116f2996a140022dc4b93eee63f12226a337c6f29117441dc7c | Sol majeur, 3/4, ♩ 125, 310 notes, 58 s | 2 |
| Menuet en si bémol majeur, BWV Anh. 118 (anonyme) | Mutopia-2007/07/30-1014 | Public Domain | Steven McDougall · Bach-Gesellschaft vol. 43 (1894) | BachJS-NotenbuchAMB/BWV-118.mid | 6b4c28b80a5a4ce6119468a75a020ad94ea4de227f62d175bd626b4e32307f07 | Si♭ majeur, 3/4, ♩ 60, 225 notes, 78 s | 2 |
| Menuet en la mineur, BWV Anh. 120 (anonyme) | Mutopia-2009/01/06-1612 | Public Domain | Steven McDougall · Bach-Gesellschaft vol. 43 (1894) | BachJS-NotenbuchAMB/BWV-120.mid | 0946fa8ab89a3340e53edacb213bbc3e21e45522057b062614ccdfc8e99ffc66 | La mineur, 3/4, ♩ 80, 165 notes, 64 s (pas d'armure écrite : documenté) | 2 |
| Menuet en do mineur, BWV Anh. 121 (anonyme) | Mutopia-2011/06/15-1613 | Public Domain | Steven McDougall · Bach-Gesellschaft vol. 43 (1894) | BachJS-NotenbuchAMB/BWV-121.mid | 197d23ad4db1d3d6bb1963d3898e1cb0a4419d8078fbd34f9e9a1210357f1485 | Do mineur, 3/4, ♩ 108, 149 notes, 40 s | 2 |
| Musette en ré majeur, BWV Anh. 126 (anonyme) | Mutopia-2013/01/06-79 | Public Domain | Allen Garvin · Bach-Gesellschaft | BachJS-NotenbuchAMB/anna-magdalena-22.mid | 3b03c3939b767a0d46b77eba058d6decc0f191bfb1aa81a1a3bafc9c49098275 | Ré majeur, 2/4, ♩ 120, 171 notes, 20 s | 3 |
| Mozart, Menuet en fa majeur, K. 2 | Mutopia-2016/11/30-1770 | Public Domain | Nicolas Morant · Breitkopf & Härtel 1877-1910, cotage W.A.M. 2.4 | MozartWA-KV2/menuet_k2.mid | 7446008d77c7237d814b64f698e8fadbb3ee1e7bf914a8dd643ee9f99523d120 | Fa majeur, 3/4, ♩ 60, 130 notes, 72 s | **1** |
| Schumann, *Chanson fredonnée*, op. 68 n° 3 | Mutopia-2011/09/18-651 | **CC BY-SA 3.0** | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-03-chanson-fredonnee.mid | 9d8872ff88f556e4426b1c304947e8eb396807d06d593bc3e9a5e29c364c1462 | Do majeur, 4/4, ♩ 60, 277 notes, 95 s | 2 |
| Schumann, *Un choral*, op. 68 n° 4 | Mutopia-2007/02/11-782 | CC BY-SA 2.5 | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-04-choral.mid | bd9d599df0929ae20a211fb40e528a1e17125c656ad979cebad2ad37499f2c86 | Sol majeur, 4/4, ♩ 92, 230 notes, 94 s | 2 |
| Schumann, *Pauvre orpheline*, op. 68 n° 6 | Mutopia-2007/02/11-687 | CC BY-SA 2.5 | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-06-pauvre-orpheline.mid | e69b6b3a8bd76079bd3550e233b31c1bf49018e34352dfe9245e2903b9a3a509 | La mineur, 2/4, ♩ 40, 373 notes, 99 s | 3 (limite documentée) |
| Schumann, *Le Gai Laboureur*, op. 68 n° 10 | Mutopia-2007/02/11-659 | CC BY-SA 2.5 | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-10-gai-laboureur.mid | 2cdada01ea988df090bfd0ab4bc377b28d97c7dee390a862822e541a47d921de | Fa majeur, 4/4, ♩ 100, 352 notes, 48 s | 2 |
| Schumann, *Premier chagrin*, op. 68 n° 16 | Mutopia-2007/02/11-676 | CC BY-SA 2.5 | Philippe Hézaine · Peters | SchumannR-O68/schumann-op68-16-premier-chagrin.mid | 55156715e3a34eeebb8cc6e8066b6c77c703ecd6f2a76de2d98928efdc619a9c | Mi mineur, 2/4, ♩ 74, 314 notes, 79 s | 2 |

Licences : *Chanson fredonnée* est sous **CC BY-SA 3.0** (version différente des autres pièces de Schumann, 2.5) :
même obligation (attribution du graveur, partage dans les mêmes conditions, fichier distribué sans modification).

### Classement 1.4 : règle à cinq paliers, garde-fou de polyphonie

Évaluation sur des cas contrastés (profils mesurés, `difficulty-profile.js`) :
- **Biais démontré et corrigé** : la règle 1.3.3 ne descendait jamais sous « Facile » ; le *Menuet K. 2* de Mozart
  (synthèse 1,7, deux voix) aurait été classé comme *La Candeur* (2,2). Paliers ajoutés : synthèse ≤ 1,0 et au plus
  2 notes simultanées → 0 « Découverte » ; ≤ 1,8 et au plus 3 notes simultanées → 1 « Débutant ».
- **Garde-fou** : la synthèse ignore la polyphonie ; *Un choral* (synthèse 1,5 mais 4 voix) reste « Facile ».
- **Limite non corrigée, documentée** : une pièce lente écrite en petites valeurs (*Pauvre orpheline*, ♩ = 40 dans
  le fichier) paraît dense car le profil est indépendant du tempo : niveau 3 estimé, signalé dans sa fiche. Corriger
  ce cas exigerait de se fier au tempo écrit, ce qui réintroduirait le biais inverse documenté en 1.3.3.
- Les 19 pièces de la 1.3.3 gardent leur niveau (synthèses ≥ 2,2). Les niveaux des 27 arrangements restent des
  décisions pédagogiques, désormais contrôlées (un niveau d'écart au plus avec le calcul).

## 5. Pistes pour les lots suivants (à examiner — rien n'est téléchargé sans vérification de la licence du fichier)

- Débutant (pièces originales courtes) : **lot n° 3 intégré** (1.4). Recherches faites sans résultat sur Mutopia :
  Türk, Gurlitt. À examiner : Kinderszenen op. 15 (n° 1, 5, 7 sous Public Domain, niveau plutôt intermédiaire),
  autres pièces faciles de l'op. 68 (n° 7, 9, 13, 14, 18), marches et polonaises du Petit livre (Anh. 119, 122-124,
  127, 128), et d'autres sources ouvertes dont la licence du fichier est explicite.
- Écartés : Diabelli, op. 149 (pièces **à quatre mains**, inadaptées à un élève seul).
- Une pièce n'entre que si son fichier précis est sous une licence permettant la redistribution (Public Domain, CC BY,
  CC BY-SA avec attribution et partage à l'identique documentés).
