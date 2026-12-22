// 1.5.1 — Symboles musicaux en Noto Music sur tous les systèmes : ajustements définis pour chaque glyphe employé,
// portée SVG et partition du lecteur passant par ces ajustements (clé de fa autour de la 4e ligne, etc.).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GLYPH_FIT, fitGlyph, MUSIC_FONT } from '../../src/Piano/Notation/glyphs.js';
import { staffSvg } from '../../src/UI/Components/staff.js';

test('chaque symbole musical dessiné par la portée et la partition a un ajustement mesuré', () => {
  for (const file of ['src/UI/Components/staff.js', 'src/Piano/Visualisation/score.js']) {
    const src = fs.readFileSync(file, 'utf8');
    const used = new Set();
    for (const m of src.matchAll(/\\u\{(1D1[0-9A-F]{2})\}/g)) used.add(String.fromCodePoint(parseInt(m[1], 16)));
    for (const ch of src) if (/[\u{1D100}-\u{1D1FF}♯♭♮]/u.test(ch)) used.add(ch);
    for (const ch of used) assert.ok(GLYPH_FIT[ch], `${file} : ${ch} (U+${ch.codePointAt(0).toString(16)}) sans ajustement`);
  }
  assert.match(MUSIC_FONT, /^"Noto Music"/);
});

test('portée : la clé de sol est réduite (Noto Music est 1,7 fois plus grande que Segoe), les altérations remontées', () => {
  const svg = staffSvg({ clef: 'treble', notes: [{ pitch: 61, dur: 'q', show: 'sharp' }] });
  const clef = svg.match(/<text x="8" y="([\d.]+)" class="st-glyph" font-size="([\d.]+)">\u{1D11E}<\/text>/u);
  assert.ok(clef, 'clé de sol dessinée');
  assert.equal(Number(clef[2]), fitGlyph('\u{1D11E}', 66, 0).size);
  assert.ok(Number(clef[2]) < 66 * 0.7);
  assert.ok(fitGlyph('♯', 21, 100).y < 100, 'le dièse est remonté');
  assert.ok(!svg.includes('Segoe UI Symbol'));
});
