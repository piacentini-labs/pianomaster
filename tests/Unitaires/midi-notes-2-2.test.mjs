// PianoMaster 2.2 — Notes tenues : un clavier qui envoie « toutes notes relâchées » (CC 123) ou « son coupé » (CC 120)
// ne doit laisser aucune note enfoncée. Testé avec des messages simulés (pas de matériel requis).
import test from 'node:test';
import assert from 'node:assert/strict';
import { MidiDevices } from '../../src/MIDI/Devices/devices.js';

const setup = () => {
  const devices = new MidiDevices({ requestMIDIAccess: null, now: () => 1000 });
  const offs = [];
  const ons = [];
  devices.on('noteoff', (e) => offs.push(e.pitch));
  devices.on('noteon', (e) => ons.push(e.pitch));
  return { devices, offs, ons };
};

test('CC 123 (toutes notes relâchées) libère les notes tenues du clavier', () => {
  const { devices, offs } = setup();
  devices.simulate([0x90, 60, 80]);
  devices.simulate([0x90, 64, 80]);
  devices.simulate([0xb0, 123, 0]);
  assert.deepEqual(offs.sort(), [60, 64]);
  assert.equal(devices.holders(60), 0);
  assert.equal(devices.holders(64), 0);
});

test('CC 120 (son coupé) libère aussi les notes tenues', () => {
  const { devices, offs } = setup();
  devices.simulate([0x90, 67, 80]);
  devices.simulate([0xb0, 120, 0]);
  assert.deepEqual(offs, [67]);
});

test('après libération, un note-off tardif n\'émet pas de second événement', () => {
  const { devices, offs } = setup();
  devices.simulate([0x90, 60, 80]);
  devices.simulate([0xb0, 123, 0]);
  devices.simulate([0x80, 60, 0]);
  assert.deepEqual(offs, [60], 'une seule libération');
});

test('les autres contrôleurs et la pédale ne libèrent pas les notes', () => {
  const { devices, offs } = setup();
  devices.simulate([0x90, 60, 80]);
  devices.simulate([0xb0, 7, 100]);
  devices.simulate([0xb0, 64, 127]);
  assert.deepEqual(offs, []);
  assert.equal(devices.holders(60), 1);
  devices.simulate([0x80, 60, 0]);
  assert.deepEqual(offs, [60]);
});

test('CC 123 ne réinitialise pas la pédale de sustain (état distinct du relâchement des notes)', () => {
  const { devices } = setup();
  devices.simulate([0xb0, 64, 127]);
  assert.equal(devices.sustain.get('simulation'), true);
  devices.simulate([0xb0, 123, 0]);
  assert.equal(devices.sustain.get('simulation'), true);
});
