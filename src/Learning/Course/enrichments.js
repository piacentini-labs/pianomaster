// PianoMaster — Compléments pédagogiques des leçons (mission « école de piano », suite de l'audit)
// Ajoutés au chargement du registre, sans modifier le texte d'origine : un paragraphe qui donne un exemple concret,
// une image simple ou une méthode de travail, et des démonstrations quand la notion s'entend. Les leçons sans
// démonstration qui n'en reçoivent pas ici n'ont rien d'utile à faire entendre (posture, réglage MIDI, choix de
// doigté, adaptation des doigtés, composition libre) : AUDIT_PEDAGOGIQUE.md le justifie.

const s = (notes, step = 1, dur = 0.9) => notes.map((p, i) => [p, i * step, dur]);
const ch = (notes, at, dur = 1.8) => notes.map((p) => [p, at, dur]);
const shift = (list, by) => list.map(([p, b, d, v]) => [p, b + by, d, v]);

export const ENRICHMENTS = {
  // ——— explications complétées (moins de 60 mots à l'audit) ———
  'cours-02': { explain: '<p>Exercice de repérage : posez trois doigts sur un groupe de trois touches noires, puis deux doigts sur le groupe de deux voisin. Faites-le sur tout le clavier, de gauche à droite, sans regarder vos mains entre deux groupes : bientôt, vous les trouverez « à l\'aveugle ».</p>' },
  'or-01': { explain: '<p>Petite méthode : chantez (même tout bas) les deux sons que vous entendez. Si votre voix doit monter pour le second, il est plus aigu ; si elle descend, il est plus grave.</p>' },
  'cours-07': { explain: '<p>Exemple : pour lire « Mi – Ré – Do », ne cherchez pas les touches une à une : Mi est sous le doigt 3, Ré sous le 2, Do sous le pouce. Le nom de la note devient un numéro de doigt.</p>', demo: [{ label: 'Do Ré Mi Fa Sol, un doigt par note', notes: s([60, 62, 64, 65, 67, 65, 64, 62, 60], 0.6, 0.55), bpm: 80 }] },
  'solf-04': { explain: '<p>Exemple : dans une même mesure, Fa♯ puis Fa (sans signe) : le second Fa se joue aussi Fa♯, car le dièse vaut jusqu\'à la barre de mesure. Pour revenir au Fa blanc, la partition écrit un bécarre.</p>' },
  'solf-06': { explain: '<p>Pour bien compter un silence, dites le temps à voix haute à sa place : « Do – (chut) – Ré – Mi ». La main peut se relever, mais le compte ne s\'arrête jamais.</p>' },
  'solf-10': { explain: '<p>Repère visuel : un accord de trois sons ressemble à un « bonhomme de neige » de trois notes collées sur des lignes voisines (ligne-ligne-ligne) ou des interlignes voisins. Si une note dépasse ce dessin, ce n\'est pas un accord parfait en position serrée.</p>' },
  'sy-03': { explain: '<p>Pour sentir la différence, jouez Do-Ré-Mi-Fa-Sol deux fois : d\'abord lié, en gardant chaque touche enfoncée jusqu\'à ce que la suivante descende ; puis détaché, en laissant rebondir le doigt comme sur une surface chaude.</p>' },
  'sy-05': { explain: '<p>Ces mots évitent de réécrire des passages entiers : la partition dit « reviens là » au lieu de recopier. Avant de jouer, suivez le chemin du doigt sur la partition : début, Fine, retour, Coda.</p>', demo: [{ label: 'Forme A – B – A (da capo) : la première phrase revient', notes: [...s([60, 62, 64, 60], 0.6, 0.55), ...shift(s([67, 65, 64, 62], 0.6, 0.55), 2.6), ...shift(s([60, 62, 64, 60], 0.6, 0.55), 5.2)], bpm: 90 }] },
  'ry-07': { explain: '<p>Exemple : une blanche liée à une noire de même hauteur = une seule note de 3 temps. On l\'enfonce une fois et on compte « 1-2-3 » sans la rejouer.</p>' },
  'ry-09': { explain: '<p>Comparez : en 3/4, on compte « 1-2-3 » avec trois noires (trois battements par mesure). En 6/8, on sent deux grands battements qui se balancent, chacun partagé en trois : « UN-deux-trois, DEUX-deux-trois ».</p>' },
  'ga-01': { explain: '<p>Exercice : partez de Do et montez touche par touche (blanches et noires) jusqu\'au Do suivant en comptant « 1, 2, 3… » : vous arrivez à 12 demi-tons, soit une octave. Puis montez de Do à Ré, de Ré à Mi : deux sauts d\'un ton.</p>' },
  'ga-05': { explain: '<p>Le mot <strong>sensible</strong> désigne la 7e note quand elle est juste un demi-ton sous la tonique : elle « tire » vers elle, comme une question qui attend sa réponse. Écoutez La mineur naturel, puis harmonique : la fin de la seconde gamme sonne plus « orientale » et plus conclusive.</p>', demo: [{ label: 'La mineur naturelle, puis harmonique (Sol♯)', notes: [...s([57, 59, 60, 62, 64, 65, 67, 69], 0.45, 0.42), ...shift(s([57, 59, 60, 62, 64, 65, 68, 69], 0.45, 0.42), 4)], bpm: 80 }] },
  'ga-08': { explain: '<p>Essai : jouez au hasard sur les seules touches noires, lentement : tout sonne juste, car la pentatonique ne contient aucun demi-ton qui « frotte ». La chromatique, au contraire, contient tous les demi-tons : elle sert surtout de passage et d\'exercice de doigté.</p>' },
  'acc-03': { explain: '<p>Les chiffres romains numérotent les notes de la gamme (I = 1re note, V = 5e…) : l\'accord I de Do majeur est construit sur Do, le V sur Sol, le vi (minuscule = mineur) sur La, le IV sur Fa. Écoutez l\'enchaînement : on reconnaît des centaines de chansons.</p>', demo: [{ label: 'Do – Sol – La mineur – Fa', notes: [...ch([60, 64, 67], 0, 1.8), ...ch([59, 62, 67], 2), ...ch([57, 60, 64], 4), ...ch([57, 60, 65], 6, 2.4)], bpm: 80 }] },
  'acc-07': { explain: '<p>Exemple : de Do (Do-Mi-Sol) à Fa, gardez Do (note commune), montez Mi à Fa et Sol à La : Do-Fa-La. Deux doigts bougent d\'une touche, au lieu de toute la main qui saute.</p>' },
  'acc-09': { explain: '<p>Écoutez-les à la suite à partir de Do : le majeur sonne stable, le diminué inquiet, l\'augmenté flottant, le suspendu « en attente » jusqu\'à ce que le Fa redescende sur Mi. Les mots décrivent ce que l\'oreille ressent.</p>', demo: [{ label: 'Do majeur, diminué, augmenté, sus4 puis majeur', notes: [...ch([60, 64, 67], 0, 1.4), ...ch([60, 63, 66], 1.6, 1.4), ...ch([60, 64, 68], 3.2, 1.4), ...ch([60, 65, 67], 4.8, 1.4), ...ch([60, 64, 67], 6.4, 1.8)], bpm: 70 }] },
  'le-02': { explain: '<p>Exemple : vous lisez Do (premier repère), puis une note un interligne plus haut : c\'est une seconde, donc Ré. La suivante est deux lignes plus haut : une quinte au-dessus de Ré, donc La. Vous n\'avez nommé qu\'une seule note.</p>', demo: [{ label: 'Seconde, tierce, quinte à partir de Do', notes: [...s([60, 62], 0.8, 0.7), ...shift(s([60, 64], 0.8, 0.7), 2), ...shift(s([60, 67], 0.8, 0.7), 4)], bpm: 70 }] },
  'le-04': { explain: '<p>Entraînez l\'œil : avant de jouer, entourez mentalement chaque motif (« trois notes pareilles », « ça monte en escalier », « accord égrené »). Une ligne de 16 notes devient 4 ou 5 gestes.</p>', demo: [{ label: 'Note répétée, gamme, arpège', notes: [...s([64, 64, 64], 0.5, 0.45), ...shift(s([60, 62, 64, 65], 0.5, 0.45), 1.8), ...shift(s([60, 64, 67, 72], 0.5, 0.45), 4)], bpm: 90 }] },
  'solf-11': { explain: '<p>Exemple : en haut, un Mi (main droite) ; exactement en dessous, un Do grave (main gauche) : les deux se jouent en même temps. Une note qui n\'a rien au-dessus d\'elle se joue seule.</p>' },
  'le-05': { explain: '<p>Image : c\'est comme lire à voix haute un texte inconnu. On ne revient pas en arrière pour un mot raté : on garde le rythme de la phrase. La justesse viendra au deuxième passage.</p>', demo: [{ label: 'Une phrase jouée d\'un trait, sans s\'arrêter', notes: s([60, 62, 64, 65, 67, 64, 62, 60], 0.7, 0.65), bpm: 80 }] },
  'le-06': { explain: '<p>Exemple de lecture verticale : mesure 1, main gauche Do (une ronde, 4 temps) ; main droite Do-Ré-Mi-Fa (quatre noires). La main gauche joue avec la première note de la main droite, puis tient pendant que la droite continue.</p>', demo: [{ label: 'Main gauche tenue, main droite qui avance', notes: [[48, 0, 3.8], ...s([60, 62, 64, 65], 1, 0.9)], bpm: 80 }] },
  'acc-04': { explain: '<p>Une <strong>note de passage</strong> est une note de la mélodie qui n\'appartient pas à l\'accord, jouée entre deux notes qui en font partie : sur Do majeur, Mi – Ré – Do, le Ré « passe » entre deux notes de l\'accord.</p>' },
  'acc-05': { explain: '<p>Astuce : comptez « UN-deux-trois-quatre » à voix haute et posez l\'accord de la main gauche sur « UN » seulement. Si les mains se décalent, ralentissez jusqu\'à ce qu\'elles tombent ensemble trois fois de suite.</p>' },
  'acc-10': { explain: '<p>Avant tout, maîtrisez le geste de la main gauche sur un seul accord (Do – Sol – Mi – Sol, Do – Sol – Mi – Sol…) : quand il tourne tout seul, sans y penser, la main droite peut chanter.</p>' },
  'sy-06': { explain: '<p>Pour se repérer : Adagio ≈ 66 à 76 battements par minute, Andante ≈ 76 à 108 (allure de la marche), Allegro ≈ 120 à 156. Écoutez la même mélodie en Adagio puis en Allegro : seule la vitesse change, mais le caractère devient tout autre.</p>', demo: [{ label: 'Même mélodie : Adagio, puis Allegro', notes: [...s([67, 64, 65, 62, 64, 60], 1, 0.95), ...shift(s([67, 64, 65, 62, 64, 60], 0.5, 0.45), 7)], bpm: 70 }] },
  'im-04': { explain: '<p>Exemple avec le motif Do-Ré-Mi : répété (Do-Ré-Mi, Do-Ré-Mi), transposé, c\'est-à-dire décalé vers le haut sans changer son dessin (Fa-Sol-La), puis inversé (Mi-Ré-Do). Trois notes suffisent pour bâtir une phrase.</p>' },
  'en-01': { explain: '<p>Exemple : un passage réussi à 60 bpm trois fois de suite passe à 64, puis 68… Une erreur à 72 ? Retour à 68 pour trois réussites. La vitesse se construit sur des répétitions justes, jamais sur des répétitions fautives.</p>', demo: [{ label: 'Le même passage, lent puis un peu plus rapide', notes: [...s([60, 62, 64, 65, 67], 0.6, 0.55), ...shift(s([60, 62, 64, 65, 67], 0.45, 0.42), 3.6)], bpm: 80 }] },
  'en-02': { explain: '<p>Exemple : vous ratez souvent le Fa après Mi ? Jouez seulement « Ré-Mi-Fa » cinq fois lentement, puis « Do-Ré-Mi-Fa-Sol », puis la mesure entière. On répare le petit morceau avant de reconstruire le grand.</p>' },
  // ——— Leçons fondamentales : pourquoi c'est utile, et quoi faire au clavier ———
  'cours-01': { explain: '<p><strong>Au clavier :</strong> jouez une touche tout à gauche, puis une tout à droite, et écoutez la différence. Cherchez ensuite le Do central : vous vous y placerez au début de chaque séance.</p>' },
  'cours-03': { explain: '<p><strong>Pourquoi c\'est utile :</strong> les mêmes noms reviennent à chaque octave ; quand vous connaissez sept notes, vous connaissez tout le clavier. <strong>Au clavier :</strong> jouez tous les Do, du plus grave au plus aigu, et écoutez qu\'ils se ressemblent.</p>' },
  'cours-04': { explain: '<p><strong>Au clavier :</strong> posez un doigt sur chaque Do du clavier, puis sur chaque Fa. Dites le nom à voix haute en jouant : votre œil et votre oreille apprennent ensemble.</p>' },
  'cours-06': { explain: '<p><strong>Pourquoi c\'est utile :</strong> beaucoup de morceaux utilisent des touches noires ; leurs noms se lisent sur la partition. <strong>Au clavier :</strong> jouez Do puis Do♯ (juste à droite), puis Ré puis Ré♭ (juste à gauche) : c\'est la même touche noire.</p>' },
  'cours-09': { explain: '<p><strong>Au clavier :</strong> réglez le métronome à 60 et tapez une note à chaque clic pendant quatre mesures. Montez ensuite à 80. Si vous vous décalez, redescendez.</p>' },
  'cours-10': { explain: '<p><strong>Pourquoi c\'est utile :</strong> avec un doigt par touche, vous n\'avez plus besoin de regarder vos mains pour cinq notes : vous pouvez lire la partition. <strong>Au clavier :</strong> jouez Do-Ré-Mi-Fa-Sol puis redescendez, en gardant la main immobile.</p>' },
  'cours-11': { explain: '<p><strong>Au clavier :</strong> jouez Do-Ré-Mi-Fa-Sol à la main gauche (doigts 5-4-3-2-1), puis redescendez. Comparez avec la main droite : écoutez si les notes ont la même force.</p>' },
  'cours-12': { explain: '<p><strong>Au clavier :</strong> commencez par une seule paire de notes jouées ensemble (Do grave et Do central), dix fois, jusqu\'à n\'entendre qu\'un seul son. Ensuite seulement, enchaînez plusieurs notes.</p>' },
  'cours-16': { explain: '<p><strong>Au clavier :</strong> entraînez d\'abord le seul passage du pouce : Mi (doigt 3) puis Fa (pouce), dix fois, lentement. Puis jouez la gamme entière.</p>' },
  'ry-02': { explain: '<p><strong>Exemple :</strong> « Au clair de la lune » commence par trois noires (« Au - clair - de »), puis une noire et deux blanches plus longues. <strong>À faire :</strong> tapez ce début en comptant les temps à voix haute.</p>' },
  'ry-03': { explain: '<p><strong>À faire :</strong> dites « ta » pour une noire et « ti-ti » pour deux croches, puis tapez « ta ta ti-ti ta » en gardant les « ta » bien réguliers.</p>' },
  'acc-01': { explain: '<p><strong>Pourquoi c\'est utile :</strong> un seul accord suffit déjà à accompagner une mélodie simple. <strong>Au clavier :</strong> posez les doigts 1, 3 et 5 sur Do, Mi et Sol sans appuyer, vérifiez, puis enfoncez les trois ensemble.</p>' },
  'solf-01': { explain: '<p><strong>Méthode :</strong> retenez trois repères en clé de sol — Do central (petite ligne sous la portée), Sol (2e ligne), Do aigu (3e interligne) — et trouvez les autres notes en comptant à partir du repère le plus proche.</p>' },
  // ——— Nouvelles compétences : utilité, geste au clavier, exemple ———
  'solf-02': { explain: '<p><strong>Pourquoi c\'est utile :</strong> la main gauche joue presque toujours en clé de fa. <strong>Au clavier :</strong> trouvez le Fa sous le Do central (doigt 2 de la main gauche en position de Do grave) ; c\'est la note de la 4e ligne.</p>' },
  'solf-03': { explain: '<p><strong>Exemple :</strong> le même Do central s\'écrit sous la portée de clé de sol et au-dessus de celle de clé de fa : c\'est la note où les deux mains se rejoignent. <strong>Au clavier :</strong> jouez-le avec le pouce droit, puis avec le pouce gauche.</p>' },
  'ry-05': { explain: '<p><strong>Erreur à éviter :</strong> reprendre trop tôt après un silence. <strong>Au clavier :</strong> tapez « note – silence – note – silence » en levant la main pendant chaque silence, sans arrêter le compte.</p>' },
  'ry-06': { explain: '<p><strong>Exemple :</strong> dans « Joyeux anniversaire », « -ni- » de « anniversaire » est souvent une note pointée suivie d\'une note courte : long-court. <strong>À faire :</strong> tapez « taaa-ti » en comptant « 1 et 2 ».</p>' },
  'ry-08': { explain: '<p><strong>Au clavier :</strong> jouez Do sur chaque temps en appuyant un peu plus sur le premier : « DO do do » (3 temps), puis « DO do do do » (4 temps). Écoutez la différence de balancement.</p>' },
  'doig-04': { explain: '<p><strong>Erreur à éviter :</strong> tourner le poignet ou lever le coude pour faire passer le pouce. <strong>Au clavier :</strong> gardez la main immobile, posez le majeur sur Mi, et glissez seulement le pouce sous la paume jusqu\'au Fa.</p>' },
  'ga-02': { explain: '<p><strong>Exemple :</strong> en partant de Sol, l\'escalier ton-ton-demi-ton-ton-ton-ton-demi-ton oblige à jouer Fa♯ au lieu de Fa. <strong>Au clavier :</strong> jouez Sol-La-Si-Do-Ré-Mi-Fa♯-Sol et écoutez : c\'est la même « couleur » que Do majeur, plus haut.</p>' },
  'ga-04': { explain: '<p><strong>Au clavier :</strong> jouez Do majeur (Do à Do), puis La mineur (La à La) : mêmes touches blanches, mais la seconde gamme sonne plus sombre parce qu\'elle part d\'une autre note.</p>' },
  'acc-02': { explain: '<p><strong>Exemple :</strong> de Do (Do-Mi-Sol) à Sol (Si-Ré-Sol), le Sol reste sous le même doigt. <strong>Au clavier :</strong> repérez la note commune avant de changer d\'accord : elle sert de point d\'appui.</p>' },
  'co-01': { explain: '<p><strong>Au clavier :</strong> main gauche Do, main droite Ré, main gauche Mi, main droite Fa… Gardez les deux mains posées en position, prêtes, pour ne jamais créer de trou entre les notes.</p>' },
  'co-02': { explain: '<p><strong>Au clavier :</strong> les deux pouces sur le Do central, puis chaque main s\'écarte d\'une touche à la fois (mouvement contraire) : les mêmes doigts jouent en même temps, c\'est plus facile au début.</p>' },
  'sy-01': { explain: '<p><strong>Au clavier :</strong> jouez la même note quatre fois, de très doux (pp) à fort (f). La force vient du poids du bras, pas d\'un doigt qui frappe.</p>' },
  // ——— démonstrations ajoutées aux leçons qui n'en avaient pas ———
  'cours-05': { demo: [{ label: 'Do Ré Mi Fa Sol La Si (C D E F G A B)', notes: s([60, 62, 64, 65, 67, 69, 71], 0.6, 0.55), bpm: 80 }] },
  'ry-01': { demo: [{ label: 'Pulsation régulière à 60, puis à 90 battements par minute', notes: [...s([72, 72, 72, 72], 1, 0.2), ...shift(s([72, 72, 72, 72, 72, 72], 0.667, 0.15), 4.5)], bpm: 60 }] },
  'sy-04': { demo: [{ label: 'Phrase jouée deux fois (barre de reprise)', notes: [...s([64, 62, 60, 62, 64, 64, 64], 0.5, 0.45), ...shift(s([64, 62, 60, 62, 64, 64, 64], 0.5, 0.45), 4)], bpm: 90 }] },
  'doig-01': { demo: [{ label: 'Doigts 1, 2, 3, 4, 5 de la main droite', notes: s([60, 62, 64, 65, 67], 0.8, 0.7), bpm: 70 }] },
  'ga-03': { demo: [{ label: 'Sol majeur : un dièse à l\'armure (Fa♯)', notes: s([55, 57, 59, 60, 62, 64, 66, 67], 0.45, 0.42), bpm: 80 }] },
  'ga-07': { demo: [{ label: 'Ré majeur : deux dièses (Fa♯, Do♯)', notes: s([62, 64, 66, 67, 69, 71, 73, 74], 0.45, 0.42), bpm: 80 }] },
  'le-01': { demo: [{ label: 'Lire lentement : une note par battement', notes: s([60, 64, 62, 65, 64, 62, 60], 1, 0.9), bpm: 60 }] },
  'le-03': { demo: [{ label: 'Clé de fa (main gauche), puis clé de sol (main droite)', notes: [...s([48, 52, 55], 0.8, 0.75), ...shift(s([60, 64, 67], 0.8, 0.75), 2.6)], bpm: 70 }] },
  'le-07': { demo: [{ label: 'Noire, noire, blanche, puis deux croches et une noire', notes: [[67, 0, 0.9], [67, 1, 0.9], [67, 2, 1.9], [67, 4, 0.45], [67, 4.5, 0.45], [67, 5, 0.9]], bpm: 80 }] },
  'cours-17': { demo: [{ label: 'Une courte lecture, jouée d\'un trait', notes: s([60, 62, 64, 62, 60, 64, 65, 67], 0.6, 0.55), bpm: 80 }] },
  'cours-18': { demo: [{ label: 'Au clair de la lune (début)', notes: [[60, 0, 1], [60, 1, 1], [60, 2, 1], [62, 3, 1], [64, 4, 2], [62, 6, 2]], bpm: 100 }] },
  'co-03': { demo: [{ label: 'Mélodie à droite, accords à gauche', notes: [...ch([48, 52, 55], 0, 1.9), ...s([64, 62, 60, 62], 0.5, 0.45), ...ch([43, 47, 50], 2, 1.9), ...shift(s([62, 64, 62, 59], 0.5, 0.45), 2)], bpm: 80 }] },
  'co-04': { demo: [{ label: 'Gauche en blanches, droite en noires', notes: [[48, 0, 1.9], [55, 2, 1.9], ...s([60, 62, 64, 62], 1, 0.9)], bpm: 80 }] },
  'co-05': { demo: [{ label: 'Gauche tenue, droite mobile, puis l\'inverse', notes: [[48, 0, 2.9], ...s([64, 65, 67], 1, 0.9), [67, 3, 2.9], ...shift(s([48, 50, 52], 1, 0.9), 3)], bpm: 80 }] },
};

/** Applique les compléments aux leçons (une seule fois). */
export function applyEnrichments(lessons) {
  for (const l of lessons) {
    const e = ENRICHMENTS[l.id];
    if (!e || l.enriched) continue;
    if (e.explain) l.explain = `${l.explain}\n      ${e.explain}`;
    if (e.demo) l.demo = [...(l.demo || []), ...e.demo];
    l.enriched = true;
  }
}
