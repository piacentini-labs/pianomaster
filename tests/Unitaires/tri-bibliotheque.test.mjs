// Bibliothèque : tri dans les deux sens, valeurs manquantes à la fin, inversion au second clic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SORTS, sortPieces, nextSort, sortLabel, handsOf } from '../../src/MIDI/Library/sorting.js';
import { validateSettings } from '../../src/Core/Configuration/defaults.js';

const P = [
  { id: 1, title: 'Écossaise', composer: 'Beethoven', level: 2, difficulty: 30, duration: 60, tempo: 120, genre: 'Classique', hands_info: 'Deux mains', imported_at: '2026-10-01', last_opened_at: '2026-10-10', progress: 40 },
  { id: 2, title: 'amazing grace', composer: '', level: 1, difficulty: 10, duration: 200, tempo: 72, genre: 'À trier', hands_info: null, imported_at: '2026-10-05', last_opened_at: null, progress: 0 },
  { id: 3, title: 'Berceuse', composer: 'Brahms', level: 2, difficulty: 20, duration: null, tempo: null, genre: 'Classique', hands_info: 'Main droite', imported_at: '2026-09-01', last_opened_at: '2026-10-11', progress: 95 },
  { id: 4, title: 'Zèbre', composer: 'Anonyme', level: 3, difficulty: 50, duration: 30, tempo: 150, genre: 'Jazz', hands_info: 'Deux mains', imported_at: '2026-10-09', last_opened_at: '2026-09-30', progress: 10 },
];
const ids = (key, dir) => sortPieces(P, key, dir).map((p) => p.id);

test('titre : A → Z et Z → A, accents et majuscules ignorés', () => {
  assert.deepEqual(ids('title', 'asc'), [2, 3, 1, 4]);
  assert.deepEqual(ids('title', 'desc'), [4, 1, 3, 2]);
});

test('compositeur : les morceaux sans compositeur restent à la fin dans les deux sens', () => {
  assert.deepEqual(ids('composer', 'asc'), [4, 1, 3, 2]);
  assert.deepEqual(ids('composer', 'desc'), [3, 1, 4, 2]);
});

test('niveau, durée, tempo : croissant et décroissant, valeurs manquantes à la fin', () => {
  assert.deepEqual(ids('level', 'asc'), [2, 3, 1, 4]);
  assert.deepEqual(ids('level', 'desc'), [4, 1, 3, 2]);
  assert.deepEqual(ids('duration', 'asc'), [4, 1, 2, 3]);
  assert.deepEqual(ids('duration', 'desc'), [2, 1, 4, 3]);
  assert.deepEqual(ids('tempo', 'asc'), [2, 1, 4, 3]);
  assert.deepEqual(ids('tempo', 'desc'), [4, 1, 2, 3]);
});

test('style, nombre de mains, date d\'ajout, dernière ouverture, progression', () => {
  assert.deepEqual(ids('genre', 'asc'), [3, 1, 4, 2], '« À trier » compte comme sans style');
  assert.deepEqual(ids('hands', 'asc'), [3, 1, 4, 2]);
  assert.deepEqual(ids('hands', 'desc'), [1, 4, 3, 2]);
  assert.deepEqual(ids('imported', 'desc'), [4, 2, 1, 3]);
  assert.deepEqual(ids('opened', 'desc'), [3, 1, 4, 2]);
  assert.deepEqual(ids('progress', 'desc'), [3, 1, 4, 2], 'jamais travaillé à la fin');
  assert.equal(handsOf({ hands_info: 'Main gauche' }), 1);
});

test('liste entière triée (copie), ordre stable à égalité', () => {
  const many = Array.from({ length: 500 }, (_, i) => ({ id: i, title: `Pièce ${500 - i}`, level: i % 3, duration: 10 }));
  const s = sortPieces(many, 'duration', 'asc');
  assert.equal(s.length, 500);
  assert.equal(s[0].title, 'Pièce 1', 'égalité : titre (ordre numérique naturel)');
  assert.equal(many[0].title, 'Pièce 500', 'liste d\'origine intacte');
});

test('second clic sur le même en-tête : sens inversé ; autre en-tête : sens par défaut', () => {
  assert.deepEqual(nextSort({ key: 'title', dir: 'asc' }, 'title'), { key: 'title', dir: 'desc' });
  assert.deepEqual(nextSort({ key: 'title', dir: 'desc' }, 'title'), { key: 'title', dir: 'asc' });
  assert.deepEqual(nextSort({ key: 'title', dir: 'desc' }, 'imported'), { key: 'imported', dir: 'desc' });
  assert.equal(sortLabel('tempo', 'desc'), 'Tempo : rapide → lent');
  for (const k of Object.keys(SORTS)) assert.equal(SORTS[k].dirs.length, 2);
});

test('réglages : critère et sens conservés, valeurs inconnues refusées', () => {
  const s = validateSettings({ library: { sort: 'tempo', sortDir: 'desc' } });
  assert.equal(s.library.sort, 'tempo');
  assert.equal(s.library.sortDir, 'desc');
  assert.equal(validateSettings({ library: { sortDir: 'haut' } }).library.sortDir, 'asc');
});
