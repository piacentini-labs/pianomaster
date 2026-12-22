// PianoMaster 2.2 — Import d'une bibliothèque exportée : une pièce qui ne peut pas être importée ne doit pas
// interrompre les suivantes. Base et fichiers TEMPORAIRES uniquement.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PianoDatabase } from '../../src/Database/SQLite/database.js';
import { LibraryService } from '../../src/Core/Services/library-service.js';

test('import de bibliothèque : une pièce en échec est signalée, les autres sont traitées', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-biblio-'));
  try {
    const db = new PianoDatabase(path.join(dir, 'pianomaster.db'));
    const warnings = [];
    const logger = { info() {}, error() {}, debug() {}, warn: (message, detail) => warnings.push({ message, detail }) };
    const library = new LibraryService({ db, logger, dataDir: dir, getSettings: () => ({}) });
    const first = path.join(dir, 'premier.mid');
    const second = path.join(dir, 'second.mid');
    fs.writeFileSync(first, 'x');
    fs.writeFileSync(second, 'y');
    const data = {
      format: 'pianomaster-bibliotheque',
      pieces: [
        { id: 1, title: 'Premier', checksum: 'absent-1', path: first },
        { id: 2, title: 'Second', checksum: 'absent-2', path: second },
      ],
    };
    // Import concurrent simulé : chaque tentative d'import de fichier échoue
    library.importing = true;
    const report = await library.importLibrary(data);
    assert.deepEqual(report.missing, ['Premier', 'Second'], 'les deux pièces sont signalées, sans exception');
    assert.equal(warnings.length, 2, 'chaque échec est journalisé');
    assert.equal(warnings[0].detail.title, 'Premier');
    db.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
