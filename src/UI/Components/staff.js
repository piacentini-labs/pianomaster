// PianoMaster — Portée musicale en SVG (solfège) : clé de sol, clé de fa ou grande portée, armure, chiffrage, notes
// (ronde, blanche, noire, croche, pointées), altérations, lignes supplémentaires, silences, accords.
// Les couleurs viennent des jetons du thème ; clés, altérations et silences utilisent la police libre Noto Music
// (embarquée, identique sur tous les systèmes) avec les ajustements de Piano/Notation/glyphs.js (1.5).

import { tx } from '../../Core/I18n/i18n.js';
import { staffPosition, ledgerLines, keySignaturePositions } from '../../Piano/Notation/staff.js';
import { fitGlyph } from '../../Piano/Notation/glyphs.js';
import { esc } from './ui.js';

const S = 10; // écart entre deux lignes (px)
const GLYPH = { treble: '\u{1D11E}', bass: '\u{1D122}', sharp: '♯', flat: '♭', natural: '♮' };
const REST = { w: '\u{1D13B}', h: '\u{1D13C}', q: '\u{1D13D}', e: '\u{1D13E}', s: '\u{1D13F}' };
/** Symbole musical placé comme dans la mise en page d'origine (taille et ligne de base ajustées à la police). */
const glyph = (ch, x, y, size, color = null) => { const f = fitGlyph(ch, size, y); return `<text x="${x}" y="${f.y}" class="st-glyph" font-size="${f.size}"${color ? ` fill="${color}"` : ''}>${ch}</text>`; };

/**
 * @param {object} o
 *  clef: 'treble' | 'bass' | 'grand' | 'none' (portée sans clé, 2.0) ; notes: [{ bar: true } (barre de mesure) | { pitch | pitches[], dur: 'w'|'h'|'q'|'e'|'s'|'hd'|'qd', rest?, acc?: 'sharp'|'flat', show?: 'sharp'|'flat'|'natural', color?, label?, tuplet?: 3 }]
 *  keySig (sf), time: [n, d], width, compact ; lineNumbers (2.0) : numéros des lignes (1 à 5, de bas en haut) à droite
 */
