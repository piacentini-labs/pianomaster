// PianoMaster — Mode enfant (fonctions pures, testées)
// Activable par profil (Paramètres › Apparence, ou profil d'un enfant). À l'activation, des réglages adaptés sont
// appliqués : thème coloré et lisible, couleurs des notes alignées sur celles des touches (même code couleur), noms
// des notes sur les touches, textes plus grands, tolérance rythmique « débutant » ; l'interface se simplifie
// (navigation réduite, moins d'informations simultanées, parties plus courtes, aucune pénalité qui fait reculer).
// Les réglages précédents sont mémorisés et restaurés à la désactivation. Aucune collecte de données en ligne, aucune
// publicité : PianoMaster fonctionne entièrement hors ligne, en mode enfant comme en mode adulte.

/** Réglages appliqués à l'activation (chacun reste modifiable ensuite). */
export const CHILD_PRESET = Object.freeze({
  'interface.theme': 'enfant',
  'interface.fontScale': 1.15,
  'interface.radius': 18,
  'display.noteColors': 'pitch',
  'display.notePalette': 'vive',
  'display.keyLabels': 'all',
  'display.showNoteNames': true,
  'display.exerciseNoteNames': true,
  'learning.tolerance': 'beginner',
});

/** Pages proposées en mode enfant (les autres restent accessibles en désactivant le mode). */
export const CHILD_NAV = ['home', 'missions', 'challenges', 'games', 'modules', 'lessons', 'player', 'library', 'compose', 'devices', 'settings', 'help'];

const get = (s, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), s);

/** Modification à appliquer pour activer / désactiver le mode enfant (instantané des réglages remplacés). */
export function childModePatch(settings, enable) {
  if (enable) {
    if (settings.interface?.childMode) return {};
    const previous = Object.fromEntries(Object.keys(CHILD_PRESET).map((k) => [k, get(settings, k)]));
    return { ...CHILD_PRESET, 'interface.childMode': true, 'interface.childPrev': JSON.stringify(previous) };
  }
  let previous = {};
  try { previous = JSON.parse(settings.interface?.childPrev || '{}'); } catch { previous = {}; }
  const restore = Object.fromEntries(Object.entries(previous).filter(([k, v]) => k in CHILD_PRESET && v !== undefined));
  return { ...restore, 'interface.childMode': false, 'interface.childPrev': '' };
}

/** Nombre de manches d'une partie de jeu : parties plus courtes en mode enfant. */
export const childRounds = (rounds, child) => (child ? Math.min(rounds, 6) : rounds);
