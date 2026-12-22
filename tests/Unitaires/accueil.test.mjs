// Accueil progressif : point de départ conseillé selon les réponses, jamais imposé ; réglages validés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { onboardingRecommendation, ONBOARDING_QUESTIONS } from '../../src/Learning/Progression/onboarding.js';
import { validateSettings, DEFAULT_SETTINGS } from '../../src/Core/Configuration/defaults.js';

test('débutant ou questions passées : découverte (module A) ; l\'évaluation reste proposée', () => {
  for (const a of [{}, { played: 'never', goal: 'discover' }, { played: 'little' }]) {
    const r = onboardingRecommendation(a);
    assert.equal(r.primary.route, 'lessons');
    assert.equal(r.primary.params.course, 'bases');
    assert.ok(r.others.some((o) => o.route === 'levels'));
  }
});

test('évaluer son niveau : évaluation de départ présentée comme non-examen ; Découverte toujours possible', () => {
  const r = onboardingRecommendation({ played: 'some', goal: 'evaluate' });
  assert.equal(r.primary.route, 'levels');
  assert.equal(r.primary.params.placement, true);
  assert.match(r.reasons.join(' '), /ni un examen ni une certification/);
  assert.ok(r.others.some((o) => o.label.includes('Découverte')));
});

test('reprise après une pause : évaluation si expérience, sinon révision des bases', () => {
  assert.equal(onboardingRecommendation({ played: 'lot', goal: 'resume' }).primary.route, 'levels');
  assert.equal(onboardingRecommendation({ played: 'little', goal: 'resume' }).primary.route, 'modules');
});

test('conseils : sans MIDI, sans instrument, piano acoustique, objectifs, temps de pratique', () => {
  const r = onboardingRecommendation({ midi: 'no', instrument: 'none', objectives: 'reading,improvise', minutes: '45' });
  const notes = r.notes.join(' ');
  assert.match(notes, /clavier de l'ordinateur/);
  assert.match(notes, /61 touches/);
  assert.match(notes, /module H/);
  assert.equal(r.dailyGoal, 45);
  assert.match(onboardingRecommendation({ instrument: 'acoustic', midi: 'no' }).notes.join(' '), /piano acoustique sans sortie MIDI/);
  assert.match(onboardingRecommendation({ midi: 'yes' }, { midiConnected: false }).notes.join(' '), /Aucun clavier MIDI n'est détecté/);
  assert.equal(onboardingRecommendation({ midi: 'yes' }, { midiConnected: true }).notes.length, 0);
});

test('réglages : réponses valides conservées, inconnues refusées ; toutes les options déclarées sont acceptées', () => {
  assert.equal(DEFAULT_SETTINGS.onboarding.done, false);
  const s = validateSettings({ onboarding: { played: 'some', goal: 'evaluate', objectives: 'reading,fun', minutes: '30', done: true } });
  assert.equal(s.onboarding.objectives, 'reading,fun');
  assert.equal(validateSettings({ onboarding: { played: 'expert' } }).onboarding.played, '');
  assert.equal(validateSettings({ onboarding: { objectives: 'reading,piratage' } }).onboarding.objectives, '');
  for (const q of ONBOARDING_QUESTIONS) {
    if (q.multi) assert.equal(validateSettings({ onboarding: { [q.key]: q.options.map(([k]) => k).join(',') } }).onboarding[q.key], q.options.map(([k]) => k).join(','));
    else for (const [k] of q.options) assert.equal(validateSettings({ onboarding: { [q.key]: k } }).onboarding[q.key], k, `${q.key}=${k}`);
  }
});
