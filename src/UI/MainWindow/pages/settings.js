// PianoMaster — Paramètres (par profil) : apparence, couleurs, piano, MIDI, apprentissage, sauvegardes…

import { txc, i18n, LANGUAGES, tx, PERCENT } from '../../../Core/I18n/i18n.js';
import { createNarrator } from '../../Components/voice.js';
import { icon } from '../../Icons/icons.js';
import { esc, el, modal, toast, confirmDialog, switchHtml } from '../../Components/ui.js';
import { onboardingDialog } from '../../Components/onboarding.js';
import { THEMES, TOKENS, resolveTheme, AUTO_THEME } from '../../Themes/themes.js';
import { INSTRUMENTS } from '../../../MIDI/Player/synth.js';
import { TOLERANCES } from '../../../Core/Configuration/defaults.js';
import { noteName, NOTATIONS, OCTAVE_STYLES } from '../../../Piano/Notes/notes.js';
import { PRODUCT, copyright } from '../../../Core/Configuration/product.js';
import { aboutDialog } from '../../Components/about.js';
import { diagnosticDialog } from '../../Components/diagnostic.js';
import { COMPUTER_MUSIC_CODES } from '../../../MIDI/Devices/devices.js';
import { computerKeysDialog } from '../../Components/computer-keys.js';
import { RANGE_MODES } from '../../../Piano/Visualisation/view-range.js';
import { NOTE_PALETTES } from '../../../Piano/Visualisation/stage.js';
import { childModePatch } from '../../../Core/Configuration/child-mode.js';

let VOICES = [];
let LANGS = []; // langues que cette version permet de choisir
const SECTIONS = [
  { id: 'appearance', label: tx('Apparence'), icon: 'palette' },
  { id: 'display', label: tx('Affichage du piano'), icon: 'piano' },
  { id: 'midi', label: tx('Clavier MIDI et son'), icon: 'keyboard' },
  { id: 'learning', label: tx('Apprentissage'), icon: 'target' },
  { id: 'coach', label: tx('Coach et tempo adaptatif'), icon: 'sparkles' },
  { id: 'recording', label: tx('Enregistrements'), icon: 'record' },
  { id: 'library', label: tx('Bibliothèque'), icon: 'library' },
  { id: 'stats', label: tx('Objectifs et statistiques'), icon: 'chart' },
  { id: 'backup', label: tx('Sauvegardes'), icon: 'shield' },
  { id: 'accessibility', label: tx('Accessibilité'), icon: 'eye' },
  { id: 'shortcuts', label: tx('Raccourcis clavier'), icon: 'keyboard' },
  { id: 'advanced', label: tx('Avancé et à propos'), icon: 'settings' },
];

const opt = (pairs) => pairs.map(([value, label]) => ({ value, label }));

