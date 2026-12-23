// PianoMaster — Tout début du démarrage : identité, dossier de données, langue. PREMIER module lu par main.js : la langue
// doit être connue avant le chargement des textes (Core/I18n/i18n.js). Ne rien importer ici qui affiche un texte.

import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveDataDir } from './data-dir.js';
import { REFERENCE, resolveLanguage, availableLanguages, selectableLanguages } from '../I18n/langues.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const appRoot = path.resolve(here, '..', '..');
export const pkg = JSON.parse(fs.readFileSync(path.join(appRoot, 'package.json'), 'utf8'));

app.setName('PianoMaster');
if (process.platform === 'win32') app.setAppUserModelId('PiacentiniLabs.PianoMaster');

// Données : %APPDATA%\PianoMaster (ou PIANOMASTER_HOME pour les essais isolés). 2.1 — une version CANDIDATE utilise
// toujours son propre dossier et refuse de démarrer sur le dossier personnel (data-dir.js, testé).
// PIANOMASTER_TEST_APPDATA : réservé aux essais automatisés du refus (simule un autre dossier %APPDATA%, pour vérifier
// le refus sans jamais désigner le vrai dossier personnel)
// 2.1.0-beta.3 — version PORTABLE : le fichier PianoMaster-portable.txt placé à côté de l'exécutable (paquet portable
// seulement) range les données dans le dossier « Donnees » voisin ; sans ce fichier, rien ne change.
export const portableDir = app.isPackaged && fs.existsSync(path.join(path.dirname(process.execPath), 'PianoMaster-portable.txt')) ? path.join(path.dirname(process.execPath), 'Donnees') : null;
export const { dataDir, personalDir, candidate, personal: usesPersonalData, refused } = resolveDataDir({ env: process.env, appData: process.env.PIANOMASTER_TEST_APPDATA || app.getPath('appData'), pkg, portableDir });

// langue : essais (PIANOMASTER_LANG), sinon réglage du profil actif ; fichier absent ou illisible → langue du système
/** Langue voulue par un réglage, dans cette version. */
export const languageFor = (setting) => resolveLanguage(setting, app.getPreferredSystemLanguages?.()[0] || app.getLocale(), availableLanguages(), selectableLanguages(pkg.version));
let setting = 'auto';
try {
  const saved = JSON.parse(fs.readFileSync(path.join(dataDir, 'settings.json'), 'utf8').replace(/^\uFEFF/, ''));
  setting = saved.profiles?.[saved.activeProfileId ?? 1]?.general?.language || 'auto';
} catch { /* premier démarrage, ou fichier illisible (traité par settings-store.js) */ }
globalThis.PIANOMASTER_LANGUE = (!app.isPackaged && process.env.PIANOMASTER_LANG) || (refused ? REFERENCE : languageFor(setting));
