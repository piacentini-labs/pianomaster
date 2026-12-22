// PianoMaster 2.2 — Accessibilité (contrôles statiques de l'interface, sans navigateur).
// 1. Boutons à icône seule : ne doivent pas se multiplier sans libellé accessible (seuil « ratchet », à abaisser
//    au fil des corrections ; il ne doit jamais remonter).
// 2. Le focus clavier reste visible (règle :focus-visible présente dans la feuille de style).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../src/UI/', import.meta.url));
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

// Seuil 0 : tous les boutons à icône seule ont un aria-label (corrigé le 2026-10-30, 56 balises).
const ICON_BUTTONS_WITHOUT_LABEL_MAX = 0;

test('boutons à icône seule : pas de hausse du nombre sans libellé accessible', () => {
  const pattern = /<button[^>]*(icon-btn|wc-btn|ib-btn)[^>]*>/;
  const offenders = walk(root)
    .filter((f) => f.endsWith('.js'))
    .flatMap((f) => fs.readFileSync(f, 'utf8').split('\n').filter((l) => pattern.test(l) && !/aria-label=/.test(l)));
  assert.ok(
    offenders.length <= ICON_BUTTONS_WITHOUT_LABEL_MAX,
    `${offenders.length} boutons sans aria-label (maximum ${ICON_BUTTONS_WITHOUT_LABEL_MAX})`,
  );
});

test('focus clavier : une règle :focus-visible visible est définie', () => {
  const css = fs.readFileSync(path.join(root, 'MainWindow', 'styles.css'), 'utf8');
  assert.match(css, /:focus-visible\s*\{[^}]*outline:/);
});
