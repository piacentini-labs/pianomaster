// 1.4 — Notation des touches appliquée à tous les claviers ; doigtés écrits des arrangements transmis au lecteur.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { keyboardNotation, noteName } from '../../src/Piano/Notes/notes.js';
import { fingeringsFor, catalogMidi, CATALOG } from '../../src/MIDI/Library/catalog.js';
import { BEGINNER_PIECES } from '../../src/MIDI/Library/beginner-pieces.js';
import { parseMidi } from '../../src/MIDI/Parser/midi-parser.js';
import { validateSettings } from '../../src/Core/Configuration/defaults.js';

test('notation des touches : réglage propre s\'il est choisi, sinon la notation générale (un seul réglage pour tous les claviers)', () => {
  assert.equal(keyboardNotation({ general: { noteNames: 'en' }, display: { keyNoteNames: 'same' } }), 'en');
  assert.equal(keyboardNotation({ general: { noteNames: 'en' }, display: { keyNoteNames: 'fr' } }), 'fr');
  assert.equal(keyboardNotation({ general: { noteNames: 'none' }, display: { keyNoteNames: 'both' } }), 'both');
  assert.equal(keyboardNotation(validateSettings({})), 'fr', 'réglages par défaut');
  assert.equal(noteName(60, { lang: 'both' }), 'C/Do4');
});

test('toutes les pages qui affichent un petit clavier appliquent la même règle (aucune ne lit la notation générale seule)', () => {
  for (const f of ['lessons', 'games', 'scales', 'devices', 'compose']) {
    const src = fs.readFileSync(new URL(`../../src/UI/MainWindow/pages/${f}.js`, import.meta.url), 'utf8');
    const ctor = src.slice(src.indexOf('new KeyboardView'), src.indexOf('new KeyboardView') + 400);
    assert.match(ctor, /lang: keyboardNotation\(/, `${f} : clavier sans la notation des touches`);
  }
});

test('doigtés écrits : toutes les notes des pièces pour débutants (sauf Yankee Doodle, sans position fixe) en ont un, relu au bon instant', () => {
  for (const p of BEGINNER_PIECES.filter((x) => x.id !== 'deb-yankee')) {
    const notes = p.build();
    assert.ok(notes.every((n) => n.finger >= 1 && n.finger <= 5), `${p.id} : doigté manquant`);
    const song = parseMidi(catalogMidi(p));
    const map = fingeringsFor(`catalogue:${p.id}`, song.ppq);
    const found = song.notes.filter((n) => map[`${n.tick}:${n.pitch}`]).length;
    assert.equal(found, song.notes.length, `${p.id} : doigtés relus`);
  }
  // démonstrations : comportement 1.3 conservé ; morceau importé : aucun doigté inventé
  assert.ok(Object.keys(fingeringsFor('demo:demo-lettre-a-elise')).length > 10);
  assert.deepEqual(fingeringsFor('fichier:C:/x.mid'), {});
  assert.deepEqual(fingeringsFor('catalogue:mut-mozart-k2'), {}, 'fichier sourcé : pas de doigtés');
});

test('pièces pour débutants : une position de cinq doigts par main, mesures complètes, fin sur la tonique', () => {
  const TONIC = { 'deb-touches-noires': 6, 'deb-promenade-sol': 7, 'deb-berceuse-la': 9 };
  for (const p of BEGINNER_PIECES) {
    const notes = p.build();
    const bar = (p.timeSignature[0] * 4) / p.timeSignature[1];
    const end = Math.max(...notes.map((n) => n.beat + n.beats / 0.95));
    assert.ok(Math.abs(end / bar - Math.round(end / bar)) < 1e-6, `${p.id} : mesures incomplètes (${end} temps)`);
    for (const hand of ['R', 'L']) {
      const ps = notes.filter((n) => n.hand === hand).map((n) => n.pitch);
      if (!ps.length || p.id === 'deb-yankee') continue;
      assert.ok(new Set(ps).size <= 5 && Math.max(...ps) - Math.min(...ps) <= 9, `${p.id} (${hand}) : plus d'une position`);
    }
    const last = notes.filter((n) => n.hand === 'R').sort((a, b) => b.beat - a.beat)[0];
    assert.equal(last.pitch % 12, TONIC[p.id] ?? 0, `${p.id} : ne finit pas sur la tonique`);
    assert.ok(p.goal && p.goal.length > 20, `${p.id} : objectif pédagogique`);
  }
  assert.equal(CATALOG.filter((p) => p.id.startsWith('deb-')).length, 9);
});
