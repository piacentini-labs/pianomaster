// PianoMaster — Textes oraux du professeur (narration des cours guidés)
// Écrits pour être entendus : phrases courtes, un seul message par phrase, ce qu'il faut regarder et ce qu'il faut
// faire au clavier. Clés : identifiant d'étape (intro, explain-0, explain-1…, practice). Une leçon déjà dotée de
// textes oraux (champ `oral`) garde les siens.
import { tx } from '../../Core/I18n/i18n.js';

export const ORAL = {
  'ba-01': {
    intro: tx('Bonjour ! Avant de jouer, on s\'installe bien. Une bonne position, c\'est moins de fatigue et des doigts plus libres.'),
    practice: tx('À vous. Réglez votre siège, posez les mains sur le clavier, puis répondez aux questions. Enfin, jouez le Do du milieu avec le pouce droit.'),
  },
  'cours-01': {
    intro: tx('Bienvenue ! Aujourd\'hui, vous allez découvrir le clavier : où sont les sons graves, où sont les sons aigus, et où se trouve le Do central.'),
    'explain-0': tx('Regardez le clavier. Il y a des touches blanches, longues, et des touches noires, plus courtes. À gauche, les sons sont graves, c\'est-à-dire bas, comme une grosse voix. Plus vous allez vers la droite, plus ils deviennent aigus, c\'est-à-dire hauts, comme un sifflet.'),
    'explain-1': tx('Maintenant, regardez seulement les touches noires. Elles vont par deux, puis par trois, puis encore par deux. Ce dessin se répète partout : c\'est votre carte du clavier. Au milieu se trouve le Do central, juste à gauche d\'un groupe de deux touches noires.'),
    practice: tx('À vous de jouer ! Je vais vous demander de trouver des touches. Prenez votre temps. Si vous vous trompez, je vous explique pourquoi.'),
  },
  'cours-02': {
    intro: tx('Dans cette leçon, vous apprenez à repérer les groupes de deux et de trois touches noires. C\'est le secret pour ne jamais vous perdre sur le clavier.'),
    'explain-0': tx('Observez : deux touches noires, un petit espace, puis trois touches noires. Et ça recommence. Sans ces groupes, toutes les touches blanches se ressembleraient.'),
    practice: tx('À vous. Je vais vous demander une touche d\'un groupe de deux, ou d\'un groupe de trois. Regardez bien les groupes avant de jouer.'),
  },
  'cours-03': {
    intro: tx('Vous allez découvrir l\'octave. C\'est l\'écart entre une note et la prochaine note qui porte le même nom.'),
    'explain-0': tx('Jouez un Do, puis comptez les touches vers la droite, noires comprises, jusqu\'au Do suivant. Il y en a douze. Ces deux Do sonnent pareil, mais le second est plus aigu. C\'est une octave.'),
    practice: tx('À vous de jouer. Trouvez les Do et les octaves que je vous demande. Repérez d\'abord le groupe de deux touches noires.'),
  },
  'cours-04': {
    intro: tx('Les touches blanches ont sept noms : Do, Ré, Mi, Fa, Sol, La, Si. Puis on recommence. Vous allez apprendre à les trouver sans compter.'),
    'explain-1': tx('Autour du groupe de deux touches noires, il y a Do, Ré et Mi : Do à gauche, Ré au milieu, Mi à droite. Autour du groupe de trois, il y a Fa, Sol, La et Si. Regardez le clavier : chaque nom a sa place.'),
    practice: tx('À vous. Je vous donne un nom de note, vous jouez la touche. Cherchez d\'abord le groupe de touches noires le plus proche.'),
  },
  'cours-05': {
    intro: tx('Les notes ont deux sortes de noms. En France, on dit Do, Ré, Mi. Dans beaucoup d\'autres pays, on utilise des lettres : C, D, E. Vous allez apprendre à passer de l\'un à l\'autre.'),
    practice: tx('À vous. Je vous montre un nom en lettres ou en syllabes, vous trouvez son équivalent ou la touche.'),
  },
  'cours-06': {
    intro: tx('Vous allez découvrir les touches noires et leurs noms : les dièses et les bémols.'),
    'explain-0': tx('Un dièse fait monter la note d\'un tout petit pas : on prend la touche juste à droite. Un bémol la fait descendre : on prend la touche juste à gauche. Ce petit pas s\'appelle un demi-ton.'),
    practice: tx('À vous de jouer. Pour un dièse, allez juste à droite. Pour un bémol, juste à gauche. Prenez votre temps.'),
  },
  'cours-08': {
    intro: tx('La musique, ce ne sont pas seulement des notes : ce sont aussi des durées. Vous allez apprendre combien de temps dure chaque note.'),
    'explain-0': tx('On compte la musique en temps, comme les battements d\'une horloge. Une ronde dure quatre temps, une blanche deux, une noire un seul, et une croche un demi-temps. Ici, noire et blanche sont des formes de notes, pas les touches du piano.'),
    practice: tx('À vous. Écoutez le décompte, comptez dans votre tête un, deux, trois, quatre, et tapez au début de chaque note.'),
  },
  'cours-09': {
    intro: tx('Dans cette leçon : la pulsation, c\'est-à-dire le battement régulier de la musique, et le tempo, c\'est-à-dire sa vitesse.'),
    practice: tx('À vous. Tapez bien régulièrement, avec le clic du métronome. La régularité compte plus que la vitesse.'),
  },
  'cours-10': {
    intro: tx('Vous allez placer votre main droite en position de Do : un doigt sur chaque touche, du Do jusqu\'au Sol.'),
    'explain-0': tx('Les doigts portent un numéro. Un, c\'est le pouce. Deux, l\'index. Trois, le majeur. Quatre, l\'annulaire. Cinq, le petit doigt.'),
    'explain-1': tx('Posez le pouce sur le Do central. Puis l\'index sur Ré, le majeur sur Mi, l\'annulaire sur Fa et le petit doigt sur Sol. Votre main ne bouge plus : chaque note a son doigt.'),
    practice: tx('À vous de jouer. Gardez la main en place et jouez avec le bout des doigts, doucement.'),
  },
  'cours-11': {
    intro: tx('Maintenant, la main gauche. Elle se place un peu plus bas, à gauche, sur un autre Do.'),
    'explain-0': tx('Posez le petit doigt, le cinq, sur le Do qui est une octave sous le Do central. Puis un doigt par touche jusqu\'au Sol, où se pose le pouce. C\'est comme la main droite, mais en miroir.'),
    practice: tx('À vous. Jouez lentement et écoutez si toutes les notes ont la même force.'),
  },
  'cours-12': {
    intro: tx('Jouer à deux mains, c\'est d\'abord jouer exactement en même temps. On commence très simplement.'),
    practice: tx('À vous. Préparez les deux doigts au-dessus des touches, puis enfoncez-les ensemble, comme un seul geste.'),
  },
  'cours-13': {
    intro: tx('Votre première mélodie ! Une mélodie, c\'est l\'air d\'une chanson. Nous allons apprendre « Au clair de la lune ».'),
    practice: tx('À vous. Écoutez d\'abord la mélodie, puis jouez-la phrase par phrase, sans vous presser.'),
  },
  'cours-15': {
    intro: tx('Vous savez jouer un accord. Vous allez apprendre à changer l\'ordre de ses notes, pour passer plus facilement d\'un accord à l\'autre.'),
    practice: tx('À vous. Gardez les mêmes notes, changez seulement celle du bas.'),
  },
  'cours-16': {
    intro: tx('Une gamme, c\'est une suite de notes jouées dans l\'ordre, comme un escalier. Vous allez jouer la gamme de Do, avec le passage du pouce.'),
    'explain-1': tx('Avec cinq doigts, on ne peut pas jouer huit notes sans bouger. Alors, après le Mi joué avec le majeur, le pouce passe sous la main pour jouer le Fa. La main glisse vers la droite sans à-coup.'),
    practice: tx('À vous de jouer. Allez lentement, surtout au passage du pouce.'),
  },
  'ry-01': {
    intro: tx('Écoutez une musique et tapez du pied : vous suivez la pulsation. Vous allez apprendre à la sentir et à la garder.'),
    practice: tx('À vous. Tapez sur chaque clic, bien régulièrement. Si vous vous décalez, écoutez trois clics avant de reprendre.'),
  },
  'ry-02': {
    intro: tx('Rondes, blanches et noires : trois durées de notes à reconnaître et à compter.'),
    practice: tx('À vous. Tapez une seule fois au début de chaque note, puis tenez-la en comptant les temps dans votre tête.'),
  },
  'ry-03': {
    intro: tx('Les croches sont deux fois plus rapides que les noires. On compte : un et, deux et.'),
    practice: tx('À vous. Dites « un et deux et » dans votre tête, et tapez une croche sur chaque syllabe.'),
  },
  'ga-01': {
    intro: tx('Vous allez mesurer les distances entre les notes : le demi-ton, et le ton.'),
    'explain-0': tx('Un demi-ton, c\'est le plus petit pas : d\'une touche à sa voisine, blanche ou noire. Un ton, c\'est deux demi-tons : on saute une touche.'),
    practice: tx('À vous. Pour un demi-ton, allez à la touche voisine. Pour un ton, sautez-en une.'),
  },
  'ga-02': {
    intro: tx('Vous allez construire une gamme majeure, la gamme au son clair et joyeux. Elle suit toujours le même escalier de tons et de demi-tons.'),
    practice: tx('À vous. Jouez la gamme lentement, et écoutez : les deux demi-tons sont entre la troisième et la quatrième note, puis entre la septième et la huitième.'),
  },
  'acc-01': {
    intro: tx('Votre premier accord : trois notes jouées ensemble. Do, Mi et Sol.'),
    'explain-0': tx('Pour trouver ces notes : posez le pouce sur Do, sautez Ré, posez le majeur sur Mi, sautez Fa, posez le petit doigt sur Sol. Puis enfoncez les trois en même temps.'),
    practice: tx('À vous de jouer. Enfoncez les trois touches exactement ensemble. Si une note manque, je vous dis laquelle.'),
  },
  'acc-06': {
    intro: tx('Vous connaissez l\'accord majeur. Voici son cousin, l\'accord mineur, au son plus sombre.'),
    practice: tx('À vous. Jouez l\'accord majeur, puis baissez seulement la note du milieu d\'un demi-ton. Écoutez la couleur changer.'),
  },
  'or-01': {
    intro: tx('On commence l\'oreille avec une question simple : ce son est-il grave ou aigu ?'),
    practice: tx('À vous. Écoutez sans regarder le clavier. Chantez tout bas : si votre voix monte, c\'est plus aigu.'),
  },
  'doig-01': {
    intro: tx('Chaque doigt porte un numéro, de un à cinq. Ces numéros sont écrits sur les partitions pour vous dire quel doigt utiliser.'),
    practice: tx('À vous. Je vous donne un numéro de doigt, vous jouez la touche qui est sous ce doigt.'),
  },
  // ——— Deuxième lot : lecture, rythme, coordination, gammes, accords, oreille ———
  'cle-01': { intro: tx('La musique s\'écrit sur cinq lignes : la portée. Vous allez apprendre à repérer les lignes et les espaces entre elles.'), practice: tx('À vous. Comptez toujours les lignes de bas en haut : la première est en bas.') },
  'solf-01': { intro: tx('Voici la clé de sol, le signe qu\'on trouve au début de la portée de la main droite. Elle vous dit où se trouve la note Sol.'), practice: tx('À vous. Partez du Sol, sur la deuxième ligne, et comptez note par note jusqu\'à celle qui est écrite.') },
  'solf-02': { intro: tx('La main gauche lit le plus souvent en clé de fa. Ses deux points entourent la ligne du Fa.'), practice: tx('À vous. Trouvez la ligne du Fa, entre les deux points, puis comptez à partir d\'elle.') },
  'solf-03': { intro: tx('Quand une note est trop haute ou trop basse pour la portée, on ajoute de petites lignes. Le Do central en est l\'exemple le plus important.'), practice: tx('À vous. Repérez le Do central sur sa petite ligne, puis lisez les notes voisines.') },
  'solf-05': { intro: tx('Sur la partition, la forme d\'une note vous dit combien de temps la tenir. Vous allez apprendre à les reconnaître.'), practice: tx('À vous. Regardez si la note est vide ou pleine, et si elle a une queue ou un crochet.') },
  'solf-06': { intro: tx('Un silence, c\'est un moment où l\'on ne joue pas, mais où l\'on continue de compter.'), practice: tx('À vous. Pendant un silence, levez la main, mais gardez le compte dans votre tête.') },
  'solf-07': { intro: tx('Les deux chiffres au début du morceau vous disent comment compter : combien de temps dans chaque mesure.'), practice: tx('À vous. Le chiffre du haut donne le nombre de temps : comptez-les à voix basse.') },
  'ry-05': { intro: tx('Les silences font partie du rythme. Vous allez les compter aussi précisément que les notes.'), practice: tx('À vous. Tapez sur les notes, et pendant les silences, dites « chut » dans votre tête sans vous arrêter de compter.') },
  'ry-06': { intro: tx('Un petit point après une note la rend plus longue de moitié. Une blanche pointée dure trois temps.'), practice: tx('À vous. Tapez la note pointée une seule fois et tenez-la pendant tout le compte.') },
  'ry-08': { intro: tx('Les temps se regroupent par deux, trois ou quatre : ce sont les mesures. Le premier temps est le plus fort.'), practice: tx('À vous. Appuyez un peu plus sur le premier temps de chaque mesure.') },
  'doig-02': { intro: tx('Vous allez placer les deux mains en position de Do, en même temps, chacune sur son Do.'), practice: tx('À vous. Vérifiez que chaque doigt est au-dessus de sa touche avant de jouer.') },
  'doig-04': { intro: tx('Pour jouer plus de cinq notes de suite, le pouce passe sous la main. C\'est le geste clé des gammes.'), practice: tx('À vous. Allez lentement : le pouce glisse sous la main, le poignet reste souple.') },
  'ga-04': { intro: tx('Voici la gamme mineure, au son plus sombre. Elle partage ses notes avec une gamme majeure, sa relative.'), practice: tx('À vous. Jouez La, Si, Do, Ré, Mi, Fa, Sol, La : seulement des touches blanches, en partant de La.') },
  'acc-02': { intro: tx('Vous allez passer d\'un accord à un autre. Le secret : préparer le suivant avant de quitter le premier.'), practice: tx('À vous. Regardez où vont vos doigts pendant que vous tenez l\'accord, puis changez d\'un seul geste.') },
  'acc-03': { intro: tx('Quatre accords suffisent pour accompagner des centaines de chansons. Vous allez les enchaîner.'), practice: tx('À vous. Comptez quatre temps sur chaque accord et préparez le suivant pendant le dernier temps.') },
  'co-01': { intro: tx('Alterner les mains, c\'est jouer une note avec une main, puis la suivante avec l\'autre, sans trou.'), practice: tx('À vous. Gardez un rythme régulier, comme si une seule main jouait.') },
  'co-02': { intro: tx('Les deux mains peuvent aller dans le même sens, ou en sens contraire, comme dans un miroir.'), practice: tx('À vous. En sens contraire, utilisez le même doigt aux deux mains en même temps.') },
  'or-02': { intro: tx('Vous allez comparer deux notes : la seconde est-elle plus aiguë, plus grave, ou la même ?'), practice: tx('À vous. Écoutez, chantez les deux sons tout bas, et sentez si votre voix monte ou descend.') },
  'or-05': { intro: tx('Un intervalle, c\'est la distance entre deux notes. Vous allez apprendre à les reconnaître à l\'oreille.'), practice: tx('À vous. Une petite distance sonne proche, une grande sonne ouverte. Écoutez plusieurs fois avant de répondre.') },
  'or-07': { intro: tx('Majeur ou mineur ? Vous allez entendre la différence entre un accord clair et un accord plus sombre.'), practice: tx('À vous. Fiez-vous à votre impression : clair et joyeux, c\'est majeur ; plus triste, c\'est mineur.') },
  'le-01': { intro: tx('Lire une partition, c\'est comme lire un texte : lentement d\'abord, avec méthode.'), practice: tx('À vous. Lisez chaque note avant de la jouer. La vitesse viendra ensuite.') },
  'sy-01': { intro: tx('Les nuances indiquent si l\'on joue doucement ou fort. Elles donnent vie à la musique.'), practice: tx('À vous. Pour jouer doucement, enfoncez la touche avec moins de force, sans la frapper.') },
  'sy-03': { intro: tx('On peut lier les notes ou les détacher. Ce choix change complètement le caractère de la musique.'), practice: tx('À vous. Pour lier, gardez la touche jusqu\'à ce que la suivante descende. Pour détacher, laissez rebondir le doigt.') },
};


