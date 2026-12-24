// 2.2 — export CSV de la bibliothèque : aucun texte n'est pris pour une formule par un tableur
import test from 'node:test';
import assert from 'node:assert/strict';
import { LibraryService } from '../../src/Core/Services/library-service.js';

const lines = (pieces) => LibraryService.prototype.exportCsv.call({}, pieces).replace(/^\uFEFF/, '').split('\n');

test('export CSV : titres dangereux neutralisés, nombres et textes ordinaires inchangés', () => {
  const [, row] = lines([{ title: '=HYPERLINK("http://x";"y")', composer: '+1', artist: '-2', genre: '@SUM(A1)', level: 3, tempo: -1, key_name: 'Do majeur', path: 'C:\\a.mid' }]);
  assert.ok(row.startsWith(`"'=HYPERLINK(""http://x"";""y"")";'+1;'-2;'@SUM(A1);3;`), row);
  assert.ok(row.includes(';-1;'), 'un vrai nombre reste un nombre');
  assert.ok(row.endsWith(';C:\\a.mid'), row);
  assert.ok(lines([{ title: '\t=1+1' }])[1].startsWith("'\t=1+1;"));
});
