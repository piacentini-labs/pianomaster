// PianoMaster — Tutoriels intégrés (hors ligne), classés par thème et par niveau.
// Chaque tutoriel : étapes courtes, puis un bouton qui ouvre la page concernée pour essayer tout de suite.

export const THEMES = ['Prise en main', 'Clavier et son', 'Affichage', 'Apprendre', 'Progresser', 'Créer'];
export const LEVELS = ['Débutant', 'Intermédiaire', 'Avancé'];

const t = (id, theme, level, title, minutes, steps, action = null) => ({ id, theme, level, title, minutes, steps, action });

export const TUTORIALS = [
  t('tuto-premiers-pas', 'Prise en main', 'Débutant', 'Premiers pas dans PianoMaster', 3, [
    'Le menu de gauche regroupe tout : <strong>Pratique</strong> (accueil, bibliothèque, lecture, mode libre), <strong>Apprendre</strong> (cours, solfège, accords, parcours, niveaux, exercices, gammes), <strong>Suivi</strong> (statistiques) et <strong>Application</strong> (clavier et son, paramètres, aide).',
    'L\'<strong>accueil</strong> propose chaque jour un défi et les conseils du coach, adaptés à votre niveau.',
    'Chaque personne qui utilise PianoMaster peut avoir son <strong>profil</strong> (en bas du menu) : ses réglages, ses résultats et ses compositions restent séparés.',
    'Toutes vos données restent sur cet ordinateur, et une sauvegarde automatique est faite chaque jour.',
  ], { label: 'Ouvrir l\'accueil', route: 'home' }),
  t('tuto-midi', 'Clavier et son', 'Débutant', 'Brancher son clavier MIDI', 4, [
    'Branchez le clavier en USB et allumez-le : il est détecté automatiquement, sans redémarrer. Le témoin en bas du menu passe au vert (« Clavier connecté »).',
    'Ouvrez <strong>Clavier et son</strong> et jouez une touche : son nom, son numéro, sa force (vélocité) et le clavier d\'origine s\'affichent. Le journal liste tous les messages reçus.',
    '<strong>Entrée MIDI</strong> : les notes que vous jouez arrivent dans PianoMaster. <strong>Sortie MIDI</strong> : PianoMaster envoie des notes à un instrument. Avec un seul clavier, « Tous les claviers connectés » suffit.',
    'Si votre piano numérique produit déjà le son, désactivez « Entendre mon clavier » pour éviter un son en double.',
  ], { label: 'Ouvrir Clavier et son', route: 'devices' }),
  t('tuto-sons', 'Clavier et son', 'Débutant', 'Choisir le son et régler les volumes', 3, [
    'Paramètres › Clavier MIDI et son : choisissez l\'instrument (piano de concert, piano électrique, orgue, clavecin…).',
    'Réglez séparément le volume de la musique (notes jouées par le logiciel), de votre jeu et du métronome. La touche <span class="kbd">M</span> coupe le son.',
    'La réverbération ajoute de l\'espace au son : un peu suffit.',
  ], { label: 'Ouvrir les réglages du son', route: 'settings' }),
  t('tuto-ordi', 'Clavier et son', 'Débutant', 'Jouer avec le clavier de l\'ordinateur', 2, [
    'Sans clavier MIDI, la rangée du milieu du clavier de l\'ordinateur joue les touches blanches, celle du dessus les touches noires.',
    'Le schéma (Paramètres › Clavier MIDI et son, ou dans le lecteur) montre quelle touche joue quelle note, avec les lettres de votre clavier.',
    'C\'est pratique pour découvrir, mais un vrai clavier reste indispensable pour la force de frappe et la position des mains.',
  ], { label: 'Voir le schéma des touches', route: 'settings' }),
  t('tuto-affichage', 'Affichage', 'Débutant', 'Noms des notes, octaves et repères', 3, [
    'Paramètres › Affichage du piano : choisissez la notation (C D E, Do Ré Mi, C/Do… ou aucun nom) et la numérotation des octaves (internationale : le Do central est C4/Do4).',
    'Les repères du clavier sont indépendants : aucun, les Do, ou toutes les touches blanches.',
    'Les doigtés (1 pouce … 5 auriculaire) s\'affichent dans un cercle lorsqu\'ils sont connus.',
  ], { label: 'Ouvrir l\'affichage du piano', route: 'settings' }),
  t('tuto-plein-ecran', 'Affichage', 'Débutant', 'Plein écran et mode immersif', 2, [
    '<span class="kbd">F11</span> ou le bouton plein écran : la fenêtre occupe tout l\'écran. Pour en sortir : <span class="kbd">Échap</span>, <span class="kbd">F11</span> ou le bouton « Quitter le plein écran » en haut à droite (avec « Réduire » et « Fermer »).',
    '<span class="kbd">F8</span> ou le bouton œil : le mode immersif ne garde que les notes et le clavier, avec une petite barre « Quitter · Lecture/Pause · Arrêt ».',
    'Ces modes ne réinitialisent jamais la séance en cours.',
  ], { label: 'Ouvrir la lecture', route: 'player' }),
  t('tuto-plage', 'Affichage', 'Intermédiaire', 'Régler la plage du clavier', 2, [
    'Dans le lecteur, le bouton loupe règle la plage : automatique, clavier complet, ou première note et nombre de touches.',
    'Déplacez la plage vers les graves ou les aigus, réglez la hauteur et la largeur du clavier. Les notes hors plage sont signalées sur les bords.',
  ], { label: 'Ouvrir la lecture', route: 'player' }),
  t('tuto-notes', 'Apprendre', 'Débutant', 'Apprendre les notes', 5, [
    'Commencez par le <strong>Cours</strong> (leçons 1 à 7) : clavier, octaves, noms des notes.',
    'Le <strong>Solfège</strong> enseigne la lecture sur la portée (clé de sol, clé de fa, lignes supplémentaires…), avec une portée pour chaque question.',
    'Répondez en cliquant, ou en jouant la note : la correction explique l\'erreur.',
  ], { label: 'Ouvrir le solfège', route: 'solfege' }),
  t('tuto-attente', 'Apprendre', 'Débutant', 'Apprendre un morceau en mode Attente', 4, [
    'Ouvrez un morceau depuis la bibliothèque, choisissez le mode <strong>Attente</strong> et la main droite.',
    'Le morceau s\'arrête sur chaque note jusqu\'à ce que vous la jouiez : prenez votre temps.',
    'Puis la main gauche, puis les deux mains, puis le mode <strong>Jeu</strong> (en mesure), d\'abord ralenti.',
  ], { label: 'Ouvrir la bibliothèque', route: 'library' }),
  t('tuto-accords', 'Apprendre', 'Intermédiaire', 'Les accords', 5, [
    'Le parcours <strong>Accords</strong> va pas à pas : un accord, deux accords, enchaînements, mélodie sur une basse, deux mains, puis accords mineurs, septièmes…',
    'Chaque accord est dessiné sur la portée et vérifié quand vous le jouez (toutes les notes ensemble).',
    'Dans Exercices, « Enchaînement d\'accords » et « Mélodie accompagnée » prolongent le travail.',
  ], { label: 'Ouvrir les accords', route: 'accords' }),
  t('tuto-deux-mains', 'Apprendre', 'Intermédiaire', 'Jouer à deux mains', 4, [
    'Travaillez toujours chaque main seule avant de les réunir.',
    'Dans le lecteur, la main non travaillée est atténuée : l\'ordinateur la joue pour vous (réglable).',
    'Exercices › Programme de dextérité : la synchronisation des deux mains y est mesurée.',
  ], { label: 'Ouvrir les exercices', route: 'exercises' }),
  t('tuto-rattrapage', 'Progresser', 'Intermédiaire', 'Les exercices de rattrapage', 3, [
    'PianoMaster repère vos difficultés actuelles : notes, passages, rythme, main plus faible.',
    'Exercices › « Votre plan de rattrapage » propose un exercice pour chacune, avec sa raison.',
    'Quand vous réussissez plusieurs séances de suite, la difficulté disparaît : la maîtrise est réévaluée automatiquement.',
  ], { label: 'Voir mon plan de rattrapage', route: 'exercises' }),
  t('tuto-statistiques', 'Progresser', 'Intermédiaire', 'Comprendre ses statistiques', 3, [
    'La <strong>maîtrise actuelle</strong> se calcule sur vos dernières séances : une note est « acquise » après plusieurs réussites confirmées.',
    'L\'<strong>historique complet</strong> garde toutes les erreurs passées, sans pénaliser ce que vous savez maintenant.',
    'Les passages difficiles d\'un morceau se travaillent en boucle d\'un clic.',
  ], { label: 'Ouvrir les statistiques', route: 'stats' }),
  t('tuto-niveaux', 'Progresser', 'Intermédiaire', 'Niveaux, examens et évaluation de départ', 3, [
    'Chaque niveau se termine par un examen de trois épreuves aux critères fixes (vos réglages personnels ne s\'appliquent pas).',
    'Vous jouez déjà ? L\'évaluation de départ (ce n\'est pas un examen) vous conseille un point de départ.',
    'En cas d\'échec, le bilan indique quoi travailler ; l\'examen se repasse à tout moment.',
  ], { label: 'Ouvrir les niveaux', route: 'levels' }),
  t('tuto-composer', 'Créer', 'Intermédiaire', 'Jouer librement et composer', 4, [
    'Mode libre et composition : jouez librement, puis « Enregistrer » (décompte, métronome facultatif).',
    'Corrigez dans la grille : choisir une note, la monter, la décaler, l\'allonger, changer de main ; ajoutez silences et accords au point d\'insertion.',
    '« Écouter » pour vérifier, « Sauvegarder » pour la garder dans votre profil, « Apprendre » pour la jouer avec les notes qui tombent.',
  ], { label: 'Ouvrir le mode libre', route: 'compose' }),
  t('tuto-midi-fichiers', 'Créer', 'Avancé', 'Importer et exporter des fichiers MIDI', 3, [
    'Bibliothèque : ajoutez des fichiers ou des dossiers entiers (ou glissez-les dans la fenêtre) ; ils sont analysés automatiquement.',
    'Mode libre : « Importer MIDI » ouvre un fichier dans l\'éditeur ; « Exporter MIDI » crée un vrai fichier .mid (deux pistes, tempo et mesure conservés).',
    'Le catalogue libre de droits propose des morceaux du domaine public prêts à jouer ; vos fichiers personnels restent soumis aux droits de leurs auteurs.',
  ], { label: 'Ouvrir la bibliothèque', route: 'library' }),
];