function rowsFor(section, ctx) {
  const pitchLabel = (v) => noteName(v, { lang: ctx.settings.general.noteNames, octaveStyle: ctx.settings.general.octaveStyle });
  switch (section) {
    case 'appearance': return [
      { key: 'interface.childMode', label: tx('Mode enfant'), desc: tx('Interface simplifiée et colorée, textes plus grands, couleurs des notes identiques à celles des touches, consignes courtes, parties de jeux plus courtes, aucune pénalité qui fait reculer. Vos réglages actuels sont mémorisés et restaurés à la désactivation. Aucune publicité, aucune donnée envoyée en ligne.'), type: 'switch' },
      { key: 'interface.radius', label: tx('Arrondi des angles'), type: 'range', min: 0, max: 24, step: 1, format: (v) => `${v} px` },
      { key: 'interface.fontScale', label: tx('Taille des textes'), type: 'range', min: 0.85, max: 1.35, step: 0.05, format: (v) => `${Math.round(v * 100)}${PERCENT}` },
      { key: 'interface.density', label: tx('Densité'), type: 'select', options: opt([['comfortable', tx('Confortable')], ['compact', tx('Compacte')]]) },
      { key: 'interface.animations', label: tx('Animations et transitions'), type: 'switch' },
      { key: 'interface.sidebarCollapsed', label: tx('Menu latéral réduit'), type: 'switch' },
      { key: 'interface.rememberLayout', label: tx('Mémoriser la présentation'), desc: tx('Menu masqué, panneau d\'informations masqué et mode immersif sont conservés d\'une séance à l\'autre.'), type: 'switch' },
      { key: 'interface.navHidden', label: tx('Menu de navigation masqué'), type: 'switch' },
      { key: 'interface.panelHidden', label: tx('Panneau d\'informations masqué (lecture)'), type: 'switch' },
    ];
    case 'display': return [
      { key: 'display.fallSeconds', label: tx('Vitesse de défilement'), desc: tx('Nombre de secondes de musique visibles au-dessus du clavier.'), type: 'range', min: 1, max: 8, step: 0.5, format: (v) => `${v} s` },
      { key: 'display.keyboardHeight', label: tx('Hauteur du clavier'), type: 'range', min: 80, max: 260, step: 10, format: (v) => `${v} px` },
      { key: 'display.keyboardWidth', label: tx('Largeur occupée par le clavier'), desc: tx('Réduisez-la pour un clavier moins étiré sur un très grand écran (le clavier reste centré).'), type: 'range', min: 40, max: 100, step: 5, format: (v) => `${v}${PERCENT}` },
      { key: 'display.keyboardRange', label: tx('Plage de notes affichée'), desc: tx('Moins de touches = notes plus larges. Réglable aussi pendant la lecture (bouton loupe : clavier complet, automatique, première note et nombre de touches, déplacement vers les graves ou les aigus). La plage affichée ne dépend pas de votre clavier MIDI : seules les notes visibles changent.'), type: 'select', options: RANGE_MODES.map(([value, label]) => ({ value, label })) },
      { key: 'display.rangeLow', label: tx('Plage personnalisée : note la plus grave'), type: 'range', min: 0, max: 127, step: 1, format: pitchLabel },
      { key: 'display.rangeHigh', label: tx('Plage personnalisée : note la plus aiguë'), type: 'range', min: 0, max: 127, step: 1, format: pitchLabel },
      { key: 'display.rangeFollow', label: tx('Recentrer la plage sur les notes à jouer'), desc: tx('Pour les plages de 1 à 5 octaves et « ajustée » : la plage suit le morceau.'), type: 'switch' },
      { key: 'display.rangeLocked', label: tx('Plage verrouillée'), type: 'switch' },
      { key: 'display.seekStep', label: tx('Pas de l\'avance / du retour rapide'), type: 'range', min: 1, max: 30, step: 1, format: (v) => `${v} s` },
      // proposé seulement lorsqu'une deuxième langue peut être choisie dans cette version (Core/I18n/langues.js)
      ...(LANGS.length > 1 ? [{ key: 'general.language', label: tx('Langue'), desc: tx('Langue de l\'interface et des leçons. Le nom des notes se règle séparément.'), type: 'select', options: opt([['auto', tx('Langue du système')], ...LANGS.map((c) => [c, LANGUAGES[c].available ? LANGUAGES[c].name : tx`${LANGUAGES[c].name} (essai, traduction à relire)`])]) }] : []),
      { key: 'general.noteNames', label: tx('Notation des notes'), desc: tx('Système utilisé partout (clavier, notes qui tombent, consignes, statistiques). « Aucun » masque les noms pendant le jeu ; les leçons et statistiques emploient alors le solfège.'), type: 'select', options: opt(NOTATIONS) },
      { key: 'general.octaveStyle', label: tx('Numérotation des octaves'), desc: tx('Le Do central (n° MIDI 60) s\'appelle C4 / Do4 en notation internationale, Do3 dans l\'usage français traditionnel.'), type: 'select', options: opt(OCTAVE_STYLES) },
      { key: 'display.keyLabels', label: tx('Repères sur le clavier'), desc: tx('Indépendant de la notation : aucun repère, les Do avec leur numéro d\'octave, toutes les touches blanches, ou toutes les touches (les noires portent leurs deux noms : dièse et bémol, par exemple Do♯ / Ré♭).'), type: 'select', options: opt([['none', tx('Aucun')], ['c', tx('Les Do (repères d\'octave)')], ['all', tx('Toutes les touches blanches')], ['every', tx('Toutes les touches (blanches et noires)')]]) },
      { key: 'display.keyNoteNames', label: tx('Notation sur les touches du clavier'), desc: tx('Par défaut, la même que celle des notes qui tombent. Vous pouvez par exemple lire C, D, E sur les notes qui tombent et Do, Ré, Mi sur les touches.'), type: 'select', options: opt([['same', tx('Comme la notation des notes')], ...NOTATIONS]) },
      { key: 'display.showNoteNames', label: tx('Noms des notes qui tombent (morceaux)'), type: 'switch' },
      { key: 'display.exerciseNoteNames', label: tx('Noms des notes qui tombent (exercices et leçons)'), desc: tx('Désactivez-le pour vous entraîner à lire sans aide.'), type: 'switch' },
      { key: 'display.showFingers', label: tx('Doigtés'), desc: tx('Numéro du doigt dans un cercle (1 = pouce, 2 = index, 3 = majeur, 4 = annulaire, 5 = auriculaire), uniquement lorsqu\'il est connu (exercices, gammes, démonstrations, partitions MusicXML). Jamais deviné.'), type: 'switch' },
      { key: 'display.showMeasures', label: tx('Barres et numéros de mesure'), type: 'switch' },
      { key: 'display.showChordName', label: tx('Nom de l\'accord en cours'), type: 'switch' },
      { key: 'display.showPedal', label: tx('Indicateur de pédale'), type: 'switch' },
      { key: 'display.computerHints', label: tx('Lettres du clavier d\'ordinateur sur les touches'), desc: tx('Indique quelle touche de l\'ordinateur joue chaque note (disposition AZERTY ou QWERTY détectée).'), type: 'switch' },
      { key: 'display.noteColors', label: tx('Couleur des notes'), desc: tx('Par main (main droite / main gauche, couleurs du thème, modifiables dans Apparence) ou selon le nom de la note : chaque note a sa couleur, la même sur les notes qui tombent et sur une bande en bas des touches.'), type: 'select', options: opt([['hands', tx('Selon la main')], ['pitch', tx('Selon le nom de la note')]]) },
      { key: 'display.notePalette', label: tx('Palette des couleurs par note'), type: 'select', options: opt(Object.entries(NOTE_PALETTES).map(([k, p]) => [k, p.label])) },
      { key: 'display.handPattern', label: tx('Hachures sur les notes de la main gauche'), desc: tx('Repère visuel qui ne dépend pas de la couleur (utile en cas de daltonisme ou de couleurs par note).'), type: 'switch' },
      { key: 'display.particles', label: tx('Effets de réussite et d\'erreur'), type: 'switch' },
      { key: 'display.hitEffect', label: tx('Style de l\'effet'), desc: tx('Particules lumineuses, ou halo discret qui s\'efface (plus sobre).'), type: 'select', options: opt([['particles', tx('Particules')], ['halo', tx('Halo discret')]]) },
      { key: 'display.flame', label: tx('Effet des touches tenues'), desc: tx('Au-dessus de la touche tant que vous la maintenez, dans tous les claviers (leçons, jeux, gammes, mode libre, lecture). Jamais sur une fausse note ni sur les notes jouées par le logiciel. Désactivé si les animations sont réduites (Accessibilité).'), type: 'switch' },
      { key: 'display.holdEffect', label: tx('Style de l\'effet des touches tenues'), desc: tx('Flamme, halo lumineux (le plus sobre, sans mouvement), impulsion, particules ou onde.'), type: 'select', options: opt([['flame', tx('Flamme')], ['glow', tx('Halo lumineux (sans mouvement)')], ['pulse', tx('Impulsion')], ['particles', tx('Particules')], ['wave', tx('Onde')]]) },
    ];
    case 'midi': return [
      { key: 'audio.instrument', label: tx('Instrument du synthétiseur'), type: 'select', options: INSTRUMENTS.map((i) => ({ value: i.id, label: i.label })) },
      { key: 'audio.volume', label: tx('Volume général'), type: 'range', min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}${PERCENT}` },
      { key: 'audio.musicVolume', label: tx('Volume de la musique'), desc: tx('Notes jouées par le logiciel.'), type: 'range', min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}${PERCENT}` },
      { key: 'audio.userVolume', label: tx('Volume de mon jeu'), desc: tx('Notes jouées au clavier (MIDI, ordinateur, souris).'), type: 'range', min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}${PERCENT}` },
      { key: 'audio.muted', label: tx('Son coupé'), type: 'switch' },
      { key: 'audio.reverb', label: tx('Réverbération'), type: 'range', min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}${PERCENT}` },
      { key: 'audio.metronomeVolume', label: tx('Volume du métronome'), type: 'range', min: 0, max: 1, step: 0.05, format: (v) => `${Math.round(v * 100)}${PERCENT}` },
      { key: 'audio.output', label: tx('Sortie du son'), type: 'select', options: opt([['synth', tx('Synthétiseur intégré')], ['midi', tx('Sortie MIDI uniquement')], ['both', tx('Les deux')]]) },
      { key: 'midi.input', label: tx('Entrée MIDI'), type: 'select', options: [{ value: 'all', label: tx('Tous les claviers connectés') }, ...ctx.devices.list().inputs.map((d) => ({ value: d.id, label: d.name }))] },
      { key: 'midi.output', label: tx('Sortie MIDI'), type: 'select', options: [{ value: 'none', label: tx('Aucune') }, ...ctx.devices.list().outputs.map((d) => ({ value: d.id, label: d.name }))] },
      { key: 'midi.thru', label: tx('Entendre mon clavier'), desc: tx('Désactivez si votre clavier numérique produit déjà le son.'), type: 'switch' },
      { key: 'midi.velocitySensitive', label: tx('Sensibilité à la vélocité'), type: 'switch' },
      { key: 'midi.computerKeyboard', label: tx('Jouer avec le clavier de l\'ordinateur'), desc: tx('Rangée du milieu = touches blanches, rangée du dessus = touches noires (schéma ci-dessous).'), type: 'switch' },
      { key: 'midi.computerOctave', label: tx('Octave de départ du clavier d\'ordinateur'), desc: tx('Note jouée par la première touche blanche de la rangée.'), type: 'range', min: 1, max: 7, step: 1, format: (v) => noteName((v + 1) * 12, { lang: ctx.settings.general.noteNames, octaveStyle: ctx.settings.general.octaveStyle }) },
    ];
    case 'learning': return [
      { key: 'learning.mode', label: tx('Mode proposé à l\'ouverture d\'un morceau'), desc: tx('Attente : le morceau s\'arrête jusqu\'à ce que vous jouiez la bonne note (recommandé pour apprendre). Jeu : le morceau avance en mesure et chaque note est jugée. Écoute : simple démonstration.'), type: 'select', options: opt([['wait', tx('Attente de la bonne note')], ['play', tx('Jeu en mesure')], ['listen', tx('Écoute')]]) },
      { key: 'learning.hands', label: tx('Main travaillée par défaut'), desc: tx('Conseil pour débuter : main droite seule, puis main gauche seule, puis les deux mains ensemble.'), type: 'select', options: opt([['R', tx('Main droite')], ['L', tx('Main gauche')], ['both', tx('Deux mains')]]) },
      { key: 'learning.tolerance', label: tx('Tolérance rythmique (mode Jeu)'), desc: tx('Écart accepté entre le moment prévu d\'une note et le moment où vous la jouez. Au-delà, la note compte comme manquée.'), type: 'select', options: Object.entries(TOLERANCES).map(([k, t]) => ({ value: k, label: tx`${t.label} (±${Math.round(t.late * 1000)} ms)` })) },
      { key: 'learning.errorBehavior', label: tx('Réaction à une fausse note'), desc: tx('Attendre : rien ne bouge tant que la bonne note n\'est pas jouée. Pause : la lecture s\'arrête (aussi en mode Jeu). Retour intelligent : après plusieurs erreurs au même endroit, retour un peu en arrière pour reprendre calmement. Arrêt puis reprise (mode Jeu) : la lecture s\'arrête sur une note manquée et repart seule dès qu\'elle est jouée (la note reste comptée manquée). Ignorer : la lecture continue.'), type: 'select', options: opt([['wait', tx('Attendre la bonne note')], ['pause', tx('Mettre la lecture en pause')], ['retry', tx('Arrêt puis reprise (mode Jeu)')], ['rewind', tx('Retour intelligent')], ['ignore', tx('Ignorer')]]) },
      { key: 'learning.rewindAfter', label: tx('Retour intelligent : nombre d\'erreurs avant de revenir'), desc: tx('Nombre de fausses notes au même endroit qui déclenchent le retour (réglage utilisé seulement avec « Retour intelligent »).'), type: 'range', min: 1, max: 10, step: 1, format: (v) => `${v}` },
      { key: 'learning.rewindTo', label: tx('Retour intelligent : point de reprise'), desc: tx('Où reprendre après le retour.'), type: 'select', options: opt([['measure', tx('Début de la mesure')], ['notes', tx('Quatre notes avant')], ['seconds', tx('Quelques secondes avant')]]) },
      { key: 'learning.rewindSeconds', label: tx('Retour intelligent : durée du retour'), desc: tx('Utilisé seulement avec « Quelques secondes avant ».'), type: 'range', min: 1, max: 15, step: 1, format: (v) => `${v} s` },
      { key: 'learning.countIn', label: tx('Décompte avant de jouer'), desc: tx('Quelques temps comptés avant que la musique démarre.'), type: 'switch' },
      { key: 'learning.playOtherHands', label: tx('L\'ordinateur joue l\'autre main'), desc: tx('Quand vous travaillez une seule main, vous entendez quand même le morceau complet.'), type: 'switch' },
      { key: 'learning.guideSound', label: tx('Guide sonore : PianoMaster joue aussi mes notes'), desc: tx('Aide à l\'oreille ; à désactiver pour vérifier que vous jouez seul.'), type: 'switch' },
      { key: 'learning.tempoStart', label: tx('Vitesse de départ en mode Jeu'), desc: tx('Vitesse proposée à l\'ouverture d\'un morceau en mode Jeu (100 % = tempo d\'origine).'), type: 'range', min: 20, max: 100, step: 5, format: (v) => `${v}${PERCENT}` },
      { key: 'learning.tempoStep', label: tx('Boucle intelligente : accélération après une réussite'), type: 'range', min: 1, max: 30, step: 1, format: (v) => `+${v}${PERCENT}` },
      { key: 'learning.loopThreshold', label: tx('Boucle intelligente : précision pour réussir un passage'), type: 'range', min: 50, max: 100, step: 5, format: (v) => `${v}${PERCENT}` },
      { key: 'learning.loopSuccesses', label: tx('Boucle intelligente : réussites à pleine vitesse pour terminer'), type: 'range', min: 1, max: 10, step: 1, format: (v) => `${v}` },
      { key: 'learning.autoSlowDown', label: tx('Boucle intelligente : ralentir après un échec'), type: 'switch' },
      { key: 'learning.splitPoint', label: tx('Partage des mains (fichier à une seule piste)'), desc: tx('Notes à partir de cette note : main droite ; en dessous : main gauche.'), type: 'range', min: 48, max: 72, step: 1, format: pitchLabel },
      { key: 'learning.resumePrompt', label: tx('Proposer de reprendre là où j\'en étais'), type: 'switch' },
      // 2.2 : cours guidés et voix du professeur (voix proposées : celles réellement installées sur ce poste)
      { key: 'learning.narrator', label: tx('Voix du professeur'), desc: tx('Lit les étapes des cours guidés. La synthèse vocale utilise les voix installées dans Windows ; la voix neuronale Piper, plus naturelle, fonctionne hors ligne une fois installée dans le dossier des données (voix/) ; sinon, la voix du système est utilisée.'), type: 'select', options: opt([['system', tx('Voix du système (synthèse vocale)')], ['piper', tx('Voix neuronale locale Piper (à installer, hors ligne)')], ['none', tx('Aucune voix (texte seulement)')]]) },
      { key: 'learning.voice', label: tx('Voix choisie'), desc: VOICES.length ? tx('Voix françaises installées sur ce poste.') : tx('Aucune voix trouvée sur ce poste pour l\'instant (sous Windows : Paramètres › Heure et langue › Voix).'), type: 'select', options: [{ value: '', label: tx('Automatique (première voix française)') }, ...VOICES.map((v) => ({ value: v.id, label: `${v.name}${v.local ? '' : tx(' (en ligne)')}` }))] },
      { key: 'learning.voiceRate', label: tx('Vitesse de la voix'), type: 'range', min: 0.6, max: 1.6, step: 0.1, format: (v) => `× ${Number(v).toFixed(1)}` },
      { key: 'learning.autoNarrate', label: tx('Lecture continue des cours guidés'), desc: tx('Le professeur lit chaque étape, joue les démonstrations et passe à la suivante, jusqu\'à l\'exercice.'), type: 'switch' },
      { key: 'learning.lessonView', label: tx('Présentation des cours guidés'), type: 'select', options: opt([['split', tx('Cours : texte et illustration côte à côte')], ['immersive', tx('Illustration en grand, texte en dessous')]]) },
      { key: 'learning.fingersR', label: tx('Doigts utilisables — main droite'), desc: tx('Facultatif. Désélectionnez un doigt que vous ne pouvez pas utiliser (1 = pouce … 5 = auriculaire) : les doigtés affichés sont adaptés et signalés comme tels. Aucune justification n\'est demandée ; l\'évaluation ne porte jamais sur le doigt utilisé.'), type: 'fingers' },
      { key: 'learning.fingersL', label: tx('Doigts utilisables — main gauche'), desc: tx('Même réglage pour la main gauche.'), type: 'fingers' },
      { key: 'learning.adaptFingering', label: tx('Adapter les doigtés aux doigts utilisables'), desc: tx('Désactivé : les doigtés habituels sont toujours affichés, même si certains doigts sont désélectionnés.'), type: 'switch' },
    ];
    case 'coach': return [
      { key: 'learning.adaptiveTempo', label: tx('Tempo adaptatif'), desc: tx('Après chaque passage joué (boucle A–B, morceau entier) : accélère après plusieurs réussites, ralentit après plusieurs échecs. La boucle intelligente garde ses propres règles.'), type: 'switch' },
      { key: 'learning.adaptThreshold', label: tx('Réussite à partir de'), type: 'range', min: 50, max: 100, step: 5, format: (v) => `${v}${PERCENT}` },
      { key: 'learning.adaptRaiseAfter', label: tx('Accélérer après… réussites'), type: 'range', min: 1, max: 10, step: 1, format: (v) => `${v}` },
      { key: 'learning.adaptFailBelow', label: tx('Échec en dessous de'), type: 'range', min: 10, max: 95, step: 5, format: (v) => `${v}${PERCENT}` },
      { key: 'learning.adaptLowerAfter', label: tx('Ralentir après… échecs'), type: 'range', min: 1, max: 10, step: 1, format: (v) => `${v}` },
      { key: 'learning.adaptStep', label: tx('Pas de vitesse'), type: 'range', min: 1, max: 30, step: 1, format: (v) => `${v}${PERCENT}` },
      { key: 'learning.adaptMin', label: tx('Vitesse minimale'), type: 'range', min: 10, max: 100, step: 5, format: (v) => `${v}${PERCENT}` },
      { key: 'learning.adaptMax', label: tx('Vitesse maximale'), type: 'range', min: 50, max: 200, step: 5, format: (v) => `${v}${PERCENT}` },
      { key: 'learning.fadeNames', label: tx('Masquer progressivement les noms des notes'), desc: tx('Selon votre progression sur le morceau : tous visibles jusqu\'à 20 %, aucun à partir de 80 %.'), type: 'switch' },
    ];
    case 'recording': return [
      { key: 'recording.includeMic', label: tx('Inclure le micro par défaut'), desc: tx('Le micro n\'est jamais activé sans que vous lanciez un enregistrement.'), type: 'switch' },
      { key: 'recording.writeMeta', label: tx('Fichier de description (.json) à côté de chaque enregistrement'), desc: tx('Morceau, tempo, vitesse, mode, date.'), type: 'switch' },
      { key: 'recording.videoFps', label: tx('Images par seconde (vidéo)'), type: 'range', min: 10, max: 60, step: 5, format: (v) => `${v} i/s` },
    ];
    case 'library': return [
      { key: 'library.copyOnImport', label: tx('Copier les fichiers importés'), desc: tx('Sinon, les fichiers restent à leur emplacement d\'origine (recommandé).'), type: 'switch' },
      { key: 'library.detectDuplicates', label: tx('Détecter les doublons'), type: 'switch' },
      { key: 'general.confirmDelete', label: tx('Confirmer avant de retirer un morceau'), type: 'switch' },
    ];
    case 'stats': return [
      { key: 'stats.dailyGoalMinutes', label: tx('Objectif quotidien'), type: 'range', min: 5, max: 180, step: 5, format: (v) => `${v} min` },
      { key: 'stats.weeklyGoalSessions', label: tx('Objectif de séances par semaine'), type: 'range', min: 1, max: 21, step: 1, format: (v) => `${v}` },
      { key: 'stats.history', label: tx('Enregistrer l\'historique des séances'), type: 'switch' },
      { key: 'stats.gamification', label: tx('Badges et récompenses'), type: 'switch' },
    ];
    case 'backup': return [
      { key: 'backup.auto', label: tx('Sauvegarde automatique quotidienne'), type: 'switch' },
      { key: 'backup.keep', label: tx('Nombre de sauvegardes conservées'), type: 'range', min: 1, max: 50, step: 1, format: (v) => `${v}` },
      { key: 'backup.verify', label: tx('Vérifier chaque sauvegarde'), type: 'switch' },
    ];
    case 'accessibility': return [
      { key: 'accessibility.highContrast', label: tx('Contraste élevé'), type: 'switch' },
      { key: 'accessibility.reduceMotion', label: tx('Réduire les animations'), desc: tx('Supprime flammes, halos, particules et transitions. Si Windows demande déjà moins d\'animations (Accessibilité › Effets visuels), PianoMaster s\'y conforme automatiquement.'), type: 'switch' },
      { key: 'accessibility.zoom', label: tx('Zoom de l\'interface'), type: 'range', min: 0.8, max: 1.6, step: 0.05, format: (v) => `${Math.round(v * 100)}${PERCENT}` },
    ];
    case 'advanced': return [
      { key: 'advanced.verboseLogs', label: tx('Journal détaillé'), type: 'switch' },
      { key: 'advanced.devMode', label: tx('Mode développeur'), desc: tx('Active les outils de développement (Ctrl+Maj+I).'), type: 'switch' },
    ];
    default: return [];
  }
}

