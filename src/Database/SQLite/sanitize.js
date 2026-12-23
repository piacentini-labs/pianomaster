// PianoMaster — Normalisation des données reçues de l'interface avant écriture en base (2.2, fonctions pures, testées)
// Les bornes sont celles que l'application produit réellement (sources citées) : une valeur légitime n'est jamais
// modifiée. Un champ facultatif invalide reprend sa valeur par défaut existante ; un champ qui rendrait
// l'enregistrement trompeur (jeu, niveau, score) provoque un refus explicite (code INVALID_DATA).
// Raison : une seule valeur non numérique enregistrée (ex. niveau « abc ») rendait unlockedLevel égal à NaN pour
// toujours, et des tempos négatifs ou des notes sans durée étaient conservés tels quels.

import { tx } from '../../Core/I18n/i18n.js';

const invalid = (what) => {
  const error = new Error(tx`Donnée invalide : ${what}.`);
  error.code = 'INVALID_DATA';
  return error;
};

/** Nombre fini à partir d'un nombre ou d'une chaîne numérique ; null sinon (booléens, objets, tableaux, NaN, ±∞). */
export function toNumber(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && /^\s*[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?\s*$/i.test(v)) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

// ——— Jeux (games:add) ———
// Niveaux réels : 1 à 5 (games.js : nextlevel, unlockedLevel). La base accepte 0 à 99 : contrôle de structure,
// sans imposer ici les règles du jeu.
export const GAME_LEVEL_MAX = 99;
export const DETAIL_MAX_BYTES = 16384; // un détail réel fait moins de 1 Ko (points, manches, réglages)
const GAME_COUNTERS = ['points', 'rounds', 'corrected', 'failed']; // additionnés ou affichés (récompenses, bilan)

/** Détail libre d'un résultat : objet sérialisable, compteurs numériques, taille bornée. */
export function normalizeDetail(detail, { counters = [], maxBytes = DETAIL_MAX_BYTES } = {}) {
  if (detail == null) return null;
  if (typeof detail !== 'object' || Array.isArray(detail)) throw invalid(tx('détail'));
  const out = { ...detail };
  for (const k of counters) {
    if (!(k in out)) continue;
    const n = toNumber(out[k]);
    if (n === null || n < 0) delete out[k];
    else out[k] = n;
  }
  let text;
  try {
    text = JSON.stringify(out);
  } catch {
    throw invalid(tx('détail'));
  }
  if (new TextEncoder().encode(text).length > maxBytes) throw invalid(tx('détail trop volumineux'));
  return out;
}

export function normalizeGameResult({ game, level = 1, score = 0, total = 0, accuracy = null, seconds = null, detail = null } = {}) {
  const id = typeof game === 'string' ? game.trim() : '';
  if (!id || id.length > 64) throw invalid('jeu');
  const lv = toNumber(level);
  if (lv === null || !Number.isInteger(lv) || lv < 0 || lv > GAME_LEVEL_MAX) throw invalid('niveau');
  const sc = toNumber(score);
  if (sc === null || sc < 0) throw invalid('score');
  const tt = toNumber(total);
  if (tt === null || tt < 0) throw invalid('total');
  const acc = toNumber(accuracy);
  const sec = toNumber(seconds);
  return {
    game: id,
    level: lv,
    score: Math.round(sc),
    total: Math.round(tt),
    // précision réelle : pourcentage arrondi de 0 à 100, ou null (Simon) — games.js
    accuracy: acc === null ? null : Math.min(100, Math.max(0, acc)),
    seconds: sec === null || sec < 0 ? null : sec,
    detail: normalizeDetail(detail, { counters: GAME_COUNTERS }),
  };
}

// ——— Compositions (compositions:save) ———
// Sources réelles : saisie (tempo 30 à 240, compose.js), import MIDI et MusicXML (compositionFromMidi /
// compositionFromMusicXml : tempo et chiffrage du fichier, au-delà de la borne de saisie). Règle retenue (commit
// 92c7d10, vérifié sous Windows) : tempo fini > 0, chaque terme du chiffrage entier > 0, partage fini ; un nombre écrit
// en texte reste accepté ; sinon, valeurs par défaut existantes (90, 4/4, 60).
export const COMPOSITION_DEFAULTS = { bpm: 90, meter: 4, split: 60 };

/**
 * Note jouable { id, pitch, beat, beats, velocity, hand } ou null (écartée). Hauteur : nombre fini de 0 à 127 (les imports
 * MusicXML peuvent produire une hauteur non entière) ; position et durée : nombres finis ≥ 0 (un import haute
 * résolution peut arrondir une durée à 0).
 */
export function normalizeNote(n, split = 60, index = 0) {
  if (!n || typeof n !== 'object') return null;
  const pitch = toNumber(n.pitch);
  const beat = toNumber(n.beat);
  const beats = toNumber(n.beats);
  if (pitch === null || pitch < 0 || pitch > 127) return null;
  if (beat === null || beat < 0 || beats === null || beats < 0) return null;
  const v = toNumber(n.velocity);
  const velocity = v === null ? 80 : Math.min(127, Math.max(1, Math.round(v))); // 80 : valeur par défaut d'addNote
  const hand = n.hand === 'L' || n.hand === 'R' ? n.hand : pitch >= split ? 'R' : 'L'; // règle de handFor
  const id = (typeof n.id === 'string' && n.id && n.id.length <= 64) || Number.isFinite(n.id) ? n.id : `r${index}`;
  return { id, pitch, beat, beats, velocity, hand };
}

export function normalizeComposition(c = {}) {
  const b = toNumber(c.bpm);
  const bpm = b !== null && b > 0 ? b : COMPOSITION_DEFAULTS.bpm;
  const meter = (v) => {
    const n = toNumber(v);
    return n !== null && Number.isInteger(n) && n > 0 ? n : COMPOSITION_DEFAULTS.meter;
  };
  const ts = Array.isArray(c.timeSignature) ? c.timeSignature : [];
  const timeSignature = [meter(ts[0]), meter(ts[1])];
  const s = toNumber(c.split);
  const split = s !== null ? s : COMPOSITION_DEFAULTS.split;
  const notes = (Array.isArray(c.notes) ? c.notes : []).map((n, i) => normalizeNote(n, split, i)).filter(Boolean);
  return { bpm, timeSignature, split, notes };
}

// ——— Annotations (annotations:add) ———
// Mesure : entier ≥ 1 ou absente (library.js : Number(...) || null ; player.js : mesure courante) ; temps : position
// de lecture en secondes (player.time), ramenée à 0 pendant le décompte.
export function normalizeAnnotationPosition({ measure = null, time = null } = {}) {
  const m = toNumber(measure);
  const t = toNumber(time);
  return {
    measure: m !== null && m >= 1 && m <= 100000 ? Math.floor(m) : null,
    time: t === null ? null : Math.min(86400, Math.max(0, t)),
  };
}

// ——— Profils (profiles:create, profiles:update) ———
// Couleur : l'application produit #rrggbb (jetons --accent, sélecteur de couleur). Toute syntaxe de couleur CSS sûre
// reste acceptée (hexadécimal, rgb(), hsl(), hwb(), nom) ; une valeur contenant d'autres caractères est refusée.
const CSS_COLOR = /^(#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(?:rgba?|hsla?|hwb)\([-+0-9a-z.%\s,/]*\)|[a-z]{3,24})$/i;

export function normalizeColor(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const s = value.trim();
  return s.length <= 64 && CSS_COLOR.test(s) ? s : fallback;
}

// Avatar : émoji de la liste (au plus 3 points de code) ; jusqu'à 8 points de code acceptés (émojis composés).
export function normalizeAvatar(value, fallback) {
  if (typeof value !== 'string') return fallback;
  const s = value.trim();
  const points = Array.from(s).length;
  return points >= 1 && points <= 8 && !/[\u0000-\u001f\u007f]/.test(s) ? s : fallback;
}

// ——— Résultats d'activité (activity:add, games:round, preuves calculées) ———
// Un détail réel est court (consigne, compétence, capacité, note attendue et jouée, niveau : < 1 Ko). gameEvidence recopie
// toutefois plusieurs champs de la manche envoyée par l'interface (expected, first, from…). Ici, pas de refus : dans
// games:add, le résultat de partie est déjà enregistré quand les preuves le sont ; une exception laisserait une écriture
// partielle. Un détail trop volumineux est donc élagué (champs courts conservés, marqueur « truncated »).
export const ACTIVITY_ID_MAX = 200;
const FIELD_MAX_BYTES = 512;
const bytes = (v) => new TextEncoder().encode(JSON.stringify(v) ?? '').length;

/** Détail borné (jamais d'exception) : intact s'il est raisonnable, sinon réduit à ses champs courts. */
export function boundDetail(detail, { maxBytes = DETAIL_MAX_BYTES, maxField = FIELD_MAX_BYTES } = {}) {
  if (detail == null) return null;
  let size;
  try {
    size = bytes(detail);
  } catch {
    return { truncated: true }; // non sérialisable (cycle, BigInt)
  }
  if (size <= maxBytes) return detail;
  if (typeof detail !== 'object' || Array.isArray(detail)) return { truncated: true };
  const kept = {};
  for (const [k, v] of Object.entries(detail)) {
    try {
      if (k.length <= 64 && bytes(v) <= maxField) kept[k] = v;
    } catch { /* valeur non sérialisable : écartée */ }
  }
  kept.truncated = true;
  return bytes(kept) <= maxBytes ? kept : { truncated: true };
}
