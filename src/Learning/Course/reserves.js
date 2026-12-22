// PianoMaster — Questions de réserve (vérification après correction)
// Après une erreur à une question fixe, la réponse a été montrée : on ne la repose pas. On pose à la place une
// question de vérification sur la même notion, tirée de cette réserve (correction.js). Ces questions ne figurent pas
// dans le déroulé normal des leçons. Noms de notes en solfège, avec la lettre internationale si utile.

const q = (prompt, choices, answer, explain) => ({ type: 'choice', prompt, choices, answer, explain, reserve: true });

export const RESERVES = {
  'cours-01': [
    q('Combien de touches compte un piano standard ?', ['88', '61', '76', '100'], '88', '52 blanches et 36 noires.'),
    q('Les sons graves se trouvent…', ['à gauche du clavier', 'à droite du clavier', 'au milieu', 'sur les touches noires'], 'à gauche du clavier', 'Plus on va vers la droite, plus le son est aigu.'),
    q('Les touches noires sont groupées par…', ['deux et trois', 'quatre', 'une', 'six'], 'deux et trois', 'Ces groupes servent de repères.'),
  ],
  'cours-02': [
    q('Do se trouve juste à gauche du groupe de…', ['deux touches noires', 'trois touches noires', 'quatre touches noires', 'une touche noire'], 'deux touches noires', 'Repère de Do : avant les deux noires.'),
    q('Fa se trouve juste à gauche du groupe de…', ['trois touches noires', 'deux touches noires', 'cinq touches noires', 'une touche noire'], 'trois touches noires', 'Repère de Fa : avant les trois noires.'),
    q('Quelle touche blanche est au milieu des deux touches noires ?', ['Ré', 'Do', 'Mi', 'Sol'], 'Ré', 'Do – (noire) – Ré – (noire) – Mi.'),
  ],
  'cours-03': [
    q('Une octave sépare…', ['deux notes de même nom, la seconde huit notes plus haut', 'deux notes voisines', 'une touche blanche d\'une noire', 'deux mesures'], 'deux notes de même nom, la seconde huit notes plus haut', 'Do – Ré – Mi – Fa – Sol – La – Si – Do : huit notes.'),
    q('En numérotation internationale, le Do central s\'appelle…', ['Do4 (C4)', 'Do3', 'Do1', 'Do5'], 'Do4 (C4)', 'Dans l\'usage français traditionnel, on l\'appelle aussi Do3.'),
  ],
  'cours-06': [
    q('Le bémol…', ['baisse la note d\'un demi-ton', 'hausse la note d\'un demi-ton', 'double la durée', 'annule une altération'], 'baisse la note d\'un demi-ton', 'Touche immédiatement à gauche.'),
    q('Mi♯ correspond à la touche…', ['Fa', 'Fa♯', 'Mi', 'Ré♯'], 'Fa', 'Pas de touche noire entre Mi et Fa : Mi♯ = Fa (enharmonie).'),
  ],
  'cours-09': [
    q('Un métronome sert à…', ['donner une pulsation régulière', 'accorder le piano', 'changer de son', 'enregistrer'], 'donner une pulsation régulière', 'Il marque le tempo choisi en bpm.'),
    q('Dans une mesure à 4 temps, le temps le plus appuyé est…', ['le premier', 'le deuxième', 'le troisième', 'le quatrième'], 'le premier', 'Le premier temps structure la mesure.'),
    q('90 bpm signifie…', ['90 pulsations par minute', '90 notes par seconde', '90 mesures', '90 secondes'], '90 pulsations par minute', 'bpm : battements par minute.'),
  ],
  'cours-12': [
    q('Pour jouer à deux mains au début, il vaut mieux…', ['travailler chaque main seule, puis ensemble lentement', 'jouer tout de suite vite à deux mains', 'ne jamais séparer les mains', 'jouer seulement la main gauche'], 'travailler chaque main seule, puis ensemble lentement', 'Mains séparées, puis ensemble au ralenti.'),
    q('Quand les deux mains jouent ensemble, il faut…', ['qu\'elles attaquent exactement en même temps', 'que la droite commence avant', 'que la gauche joue plus fort', 'regarder seulement la main droite'], 'qu\'elles attaquent exactement en même temps', 'La synchronisation se travaille lentement.'),
  ],
  'cours-15': [
    q('Le premier renversement de Do majeur (Do–Mi–Sol) est…', ['Mi – Sol – Do', 'Sol – Do – Mi', 'Do – Mi – Sol', 'Mi – Do – Sol'], 'Mi – Sol – Do', 'La tierce passe à la basse.'),
    q('Le second renversement de Do majeur est…', ['Sol – Do – Mi', 'Mi – Sol – Do', 'Do – Mi – Sol', 'Sol – Mi – Do'], 'Sol – Do – Mi', 'La quinte passe à la basse.'),
    q('À quoi servent les renversements ?', ['À enchaîner les accords avec peu de mouvement', 'À changer de tonalité', 'À jouer plus fort', 'À rien'], 'À enchaîner les accords avec peu de mouvement', 'La main reste presque en place.'),
  ],
  'cours-16': [
    q('Un arpège, c\'est…', ['les notes d\'un accord jouées l\'une après l\'autre', 'une gamme chromatique', 'un accord plaqué', 'un trille'], 'les notes d\'un accord jouées l\'une après l\'autre', 'Arpège de Do : Do – Mi – Sol – Do.'),
    q('Combien de notes différentes dans une gamme majeure ?', ['7', '8', '5', '12'], '7', 'La 8e est la tonique à l\'octave.'),
  ],
  'cours-17': [
    q('En lecture à vue, la priorité est…', ['de garder le tempo, même avec des erreurs', 'de s\'arrêter à chaque erreur', 'de jouer très vite', 'de regarder ses mains'], 'de garder le tempo, même avec des erreurs', 'La continuité compte plus que la perfection.'),
    q('Avant de déchiffrer, on regarde d\'abord…', ['l\'armure, la mesure et le tempo', 'la dernière note', 'le titre seulement', 'rien'], 'l\'armure, la mesure et le tempo', 'Ces trois repères évitent la plupart des erreurs.'),
  ],
  'cours-18': [
    q('Pour apprendre un nouveau morceau, il est conseillé de…', ['découper en passages et les travailler lentement', 'le jouer en entier très vite', 'commencer par la fin seulement', 'ne jamais ralentir'], 'découper en passages et les travailler lentement', 'Puis on rassemble les passages.'),
    q('Un passage difficile se travaille…', ['en boucle, au ralenti, puis en accélérant', 'uniquement à pleine vitesse', 'en le sautant', 'une seule fois'], 'en boucle, au ralenti, puis en accélérant', 'C\'est le principe de la boucle intelligente.'),
  ],
  'cours-20': [
    q('Jouer « piano » signifie…', ['jouer doucement', 'jouer sur un piano', 'jouer vite', 'jouer fort'], 'jouer doucement', 'Piano (p) : doux ; forte (f) : fort.'),
    q('Être autonome dans l\'apprentissage, c\'est notamment…', ['savoir repérer et travailler ses passages difficiles', 'ne jamais réécouter', 'jouer toujours le même morceau', 'éviter le métronome'], 'savoir repérer et travailler ses passages difficiles', 'Les statistiques et la boucle intelligente y aident.'),
    q('Pour faire chanter une mélodie, on…', ['la joue un peu plus fort que l\'accompagnement', 'joue l\'accompagnement plus fort', 'joue toutes les notes staccato', 'supprime les nuances'], 'la joue un peu plus fort que l\'accompagnement', 'Équilibre entre les mains.'),
  ],
  'solf-04': [
    q('Une altération écrite dans une mesure vaut…', ['jusqu\'à la fin de la mesure', 'pour tout le morceau', 'pour une seule note', 'jusqu\'à la fin de la ligne'], 'jusqu\'à la fin de la mesure', 'Sauf si elle est à l\'armure.'),
    q('Le bécarre…', ['annule une altération', 'hausse d\'un demi-ton', 'baisse d\'un demi-ton', 'double la durée'], 'annule une altération', 'Retour à la note naturelle.'),
  ],
  'solf-06': [
    q('La demi-pause vaut…', ['2 temps', '4 temps', '1 temps', '½ temps'], '2 temps', 'Comme une blanche.'),
    q('Le demi-soupir vaut…', ['½ temps', '1 temps', '2 temps', '¼ de temps'], '½ temps', 'Comme une croche.'),
    q('La pause (silence) se dessine…', ['suspendue sous la 4e ligne', 'posée sur la 3e ligne', 'comme un 7', 'comme un Z'], 'suspendue sous la 4e ligne', 'La demi-pause est posée sur la 3e ligne.'),
    q('Pendant un silence, on…', ['compte les temps sans jouer', 'arrête de compter', 'accélère', 'joue doucement'], 'compte les temps sans jouer', 'La pulsation continue.'),
  ],
  'solf-11': [
    q('Sur la grande portée, la main gauche lit le plus souvent…', ['la portée du bas, en clé de fa', 'la portée du haut, en clé de sol', 'les deux portées', 'aucune portée'], 'la portée du bas, en clé de fa', 'La main droite lit la portée du haut.'),
    q('Deux notes écrites l\'une au-dessus de l\'autre se jouent…', ['ensemble', 'l\'une après l\'autre', 'à des tempos différents', 'une octave plus haut'], 'ensemble', 'Lecture verticale : simultanéité.'),
  ],
  // 2.0 — parcours des clés
  'cle-01': [
    q('Combien de lignes compte une portée ?', ['5', '4', '6', '7'], '5', '5 lignes et 4 interlignes.'),
    q('La 1re ligne de la portée est…', ['celle du bas', 'celle du haut', 'celle du milieu'], 'celle du bas', 'On compte toujours de bas en haut.'),
    q('Une note écrite plus haut sur la portée est…', ['plus aiguë', 'plus grave', 'plus forte', 'plus longue'], 'plus aiguë', 'La hauteur sur la portée indique la hauteur du son, pas sa force ni sa durée.'),
  ],
  'cle-04': [
    q('Une note au-dessus du Do central s\'écrit le plus souvent…', ['en clé de sol', 'en clé de fa'], 'en clé de sol', 'Au-dessus du Do central : clé de sol (main droite) ; au-dessous : clé de fa (main gauche).'),
    q('Le Do central écrit en clé de sol et le Do central écrit en clé de fa sont…', ['la même touche', 'deux touches à une octave d\'écart', 'deux touches voisines'], 'la même touche', 'Même son, deux places : sous la portée de clé de sol, au-dessus de celle de clé de fa.'),
  ],
  'cle-07': [
    q('Sur la grande portée, la portée du bas (clé de fa) est lue par…', ['la main gauche', 'la main droite'], 'la main gauche', 'En bas : clé de fa, main gauche ; en haut : clé de sol, main droite.'),
    q('Sur la grande portée, on lit les notes…', ['de gauche à droite, en passant d\'une portée à l\'autre', 'une portée entière, puis l\'autre', 'de droite à gauche'], 'de gauche à droite, en passant d\'une portée à l\'autre', 'L\'ordre des notes se lit de gauche à droite, quelle que soit la portée.'),
  ],
  'acc-01': [
    q('Un accord majeur contient…', ['la fondamentale, la tierce majeure et la quinte', 'deux notes', 'toutes les notes de la gamme', 'la fondamentale et l\'octave'], 'la fondamentale, la tierce majeure et la quinte', 'Do majeur : Do – Mi – Sol.'),
    q('Quels doigts de la main droite pour Do – Mi – Sol ?', ['1 – 3 – 5', '1 – 2 – 3', '2 – 3 – 4', '1 – 4 – 5'], '1 – 3 – 5', 'Doigté usuel d\'un accord plaqué à l\'état fondamental.'),
  ],
  'acc-02': [q('Pour passer de Do majeur à Fa majeur avec peu de mouvement, on peut jouer Fa majeur…', ['en second renversement (Do – Fa – La)', 'à l\'état fondamental une quinte plus haut', 'une octave plus bas', 'sans la tierce'], 'en second renversement (Do – Fa – La)', 'Le Do reste commun aux deux accords.')],
  'acc-03': [q('L\'enchaînement I – IV – V – I en Do majeur correspond à…', ['Do – Fa – Sol – Do', 'Do – Ré – Mi – Do', 'Do – Sol – Fa – Do', 'Do – La – Ré – Sol'], 'Do – Fa – Sol – Do', 'Degrés I, IV et V de la gamme de Do.')],
  'acc-04': [q('Quand la main droite joue la mélodie et la gauche les accords, la mélodie doit…', ['ressortir un peu plus', 'être plus douce que les accords', 'être jouée staccato', 'attendre les accords'], 'ressortir un peu plus', 'Équilibre mélodie / accompagnement.')],
  'acc-07': [q('Les renversements permettent de…', ['garder les notes communes et bouger le moins possible', 'changer de tonalité', 'jouer plus fort', 'éviter la main gauche'], 'garder les notes communes et bouger le moins possible', 'C\'est le principe de la conduite des voix.')],
  'acc-08': [
    q('Un accord de septième de dominante sur Sol contient…', ['Sol – Si – Ré – Fa', 'Sol – Si – Ré – Fa♯', 'Sol – Si♭ – Ré – Fa', 'Sol – Do – Ré – Fa'], 'Sol – Si – Ré – Fa', 'Accord majeur + septième mineure.'),
    q('Combien de notes dans un accord de septième ?', ['4', '3', '5', '7'], '4', 'Fondamentale, tierce, quinte, septième.'),
  ],
  'acc-10': [q('Dans une mélodie accompagnée, la main gauche joue en général…', ['les accords ou la basse', 'la mélodie', 'rien', 'les mêmes notes que la droite'], 'les accords ou la basse', 'La main droite chante la mélodie.')],
  'or-11': [q('Dans une dictée, après le contour, on cherche…', ['les distances (pas ou sauts)', 'le titre', 'l\'instrument', 'le compositeur'], 'les distances (pas ou sauts)', 'Puis on traduit en notes.')],
  'ry-01': [
    q('À 120 bpm, combien de battements par seconde ?', ['2', '1', '120', '½'], '2', '120 par minute = 2 par seconde.'),
    q('Taper « avec » le métronome, c\'est…', ['taper exactement sur le clic', 'taper juste après', 'taper juste avant', 'taper deux fois par clic'], 'taper exactement sur le clic', 'Ni en avance ni en retard.'),
    q('La pulsation d\'une marche est…', ['régulière', 'irrégulière', 'absente', 'de plus en plus rapide'], 'régulière', 'La pulsation reste égale.'),
  ],
  'ry-02': [
    q('Combien de blanches dans une ronde ?', ['2', '4', '1', '3'], '2', '4 temps = 2 × 2 temps.'),
    q('Une note longue (blanche, ronde) se joue…', ['une fois, puis on la tient', 'à chaque temps', 'deux fois', 'staccato'], 'une fois, puis on la tient', 'On compte les temps pendant qu\'elle sonne.'),
  ],
  'ry-03': [
    q('Combien de croches dans une ronde ?', ['8', '4', '2', '16'], '8', '4 temps × 2 croches.'),
    q('Une croche isolée dure…', ['½ temps', '1 temps', '¼ de temps', '2 temps'], '½ temps', 'Deux croches = une noire.'),
  ],
  'ry-04': [
    q('Combien de doubles croches dans une blanche ?', ['8', '4', '16', '2'], '8', '2 temps × 4.'),
    q('Pour travailler les doubles croches, on commence…', ['lentement, régulièrement', 'le plus vite possible', 'sans métronome', 'à deux mains tout de suite'], 'lentement, régulièrement', 'La régularité d\'abord.'),
  ],
  'ry-05': [
    q('Un soupir et une noire ont…', ['la même durée', 'des durées différentes', 'la même hauteur', 'le même son'], 'la même durée', 'Le soupir est le silence d\'une noire.'),
    q('Une demi-pause dure…', ['2 temps', '1 temps', '4 temps', '½ temps'], '2 temps', 'Silence d\'une blanche.'),
  ],
  'ry-07': [q('Deux blanches liées (même hauteur) se jouent…', ['comme une seule note de 4 temps', 'comme deux notes de 2 temps', 'comme une noire', 'staccato'], 'comme une seule note de 4 temps', 'Une frappe, durée additionnée.')],
  'ry-08': [q('Le signe C au début d\'une portée équivaut à…', ['4/4', '2/4', '3/4', '6/8'], '4/4', '« C » pour la mesure commune à 4 temps.')],
  'ry-09': [
    q('La mesure 6/8 se bat…', ['à deux temps', 'à six temps', 'à trois temps', 'à quatre temps'], 'à deux temps', 'Deux noires pointées par mesure.'),
    q('En 6/8, un temps (noire pointée) se partage en…', ['trois croches', 'deux croches', 'quatre croches', 'six croches'], 'trois croches', 'Mesure composée : division ternaire.'),
    q('6/8 et 3/4 contiennent…', ['la même durée totale, groupée différemment', 'des durées différentes', 'le même nombre de temps battus', 'aucune croche'], 'la même durée totale, groupée différemment', '6 croches = 3 noires ; 2 temps en 6/8, 3 en 3/4.'),
  ],
  'ry-10': [
    q('Le rythme croche – noire – croche est…', ['une syncope', 'un contretemps', 'un triolet', 'une liaison'], 'une syncope', 'La noire est attaquée entre deux temps et dure par-dessus le temps.'),
    q('On trouve souvent syncopes et contretemps dans…', ['le jazz, la pop, les musiques latines', 'aucune musique', 'seulement la musique baroque', 'seulement les berceuses'], 'le jazz, la pop, les musiques latines', 'Ils donnent l\'élan rythmique.'),
  ],
  'ry-11': [
    q('« rall. » signifie…', ['en ralentissant', 'en accélérant', 'plus fort', 'plus doux'], 'en ralentissant', 'Rallentando = ritardando.'),
    q('« rubato » désigne…', ['une liberté expressive du tempo', 'un tempo très strict', 'un accord', 'une nuance'], 'une liberté expressive du tempo', 'On reprend et on donne le temps, sans perdre la pulsation d\'ensemble.'),
  ],
  'sy-08': [
    q('Un trille s\'indique par…', ['tr', 'ff', 'Ped.', '8va'], 'tr', 'Souvent suivi d\'une ligne ondulée.'),
    q('L\'exécution exacte d\'un ornement dépend…', ['du style et de l\'époque', 'du tempo uniquement', 'de la main', 'de rien'], 'du style et de l\'époque', 'Baroque, classique, romantique : usages différents.'),
  ],
  'ga-08': [
    q('La pentatonique mineure de La contient…', ['La Do Ré Mi Sol', 'La Si Do Ré Mi', 'La Do Mi Sol Si', 'La Ré Mi Fa Sol'], 'La Do Ré Mi Sol', 'Mêmes notes que la pentatonique de Do majeur.'),
    q('La gamme chromatique avance par…', ['demi-tons', 'tons', 'tierces', 'octaves'], 'demi-tons', 'Toutes les touches, blanches et noires.'),
  ],
  'ba-03': [
    q('En cas de fourmillements dans les mains en jouant, on…', ['s\'arrête et on relâche', 'continue plus fort', 'accélère', 'ignore'], 's\'arrête et on relâche', 'Et on demande conseil si cela persiste.'),
    q('Une séance de 2 heures sans pause est…', ['moins efficace que plusieurs séances courtes', 'idéale pour débuter', 'obligatoire', 'sans risque'], 'moins efficace que plusieurs séances courtes', 'Régularité et pauses.'),
  ],
  'im-01': [q('Improviser, c\'est…', ['inventer de la musique en jouant', 'lire une partition', 'accorder le piano', 'jouer une gamme imposée'], 'inventer de la musique en jouant', 'On peut s\'aider d\'un cadre : une gamme, un rythme.')],
  'im-02': [q('Une phrase « question » se termine souvent…', ['sur une note autre que la tonique', 'sur la tonique', 'par un accord parfait', 'par un silence de 4 mesures'], 'sur une note autre que la tonique', 'Elle laisse un effet de suspension.')],
  'im-03': [q('Sur la basse Do, les notes les plus « posées » sont…', ['Do Mi Sol', 'Ré Fa La', 'Si Ré Fa', 'Fa La Do'], 'Do Mi Sol', 'Les notes de l\'accord de Do (I).')],
  'im-04': [q('Répéter un motif en changeant seulement son rythme, c\'est…', ['une variation rythmique', 'une transposition', 'une inversion', 'une modulation'], 'une variation rythmique', 'Les notes restent, le rythme change.')],
  'im-05': [
    q('Les mesures 1 à 4 d\'un blues sont sur…', ['I (Do)', 'IV (Fa)', 'V (Sol)', 'VI (La)'], 'I (Do)', 'Grille : I I I I · IV IV I I · V IV I I.'),
    q('La « blue note » de la gamme blues de Do est…', ['Fa♯', 'Si', 'Ré', 'La'], 'Fa♯', 'Entre Fa et Sol.'),
  ],
  'im-06': [q('Dans la forme A – B – A, la dernière partie est…', ['le retour de A', 'une nouvelle idée C', 'le développement de B', 'un silence'], 'le retour de A', 'Le retour de l\'idée initiale referme la pièce.')],
};
