// PianoMaster — Aide intégrée

import { tx } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, modal } from '../../Components/ui.js';
import { TUTORIALS, THEMES, LEVELS as TUTO_LEVELS } from '../../../Learning/Tutorials/tutorials.js';
import { PRODUCT } from '../../../Core/Configuration/product.js';
import { aboutDialog } from '../../Components/about.js';
import { allCourseLessons } from '../../../Learning/Course/registry.js';

const SECTIONS = [
  ['play', tx('Bien démarrer'), `<ol style="padding-left:18px;color:var(--text-muted);line-height:1.6">
    <li>${tx`Branchez votre clavier MIDI en USB (détection automatique). Sans clavier : jouez avec la souris sur le clavier à l'écran ou avec le clavier de l'ordinateur.`}</li>
    <li>${tx`Ouvrez un morceau depuis la <strong>Bibliothèque</strong> (six morceaux de démonstration sont fournis).`}</li>
    <li>${tx`Choisissez le mode <strong>Attente</strong> et la main à travailler, puis jouez la première note : le morceau démarre et vous attend.`}</li>
    <li>${tx`En fin de séance, le bilan indique votre précision et les passages à retravailler.`}</li></ol>`],
  ['target', tx('Les trois modes'), `<ul><li>${tx`<strong>Écoute</strong> : le morceau est joué en entier, vous observez les notes et le clavier.`}</li>
    <li>${tx`<strong>Attente</strong> : le morceau s'arrête sur chaque note (ou accord) jusqu'à ce que vous la jouiez. Idéal pour apprendre.`}</li>
    <li>${tx`<strong>Jeu</strong> : le morceau défile en mesure ; chaque note est jugée juste, fausse ou manquée, avec une tolérance rythmique réglable.`}</li></ul>
    <p>${tx`Choisissez la main travaillée (gauche, droite, deux mains) : l'ordinateur joue le reste.`}</p>`],
  ['repeat', tx('Boucle intelligente'), `<p>${tx`Appuyez sur`} <span class="kbd">B</span> ${tx`au début du passage, puis à la fin (ou utilisez le bouton boucle). Le passage est répété :
    à chaque réussite (90 % par défaut) la vitesse augmente de 10 % jusqu'à 100 % ; après trois réussites à pleine vitesse, la boucle s'arrête : le passage est maîtrisé.
    En cas d'échec, la vitesse diminue légèrement. Le bilan de séance propose aussi « Travailler les passages difficiles ».`}</p>`],
  ['restart', tx('Retour intelligent'), `<p>${tx`Dans Paramètres › Apprentissage, choisissez « Retour intelligent » en cas d'erreur : après plusieurs fausses notes au même endroit,
    PianoMaster revient au début de la mesure (ou quelques notes / secondes avant) pour reprendre calmement.`}</p>`],
  ['library', tx('Bibliothèque'), `<ul><li>${tx`Importez des fichiers, des dossiers entiers ou glissez-les dans la fenêtre : analyse automatique (niveau 0 à 5, tonalité, tempo, accords, étendue…).`}</li>
    <li>${tx`Les doublons exacts sont ignorés à l'import ; le bouton « doublons » repère la même musique dans des fichiers différents.`}</li>
    <li>${tx`Recherche instantanée (`}<span class="kbd">${tx`Ctrl`}</span>+<span class="kbd">F</span>${tx`), filtres combinables, favoris, collections, renommage intelligent « Compositeur - Titre.mid ».`}</li>
    <li>${tx`Retirer un morceau ne supprime jamais le fichier, et peut être annulé.`}</li></ul>`],
  ['keyboard', tx('Jouer avec le clavier de l\'ordinateur'), `<p>${tx`Touches blanches :`} <span class="kbd">A</span> <span class="kbd">S</span> <span class="kbd">D</span> <span class="kbd">F</span> <span class="kbd">G</span> <span class="kbd">H</span> <span class="kbd">J</span> <span class="kbd">K</span> <span class="kbd">L</span> ${tx`(QWERTY ; en AZERTY : Q S D F G H J K L).
    Touches noires : la rangée du dessus (W/Z, E, T, Y, U, O, P). Changez d'octave avec`} <span class="kbd">Z</span>/<span class="kbd">X</span> ${tx`(QWERTY ; W/X en AZERTY).`}</p>`],
  ['usb', tx('Clavier MIDI et son'), `<ul><li>${tx`Le témoin en bas du menu indique « Clavier connecté » (vert) ou « Aucun clavier ». Un clic ouvre <strong>Clavier et son</strong> : liste des claviers, connexion / déconnexion, test « jouez une touche » (nom, octave, numéro MIDI, vélocité), journal des messages.`}</li>
    <li>${tx`Un clavier MIDI <strong>envoie</strong> des notes mais ne produit pas forcément de son : le son vient du synthétiseur de PianoMaster (« Entendre mon clavier ») et/ou d'une sortie MIDI.`}</li>
    <li>${tx`Volumes séparés : général, musique, mon jeu, métronome ; son coupé avec`} <span class="kbd">M</span>.</li>
    <li>${tx`Débrancher le clavier en jouant relâche toutes ses notes ; rebranché, il est reconnu automatiquement.`}</li></ul>`],
  ['maximize', tx('Grand écran et plage de notes'), `<ul><li>${tx`<strong>Plein écran</strong> (fenêtre) :`} <span class="kbd">F11</span> ${tx`ou le bouton plein écran. Pour en sortir :`} <span class="kbd">${tx`Échap`}</span>, <span class="kbd">F11</span> ${tx`ou le bouton « Quitter le plein écran » affiché en haut à droite, à côté de « Réduire » et « Fermer » (Windows masque ses propres boutons en plein écran).`}</li>
    <li>${tx`<strong>Mode immersif</strong> (interface) :`} <span class="kbd">F8</span> ${tx`ou le bouton œil ; seuls les notes et le clavier restent, avec une petite barre « Quitter le mode immersif · Lecture / Pause · Arrêt ».`} <span class="kbd">${tx`Échap`}</span> ${tx`en sort.`} <span class="kbd">F6</span> ${tx`masque seulement le menu,`} <span class="kbd">F7</span> ${tx`le panneau d'informations.`}</li>
    <li>${tx`Ces changements ne réinitialisent jamais la séance : le morceau, la position et vos résultats sont conservés. En fermant PianoMaster, la séance en cours est enregistrée.`}</li>
    <li>${tx`Bouton loupe : plage automatique, ajustée aux notes, 1 à 5 octaves, 49 à 88 touches, toute la plage MIDI ou personnalisée ; déplacement grave / aigu, recentrage automatique, verrouillage, zoom temporel. Les notes hors plage sont signalées sur les bords.`}</li>
    <li>${tx`Bouton partition : partition simplifiée synchronisée au-dessus du clavier (depuis le MIDI ou une partition MusicXML associée).`}</li>
    <li>${tx`Bouton écran : affichage élève dans une seconde fenêtre (sur le second écran s'il existe), piloté par la fenêtre principale.`}</li></ul>`],
  ['play', tx('Barre de transport et vitesse'), `<ul><li>${tx`Lecture / pause (`}<span class="kbd">${tx`Espace`}</span>${tx`), arrêt (`}<span class="kbd">${tx`Fin`}</span> ${tx`: retour au début), retour au début, mesure précédente / suivante (`}<span class="kbd">←</span> <span class="kbd">→</span>${tx`), retour et avance rapides (`}<span class="kbd">,</span> <span class="kbd">.</span>${tx`), morceau précédent / suivant (`}<span class="kbd">${tx`Page ↑`}</span> <span class="kbd">${tx`Page ↓`}</span>).</li>
    <li>${tx`Boucle A–B précise :`} <span class="kbd">[</span> ${tx`place A,`} <span class="kbd">]</span> ${tx`place B. Répétition du morceau :`} <span class="kbd">R</span>.</li>
    <li>${tx`Vitesse de 0 à 200 % (préréglages, curseur, saisie,`} <span class="kbd">↑</span> <span class="kbd">↓</span>${tx`) : la hauteur des notes ne change jamais ; à 0 %, la lecture est en pause. Tous les raccourcis sont modifiables (Paramètres › Raccourcis).`}</li></ul>`],
  ['record', tx('Enregistrer sa séance'), `<p>${tx`Bouton rouge de la barre de transport (`}<span class="kbd">F9</span>${tx`) : audio WAV (son produit par PianoMaster) ou vidéo de la scène de jeu avec le son (MP4 si disponible, sinon WebM). Nom et dossier au choix, pause / reprise, compteur. Le micro n'est utilisé que si vous le cochez. Un indicateur rouge reste visible pendant tout l'enregistrement.`}</p>`],
  ['book', tx('Programme, compétences, gammes et coach'), `<ul><li>${tx`<strong>Programme</strong> : ${allCourseLessons().length} leçons en 14 modules (A à N), de la découverte du clavier à l'interprétation, avec explications, démonstrations, étapes validées automatiquement, erreurs fréquentes, prérequis conseillés et exercices pratiques.`}</li>
    <li>${tx`<strong>Compétences</strong> (menu Suivi) : chaque compétence correspond à une capacité précise — comprendre, lire, jouer, entendre, reproduire d'oreille — et son état (non découverte, en apprentissage, pratiquée, récemment réussie, à réviser, consolidée) est calculé sur vos réponses réelles. Les propositions (« Votre programme » sur l'accueil) donnent toujours leur raison ; sans données suffisantes, aucune conclusion n'est tirée.`}</li>
    <li>${tx`<strong>Gammes</strong> : 12 majeures et 12 mineures (naturelles, harmoniques, mélodiques), chromatique ; notes, armure, doigtés (source indiquée), accords des degrés, morceaux associés (tonalité <em>estimée</em>).`}</li>
    <li>${tx`<strong>Coach</strong> : nature des erreurs (fausses notes, notes en trop, manquées, accords incomplets, avance / retard), conseils motivés en fin de séance, tempo adaptatif réglable, masquage progressif des noms des notes.`}</li></ul>`],
  ['note', tx('Noms des notes et doigtés'), `<ul><li>${tx`<strong>Notation</strong> (Paramètres › Affichage du piano) : internationale (C, D, E…), solfège (Do, Ré, Mi…), combinée (C/Do…) ou aucun nom.`}</li>
    <li>${tx`<strong>Octaves</strong> : en notation internationale, le Do central (n° MIDI 60) s'appelle C4 ou Do4 ; l'usage français traditionnel l'appelle Do3. Choisissez la numérotation : elle s'applique partout (clavier, notes, cours, statistiques, diagnostic).`}</li>
    <li>${tx`<strong>Repères du clavier</strong> (indépendants de la notation) : aucun, les Do, ou toutes les touches blanches. Les noms des notes qui tombent se règlent séparément pour les morceaux et pour les exercices.`}</li>
    <li>${tx`<strong>Doigtés</strong> : numéro dans un cercle (1 pouce, 2 index, 3 majeur, 4 annulaire, 5 auriculaire), affiché uniquement lorsqu'il est connu (exercices, gammes, démonstrations, pièces pour débutants du catalogue, partitions MusicXML).`}</li>
    <li>${tx`<strong>Notation sur les touches</strong> : si vous la choisissez différente de celle des notes, elle s'applique à tous les claviers affichés (lecteur, leçons, jeux, gammes, mode libre, diagnostic).`}</li></ul>`],
  ['palette', tx('Personnalisation'), `<p>${tx`Paramètres › Apparence : 13 thèmes et un thème automatique (dont un mode clair, un contraste élevé et un thème adapté au daltonisme), et chaque couleur modifiable :
    mains, erreurs, réussites, fond, touches… Copiez votre thème pour le partager. Le clavier, la vitesse de défilement, les noms de notes et les doigtés se règlent aussi.`}</p>`],
  ['shield', tx('Données et sauvegardes'), `<p>${tx`Tout reste sur cet ordinateur. Une sauvegarde automatique est faite chaque jour (Paramètres › Sauvegardes), avec restauration en un clic.
    Chaque profil (élève, professeur, enfant…) a ses propres paramètres et statistiques.`}</p>`],
  ['alert', tx('Dépannage'), `<ul><li>${tx`<strong>Clavier non détecté</strong> : ouvrez « Clavier et son », cliquez « Rechercher à nouveau » ; fermez les autres logiciels de musique qui l'utiliseraient.`}</li>
    <li>${tx`<strong>Pas de son</strong> : « Clavier et son » › Tester la musique : le signal produit est mesuré. Vérifiez la sortie audio choisie et le volume de Windows.`}</li>
    <li>${tx`<strong>Son en double</strong> : si votre piano numérique produit déjà le son, désactivez « Entendre mon clavier ».`}</li>
    <li>${tx`<strong>Fichier introuvable</strong> : Bibliothèque › bouton loupe « fichiers déplacés » (recherche par contenu identique), ou fiche du morceau › « Relocaliser ».`}</li></ul>`],
];

export default {
  title: tx('Aide'),
  mount(view, ctx, params = {}) {
    let theme = '';
    let level = '';
    const renderTutorials = () => {
      const list = TUTORIALS.filter((x) => (!theme || x.theme === theme) && (!level || x.level === level));
      view.querySelector('[data-tutos]').innerHTML = list.map((x) => `<button class="tile" data-tuto="${x.id}" style="text-align:left"><span class="row" style="gap:6px"><span class="chip">${esc(x.theme)}</span><span class="chip">${esc(x.level)}</span><span class="faint" style="font-size:.85em">${tx`${x.minutes} min`}</span></span><h4>${esc(x.title)}</h4></button>`).join('') || `<p class="muted">${tx`Aucun tutoriel pour ce choix.`}</p>`;
    };
    view.innerHTML = `<div class="page">
      <div class="card" style="margin-bottom:18px"><div class="card-head"><h2>${icon('book', 20)}${tx`Tutoriels`}</h2><span class="spacer"></span>
        <select class="select" data-theme><option value="">${tx`Tous les thèmes`}</option>${THEMES.map((x) => `<option>${esc(x)}</option>`).join('')}</select>
        <select class="select" data-level><option value="">${tx`Tous les niveaux`}</option>${TUTO_LEVELS.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
        <p class="muted" style="margin-top:0">${tx`Des guides courts, disponibles sans connexion, avec un bouton pour essayer aussitôt.`}</p>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px" data-tutos></div></div>
      <h2 style="margin:6px 0 12px;font-size:1.05em">${tx`Aide de référence`}</h2>
      <div class="help-grid">${SECTIONS.map(([ic, title, html]) => `<div class="card"><h2>${icon(ic, 20)}${title}</h2>${html}</div>`).join('')}</div>
      <p class="faint" style="text-align:center;margin-top:24px">${tx`${esc(PRODUCT.signature)} · version ${esc(ctx.info?.version || '')} ·`} <button class="btn sm ghost" data-about>${icon('info', 14)}${tx`À propos de PianoMaster`}</button></p></div>`;
    view.querySelector('[data-about]').onclick = () => aboutDialog(ctx);
    renderTutorials();
    view.querySelector('[data-theme]').onchange = (e) => { theme = e.target.value; renderTutorials(); };
    view.querySelector('[data-level]').onchange = (e) => { level = e.target.value; renderTutorials(); };
    view.querySelector('[data-tutos]').onclick = (e) => {
      const b = e.target.closest('[data-tuto]');
      if (!b) return;
      const x = TUTORIALS.find((y) => y.id === b.dataset.tuto);
      modal({
        title: x.title, icon: 'book', wide: true,
        body: `<div class="row" style="gap:6px"><span class="chip">${esc(x.theme)}</span><span class="chip">${esc(x.level)}</span><span class="faint">${tx`≈ ${x.minutes} min`}</span></div><ol class="tuto-steps">${x.steps.map((st) => `<li>${st}</li>`).join('')}</ol>`,
        actions: [{ label: tx('Fermer'), kind: 'ghost' }, ...(x.action ? [{ label: x.action.label, kind: 'primary', icon: 'play', run: () => ctx.navigate(x.action.route, x.action.params || {}) }] : [])],
      });
    };
    if (params?.tuto) view.querySelector(`[data-tuto="${params.tuto}"]`)?.click();
  },
};
