// PianoMaster — Configuration › Valeurs par défaut et validation
// Le logiciel fonctionne immédiatement : aucun réglage n'est obligatoire. Toute valeur invalide est refusée
// et remplacée par sa valeur par défaut (une configuration corrompue n'empêche jamais le démarrage).

import { LANGUAGES, tx } from '../I18n/i18n.js';
import { TEXT_NOTATION } from '../../Piano/Notes/notes.js';

export const SETTINGS_VERSION = 1;

export const DEFAULT_SETTINGS = {
  // octaveStyle : 'intl' = Do central (MIDI 60) noté C4 / Do4 (convention internationale, choisie par défaut depuis la 1.2)
  // language : langue de l'interface ('auto' = langue du système) ; indépendante du nom des notes (noteNames)
  general: { language: 'auto', noteNames: TEXT_NOTATION, octaveStyle: 'intl', openLastPiece: true, welcomeDone: false, confirmDelete: true },
  interface: {
    theme: 'nuit', customColors: {}, fontScale: 1, animations: true, sidebarCollapsed: false, radius: 14, density: 'comfortable',
    navHidden: false, panelHidden: false, immersive: false, rememberLayout: true,
    // mode enfant (Core/Configuration/child-mode.js) et réglages remplacés, à restaurer à la désactivation
    childMode: false, childPrev: '', childCues: true,
  },
  display: {
    fallSeconds: 3, showNoteNames: true, exerciseNoteNames: true, keyLabels: 'c', showFingers: true, showMeasures: true, showChordName: true,
    keyboardRange: 'auto', keyboardHeight: 150, keyboardWidth: 100, keyNoteNames: 'same', flame: true,
    // couleurs : par main (défaut) ou selon le nom de la note (même code sur les notes et les touches) ; hachures de la
    // main gauche (repère non coloré) ; styles d'animation (flamme ou lueur ; particules ou halo)
    noteColors: 'hands', notePalette: 'vive', handPattern: true, holdEffect: 'flame', hitEffect: 'particles', particles: true, showPedal: true, showUpcoming: true, computerHints: true,
    rangeLow: 48, rangeHigh: 84, rangeShift: 0, rangeFollow: true, rangeLocked: false, seekStep: 5,
    // 2.1 : mode de lecture des morceaux — notes qui tombent, partition défilante (clavier seul en bas), ou vue partagée
    readerView: 'roll',
  },
  midi: { input: 'all', output: 'none', thru: true, velocitySensitive: true, computerKeyboard: true, computerOctave: 4 },
  audio: {
    instrument: 'piano', volume: 0.8, metronomeVolume: 0.55, reverb: 0.25, output: 'synth',
    musicVolume: 1, userVolume: 1, muted: false, sinkId: '',
  },
  recording: { folder: '', includeMic: false, writeMeta: true, videoFps: 30 },
  learning: {
    // débutant : main droite seule par défaut (puis main gauche, puis deux mains) ; un choix existant n'est jamais modifié
    mode: 'wait', hands: 'R', tolerance: 'normal', errorBehavior: 'wait', rewindAfter: 3, rewindTo: 'measure',
    rewindSeconds: 3, countIn: true, metronome: false, playOtherHands: true, guideSound: false, splitPoint: 60,
    tempoStep: 10, tempoStart: 60, loopSuccesses: 3, loopThreshold: 90, autoSlowDown: true,
    adaptiveTempo: false, adaptRaiseAfter: 3, adaptLowerAfter: 2, adaptStep: 5, adaptMin: 40, adaptMax: 100, adaptThreshold: 90, adaptFailBelow: 70,
    fadeNames: false, resumePrompt: true,
    // doigts utilisables (facultatif, aucune justification demandée) : « 12345 » = les cinq doigts
    fingersR: '12345', fingersL: '12345', adaptFingering: true,
    // 2.2 (refonte) : cours guidé — voix du professeur (moteur interchangeable, « system » = synthèse vocale du système),
    // voix choisie (vide = première voix française), vitesse de parole, lecture automatique, présentation des étapes
    narrator: 'system', voice: '', voiceRate: 1, autoNarrate: false, lessonView: 'split',
  },
  // profil d'apprentissage (accueil progressif) : réponses facultatives, modifiables
  onboarding: { played: '', instrument: '', midi: '', goal: '', objectives: '', minutes: '', done: false },
  library: { copyOnImport: false, detectDuplicates: true, libraryFolder: '', view: 'list', sort: 'title', sortDir: 'asc' },
  stats: { history: true, dailyGoalMinutes: 20, weeklyGoalSessions: 5, gamification: true },
  backup: { auto: true, keep: 10, verify: true, folder: '' },
  accessibility: { highContrast: false, reduceMotion: false, simpleMessages: false, zoom: 1 },
  kb: { path: '' },
  shortcuts: {
    playPause: 'Space', restart: 'Home', back: 'ArrowLeft', forward: 'ArrowRight', slower: 'ArrowDown', faster: 'ArrowUp',
    loop: 'KeyB', metronome: 'KeyN', mode: 'KeyV', octaveDown: 'KeyZ', octaveUp: 'KeyX', fullscreen: 'F11',
    stop: 'End', rewind: 'Comma', fastForward: 'Period', prevPiece: 'PageUp', nextPiece: 'PageDown', repeat: 'KeyR',
    setA: 'BracketLeft', setB: 'BracketRight', toggleNav: 'F6', togglePanel: 'F7', immersive: 'F8', mute: 'KeyM', record: 'F9', toggleControls: 'F4',
  },
  advanced: { devMode: false, verboseLogs: false },
};

