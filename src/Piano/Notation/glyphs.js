// PianoMaster — Symboles musicaux : une seule police sur tous les systèmes (1.5)
//
// Jusqu'à la 1.4, clés, altérations et silences utilisaient « Segoe UI Symbol », présente seulement sous Windows ; les
// positions avaient été réglées sur elle. La police libre Noto Music (SIL OFL 1.1, embarquée dans UI/Fonts) est
// désormais utilisée partout : rendu identique sous Windows, macOS et Linux. Ses glyphes n'ont ni la même taille ni la
// même hauteur que ceux de Segoe (la clé de sol est 1,7 fois plus grande, les altérations sont centrées sur la ligne de
// base au lieu d'être posées dessus…). Chaque glyphe reçoit donc un facteur de taille `k` et un décalage vertical `dy`
// (en fraction de la taille demandée) qui alignent son encre sur celle de Segoe, à la même taille : la mise en page
// existante reste valable. Valeurs mesurées le 2026-10-13 (canvas measureText, Electron 44).

import { tx } from '../../Core/I18n/i18n.js';

export const MUSIC_FONT = tx('"Noto Music", "Segoe UI Symbol", serif');

/** k : facteur de taille ; dy : décalage de la ligne de base (positif = vers le bas), en fraction de la taille. */
export const GLYPH_FIT = Object.freeze({
  '\u{1D11E}': { k: 0.6, dy: -0.003 }, // clé de sol
  '\u{1D122}': { k: 0.828, dy: -0.014 }, // clé de fa
  '♯': { k: 0.9375, dy: -0.223 },
  '♭': { k: 1.071, dy: -0.051 },
  '♮': { k: 1, dy: -0.238 },
  '\u{1D12A}': { k: 1, dy: -0.43 }, // double dièse
  '\u{1D12B}': { k: 1.071, dy: -0.051 }, // double bémol
  '\u{1D13B}': { k: 1, dy: -0.125 }, // pause
  '\u{1D13C}': { k: 1, dy: -0.203 }, // demi-pause
  '\u{1D13D}': { k: 0.96, dy: 0.121 }, // soupir
  '\u{1D13E}': { k: 0.867, dy: -0.096 }, // demi-soupir
  '\u{1D13F}': { k: 0.826, dy: -0.022 }, // quart de soupir
});

/** Taille et ligne de base à employer pour dessiner `ch` comme s'il était en Segoe UI Symbol à la taille `size`. */
export function fitGlyph(ch, size, y) {
  const f = GLYPH_FIT[ch] || { k: 1, dy: 0 };
  return { size: Math.round(size * f.k * 10) / 10, y: Math.round((y + f.dy * size) * 10) / 10 };
}
