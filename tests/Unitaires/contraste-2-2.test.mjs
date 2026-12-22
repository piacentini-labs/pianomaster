// PianoMaster 2.2 — Contraste des thèmes (WCAG AA, texte normal 4,5:1), calculé à partir des valeurs réelles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, contrastRatio, readableOn } from '../../src/UI/Themes/themes.js';

const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const MIN = 4.5;

test('chaque thème : texte, texte secondaire et texte atténué lisibles sur tous les fonds', () => {
  for (const [id, theme] of Object.entries(THEMES)) {
    const t = theme.tokens;
    const backgrounds = [t['--bg'], t['--bg-elev'], t['--bg-elev-2']].filter(isHex);
    for (const fg of ['--text', '--text-muted', '--text-faint']) {
      if (!isHex(t[fg])) continue;
      for (const bg of backgrounds) {
        const r = contrastRatio(t[fg], bg);
        assert.ok(r >= MIN, `${id} : ${fg} ${t[fg]} sur ${bg} = ${r.toFixed(2)}`);
      }
    }
  }
});

test('chaque thème : libellé des boutons principaux lisible sur la couleur d\'accent', () => {
  for (const [id, theme] of Object.entries(THEMES)) {
    const t = theme.tokens;
    if (!isHex(t['--accent']) || !isHex(t['--accent-contrast'])) continue;
    const r = contrastRatio(t['--accent-contrast'], t['--accent']);
    assert.ok(r >= MIN, `${id} : ${t['--accent-contrast']} sur ${t['--accent']} = ${r.toFixed(2)}`);
  }
});

test('readableOn : une couleur déjà lisible est conservée', () => {
  assert.equal(readableOn('#ffffff', ['#000000']), '#ffffff');
});

test('readableOn : une couleur insuffisante est relevée jusqu\'au seuil, dans le sens du contraste', () => {
  const dark = readableOn('#333333', ['#101010']);
  assert.ok(contrastRatio(dark, '#101010') >= MIN, dark);
  const light = readableOn('#bbbbbb', ['#f8f8f8']);
  assert.ok(contrastRatio(light, '#f8f8f8') >= MIN, light);
});

test('readableOn : valeurs non hexadécimales laissées telles quelles (pas de risque sur une couleur inconnue)', () => {
  assert.equal(readableOn('rgba(0,0,0,0.5)', ['#000000']), 'rgba(0,0,0,0.5)');
});