export const CHOICES = {
  'general.language': ['auto', ...Object.keys(LANGUAGES).filter((c) => LANGUAGES[c].available || LANGUAGES[c].trial)], // langue à l'essai : gardée, mais employée seulement dans une version « -dev » (langues.js)
  'general.noteNames': ['fr', 'en', 'both', 'none'],
  'general.octaveStyle': ['fr', 'intl'],
  'interface.density': ['comfortable', 'compact'],
  'display.keyLabels': ['none', 'c', 'all', 'every'],
  'display.keyNoteNames': ['same', 'fr', 'en', 'both', 'none'],
  'display.noteColors': ['hands', 'pitch'],
  'display.notePalette': ['vive', 'douce'],
  'display.holdEffect': ['flame', 'glow', 'pulse', 'particles', 'wave'],
  'display.hitEffect': ['particles', 'halo'],
  'display.keyboardRange': ['auto', 'fit', 'oct1', 'oct2', 'oct3', 'oct4', 'oct5', '88', '76', '61', '49', 'midi', 'custom'],
  'audio.instrument': ['piano', 'piano-doux', 'piano-brillant', 'epiano', 'harpsichord', 'organ', 'strings', 'guitar', 'vibraphone', 'marimba', 'musicbox', 'pad', 'choir', 'lead', 'bass'],
  'audio.output': ['synth', 'midi', 'both'],
  'learning.mode': ['listen', 'wait', 'play'],
  'learning.narrator': ['system', 'piper', 'none'],
  'learning.lessonView': ['split', 'immersive'],
  'learning.hands': ['both', 'R', 'L', 'none'],
  'learning.tolerance': ['strict', 'normal', 'relaxed', 'beginner'],
  'learning.errorBehavior': ['ignore', 'wait', 'pause', 'rewind', 'retry'],
  'display.readerView': ['roll', 'sheet', 'score'],
  'learning.rewindTo': ['notes', 'seconds', 'measure'],
  'library.view': ['list', 'grid'],
  'library.sort': ['title', 'composer', 'level', 'duration', 'tempo', 'genre', 'hands', 'imported', 'opened', 'progress'],
  'library.sortDir': ['asc', 'desc'],
  'onboarding.played': ['', 'never', 'little', 'some', 'lot'],
  'onboarding.instrument': ['', 'digital', 'acoustic', 'none'],
  'onboarding.midi': ['', 'yes', 'later', 'no'],
  'onboarding.goal': ['', 'discover', 'resume', 'evaluate'],
  'onboarding.minutes': ['', '10', '20', '30', '45'],
};

