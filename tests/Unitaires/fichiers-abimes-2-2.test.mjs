// Tests unitaires — Fichiers abîmés ou piégés : lecture bornée, message clair, jamais de blocage (2.2.0)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseXml } from '../../src/MIDI/Parser/xml.js';
import { parseMidi, MidiParseError } from '../../src/MIDI/Parser/midi-parser.js';
import { readMusicXml, unzipMusicXml, MusicXmlError } from '../../src/MIDI/Parser/musicxml.js';
import { zipBuffer } from '../../scripts/Build/archives.mjs';

const file = (text) => ({ type: 'file', mode: 0o644, data: Buffer.from(text) });
const vlq = (n) => { const out = [n & 0x7f]; while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80); return out; };
/** Fichier MIDI d'une piste : `events` = octets bruts (delta compris). */
const midi = (events, division = [0, 96]) => {
  const body = [...events, 0, 0xff, 0x2f, 0];
  return new Uint8Array([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, ...division, 0x4d, 0x54, 0x72, 0x6b, 0, 0, body.length >> 8, body.length & 255, ...body]);
};
const NOTE = [0, 0x90, 60, 80, 96, 0x80, 60, 0];

test('XML : une section CDATA jamais refermée ne bloque plus la lecture', () => {
  const doc = parseXml('<a><b>1</b><![CDATA[ fichier coupé');
  assert.equal(doc.children[0].children[0].text, '1');
  assert.equal(parseXml('<a><![CDATA[x < y]]></a>').children[0].text, 'x < y', 'section normale inchangée');
});

test('XML : une entité numérique impossible est ignorée', () => {
  assert.equal(parseXml('<a>x&#x110000;y&#233;</a>').children[0].text, 'xyé');
  assert.equal(parseXml('<a>&#99999999999;</a>').children[0].text, '');
});

test('archive .mxl abîmée : toujours le message prévu', async () => {
  const zip = zipBuffer(new Map([['s.xml', file('<score-partwise><part-list/><part id="P1"/></score-partwise>')]]));
  assert.ok(await unzipMusicXml(zip));
  const eocd = zip.length - 22;
  for (const [offset, value] of [[eocd + 16, 0x7fffffff], [zip.readUInt32LE(eocd + 16) + 42, 0x7fffffff]]) {
    const bad = Buffer.from(zip);
    bad.writeUInt32LE(value, offset);
    await assert.rejects(readMusicXml(bad), MusicXmlError);
  }
});

test('archive .mxl piégée : la décompression s\'arrête à la limite', async () => {
  const zip = zipBuffer(new Map([['s.xml', file(`<a>${' '.repeat(3e6)}</a>`)]]));
  assert.ok(zip.length < 20000, 'petite archive, grand contenu');
  await assert.rejects(unzipMusicXml(zip, 1e6), /trop volumineuse/);
  assert.equal((await unzipMusicXml(zip, 4e6)).length, 3e6 + 7);
});

test('MIDI : un chiffrage absurde est ignoré, les vrais sont conservés', () => {
  const sig = (n, power) => [0, 0xff, 0x58, 4, n, power, 24, 8];
  assert.deepEqual([4, 4], (({ numerator, denominator }) => [numerator, denominator])(parseMidi(midi([...sig(4, 200), ...NOTE])).timeSignatures[0]));
  for (const [n, p, d] of [[6, 3, 8], [3, 2, 4], [2, 1, 2], [12, 4, 16], [5, 6, 64]]) {
    const ts = parseMidi(midi([...sig(n, p), ...NOTE])).timeSignatures[0];
    assert.deepEqual([ts.numerator, ts.denominator], [n, d]);
  }
});

test('MIDI : une position très lointaine ne remplit pas la mémoire', () => {
  const far = [...vlq(0x0fffffff), 0x90, 60, 80, 96, 0x80, 60, 0];
  for (const division of [[0, 1], [0xe7, 1]]) {
    const song = parseMidi(midi([0, 0xff, 0x58, 4, 255, 6, 24, 8, ...far], division));
    assert.equal(song.notes.length, 1, 'la note est lue');
    assert.ok(song.measures.length <= 20000 && song.beats.length <= 200300, `${song.measures.length} mesures, ${song.beats.length} temps`);
  }
  assert.throws(() => parseMidi(new Uint8Array(40)), MidiParseError);
});
