// PianoMaster — Tutoriels intégrés (hors ligne), classés par thème et par niveau.
// Chaque tutoriel : étapes courtes, puis un bouton qui ouvre la page concernée pour essayer tout de suite.

import { tx } from '../../Core/I18n/i18n.js';

export const THEMES = [tx('Prise en main'), tx('Clavier et son'), tx('Affichage'), tx('Apprendre'), tx('Progresser'), tx('Créer')];
export const LEVELS = [tx('Débutant'), tx('Intermédiaire'), tx('Avancé')];

const t = (id, theme, level, title, minutes, steps, action = null) => ({ id, theme, level, title, minutes, steps, action });

export const TUTORIALS = [
  t('tuto-premiers-pas', tx('Prise en main'), tx('Débutant'), tx('Premiers pas dans PianoMaster'), 3, [
    tx`Le menu de gauche regroupe tout : <strong>Pratique</strong> (accueil, bibliothèque, lecture, mode libre), <strong>Apprendre</strong> (cours, solfège, accords, parcours, niveaux, exercices, gammes), <strong>Suivi</strong> (statistiques) et <strong>Application</strong> (clavier et son, paramètres, aide).`,
    tx`L'<strong>accueil</strong> propose chaque jour un défi et les conseils du coach, adaptés à votre niveau.`,
    tx`Chaque personne qui utilise PianoMaster peut avoir son <strong>profil</strong> (en bas du menu) : ses réglages, ses résultats et ses compositions restent séparés.`,
    tx('Toutes vos données restent sur cet ordinateur, et une sauvegarde automatique est faite chaque jour.'),
  ], { label: tx('Ouvrir l\'accueil'), route: 'home' }),
  t('tuto-midi', tx('Clavier et son'), tx('Débutant'), tx('Brancher son clavier MIDI'), 4, [
    tx('Branchez le clavier en USB et allumez-le : il est détecté automatiquement, sans redémarrer. Le témoin en bas du menu passe au vert (« Clavier connecté »).'),
    tx`Ouvrez <strong>Clavier et son</strong> et jouez une touche : son nom, son numéro, sa force (vélocité) et le clavier d'origine s'affichent. Le journal liste tous les messages reçus.`,
    tx`<strong>Entrée MIDI</strong> : les notes que vous jouez arrivent dans PianoMaster. <strong>Sortie MIDI</strong> : PianoMaster envoie des notes à un instrument. Avec un seul clavier, « Tous les claviers connectés » suffit.`,
    tx('Si votre piano numérique produit déjà le son, désactivez « Entendre mon clavier » pour éviter un son en double.'),
  ], { label: tx('Ouvrir Clavier et son'), route: 'devices' }),
  t('tuto-sons', tx('Clavier et son'), tx('Débutant'), tx('Choisir le son et régler les volumes'), 3, [
    tx('Paramètres › Clavier MIDI et son : choisissez l\'instrument (piano de concert, piano électrique, orgue, clavecin…).'),
    `${tx`Réglez séparément le volume de la musique (notes jouées par le logiciel), de votre jeu et du métronome. La touche`} <span class="kbd">M</span> ${tx`coupe le son.`}`,
    tx('La réverbération ajoute de l\'espace au son : un peu suffit.'),
  ], { label: tx('Ouvrir les réglages du son'), route: 'settings' }),
  t('tuto-ordi', tx('Clavier et son'), tx('Débutant'), tx('Jouer avec le clavier de l\'ordinateur'), 2, [
    tx('Sans clavier MIDI, la rangée du milieu du clavier de l\'ordinateur joue les touches blanches, celle du dessus les touches noires.'),
    tx('Le schéma (Paramètres › Clavier MIDI et son, ou dans le lecteur) montre quelle touche joue quelle note, avec les lettres de votre clavier.'),
    tx('C\'est pratique pour découvrir, mais un vrai clavier reste indispensable pour la force de frappe et la position des mains.'),
  ], { label: tx('Voir le schéma des touches'), route: 'settings' }),
  t('tuto-affichage', tx('Affichage'), tx('Débutant'), tx('Noms des notes, octaves et repères'), 3, [
    tx('Paramètres › Affichage du piano : choisissez la notation (C D E, Do Ré Mi, C/Do… ou aucun nom) et la numérotation des octaves (internationale : le Do central est C4/Do4).'),
    tx('Les repères du clavier sont indépendants : aucun, les Do, ou toutes les touches blanches.'),
    tx('Les doigtés (1 pouce … 5 auriculaire) s\'affichent dans un cercle lorsqu\'ils sont connus.'),
  ], { label: tx('Ouvrir l\'affichage du piano'), route: 'settings' }),
  t('tuto-plein-ecran', tx('Affichage'), tx('Débutant'), tx('Plein écran et mode immersif'), 2, [
    `<span class="kbd">F11</span> ${tx`ou le bouton plein écran : la fenêtre occupe tout l'écran. Pour en sortir :`} <span class="kbd">${tx`Échap`}</span>, <span class="kbd">F11</span> ${tx`ou le bouton « Quitter le plein écran » en haut à droite (avec « Réduire » et « Fermer »).`}`,
    `<span class="kbd">F8</span> ${tx`ou le bouton œil : le mode immersif ne garde que les notes et le clavier, avec une petite barre « Quitter · Lecture/Pause · Arrêt ».`}`,
    tx('Ces modes ne réinitialisent jamais la séance en cours.'),
  ], { label: tx('Ouvrir la lecture'), route: 'player' }),
  t('tuto-plage', tx('Affichage'), tx('Intermédiaire'), tx('Régler la plage du clavier'), 2, [
    tx('Dans le lecteur, le bouton loupe règle la plage : automatique, clavier complet, ou première note et nombre de touches.'),
    tx('Déplacez la plage vers les graves ou les aigus, réglez la hauteur et la largeur du clavier. Les notes hors plage sont signalées sur les bords.'),
  ], { label: tx('Ouvrir la lecture'), route: 'player' }),
  t('tuto-notes', tx('Apprendre'), tx('Débutant'), tx('Apprendre les notes'), 5, [
    tx`Commencez par le <strong>Cours</strong> (leçons 1 à 7) : clavier, octaves, noms des notes.`,
    tx`Le <strong>Solfège</strong> enseigne la lecture sur la portée (clé de sol, clé de fa, lignes supplémentaires…), avec une portée pour chaque question.`,
    tx('Répondez en cliquant, ou en jouant la note : la correction explique l\'erreur.'),
  ], { label: tx('Ouvrir le solfège'), route: 'solfege' }),
  t('tuto-attente', tx('Apprendre'), tx('Débutant'), tx('Apprendre un morceau en mode Attente'), 4, [
    tx`Ouvrez un morceau depuis la bibliothèque, choisissez le mode <strong>Attente</strong> et la main droite.`,
    tx('Le morceau s\'arrête sur chaque note jusqu\'à ce que vous la jouiez : prenez votre temps.'),
    tx`Puis la main gauche, puis les deux mains, puis le mode <strong>Jeu</strong> (en mesure), d'abord ralenti.`,
  ], { label: tx('Ouvrir la bibliothèque'), route: 'library' }),
  t('tuto-accords', tx('Apprendre'), tx('Intermédiaire'), tx('Les accords'), 5, [
    tx`Le parcours <strong>Accords</strong> va pas à pas : un accord, deux accords, enchaînements, mélodie sur une basse, deux mains, puis accords mineurs, septièmes…`,
    tx('Chaque accord est dessiné sur la portée et vérifié quand vous le jouez (toutes les notes ensemble).'),
    tx('Dans Exercices, « Enchaînement d\'accords » et « Mélodie accompagnée » prolongent le travail.'),
  ], { label: tx('Ouvrir les accords'), route: 'accords' }),
  t('tuto-deux-mains', tx('Apprendre'), tx('Intermédiaire'), tx('Jouer à deux mains'), 4, [
    tx('Travaillez toujours chaque main seule avant de les réunir.'),
    tx('Dans le lecteur, la main non travaillée est atténuée : l\'ordinateur la joue pour vous (réglable).'),
    tx('Exercices › Programme de dextérité : la synchronisation des deux mains y est mesurée.'),
  ], { label: tx('Ouvrir les exercices'), route: 'exercises' }),
  t('tuto-rattrapage', tx('Progresser'), tx('Intermédiaire'), tx('Les exercices de rattrapage'), 3, [
    tx('PianoMaster repère vos difficultés actuelles : notes, passages, rythme, main plus faible.'),
    tx('Exercices › « Votre plan de rattrapage » propose un exercice pour chacune, avec sa raison.'),
    tx('Quand vous réussissez plusieurs séances de suite, la difficulté disparaît : la maîtrise est réévaluée automatiquement.'),
  ], { label: tx('Voir mon plan de rattrapage'), route: 'exercises' }),
  t('tuto-statistiques', tx('Progresser'), tx('Intermédiaire'), tx('Comprendre ses statistiques'), 3, [
    tx`La <strong>maîtrise actuelle</strong> se calcule sur vos dernières séances : une note est « acquise » après plusieurs réussites confirmées.`,
    tx`L'<strong>historique complet</strong> garde toutes les erreurs passées, sans pénaliser ce que vous savez maintenant.`,
    tx('Les passages difficiles d\'un morceau se travaillent en boucle d\'un clic.'),
  ], { label: tx('Ouvrir les statistiques'), route: 'stats' }),
  t('tuto-niveaux', tx('Progresser'), tx('Intermédiaire'), tx('Niveaux, examens et évaluation de départ'), 3, [
    tx('Chaque niveau se termine par un examen de trois épreuves aux critères fixes (vos réglages personnels ne s\'appliquent pas).'),
    tx('Vous jouez déjà ? L\'évaluation de départ (ce n\'est pas un examen) vous conseille un point de départ.'),
    tx('En cas d\'échec, le bilan indique quoi travailler ; l\'examen se repasse à tout moment.'),
  ], { label: tx('Ouvrir les niveaux'), route: 'levels' }),
  t('tuto-composer', tx('Créer'), tx('Intermédiaire'), tx('Jouer librement et composer'), 4, [
    tx('Mode libre et composition : jouez librement, puis « Enregistrer » (décompte, métronome facultatif).'),
    tx('Corrigez dans la grille : choisir une note, la monter, la décaler, l\'allonger, changer de main ; ajoutez silences et accords au point d\'insertion.'),
    tx('« Écouter » pour vérifier, « Sauvegarder » pour la garder dans votre profil, « Apprendre » pour la jouer avec les notes qui tombent.'),
  ], { label: tx('Ouvrir le mode libre'), route: 'compose' }),
  t('tuto-midi-fichiers', tx('Créer'), tx('Avancé'), tx('Importer et exporter des fichiers MIDI'), 3, [
    tx('Bibliothèque : ajoutez des fichiers ou des dossiers entiers (ou glissez-les dans la fenêtre) ; ils sont analysés automatiquement.'),
    tx('Mode libre : « Importer MIDI » ouvre un fichier dans l\'éditeur ; « Exporter MIDI » crée un vrai fichier .mid (deux pistes, tempo et mesure conservés).'),
    tx('Le catalogue libre de droits propose des morceaux du domaine public prêts à jouer ; vos fichiers personnels restent soumis aux droits de leurs auteurs.'),
  ], { label: tx('Ouvrir la bibliothèque'), route: 'library' }),
];
