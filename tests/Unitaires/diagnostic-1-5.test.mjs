// 1.5 — Fichier de diagnostic des testeurs : dossier personnel, nom d'utilisateur et courriels masqués.
import test from 'node:test';
import assert from 'node:assert/strict';
import { anonymize } from '../../src/Core/Logging/anonymize.js';

test('anonymisation : chemins Windows / macOS / Linux, nom d\'utilisateur, courriels', () => {
  const t = anonymize('Base : C:\\Users\\Marie\\AppData\\Roaming\\PianoMaster\\pianomaster.db | c:/users/marie/Desktop/x.mid | Marie a joué | contact marie.dupont@exemple.fr', { home: 'C:\\Users\\Marie', user: 'Marie' });
  assert.equal(t, 'Base : ~\\AppData\\Roaming\\PianoMaster\\pianomaster.db | ~/Desktop/x.mid | <utilisateur> a joué | contact <courriel>');
  assert.equal(anonymize('/home/paul/.config/PianoMaster', { home: '/home/paul', user: 'paul' }), '~/.config/PianoMaster');
  assert.equal(anonymize('/Users/léa/Library', { home: '/Users/léa', user: 'léa' }), '~/Library');
  // échappement JSON (\\\\) des chemins Windows
  assert.equal(anonymize('{"f":"C:\\\\Users\\\\Marie\\\\a.mid"}', { home: 'C:\\Users\\Marie', user: 'Marie' }), '{"f":"~\\\\a.mid"}');
  // un nom très court n'est pas remplacé partout (éviter de détruire le texte), un mot qui le contient non plus
  assert.equal(anonymize('Jo joue', { user: 'Jo' }), 'Jo joue');
  assert.equal(anonymize('Mariette', { user: 'Marie' }), 'Mariette');
});