const SHORTCUT_LABELS = {
  playPause: tx('Lecture / pause'), stop: tx('Arrêt (retour au début)'), restart: tx('Retour au début et lecture'), back: tx('Mesure précédente'), forward: tx('Mesure suivante'),
  rewind: tx('Retour rapide'), fastForward: tx('Avance rapide'), prevPiece: tx('Morceau précédent'), nextPiece: tx('Morceau suivant'), slower: tx('Ralentir'), faster: tx('Accélérer'),
  loop: tx('Boucle intelligente (mesures)'), setA: tx('Boucle : point A'), setB: tx('Boucle : point B'), repeat: tx('Répétition du morceau'), metronome: tx('Métronome'), mode: tx('Changer de mode'),
  toggleNav: tx('Afficher / masquer le menu'), togglePanel: tx('Afficher / masquer le panneau d\'informations'), immersive: tx('Mode jeu immersif'), mute: tx('Couper / rétablir le son'), record: tx('Enregistrer la séance'), toggleControls: tx('Commandes du mode immersif : toujours affichées / masquées automatiquement'),
  octaveDown: tx('Octave inférieure (clavier d\'ordinateur)'), octaveUp: tx('Octave supérieure (clavier d\'ordinateur)'), fullscreen: tx('Plein écran (F11, fixe)'),
};

