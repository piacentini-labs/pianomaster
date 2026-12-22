// PianoMaster — Second écran interactif : messages acceptés de la fenêtre élève (fonction pure, testée).
// La fenêtre élève ne joue aucun son et ne tient aucune séance : elle transmet les gestes de l'élève (touche cliquée,
// touche du clavier d'ordinateur, commande de lecture) à la fenêtre principale, qui les traite exactement comme
// s'ils venaient de son propre écran. Tout message inconnu ou mal formé est ignoré.

/** Commandes de lecture disponibles depuis le second écran (mêmes noms que les boutons du lecteur). */
export const MIRROR_ACTIONS = Object.freeze([
  'play', 'stop', 'restart', 'prev', 'next', 'rewind', 'ff', 'setA', 'setB', 'clearab', 'repeat',
  'slower', 'faster', 'mute', 'metronome', 'rec', 'view',
]);

const KEY_CODE = /^[A-Za-z0-9]{1,24}$/;

/** Retourne un message propre ({ type, … }) ou null s'il doit être ignoré. */
export function sanitizeMirrorInput(m) {
  if (!m || typeof m !== 'object') return null;
  switch (m.type) {
    case 'note': {
      const pitch = Number(m.pitch);
      if (!Number.isInteger(pitch) || pitch < 0 || pitch > 127) return null;
      return { type: 'note', on: Boolean(m.on), pitch };
    }
    case 'key': {
      if (typeof m.code !== 'string' || !KEY_CODE.test(m.code)) return null;
      return {
        type: 'key', phase: m.phase === 'up' ? 'up' : 'down', code: m.code, key: typeof m.key === 'string' ? m.key.slice(0, 24) : '',
        repeat: Boolean(m.repeat), shiftKey: Boolean(m.shiftKey), ctrlKey: Boolean(m.ctrlKey), altKey: Boolean(m.altKey), metaKey: Boolean(m.metaKey),
      };
    }
    case 'action':
      return MIRROR_ACTIONS.includes(m.a) ? { type: 'action', a: m.a } : null;
    case 'seek': {
      const ratio = Number(m.ratio);
      return Number.isFinite(ratio) ? { type: 'seek', ratio: Math.max(0, Math.min(1, ratio)) } : null;
    }
    case 'speed': {
      const pct = Math.round(Number(m.pct));
      return Number.isFinite(pct) ? { type: 'speed', pct: Math.max(0, Math.min(200, pct)) } : null;
    }
    case 'volume': {
      const v = Number(m.value);
      return Number.isFinite(v) ? { type: 'volume', value: Math.max(0, Math.min(1, v)) } : null;
    }
    case 'blur':
      return { type: 'blur' };
    default:
      return null;
  }
}

/**
 * Écran où ouvrir l'affichage élève : un autre écran que celui de la fenêtre principale (et non « un autre écran que
 * l'écran principal de Windows » : si la fenêtre principale est sur le second écran, l'élève s'ouvre sur le premier).
 */
export function pickStudentDisplay(displays, mainDisplayId) {
  const other = displays.find((d) => d.id !== mainDisplayId);
  return { display: other || displays.find((d) => d.id === mainDisplayId) || displays[0], secondary: Boolean(other) };
}
