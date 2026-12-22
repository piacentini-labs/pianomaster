// Import de partition MusicXML dans le Mode libre : notes, mains (portées), doigtés, liaisons, limites signalées
// (ornements, reprises), puis export MIDI relu identique.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMusicXml, importWarnings } from '../../src/MIDI/Parser/musicxml.js';
import { compositionFromMusicXml, compositionToMidi, compositionFromMidi } from '../../src/MIDI/Composition/composition.js';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <work><work-title>Essai</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>2</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves></attributes>
      <direction><sound tempo="96"/></direction>
      <note><grace/><pitch><step>D</step><octave>5</octave></pitch><voice>1</voice><type>eighth</type><staff>1</staff></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff>
        <notations><technical><fingering>1</fingering></technical></notations></note>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <note><pitch><step>G</step><octave>5</octave></pitch><duration>4</duration><tie type="start"/><voice>1</voice><type>half</type><staff>1</staff></note>
      <backup><duration>8</duration></backup>
      <note><pitch><step>C</step><octave>3</octave></pitch><duration>8</duration><voice>5</voice><type>whole</type><staff>2</staff></note>
    </measure>
    <measure number="2">
      <note><pitch><step>G</step><octave>5</octave></pitch><duration>2</duration><tie type="stop"/><voice>1</voice><type>quarter</type><staff>1</staff></note>
      <note><rest/><duration>6</duration><voice>1</voice><staff>1</staff></note>
      <backup><duration>8</duration></backup>
      <note><pitch><step>G</step><octave>2</octave></pitch><duration>8</duration><voice>5</voice><type>whole</type><staff>2</staff></note>
      <barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>
    </measure>
  </part>
</score-partwise>`;

test('partition → composition : notes, temps en noires, mains par portée, doigté, liaison fusionnée', () => {
  const song = parseMusicXml(XML);
  const c = compositionFromMusicXml(song, { title: 'Fichier' });
  assert.equal(c.title, 'Essai');
  assert.equal(c.bpm, 96);
  assert.deepEqual(c.timeSignature, [4, 4]);
  const brief = c.notes.map((n) => [n.pitch, n.beat, n.beats, n.hand]);
  assert.deepEqual(brief, [[48, 0, 4, 'L'], [72, 0, 1, 'R'], [76, 1, 1, 'R'], [79, 2, 3, 'R'], [43, 4, 4, 'L']]);
  assert.equal(c.notes.find((n) => n.pitch === 72).finger, 1, 'doigté de la partition conservé');
});

test('limites signalées : ornement non repris, reprise non déroulée', () => {
  const song = parseMusicXml(XML);
  assert.equal(song.importReport.graceNotesSkipped, 1);
  assert.equal(song.importReport.repeatBarlines, 1);
  const w = importWarnings(song.importReport).join(' ');
  assert.match(w, /ornement/);
  assert.match(w, /reprises/);
  assert.deepEqual(importWarnings({ parts: 1, voices: 1, graceNotesSkipped: 0, unpitchedSkipped: 0, repeatBarlines: 0, endings: 0 }), []);
});

test('export MIDI de la partition importée : relu identique (hauteurs, temps, durées, mains)', () => {
  const c = compositionFromMusicXml(parseMusicXml(XML));
  const back = compositionFromMidi(compositionToMidi(c));
  const key = (n) => `${n.pitch}@${n.beat}+${n.beats}${n.hand}`;
  assert.deepEqual(back.notes.map(key).sort(), c.notes.map(key).sort());
  assert.equal(back.bpm, 96);
});