const get = (s, key) => key.split('.').reduce((o, k) => o?.[k], s);
let layoutMap = null;
navigator.keyboard?.getLayoutMap?.().then((m) => { layoutMap = m; }).catch(() => {});
// libellé réel de la touche (AZERTY, QWERTY…) quand la disposition est connue
const keyLabel = (code) => (layoutMap?.get(code)?.toUpperCase() || code.replace(/^Key/, '').replace(/^Digit/, '')).replace('ArrowLeft', '←').replace('ArrowRight', '→').replace('ArrowUp', '↑').replace('ArrowDown', '↓')
  .replace('Space', tx('Espace')).replace('Home', tx('Début')).replace(/^End$/, tx('Fin')).replace('PageUp', tx('Page ↑')).replace('PageDown', tx('Page ↓')).replace('Comma', ',').replace('Period', '.').replace('BracketLeft', '[').replace('BracketRight', ']');

export default {
  title: tx('Paramètres'),
  async mount(view, ctx, params) {
    let section = params.section || 'appearance';
    LANGS = (await ctx.api('app:language').catch(() => null))?.languages || [];
    // voix installées : chargées en arrière-plan (la liste peut n'arriver qu'après un court délai)
    createNarrator(() => ctx.settings).voices().then((list) => {
      VOICES = list;
      if (section === 'learning' && view.isConnected) renderSection();
    }).catch(() => {});

    const rowHtml = (r) => {
      const v = get(ctx.settings, r.key);
      let ctl = '';
      if (r.type === 'switch') ctl = switchHtml(v, `data-key="${r.key}"`);
      else if (r.type === 'select') ctl = `<select class="select" data-key="${r.key}">${r.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
      else if (r.type === 'range') ctl = `<input type="range" min="${r.min}" max="${r.max}" step="${r.step}" value="${v}" data-key="${r.key}" style="width:200px"><b style="width:90px;text-align:right" data-out="${r.key}">${esc(r.format ? r.format(v) : v)}</b>`;
      // doigts utilisables : cinq boutons (1 = pouce … 5 = auriculaire), au moins un doigt reste sélectionné
      else if (r.type === 'fingers') ctl = `<div class="seg finger-seg" role="group" aria-label="${esc(r.label)}">${[1, 2, 3, 4, 5].map((f) => `<button class="${String(v).includes(String(f)) ? 'on' : ''}" data-fingers="${r.key}" data-f="${f}" aria-pressed="${String(v).includes(String(f))}" title="${['', tx('Pouce'), tx('Index'), tx('Majeur'), tx('Annulaire'), tx('Auriculaire')][f]}">${f}</button>`).join('')}</div>`;
      return `<div class="set-row"><div class="lbl"><strong>${esc(r.label)}</strong>${r.desc ? `<span>${esc(r.desc)}</span>` : ''}</div><div class="ctl">${ctl}</div></div>`;
    };

    const renderSection = async () => {
      const box = view.querySelector('[data-section]');
      const rows = rowsFor(section, ctx);
      let extra = '';
      if (section === 'appearance') {
        const t = resolveTheme(ctx.settings);
        extra = `<div class="card" style="margin-bottom:18px"><h2>${icon('palette', 20)}${txc('couleurs', 'Thème')}</h2><div class="theme-grid"><button class="theme-sw ${ctx.settings.interface.theme === 'auto' ? 'on' : ''}" data-theme="auto" title="${tx`Suit le mode clair ou sombre de Windows`}"><div class="pv" style="background:linear-gradient(90deg, ${THEMES.papier.tokens['--bg']} 50%, ${THEMES.nuit.tokens['--bg']} 50%)">${['--accent', '--right-hand', '--left-hand'].map((k) => `<i style="background:${THEMES.nuit.tokens[k]};height:34px"></i>`).join('')}</div><div class="nm">${esc(AUTO_THEME.label)}</div></button>${Object.entries(THEMES).map(([id, th]) => `<button class="theme-sw ${ctx.settings.interface.theme === id ? 'on' : ''}" data-theme="${id}"><div class="pv" style="background:${th.tokens['--bg']}">${['--accent', '--accent-2', '--right-hand', '--left-hand', '--bg-elev-2'].map((k) => `<i style="background:${th.tokens[k]};height:${k === '--bg-elev-2' ? 20 : 34}px"></i>`).join('')}</div><div class="nm">${esc(th.label)}</div></button>`).join('')}</div></div>
          <div class="card" style="margin-bottom:18px"><div class="card-head"><h2>${icon('sliders', 20)}${tx`Couleurs personnalisées`}</h2><span class="spacer"></span><button class="btn sm" data-copytheme>${icon('copy', 14)}${tx`Copier le thème`}</button><button class="btn sm" data-pastetheme>${icon('download', 14)}${tx`Coller un thème`}</button><button class="btn sm ghost" data-resetcolors>${icon('refresh', 14)}${tx`Tout réinitialiser`}</button></div>
          <p class="muted" style="margin-top:0">${tx`Chaque couleur remplace celle du thème « ${esc(THEMES[ctx.settings.interface.theme]?.label || AUTO_THEME.label)} ». Les changements s'appliquent immédiatement.`}</p>
          <div class="grid g-2" style="gap:0 30px">${[tx('Interface'), tx('Piano')].map((g) => `<div><h3 class="faint" style="font-size:.8em;text-transform:uppercase;letter-spacing:.08em">${g}</h3>${TOKENS.filter((x) => x.group === g).map((x) => {
            const val = (t.tokens[x.id] || '#000000').trim();
            const hex = /^#[0-9a-f]{6}$/i.test(val) ? val : /^#[0-9a-f]{3}$/i.test(val) ? `#${[...val.slice(1)].map((c) => c + c).join('')}` : '#808080';
            return `<div class="color-row"><span>${esc(x.label)}${ctx.settings.interface.customColors[x.id] ? ` <span class="chip" style="font-size:.75em">${tx`modifiée`}</span>` : ''}</span><input type="color" value="${hex}" data-token="${x.id}" aria-label="${esc(x.label)}">${ctx.settings.interface.customColors[x.id] ? `<button class="icon-btn sm" data-resettoken="${x.id}" title="${tx`Couleur du thème`}" aria-label="${tx`Couleur du thème`}">${icon('x', 14)}</button>` : '<span style="width:30px"></span>'}</div>`;
          }).join('')}</div>`).join('')}</div></div>`;
      }
      if (section === 'learning') {
        const ob = ctx.settings.onboarding || {};
        extra = `<div class="card" style="margin-bottom:18px"><h2>${icon('user', 20)}${tx`Profil d'apprentissage`}</h2>
          <p class="muted" style="margin-top:0">${tx`Vos réponses à l'accueil (expérience, instrument, clavier MIDI, objectifs, temps de pratique) servent à conseiller un point de départ. ${ob.done ? tx('Vous pouvez les modifier à tout moment.') : tx('Vous ne les avez pas encore renseignées.')}`}</p>
          <button class="btn" data-onboarding>${icon('edit', 15)}${ob.done ? tx('Modifier mon profil d\'apprentissage') : tx('Répondre aux questions d\'accueil')}</button></div>`;
      }
      if (section === 'shortcuts') {
        extra = `<div class="card"><h2>${icon('keyboard', 20)}${tx`Raccourcis clavier`}</h2><p class="muted" style="margin-top:0">${tx`Cliquez sur un raccourci puis appuyez sur la nouvelle touche.`}</p>${Object.entries(SHORTCUT_LABELS).map(([k, l]) => `<div class="set-row"><div class="lbl"><strong>${esc(l)}</strong></div><div class="ctl"><button class="btn sm" data-shortcut="${k}"><span class="kbd">${esc(keyLabel(ctx.settings.shortcuts[k]))}</span></button></div></div>`).join('')}
          <div class="set-row"><div class="lbl">${tx`<strong>Rechercher</strong>`}</div><div class="ctl"><span class="kbd">${tx`Ctrl`}</span>+<span class="kbd">F</span></div></div></div>`;
      }
      if (section === 'backup') {
        const list = await ctx.api('backup:list').catch(() => []);
        extra = `<div class="card" style="margin-bottom:18px"><div class="card-head"><h2>${icon('shield', 20)}${tx`Sauvegardes`}</h2><span class="spacer"></span><button class="btn primary sm" data-backup>${icon('plus', 14)}${tx`Sauvegarder maintenant`}</button><button class="btn sm" data-openbackups>${icon('folder', 14)}${tx`Ouvrir le dossier`}</button><button class="btn sm ghost" data-backupfolder>${icon('link', 14)}${tx`Changer de dossier`}</button></div>
          <p class="muted" style="margin-top:0">${tx`Base de données (bibliothèque, progression, statistiques) et paramètres. Vos fichiers MIDI restent à leur place et ne sont pas copiés.`}</p>
          ${list.length ? list.map((b) => `<div class="track-row"><span class="dot" style="background:${b.check && !b.check.ok ? 'var(--danger)' : 'var(--success)'}"></span><span class="name">${esc(new Date(b.created_at || Date.now()).toLocaleString(i18n.locale))} <span class="faint">— ${esc(b.reason || '')}${b.size ? ` ${tx`· ${(b.size / 1024).toFixed(0)} Ko`}` : ''}${b.app_version ? ` · v${esc(b.app_version)}` : ''}${b.check?.ok ? tx(' · valide') : b.check ? ` ${tx`· INVALIDE : ${esc(b.check.problems.join(', '))}`}` : ''}</span></span>${b.check && !b.check.ok ? '' : `<button class="btn sm" data-restore="${esc(b.path)}">${icon('refresh', 14)}${tx`Restaurer`}</button>`}</div>`).join('') : `<p class="muted">${tx`Aucune sauvegarde pour l'instant.`}</p>`}
          <div class="row wrap" style="margin-top:10px"><button class="btn sm ghost" data-restorefrom>${icon('folder', 14)}${tx`Restaurer depuis un autre dossier…`}</button></div>
          <p class="faint" style="font-size:.86em;margin-bottom:0">${tx`Chaque sauvegarde est contrôlée (intégrité de la base, lisibilité des paramètres). Avant toute restauration, l'état actuel est sauvegardé ; si la restauration échoue, l'ancienne base est remise en place. Avant une mise à jour du format de la base, une copie est conservée à côté de la base (« .avant-migration-… »).`}</p></div>
          <div class="card" style="margin-bottom:18px"><h2>${icon('database', 20)}${tx`Maintenance`}</h2><div class="row wrap"><button class="btn" data-maint>${icon('check', 15)}${tx`Vérifier et optimiser la base`}</button><button class="btn" data-exportset>${icon('upload', 15)}${tx`Exporter les paramètres`}</button><button class="btn" data-importset>${icon('download', 15)}${tx`Importer des paramètres`}</button><button class="btn danger" data-resetall>${icon('refresh', 15)}${tx`Réinitialiser tous les paramètres`}</button></div></div>`;
      }
      if (section === 'advanced') {
        const info = ctx.info || await ctx.api('app:info');
        extra = `<div class="card" style="margin-bottom:18px"><h2>${icon('info', 20)}${tx`À propos de PianoMaster`}</h2>
          <p style="margin-top:0"><strong>${esc(PRODUCT.signature)}</strong></p>
          <div class="kv"><div><span>${tx`Version`}</span><strong>${esc(info.version)}</strong></div><div><span>${tx`Créateur et concepteur`}</span><strong>${esc(PRODUCT.creator)}</strong></div><div><span>${tx`Éditeur`}</span><strong>${esc(PRODUCT.publisher)}</strong></div><div><span>${tx`Electron / Chromium`}</span><strong>${esc(info.electron)} / ${esc(info.chrome?.split('.')[0] || '')}</strong></div><div><span>${tx`Base de données`}</span>${tx`<strong>SQLite intégré (schéma v${esc(info.schema ?? '')})</strong>`}</div></div>
          <p class="muted" style="word-break:break-all">${tx`Données : ${esc(info.dataDir)}`}</p>
          <div class="row wrap"><button class="btn primary" data-about>${icon('info', 15)}${tx`À propos de PianoMaster`}</button><button class="btn" data-diag>${icon('shield', 15)}${tx`Diagnostic complet`}</button><button class="btn" data-opendata>${icon('folder', 15)}${tx`Dossier des données`}</button><button class="btn" data-openlogs>${icon('file', 15)}${tx`Journaux`}</button><button class="btn ghost" data-showlogs>${icon('eye', 15)}${tx`Afficher le journal du jour`}</button></div>
          <p class="faint" style="font-size:.88em">${tx`${esc(copyright())} Aucune donnée ne quitte cet ordinateur.`}</p></div>`;
      }
      if (section === 'recording') {
        const folder = await ctx.api('rec:folder').catch(() => '');
        extra = `<div class="card" style="margin-bottom:18px"><h2>${icon('folder', 20)}${tx`Dossier des enregistrements`}</h2><p class="muted" style="margin-top:0;word-break:break-all">${esc(folder)}</p>
          <div class="row wrap"><button class="btn" data-recfolder>${icon('folder', 15)}${tx`Changer de dossier`}</button><button class="btn ghost" data-recopen>${icon('external', 15)}${tx`Ouvrir`}</button></div>
          <p class="faint" style="font-size:.88em">${tx`Audio : WAV 16 bits stéréo (son produit par PianoMaster). Vidéo : scène de jeu (notes et clavier) avec le son, en MP4 si le moteur le permet, sinon WebM. Le son d'un instrument MIDI externe ou d'un piano acoustique n'est capté que si vous incluez le micro.`}</p></div>`;
      }
      if (section === 'midi') extra = `<div class="card" style="margin-bottom:18px"><h2>${icon('usb', 20)}${tx`Diagnostic`}</h2><p class="muted" style="margin-top:0">${tx`Liste des claviers, connexion / déconnexion, test « jouez une touche », journal des messages, test du son et de la sortie MIDI.`}</p>
        <p class="muted">${tx`<strong>Entrée MIDI</strong> : le clavier envoie les notes que vous jouez à PianoMaster. <strong>Sortie MIDI</strong> : PianoMaster envoie des notes à un instrument (votre piano numérique joue alors le son). Avec un seul clavier branché, « Tous les claviers connectés » et le choix de ce clavier donnent le même résultat ; le choix explicite sert lorsque plusieurs appareils MIDI sont branchés.`}</p>
        <div class="row wrap"><button class="btn primary" data-godevices>${icon('usb', 15)}${tx`Ouvrir « Clavier et son »`}</button><button class="btn" data-ckeys>${icon('keyboard', 15)}${tx`Schéma du clavier d'ordinateur`}</button></div></div>`;
      if (section === 'library') extra =`<div class="card" style="margin-bottom:18px"><h2>${icon('sparkles', 20)}${tx`Bibliothèque de démonstration`}</h2><p class="muted" style="margin-top:0">${tx`Six morceaux du domaine public (comptines, Beethoven, Bach) arrangés pour l'apprentissage.`}</p><button class="btn" data-reseed>${icon('refresh', 15)}${tx`Restaurer les morceaux de démonstration`}</button></div>`;
      box.innerHTML = `${extra}${rows.length ? `<div class="card"><div class="set-group">${rows.map(rowHtml).join('')}</div>${!['appearance', 'advanced', 'coach'].includes(section) ? `<div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn sm ghost" data-resetcat="${section}">${icon('refresh', 14)}${tx`Valeurs par défaut de cette section`}</button></div>` : ''}</div>` : ''}`;
    };

    view.innerHTML = `<div class="page"><div class="settings">
      <nav class="set-nav">${SECTIONS.map((x) => `<button class="nav-item ${x.id === section ? 'active' : ''}" data-sec="${x.id}">${icon(x.icon, 17)}<span>${x.label}</span></button>`).join('')}</nav>
      <div data-section></div></div></div>`;

    const CAT = { appearance: 'interface', display: 'display', midi: 'midi', learning: 'learning', library: 'library', stats: 'stats', backup: 'backup', accessibility: 'accessibility', shortcuts: 'shortcuts', advanced: 'advanced', recording: 'recording' };

    view.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      try {
        if (b.dataset.sec) {
          section = b.dataset.sec;
          view.querySelectorAll('[data-sec]').forEach((x) => x.classList.toggle('active', x.dataset.sec === section));
          return renderSection();
        }
        if (b.dataset.onboarding !== undefined) return onboardingDialog(ctx);
        if (b.dataset.fingers) {
          const cur = String(get(ctx.settings, b.dataset.fingers));
          const f = b.dataset.f;
          const next = (cur.includes(f) ? cur.replace(f, '') : cur + f).split('').sort().join('');
          if (!next) { toast(tx('Au moins un doigt doit rester disponible.'), { kind: 'warning' }); return; }
          await ctx.patchSettings({ [b.dataset.fingers]: next });
          return renderSection();
        }
        if (b.dataset.theme) { await ctx.patchSettings({ 'interface.theme': b.dataset.theme, 'accessibility.highContrast': b.dataset.theme === 'contraste' ? ctx.settings.accessibility.highContrast : false }); return renderSection(); }
        if (b.dataset.resettoken) {
          const cc = { ...ctx.settings.interface.customColors };
          delete cc[b.dataset.resettoken];
          await ctx.patchSettings({ interface: { customColors: cc } });
          return renderSection();
        }
        if (b.dataset.resetcolors !== undefined) { await ctx.patchSettings({ interface: { customColors: {} } }); return renderSection(); }
        if (b.dataset.copytheme !== undefined) {
          await navigator.clipboard.writeText(JSON.stringify({ pianomasterTheme: 1, theme: ctx.settings.interface.theme, colors: ctx.settings.interface.customColors }, null, 2));
          return toast(tx('Thème copié dans le presse-papiers : partagez-le ou collez-le sur un autre profil.'), { kind: 'success' });
        }
        if (b.dataset.pastetheme !== undefined) {
          const m = modal({
            title: tx('Coller un thème'), icon: 'palette', body: `<label class="field">${tx`Collez ici le texte du thème`}<textarea class="input" rows="8" data-themejson></textarea></label>`,
            actions: [{ label: tx('Annuler'), kind: 'ghost' }, { label: tx('Appliquer'), kind: 'primary', run: async (body) => {
              try {
                const data = JSON.parse(body.querySelector('[data-themejson]').value);
                await ctx.patchSettings({ 'interface.theme': THEMES[data.theme] ? data.theme : ctx.settings.interface.theme, interface: { customColors: data.colors || {} } });
                renderSection();
                toast(tx('Thème appliqué.'), { kind: 'success' });
                return true;
              } catch { toast(tx('Ce texte n\'est pas un thème PianoMaster valide.'), { kind: 'error' }); return false; }
            } }],
          });
          return m;
        }
        if (b.dataset.shortcut) {
          b.innerHTML = `<span class="kbd">${tx`Appuyez sur une touche…`}</span>`;
          const onKey = async (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            window.removeEventListener('keydown', onKey, true);
            // conflits refusés : touche de jeu du clavier d'ordinateur, touche déjà utilisée par un autre raccourci, F11 / Échap (fenêtre)
            const other = Object.entries(ctx.settings.shortcuts).find(([k, v]) => v === ev.code && k !== b.dataset.shortcut);
            if (ev.code === 'Escape') { /* annulation */ } else if (ev.code === 'F11' && b.dataset.shortcut !== 'fullscreen') toast(tx('F11 est réservée au plein écran.'), { kind: 'warning' });
            else if (ctx.settings.midi.computerKeyboard && COMPUTER_MUSIC_CODES.includes(ev.code)) toast(tx('Cette touche joue une note avec le clavier de l\'ordinateur : choisissez-en une autre (ou désactivez le jeu au clavier d\'ordinateur).'), { kind: 'warning', timeout: 6000 });
            else if (other) toast(tx`Cette touche est déjà utilisée par « ${SHORTCUT_LABELS[other[0]] || other[0]} ».`, { kind: 'warning', timeout: 5000 });
            else await ctx.patchSettings({ [`shortcuts.${b.dataset.shortcut}`]: ev.code });
            renderSection();
          };
          window.addEventListener('keydown', onKey, true);
          return;
        }
        if (b.dataset.resetcat) {
          if (!(await confirmDialog(tx('Valeurs par défaut'), tx('Rétablir les valeurs par défaut de cette section ?')))) return;
          ctx.settings = await ctx.api('settings:reset', CAT[b.dataset.resetcat]);
          ctx.applySettings();
          return renderSection();
        }
        if (b.dataset.backup !== undefined) { const r = await ctx.api('backup:create'); toast(tx`Sauvegarde créée${r.verified ? tx(' et vérifiée') : ''}.`, { kind: 'success' }); return renderSection(); }
        if (b.dataset.openbackups !== undefined) return ctx.api('app:openPath', 'backups');
        if (b.dataset.backupfolder !== undefined) { await ctx.api('backup:chooseFolder'); await ctx.loadSettings(); return renderSection(); }
        if (b.dataset.restore) {
          if (!(await confirmDialog(tx('Restaurer cette sauvegarde'), tx('La bibliothèque, la progression et les paramètres actuels seront remplacés par ceux de la sauvegarde (une sauvegarde de l\'état actuel est créée avant). PianoMaster va redémarrer.'), { okLabel: tx('Restaurer et redémarrer'), danger: true }))) return;
          return ctx.api('backup:restore', b.dataset.restore);
        }
        if (b.dataset.restorefrom !== undefined) {
          if (!(await confirmDialog(tx('Restaurer depuis un dossier'), tx('Choisissez un dossier « sauvegarde-… » créé par PianoMaster (par exemple sur une clé USB). Il sera contrôlé avant la restauration ; l\'état actuel est sauvegardé avant. PianoMaster redémarrera.'), { okLabel: tx('Choisir le dossier') }))) return;
          return ctx.api('backup:restoreFrom');
        }
        if (b.dataset.recfolder !== undefined) { await ctx.api('rec:chooseFolder'); await ctx.loadSettings(); return renderSection(); }
        if (b.dataset.recopen !== undefined) return ctx.api('app:openPath', await ctx.api('rec:folder'));
        if (b.dataset.godevices !== undefined) return ctx.navigate('devices');
        if (b.dataset.maint !== undefined) {
          const r = await ctx.api('db:maintenance');
          return toast(tx`Base ${r.integrity === 'ok' ? tx('intègre') : tx`à vérifier (${r.integrity})`} et optimisée. ${r.missing} fichier(s) introuvable(s), ${r.purged} morceau(x) purgé(s).`, { kind: r.integrity === 'ok' ? 'success' : 'warning', timeout: 7000 });
        }
        if (b.dataset.exportset !== undefined) { const f = await ctx.api('settings:export'); if (f) toast(tx`Paramètres exportés : ${f}`, { kind: 'success' }); return; }
        if (b.dataset.importset !== undefined) { const r = await ctx.api('settings:import'); if (r) { await ctx.loadSettings(); renderSection(); toast(tx('Paramètres importés.'), { kind: 'success' }); } return; }
        if (b.dataset.resetall !== undefined) {
          if (!(await confirmDialog(tx('Réinitialiser les paramètres'), tx('Tous les paramètres de ce profil reviendront à leurs valeurs par défaut. Votre bibliothèque et vos statistiques sont conservées.'), { okLabel: tx('Réinitialiser'), danger: true }))) return;
          ctx.settings = await ctx.api('settings:reset', null);
          await ctx.patchSettings({ 'general.welcomeDone': true });
          return renderSection();
        }
        if (b.dataset.about !== undefined) return aboutDialog(ctx);
        if (b.dataset.diag !== undefined) return diagnosticDialog(ctx);
        if (b.dataset.ckeys !== undefined) return computerKeysDialog(ctx, ctx.settings.midi.computerOctave);
        if (b.dataset.opendata !== undefined) return ctx.api('app:openPath', 'data');
        if (b.dataset.openlogs !== undefined) return ctx.api('app:openPath', 'logs');
        if (b.dataset.showlogs !== undefined) {
          const logs = await ctx.api('app:logs');
          return modal({ title: tx('Journal du jour'), icon: 'file', wide: true, body: `<pre style="font-size:.8em;max-height:60vh;overflow:auto;white-space:pre-wrap;user-select:text;color:var(--text-muted)">${esc(logs || tx('Journal vide.'))}</pre>` });
        }
        if (b.dataset.reseed !== undefined) await ctx.importWith('library:seedDemo');
      } catch (err) { ctx.error(err); }
    });

    view.addEventListener('input', async (e) => {
      const t = e.target;
      if (t.dataset.token) {
        await ctx.patchSettings({ interface: { customColors: { ...ctx.settings.interface.customColors, [t.dataset.token]: t.value } } });
        return;
      }
      const key = t.dataset.key;
      if (!key || t.type !== 'range') return;
      const r = rowsFor(section, ctx).find((x) => x.key === key);
      const out = view.querySelector(`[data-out="${key}"]`);
      if (out) out.textContent = r?.format ? r.format(Number(t.value)) : t.value;
    });
    view.addEventListener('change', async (e) => {
      const t = e.target;
      if (t.dataset.token) return renderSection();
      const key = t.dataset.key;
      if (!key) return;
      const v = t.type === 'checkbox' ? t.checked : t.type === 'range' ? Number(t.value) : t.value;
      try {
        if (key === 'interface.childMode') {
          // réglages adaptés appliqués (ou réglages précédents restaurés) en une seule fois
          await ctx.patchSettings(childModePatch(ctx.settings, v));
          toast(v ? tx('Mode enfant activé : interface simplifiée et colorée.') : tx('Mode enfant désactivé : vos réglages précédents sont rétablis.'), { kind: 'success' });
          return renderSection();
        }
        await ctx.patchSettings({ [key]: v });
        if (key === 'accessibility.highContrast') renderSection();
      } catch (err) { ctx.error(err); }
    });

    await renderSection();
  },
};