export function staffSvg({ clef = 'treble', notes = [], keySig = 0, time = null, width = 0, highlight = null, lineNumbers = false } = {}) {
  const staves = clef === 'grand' ? ['treble', 'bass'] : [clef];
  const top = 4 * S; // marge au-dessus (lignes supplémentaires)
  const gap = 8 * S; // entre les deux portées de la grande portée
  const staffH = 4 * S;
  const height = top + staves.length * staffH + (staves.length - 1) * gap + 4 * S;
  const sig = Math.abs(keySig);
  const timeX = 50 + sig * 10;
  const x0 = (time ? timeX + 22 : 44 + sig * 10);
  const step = notes.length > 8 ? 34 : 46;
  const pad = lineNumbers ? 20 : 0; // place des numéros de lignes, à droite de la portée
  const w = (width || Math.max(260, x0 + notes.length * step + 30)) + pad;
  const right = w - 6 - pad;
  const bottomY = (i) => top + staffH * (i + 1) + gap * i; // y de la 1re ligne de la portée i
  const yOf = (i, pos) => bottomY(i) - (pos * S) / 2;
  const parts = [];
  staves.forEach((cl, i) => {
    for (let l = 0; l < 5; l++) parts.push(`<line x1="6" x2="${right}" y1="${bottomY(i) - l * S}" y2="${bottomY(i) - l * S}" class="st-line"/>`);
    if (lineNumbers) for (let l = 0; l < 5; l++) parts.push(`<text x="${right + 12}" y="${bottomY(i) - l * S + 4}" class="st-label" font-size="11" font-weight="700" text-anchor="middle">${l + 1}</text>`);
    // clés : la clé de sol s'enroule autour de la 2e ligne (Sol), la clé de fa encadre la 4e ligne (Fa) ; aucune
    // clé pour la portée « nue » (`none`)
    if (cl === 'treble') parts.push(glyph(GLYPH.treble, 8, bottomY(i) + 0.95 * S, 6.6 * S));
    else if (cl === 'bass') parts.push(glyph(GLYPH.bass, 9, bottomY(i) - 1.05 * S, 3.6 * S));
    if (cl !== 'none') keySignaturePositions(keySig, cl).forEach((k, j) => parts.push(glyph(GLYPH[k.sign], 42 + j * 10, yOf(i, k.position) + 0.45 * S, 2.1 * S)));
    if (time) parts.push(`<text x="${timeX}" y="${bottomY(i) - 2.1 * S}" class="st-time">${time[0]}</text><text x="${timeX}" y="${bottomY(i) + 0.05 * S}" class="st-time">${time[1]}</text>`);
  });
  if (staves.length === 2) parts.push(`<line x1="6" x2="6" y1="${bottomY(0) - 4 * S}" y2="${bottomY(1)}" class="st-line" stroke-width="2"/>`);
  parts.push(`<line x1="${right}" x2="${right}" y1="${bottomY(0) - 4 * S}" y2="${bottomY(staves.length - 1)}" class="st-line"/>`);

  notes.forEach((n, k) => {
    const x = x0 + k * step + 14;
    const color = n.color || (highlight === k ? 'var(--accent)' : 'var(--st-ink)');
    if (n.bar) {
      parts.push(`<line x1="${x}" x2="${x}" y1="${bottomY(0) - 4 * S}" y2="${bottomY(staves.length - 1)}" class="st-line"/>`);
      return;
    }
    if (n.rest) {
      const i = n.staff === 'bass' && staves.length === 2 ? 1 : 0;
      // pause : suspendue sous la 4e ligne ; demi-pause : posée sur la 3e ligne (réglage de la police Segoe UI Symbol)
      const restY = { w: yOf(i, 6) + 2.6 * S, h: yOf(i, 4) + 1.35 * S, q: yOf(i, 4) + 1.4 * S, e: yOf(i, 4) + 1 * S, s: yOf(i, 4) + 1.4 * S }[n.dur[0]] ?? yOf(i, 4);
      parts.push(glyph(REST[n.dur[0]] || REST.q, x - 6, restY, 3.2 * S, color));
      return;
    }
    const pitches = n.pitches || [n.pitch];
    const placed = pitches.map((p) => {
      const i = staves.length === 2 ? (p >= 60 ? 0 : 1) : 0;
      return { p, i, pos: staffPosition(p, staves[i], n.acc || 'sharp') };
    });
    const hollow = ['w', 'h', 'hd'].includes(n.dur);
    for (const { i, pos } of placed) {
      for (const lp of ledgerLines(pos)) parts.push(`<line x1="${x - 0.95 * S}" x2="${x + 0.95 * S}" y1="${yOf(i, lp)}" y2="${yOf(i, lp)}" class="st-line"/>`);
      const y = yOf(i, pos);
      parts.push(`<ellipse cx="${x}" cy="${y}" rx="${0.62 * S}" ry="${0.44 * S}" transform="rotate(-20 ${x} ${y})" fill="${hollow ? 'none' : color}" stroke="${color}" stroke-width="${hollow ? 1.8 : 1}"/>`);
      if (n.dur.endsWith('d')) parts.push(`<circle cx="${x + 1.05 * S}" cy="${y - (pos % 2 === 0 ? 0.35 * S : 0)}" r="1.8" fill="${color}"/>`);
      if (n.show) parts.push(glyph(GLYPH[n.show], x - 1.9 * S, y + 0.5 * S, 2.1 * S, color));
    }
    if (n.dur !== 'w') {
      // hampe : vers le haut sous la 3e ligne, vers le bas au-dessus ; une seule hampe pour un accord
      for (const i of new Set(placed.map((q) => q.i))) {
        const group = placed.filter((q) => q.i === i);
        const lo = Math.min(...group.map((q) => q.pos));
        const hi = Math.max(...group.map((q) => q.pos));
        const up = (lo + hi) / 2 < 4;
        const sx = up ? x + 0.58 * S : x - 0.58 * S;
        const y1 = yOf(i, up ? lo : hi);
        const y2 = up ? yOf(i, hi) - 3.4 * S : yOf(i, lo) + 3.4 * S;
        parts.push(`<line x1="${sx}" x2="${sx}" y1="${y1}" y2="${y2}" stroke="${color}" stroke-width="1.4"/>`);
        // crochet (croche) ; deux crochets (double croche)
        const flags = { e: 1, s: 2 }[n.dur] || 0;
        for (let f = 0; f < flags; f++) {
          const fy = y2 + (up ? 1 : -1) * f * 0.9 * S;
          parts.push(`<path d="M${sx} ${fy} q ${0.9 * S} ${up ? 1.2 * S : -1.2 * S} ${0.5 * S} ${up ? 2.6 * S : -2.6 * S}" fill="none" stroke="${color}" stroke-width="1.6"/>`);
        }
      }
    }
    if (n.label) parts.push(`<text x="${x}" y="${height - 4}" class="st-label" text-anchor="middle">${esc(n.label)}</text>`);
    // triolet : un « 3 » au-dessus de la note du milieu de chaque groupe de trois
    if (n.tuplet) {
      let k0 = k;
      while (k0 > 0 && notes[k0 - 1].tuplet) k0--;
      if ((k - k0) % 3 === 1) parts.push(`<text x="${x}" y="${bottomY(0) - 4.6 * S}" class="st-label" text-anchor="middle" font-weight="700" fill="${color}">3</text>`);
    }
  });
  return `<svg class="staff" viewBox="0 0 ${w} ${height}" width="${w}" height="${height}" role="img" aria-label="${tx`Portée musicale`}">${parts.join('')}</svg>`;
}
