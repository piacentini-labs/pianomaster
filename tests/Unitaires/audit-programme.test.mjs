// Audit du programme (scripts/Audit/audit-lecons.mjs) : aucune ANOMALIE CERTAINE (doublons, prérequis, objectifs,
// réponses, corrections, son ≠ réponse, terminologie, critère de réussite, notes hors clavier, erreurs fréquentes) ;
// le détecteur de terminologie repère les vraies fautes sans signaler les phrases correctes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditProgramme, TERMINOLOGY } from '../../scripts/Audit/audit-lecons.mjs';

test('programme : aucune anomalie certaine', () => {
  const { rows, certain } = auditProgramme();
  assert.ok(rows.length >= 114);
  assert.deepEqual(certain, []);
});

test('terminologie : fautes détectées, phrases justes épargnées', () => {
  const hit = (s) => TERMINOLOGY.some(([re]) => re.test(s));
  for (const bad of ['Sur le grand portée', 'un dièze', 'le bécare', 'Le soupir = 2 temps', 'demi-pause (1 temps)', 'quinte juste (8 demi-tons)']) assert.ok(hit(bad), bad);
  for (const good of ['soupir = 1 temps, demi-pause = 2 temps', 'la grande portée', 'un dièse, un bémol, un bécarre', 'quinte juste (7 demi-tons)', 'Le demi-soupir = ½ temps']) assert.ok(!hit(good), good);
});
