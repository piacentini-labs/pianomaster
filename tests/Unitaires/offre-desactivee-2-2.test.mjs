// Refonte R14 : préparation d'une offre future — désactivée, rien n'est bloqué, aucun paiement dans le code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MONETIZATION, FEATURES, canUse, featureStatus } from '../../src/Core/Configuration/features.js';

test('offre désactivée : toute fonction existante est utilisable, les fonctions futures ne sont pas présentées', () => {
  assert.equal(MONETIZATION.enabled, false);
  assert.ok(Object.isFrozen(MONETIZATION));
  for (const [id, f] of Object.entries(FEATURES)) assert.equal(canUse(id), !f.planned, id);
  assert.equal(canUse('inconnue'), false);
  assert.equal(featureStatus('cours.voix-ia').available, false);
  assert.equal(featureStatus('cours.guide').available, true);
});

test('offre activée un jour : les fonctions gratuites restent gratuites', () => {
  const on = { enabled: true };
  for (const [id, f] of Object.entries(FEATURES)) if (f.plan === 'free') assert.equal(canUse(id, { monetization: on }), true, id);
});

test('aucun paiement, abonnement ou collecte bancaire dans le code de l\'application', () => {
  const root = fileURLToPath(new URL('../../src/', import.meta.url));
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : [path.join(d, e.name)]));
  const offenders = walk(root).filter((f) => /\.(js|cjs|mjs|html)$/.test(f))
    .filter((f) => /stripe|paypal|checkout\.|card[_-]?number|iban|billing|subscription|in-app-purchase/i.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(offenders.map((f) => path.relative(root, f)), []);
});
