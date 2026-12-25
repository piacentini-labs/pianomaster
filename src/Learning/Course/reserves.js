// PianoMaster — Questions de réserve (vérification après correction)
// Après une erreur à une question fixe, la réponse a été montrée : on ne la repose pas. On pose à la place une
// question de vérification sur la même notion, tirée de cette réserve (correction.js). Ces questions ne figurent pas
// dans le déroulé normal des leçons. Noms de notes en solfège, avec la lettre internationale si utile.

import { tx, txc } from '../../Core/I18n/i18n.js';

const q = (prompt, choices, answer, explain) => ({ type: 'choice', prompt, choices, answer, explain, reserve: true });

export const RESERVES = {
  'cours-01': [
    q(tx('Combien de touches compte un piano standard ?'), ['88', '61', '76', '100'], '88', tx('52 blanches et 36 noires.')),
    q(tx('Les sons graves se trouvent…'), [tx('à gauche du clavier'), tx('à droite du clavier'), tx('au milieu'), tx('sur les touches noires')], tx('à gauche du clavier'), tx('Plus on va vers la droite, plus le son est aigu.')),
    q(tx('Les touches noires sont groupées par…'), [tx('deux et trois'), tx('quatre'), tx('une'), tx('six')], tx('deux et trois'), tx('Ces groupes servent de repères.')),
  ],
  'cours-02': [
    q(tx('Do se trouve juste à gauche du groupe de…'), [tx('deux touches noires'), tx('trois touches noires'), tx('quatre touches noires'), tx('une touche noire')], tx('deux touches noires'), tx('Repère de Do : avant les deux noires.')),
    q(tx('Fa se trouve juste à gauche du groupe de…'), [tx('trois touches noires'), tx('deux touches noires'), tx('cinq touches noires'), tx('une touche noire')], tx('trois touches noires'), tx('Repère de Fa : avant les trois noires.')),
    q(tx('Quelle touche blanche est au milieu des deux touches noires ?'), [tx('Ré'), tx('Do'), tx('Mi'), tx('Sol')], tx('Ré'), tx('Do – (noire) – Ré – (noire) – Mi.')),
  ],
  'cours-03': [
    q(tx('Une octave sépare…'), [tx('deux notes de même nom, la seconde huit notes plus haut'), tx('deux notes voisines'), tx('une touche blanche d\'une noire'), tx('deux mesures')], tx('deux notes de même nom, la seconde huit notes plus haut'), tx('Do – Ré – Mi – Fa – Sol – La – Si – Do : huit notes.')),
    q(tx('En numérotation internationale, le Do central s\'appelle…'), [tx('Do4 (C4)'), tx('Do3'), tx('Do1'), tx('Do5')], tx('Do4 (C4)'), tx('Dans l\'usage français traditionnel, on l\'appelle aussi Do3.')),
  ],
  'cours-06': [
    q(tx('Le bémol…'), [tx('baisse la note d\'un demi-ton'), tx('hausse la note d\'un demi-ton'), tx('double la durée'), tx('annule une altération')], tx('baisse la note d\'un demi-ton'), tx('Touche immédiatement à gauche.')),
    q(tx('Mi♯ correspond à la touche…'), [tx('Fa'), tx('Fa♯'), tx('Mi'), tx('Ré♯')], tx('Fa'), tx('Pas de touche noire entre Mi et Fa : Mi♯ = Fa (enharmonie).')),
  ],
  'cours-09': [
    q(tx('Un métronome sert à…'), [tx('donner une pulsation régulière'), tx('accorder le piano'), tx('changer de son'), tx('enregistrer')], tx('donner une pulsation régulière'), tx('Il marque le tempo choisi en bpm.')),
    q(tx('Dans une mesure à 4 temps, le temps le plus appuyé est…'), [tx('le premier'), tx('le deuxième'), tx('le troisième'), tx('le quatrième')], tx('le premier'), tx('Le premier temps structure la mesure.')),
    q(tx('90 bpm signifie…'), [tx('90 pulsations par minute'), tx('90 notes par seconde'), tx('90 mesures'), tx('90 secondes')], tx('90 pulsations par minute'), tx('bpm : battements par minute.')),
  ],
  'cours-12': [
    q(tx('Pour jouer à deux mains au début, il vaut mieux…'), [tx('travailler chaque main seule, puis ensemble lentement'), tx('jouer tout de suite vite à deux mains'), tx('ne jamais séparer les mains'), tx('jouer seulement la main gauche')], tx('travailler chaque main seule, puis ensemble lentement'), tx('Mains séparées, puis ensemble au ralenti.')),
    q(tx('Quand les deux mains jouent ensemble, il faut…'), [tx('qu\'elles attaquent exactement en même temps'), tx('que la droite commence avant'), tx('que la gauche joue plus fort'), tx('regarder seulement la main droite')], tx('qu\'elles attaquent exactement en même temps'), tx('La synchronisation se travaille lentement.')),
  ],
  'cours-15': [
    q(tx('Le premier renversement de Do majeur (Do–Mi–Sol) est…'), [tx('Mi – Sol – Do'), tx('Sol – Do – Mi'), tx('Do – Mi – Sol'), tx('Mi – Do – Sol')], tx('Mi – Sol – Do'), tx('La tierce passe à la basse.')),
    q(tx('Le second renversement de Do majeur est…'), [tx('Sol – Do – Mi'), tx('Mi – Sol – Do'), tx('Do – Mi – Sol'), tx('Sol – Mi – Do')], tx('Sol – Do – Mi'), tx('La quinte passe à la basse.')),
    q(tx('À quoi servent les renversements ?'), [tx('À enchaîner les accords avec peu de mouvement'), tx('À changer de tonalité'), tx('À jouer plus fort'), tx('À rien')], tx('À enchaîner les accords avec peu de mouvement'), tx('La main reste presque en place.')),
  ],
  'cours-16': [
    q(tx('Un arpège, c\'est…'), [tx('les notes d\'un accord jouées l\'une après l\'autre'), tx('une gamme chromatique'), tx('un accord plaqué'), tx('un trille')], tx('les notes d\'un accord jouées l\'une après l\'autre'), tx('Arpège de Do : Do – Mi – Sol – Do.')),
    q(tx('Combien de notes différentes dans une gamme majeure ?'), ['7', '8', '5', '12'], '7', tx('La 8e est la tonique à l\'octave.')),
  ],
  'cours-17': [
    q(tx('En lecture à vue, la priorité est…'), [tx('de garder le tempo, même avec des erreurs'), tx('de s\'arrêter à chaque erreur'), tx('de jouer très vite'), tx('de regarder ses mains')], tx('de garder le tempo, même avec des erreurs'), tx('La continuité compte plus que la perfection.')),
    q(tx('Avant de déchiffrer, on regarde d\'abord…'), [tx('l\'armure, la mesure et le tempo'), tx('la dernière note'), tx('le titre seulement'), tx('rien')], tx('l\'armure, la mesure et le tempo'), tx('Ces trois repères évitent la plupart des erreurs.')),
  ],
  'cours-18': [
    q(tx('Pour apprendre un nouveau morceau, il est conseillé de…'), [tx('découper en passages et les travailler lentement'), tx('le jouer en entier très vite'), tx('commencer par la fin seulement'), tx('ne jamais ralentir')], tx('découper en passages et les travailler lentement'), tx('Puis on rassemble les passages.')),
    q(tx('Un passage difficile se travaille…'), [tx('en boucle, au ralenti, puis en accélérant'), tx('uniquement à pleine vitesse'), tx('en le sautant'), tx('une seule fois')], tx('en boucle, au ralenti, puis en accélérant'), tx('C\'est le principe de la boucle intelligente.')),
  ],
  'cours-20': [
    q(tx('Jouer « piano » signifie…'), [tx('jouer doucement'), tx('jouer sur un piano'), tx('jouer vite'), tx('jouer fort')], tx('jouer doucement'), tx('Piano (p) : doux ; forte (f) : fort.')),
    q(tx('Être autonome dans l\'apprentissage, c\'est notamment…'), [tx('savoir repérer et travailler ses passages difficiles'), tx('ne jamais réécouter'), tx('jouer toujours le même morceau'), tx('éviter le métronome')], tx('savoir repérer et travailler ses passages difficiles'), tx('Les statistiques et la boucle intelligente y aident.')),
    q(tx('Pour faire chanter une mélodie, on…'), [tx('la joue un peu plus fort que l\'accompagnement'), tx('joue l\'accompagnement plus fort'), tx('joue toutes les notes staccato'), tx('supprime les nuances')], tx('la joue un peu plus fort que l\'accompagnement'), tx('Équilibre entre les mains.')),
  ],
  'solf-04': [
    q(tx('Une altération écrite dans une mesure vaut…'), [tx('jusqu\'à la fin de la mesure'), tx('pour tout le morceau'), tx('pour une seule note'), tx('jusqu\'à la fin de la ligne')], tx('jusqu\'à la fin de la mesure'), tx('Sauf si elle est à l\'armure.')),
    q(tx('Le bécarre…'), [tx('annule une altération'), tx('hausse d\'un demi-ton'), tx('baisse d\'un demi-ton'), tx('double la durée')], tx('annule une altération'), tx('Retour à la note naturelle.')),
  ],
  'solf-06': [
    q(tx('La demi-pause vaut…'), [tx('2 temps'), tx('4 temps'), tx('1 temps'), tx('½ temps')], tx('2 temps'), tx('Comme une blanche.')),
    q(tx('Le demi-soupir vaut…'), [tx('½ temps'), tx('1 temps'), tx('2 temps'), tx('¼ de temps')], tx('½ temps'), tx('Comme une croche.')),
    q(tx('La pause (silence) se dessine…'), [tx('suspendue sous la 4e ligne'), tx('posée sur la 3e ligne'), tx('comme un 7'), tx('comme un Z')], tx('suspendue sous la 4e ligne'), tx('La demi-pause est posée sur la 3e ligne.')),
    q(tx('Pendant un silence, on…'), [tx('compte les temps sans jouer'), tx('arrête de compter'), tx('accélère'), tx('joue doucement')], tx('compte les temps sans jouer'), tx('La pulsation continue.')),
  ],
  'solf-11': [
    q(tx('Sur la grande portée, la main gauche lit le plus souvent…'), [tx('la portée du bas, en clé de fa'), tx('la portée du haut, en clé de sol'), tx('les deux portées'), tx('aucune portée')], tx('la portée du bas, en clé de fa'), tx('La main droite lit la portée du haut.')),
    q(tx('Deux notes écrites l\'une au-dessus de l\'autre se jouent…'), [tx('ensemble'), tx('l\'une après l\'autre'), tx('à des tempos différents'), tx('une octave plus haut')], tx('ensemble'), tx('Lecture verticale : simultanéité.')),
  ],
  // 2.0 — parcours des clés
  'cle-01': [
    q(tx('Combien de lignes compte une portée ?'), ['5', '4', '6', '7'], '5', tx('5 lignes et 4 interlignes.')),
    q(tx('La 1re ligne de la portée est…'), [tx('celle du bas'), tx('celle du haut'), tx('celle du milieu')], tx('celle du bas'), tx('On compte toujours de bas en haut.')),
    q(tx('Une note écrite plus haut sur la portée est…'), [tx('plus aiguë'), tx('plus grave'), tx('plus forte'), tx('plus longue')], tx('plus aiguë'), tx('La hauteur sur la portée indique la hauteur du son, pas sa force ni sa durée.')),
  ],
  'cle-04': [
    q(tx('Une note au-dessus du Do central s\'écrit le plus souvent…'), [tx('en clé de sol'), tx('en clé de fa')], tx('en clé de sol'), tx('Au-dessus du Do central : clé de sol (main droite) ; au-dessous : clé de fa (main gauche).')),
    q(tx('Le Do central écrit en clé de sol et le Do central écrit en clé de fa sont…'), [tx('la même touche'), tx('deux touches à une octave d\'écart'), tx('deux touches voisines')], tx('la même touche'), tx('Même son, deux places : sous la portée de clé de sol, au-dessus de celle de clé de fa.')),
  ],
  'cle-07': [
    q(tx('Sur la grande portée, la portée du bas (clé de fa) est lue par…'), [tx('la main gauche'), tx('la main droite')], tx('la main gauche'), tx('En bas : clé de fa, main gauche ; en haut : clé de sol, main droite.')),
    q(tx('Sur la grande portée, on lit les notes…'), [tx('de gauche à droite, en passant d\'une portée à l\'autre'), tx('une portée entière, puis l\'autre'), tx('de droite à gauche')], tx('de gauche à droite, en passant d\'une portée à l\'autre'), tx('L\'ordre des notes se lit de gauche à droite, quelle que soit la portée.')),
  ],
  'acc-01': [
    q(tx('Un accord majeur contient…'), [tx('la fondamentale, la tierce majeure et la quinte'), tx('deux notes'), tx('toutes les notes de la gamme'), tx('la fondamentale et l\'octave')], tx('la fondamentale, la tierce majeure et la quinte'), tx('Do majeur : Do – Mi – Sol.')),
    q(tx('Quels doigts de la main droite pour Do – Mi – Sol ?'), ['1 – 3 – 5', '1 – 2 – 3', '2 – 3 – 4', '1 – 4 – 5'], '1 – 3 – 5', tx('Doigté usuel d\'un accord plaqué à l\'état fondamental.')),
  ],
  'acc-02': [q(tx('Pour passer de Do majeur à Fa majeur avec peu de mouvement, on peut jouer Fa majeur…'), [tx('en second renversement (Do – Fa – La)'), tx('à l\'état fondamental une quinte plus haut'), tx('une octave plus bas'), tx('sans la tierce')], tx('en second renversement (Do – Fa – La)'), tx('Le Do reste commun aux deux accords.'))],
  'acc-03': [q(tx('L\'enchaînement I – IV – V – I en Do majeur correspond à…'), [tx('Do – Fa – Sol – Do'), tx('Do – Ré – Mi – Do'), tx('Do – Sol – Fa – Do'), tx('Do – La – Ré – Sol')], tx('Do – Fa – Sol – Do'), tx('Degrés I, IV et V de la gamme de Do.'))],
  'acc-04': [q(tx('Quand la main droite joue la mélodie et la gauche les accords, la mélodie doit…'), [tx('ressortir un peu plus'), tx('être plus douce que les accords'), tx('être jouée staccato'), tx('attendre les accords')], tx('ressortir un peu plus'), tx('Équilibre mélodie / accompagnement.'))],
  'acc-07': [q(tx('Les renversements permettent de…'), [tx('garder les notes communes et bouger le moins possible'), tx('changer de tonalité'), tx('jouer plus fort'), tx('éviter la main gauche')], tx('garder les notes communes et bouger le moins possible'), tx('C\'est le principe de la conduite des voix.'))],
  'acc-08': [
    q(tx('Un accord de septième de dominante sur Sol contient…'), [tx('Sol – Si – Ré – Fa'), tx('Sol – Si – Ré – Fa♯'), tx('Sol – Si♭ – Ré – Fa'), tx('Sol – Do – Ré – Fa')], tx('Sol – Si – Ré – Fa'), tx('Accord majeur + septième mineure.')),
    q(tx('Combien de notes dans un accord de septième ?'), ['4', '3', '5', '7'], '4', tx('Fondamentale, tierce, quinte, septième.')),
  ],
  'acc-10': [q(tx('Dans une mélodie accompagnée, la main gauche joue en général…'), [tx('les accords ou la basse'), tx('la mélodie'), tx('rien'), tx('les mêmes notes que la droite')], tx('les accords ou la basse'), tx('La main droite chante la mélodie.'))],
  'or-11': [q(tx('Dans une dictée, après le contour, on cherche…'), [tx('les distances (pas ou sauts)'), tx('le titre'), tx('l\'instrument'), tx('le compositeur')], tx('les distances (pas ou sauts)'), tx('Puis on traduit en notes.'))],
  'ry-01': [
    q(tx('À 120 bpm, combien de battements par seconde ?'), ['2', '1', '120', '½'], '2', tx('120 par minute = 2 par seconde.')),
    q(tx('Taper « avec » le métronome, c\'est…'), [tx('taper exactement sur le clic'), tx('taper juste après'), tx('taper juste avant'), tx('taper deux fois par clic')], tx('taper exactement sur le clic'), tx('Ni en avance ni en retard.')),
    q(tx('La pulsation d\'une marche est…'), [tx('régulière'), tx('irrégulière'), tx('absente'), tx('de plus en plus rapide')], tx('régulière'), tx('La pulsation reste égale.')),
  ],
  'ry-02': [
    q(tx('Combien de blanches dans une ronde ?'), ['2', '4', '1', '3'], '2', tx('4 temps = 2 × 2 temps.')),
    q(tx('Une note longue (blanche, ronde) se joue…'), [tx('une fois, puis on la tient'), tx('à chaque temps'), tx('deux fois'), tx('staccato')], tx('une fois, puis on la tient'), tx('On compte les temps pendant qu\'elle sonne.')),
  ],
  'ry-03': [
    q(tx('Combien de croches dans une ronde ?'), ['8', '4', '2', '16'], '8', tx('4 temps × 2 croches.')),
    q(tx('Une croche isolée dure…'), [tx('½ temps'), tx('1 temps'), tx('¼ de temps'), tx('2 temps')], tx('½ temps'), tx('Deux croches = une noire.')),
  ],
  'ry-04': [
    q(tx('Combien de doubles croches dans une blanche ?'), ['8', '4', '16', '2'], '8', tx('2 temps × 4.')),
    q(tx('Pour travailler les doubles croches, on commence…'), [tx('lentement, régulièrement'), tx('le plus vite possible'), tx('sans métronome'), tx('à deux mains tout de suite')], tx('lentement, régulièrement'), tx('La régularité d\'abord.')),
  ],
  'ry-05': [
    q(tx('Un soupir et une noire ont…'), [tx('la même durée'), tx('des durées différentes'), tx('la même hauteur'), tx('le même son')], tx('la même durée'), tx('Le soupir est le silence d\'une noire.')),
    q(tx('Une demi-pause dure…'), [tx('2 temps'), tx('1 temps'), tx('4 temps'), tx('½ temps')], tx('2 temps'), tx('Silence d\'une blanche.')),
  ],
  'ry-07': [q(tx('Deux blanches liées (même hauteur) se jouent…'), [tx('comme une seule note de 4 temps'), tx('comme deux notes de 2 temps'), tx('comme une noire'), tx('staccato')], tx('comme une seule note de 4 temps'), tx('Une frappe, durée additionnée.'))],
  'ry-08': [q(tx('Le signe C au début d\'une portée équivaut à…'), ['4/4', '2/4', '3/4', '6/8'], '4/4', tx('« C » pour la mesure commune à 4 temps.'))],
  'ry-09': [
    q(tx('La mesure 6/8 se bat…'), [tx('à deux temps'), tx('à six temps'), tx('à trois temps'), tx('à quatre temps')], tx('à deux temps'), tx('Deux noires pointées par mesure.')),
    q(tx('En 6/8, un temps (noire pointée) se partage en…'), [tx('trois croches'), tx('deux croches'), tx('quatre croches'), tx('six croches')], tx('trois croches'), tx('Mesure composée : division ternaire.')),
    q(tx('6/8 et 3/4 contiennent…'), [tx('la même durée totale, groupée différemment'), tx('des durées différentes'), tx('le même nombre de temps battus'), tx('aucune croche')], tx('la même durée totale, groupée différemment'), tx('6 croches = 3 noires ; 2 temps en 6/8, 3 en 3/4.')),
  ],
  'ry-10': [
    q(tx('Le rythme croche – noire – croche est…'), [tx('une syncope'), tx('un contretemps'), tx('un triolet'), tx('une liaison')], tx('une syncope'), tx('La noire est attaquée entre deux temps et dure par-dessus le temps.')),
    q(tx('On trouve souvent syncopes et contretemps dans…'), [tx('le jazz, la pop, les musiques latines'), tx('aucune musique'), tx('seulement la musique baroque'), tx('seulement les berceuses')], tx('le jazz, la pop, les musiques latines'), tx('Ils donnent l\'élan rythmique.')),
  ],
  'ry-11': [
    q(tx('« rall. » signifie…'), [tx('en ralentissant'), tx('en accélérant'), tx('plus fort'), tx('plus doux')], tx('en ralentissant'), tx('Rallentando = ritardando.')),
    q(tx('« rubato » désigne…'), [tx('une liberté expressive du tempo'), tx('un tempo très strict'), tx('un accord'), tx('une nuance')], tx('une liberté expressive du tempo'), tx('On reprend et on donne le temps, sans perdre la pulsation d\'ensemble.')),
  ],
  'sy-08': [
    q(tx('Un trille s\'indique par…'), [tx('tr'), tx('ff'), tx('Ped.'), '8va'], tx('tr'), tx('Souvent suivi d\'une ligne ondulée.')),
    q(tx('L\'exécution exacte d\'un ornement dépend…'), [tx('du style et de l\'époque'), tx('du tempo uniquement'), tx('de la main'), tx('de rien')], tx('du style et de l\'époque'), tx('Baroque, classique, romantique : usages différents.')),
  ],
  'ga-08': [
    q(tx('La pentatonique mineure de La contient…'), [tx('La Do Ré Mi Sol'), tx('La Si Do Ré Mi'), tx('La Do Mi Sol Si'), tx('La Ré Mi Fa Sol')], tx('La Do Ré Mi Sol'), tx('Mêmes notes que la pentatonique de Do majeur.')),
    q(tx('La gamme chromatique avance par…'), [tx('demi-tons'), tx('tons'), tx('tierces'), tx('octaves')], tx('demi-tons'), tx('Toutes les touches, blanches et noires.')),
  ],
  'ba-03': [
    q(tx('En cas de fourmillements dans les mains en jouant, on…'), [tx('s\'arrête et on relâche'), tx('continue plus fort'), tx('accélère'), tx('ignore')], tx('s\'arrête et on relâche'), tx('Et on demande conseil si cela persiste.')),
    q(tx('Une séance de 2 heures sans pause est…'), [tx('moins efficace que plusieurs séances courtes'), tx('idéale pour débuter'), tx('obligatoire'), tx('sans risque')], tx('moins efficace que plusieurs séances courtes'), tx('Régularité et pauses.')),
  ],
  'im-01': [q(tx('Improviser, c\'est…'), [tx('inventer de la musique en jouant'), tx('lire une partition'), txc('c\'est', 'accorder le piano'), tx('jouer une gamme imposée')], tx('inventer de la musique en jouant'), tx('On peut s\'aider d\'un cadre : une gamme, un rythme.'))],
  'im-02': [q(tx('Une phrase « question » se termine souvent…'), [tx('sur une note autre que la tonique'), tx('sur la tonique'), tx('par un accord parfait'), tx('par un silence de 4 mesures')], tx('sur une note autre que la tonique'), tx('Elle laisse un effet de suspension.'))],
  'im-03': [q(tx('Sur la basse Do, les notes les plus « posées » sont…'), [tx('Do Mi Sol'), tx('Ré Fa La'), tx('Si Ré Fa'), tx('Fa La Do')], tx('Do Mi Sol'), tx('Les notes de l\'accord de Do (I).'))],
  'im-04': [q(tx('Répéter un motif en changeant seulement son rythme, c\'est…'), [tx('une variation rythmique'), tx('une transposition'), tx('une inversion'), tx('une modulation')], tx('une variation rythmique'), tx('Les notes restent, le rythme change.'))],
  'im-05': [
    q(tx('Les mesures 1 à 4 d\'un blues sont sur…'), [tx('I (Do)'), tx('IV (Fa)'), tx('V (Sol)'), tx('VI (La)')], tx('I (Do)'), tx('Grille : I I I I · IV IV I I · V IV I I.')),
    q(tx('La « blue note » de la gamme blues de Do est…'), [tx('Fa♯'), tx('Si'), tx('Ré'), tx('La')], tx('Fa♯'), tx('Entre Fa et Sol.')),
  ],
  'im-06': [q(tx('Dans la forme A – B – A, la dernière partie est…'), [tx('le retour de A'), tx('une nouvelle idée C'), tx('le développement de B'), tx('un silence')], tx('le retour de A'), tx('Le retour de l\'idée initiale referme la pièce.'))],
};
