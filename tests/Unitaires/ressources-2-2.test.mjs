// PianoMaster 2.2 — Ressources associées aux morceaux : un programme n'est jamais lancé (resources:open).
import test from 'node:test';
import assert from 'node:assert/strict';
import { isExecutableFile } from '../../src/Core/Application/guards.js';

test('programmes, scripts et raccourcis reconnus (casse et points finaux compris)', () => {
  for (const f of ['C:\\Windows\\System32\\cmd.exe', 'Setup.EXE', 'install.msi', 'lancer.bat', 'outil.cmd', 'raccourci.lnk',
    'script.ps1', 'macro.vbs', 'page.hta', 'piege.exe. ', '/home/u/run.sh', 'Programme.jar', 'C:/Users/A/x.scr']) {
    assert.equal(isExecutableFile(f), true, f);
  }
});

// Associations relevées sur un poste Windows 11 réel (registre, 30/10/2026) : chacune lance un programme à l'ouverture.
test('types lancés par une association Windows : interpréteurs, aide compilée, ClickOnce, compléments, provisionnement', () => {
  for (const f of ['exercice.py', 'outil.pyw', 'paquet.pyz', 'aide.chm', 'deploiement.application', 'complement.xll', 'depannage.diagcab',
    'console.psc1', 'appli.xbap', 'config.ppkg', 'commande.scf', 'site.website', 'reglage.settingcontent-ms', 'composant.wsc',
    'scriptlet.sct', 'script.ws', 'theme.theme', 'pack.themepack', 'pack.deskthemepack', 'imprimantes.printerexport', 'assistant.wcx',
    'bureau-distant.rdp', 'paquet.msix', 'paquet.appx', 'paquet.appxbundle', 'paquet.msixbundle', 'paquet.appinstaller', 'transfo.mst',
    'web.jnlp', 'script.pl', 'script.rb', 'gadget.gadget']) {
    assert.equal(isExecutableFile(f), true, f);
  }
});

test('documents musicaux et fichiers ordinaires : ouverts normalement', () => {
  for (const f of ['Partition.pdf', 'Gnossienne.musicxml', 'version.mid', 'reference.mp3', 'cours.mp4', 'notes.txt',
    'archive.tar.gz', 'sans-extension', '.exe', 'C:\\dossier.exe\\partition.pdf', '', null, undefined]) {
    assert.equal(isExecutableFile(f), false, String(f));
  }
});