/** Explications orales détaillées (étape « explain-0 ») pour des leçons du deuxième lot. */
export const ORAL_DETAIL = {
  'solf-01': { 'explain-0': tx('Regardez les cinq lignes. Plus une note est placée haut, plus elle sonne aigu. Au début de la ligne, la clé de sol s\'enroule autour de la deuxième ligne en partant du bas : sur cette ligne, la note s\'appelle Sol. À partir d\'elle, chaque ligne ou chaque espace au-dessus, c\'est la note suivante : La, Si, Do.') },
  'solf-02': { 'explain-0': tx('Pour la main gauche, on utilise la clé de fa. Regardez ses deux petits points : ils encadrent la quatrième ligne en partant du bas. Sur cette ligne, la note s\'appelle Fa. C\'est le Fa juste en dessous du Do central. Les autres notes se trouvent en comptant à partir de lui.') },
  'ry-05': { 'explain-0': tx('Un silence, c\'est une pause dans le son, mais pas dans le temps. Le soupir dure un temps, comme une noire. La demi-pause dure deux temps. Pendant un silence, levez la main, mais continuez à compter dans votre tête.') },
  'ry-06': { 'explain-0': tx('Le point après une note ajoute la moitié de sa durée. Une blanche dure deux temps ; avec un point, elle dure trois temps. Une noire dure un temps ; avec un point, un temps et demi. Écoutez : la note pointée est longue, et la petite note qui suit est courte.') },
  'ga-02': { 'explain-0': tx('Une gamme majeure suit toujours le même escalier. Ton, ton, demi-ton, puis ton, ton, ton, demi-ton. Sur Do, cet escalier tombe exactement sur les touches blanches. Si vous partez d\'une autre note, il faudra parfois une touche noire pour garder les mêmes marches.') },
  'doig-04': { 'explain-0': tx('Avec cinq doigts, on ne peut jouer que cinq notes sans bouger la main. Pour aller plus loin, le pouce passe sous la main. Après le Mi joué avec le majeur, glissez le pouce sous la paume jusqu\'au Fa. Le poignet reste souple et à la même hauteur.') },
  'acc-02': { 'explain-0': tx('Pour passer d\'un accord à un autre sans à-coup, cherchez la note qu\'ils ont en commun. Entre Do-Mi-Sol et Si-Ré-Sol, le Sol ne bouge pas. Gardez ce doigt en place, et déplacez seulement les autres.') },
  'or-05': { 'explain-0': tx('Pour nommer un intervalle, on compte les notes, la première et la dernière comprises. Do-Ré : deux notes, une seconde. Do-Mi : trois notes, une tierce. Do-Sol : cinq notes, une quinte. À l\'oreille, une seconde sonne proche, une quinte sonne large et ouverte.') },
  'co-02': { 'explain-0': tx('Les deux mains peuvent bouger dans le même sens : c\'est le mouvement parallèle. Ou en s\'éloignant l\'une de l\'autre, comme dans un miroir : c\'est le mouvement contraire. Au début, le mouvement contraire est plus facile, car les deux mains utilisent les mêmes doigts en même temps.') },
  'sy-03': { 'explain-0': tx('Jouer lié, c\'est enchaîner les notes sans aucun silence : on relève un doigt au moment exact où le suivant s\'enfonce. Jouer détaché, c\'est rendre chaque note courte, comme si la touche était brûlante. Écoutez la démonstration : le son lié chante, le son détaché sautille.') },
};

/** Ajoute les textes oraux aux leçons qui n'en ont pas encore pour une étape donnée. */
export function applyOral(lessons) {
  for (const l of lessons) {
    const o = { ...(ORAL[l.id] || {}), ...(ORAL_DETAIL[l.id] || {}) };
    if (Object.keys(o).length) l.oral = { ...o, ...(l.oral || {}) };
  }
}