export const RANGES = {
  'interface.fontScale': [0.8, 1.5],
  'interface.radius': [0, 28],
  'display.fallSeconds': [1, 10],
  'display.keyboardHeight': [70, 320],
  'display.keyboardWidth': [40, 100],
  'midi.computerOctave': [1, 7],
  'audio.volume': [0, 1],
  'audio.metronomeVolume': [0, 1],
  'audio.reverb': [0, 1],
  'audio.musicVolume': [0, 1],
  'audio.userVolume': [0, 1],
  'display.rangeLow': [0, 127],
  'display.rangeHigh': [0, 127],
  'display.rangeShift': [-96, 96],
  'display.seekStep': [1, 30],
  'recording.videoFps': [10, 60],
  'learning.adaptRaiseAfter': [1, 10],
  'learning.adaptLowerAfter': [1, 10],
  'learning.adaptStep': [1, 30],
  'learning.voiceRate': [0.6, 1.6],
  'learning.adaptMin': [10, 100],
  'learning.adaptMax': [50, 200],
  'learning.adaptThreshold': [50, 100],
  'learning.adaptFailBelow': [10, 95],
  'learning.rewindAfter': [1, 10],
  'learning.rewindSeconds': [1, 15],
  'learning.splitPoint': [36, 84],
  'learning.tempoStep': [1, 30],
  'learning.tempoStart': [20, 100],
  'learning.loopSuccesses': [1, 10],
  'learning.loopThreshold': [50, 100],
  'stats.dailyGoalMinutes': [1, 600],
  'stats.weeklyGoalSessions': [1, 50],
  'backup.keep': [1, 100],
  'accessibility.zoom': [0.7, 2],
};

/** Formats imposés à certaines valeurs texte. */
export const PATTERNS = {
  // 1 à 5 doigts distincts, dans l'ordre (ex. « 123 », « 1245 »)
  'learning.fingersR': /^(?=[1-5]{1,5}$)1?2?3?4?5?$/,
  'learning.fingersL': /^(?=[1-5]{1,5}$)1?2?3?4?5?$/,
  'onboarding.objectives': /^((pieces|reading|accompany|improvise|exams|fun)(,|$))*$/,
};

/** Tolérances temporelles (secondes) : avance acceptée / retard accepté. */
export const TOLERANCES = {
  strict: { early: 0.08, late: 0.1, label: tx('Très stricte') },
  normal: { early: 0.15, late: 0.2, label: tx('Normale') },
  relaxed: { early: 0.25, late: 0.32, label: tx('Souple') },
  beginner: { early: 0.4, late: 0.5, label: tx('Débutant') },
};

const isPlainObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** Fusionne une configuration chargée avec les valeurs par défaut, en refusant toute valeur invalide. */
export function validateSettings(input, defaults = DEFAULT_SETTINGS, prefix = '') {
  const out = {};
  const src = isPlainObject(input) ? input : {};
  for (const [key, def] of Object.entries(defaults)) {
    const path = prefix ? `${prefix}.${key}` : key;
    const value = src[key];
    if (path === 'interface.customColors') {
      out[key] = {};
      if (isPlainObject(value)) for (const [k, v] of Object.entries(value)) if (/^--[a-z0-9-]+$/.test(k) && typeof v === 'string' && /^#[0-9a-f]{3,8}$|^rgba?\(/i.test(v)) out[key][k] = v;
    } else if (isPlainObject(def)) {
      out[key] = validateSettings(value, def, path);
    } else if (typeof value !== typeof def) {
      out[key] = def;
    } else if (CHOICES[path] && !CHOICES[path].includes(value)) {
      out[key] = def;
    } else if (PATTERNS[path] && !PATTERNS[path].test(value)) {
      out[key] = def;
    } else if (typeof def === 'number') {
      const [min, max] = RANGES[path] || [-Infinity, Infinity];
      out[key] = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : def;
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** Applique une modification partielle ({ 'audio.volume': 0.5 } ou objet imbriqué). */
export function applyPatch(settings, patch) {
  const next = structuredClone(settings);
  const flat = {};
  const flatten = (obj, prefix = '') => {
    for (const [k, v] of Object.entries(obj)) {
      const p = prefix ? `${prefix}.${k}` : k;
      if (isPlainObject(v) && p !== 'interface.customColors') flatten(v, p);
      else flat[p] = v;
    }
  };
  flatten(patch);
  for (const [path, value] of Object.entries(flat)) {
    const parts = path.split('.');
    // 2.2 : seuls les chemins des valeurs par défaut sont suivis (« __proto__.x » modifiait Object.prototype du
    // processus principal) ; une catégorie entière remplacée par une valeur simple est ignorée au lieu d'être réinitialisée
    const def = parts.reduce((d, part) => (isPlainObject(d) && Object.hasOwn(d, part) ? d[part] : undefined), DEFAULT_SETTINGS);
    if (def === undefined || (isPlainObject(def) && path !== 'interface.customColors')) continue;
    let node = next;
    for (const part of parts.slice(0, -1)) {
      if (!isPlainObject(node[part])) node[part] = {};
      node = node[part];
    }
    node[parts[parts.length - 1]] = value;
  }
  return validateSettings(next);
}
