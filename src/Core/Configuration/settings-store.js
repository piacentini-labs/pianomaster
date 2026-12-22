// PianoMaster — Configuration › Stockage
// Fichier lisible « settings.json » : un jeu de paramètres par profil. Écriture atomique ; un fichier corrompu
// est mis de côté (settings.corrompu-<date>.json) et le logiciel redémarre avec les valeurs par défaut.

import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SETTINGS, SETTINGS_VERSION, validateSettings, applyPatch } from './defaults.js';

export class SettingsStore {
  constructor(file, logger) {
    this.file = file;
    this.logger = logger;
    this.data = { version: SETTINGS_VERSION, activeProfileId: 1, profiles: {} };
    this.load();
  }

  load() {
    if (!fs.existsSync(this.file)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      this.data.activeProfileId = Number.isInteger(raw.activeProfileId) ? raw.activeProfileId : 1;
      for (const [id, s] of Object.entries(raw.profiles || {})) this.data.profiles[id] = validateSettings(s);
    } catch (error) {
      const aside = this.file.replace(/\.json$/, `.corrompu-${Date.now()}.json`);
      try { fs.renameSync(this.file, aside); } catch { /* ignoré */ }
      this.logger?.error('Configuration illisible : valeurs par défaut restaurées', error);
      this.recovered = aside;
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmp, this.file);
  }

  get activeProfileId() {
    return this.data.activeProfileId;
  }

  set activeProfileId(id) {
    this.data.activeProfileId = id;
    this.save();
  }

  get(profileId = this.data.activeProfileId) {
    return this.data.profiles[profileId] || validateSettings({});
  }

  patch(patch, profileId = this.data.activeProfileId) {
    this.data.profiles[profileId] = applyPatch(this.get(profileId), patch);
    this.save();
    return this.data.profiles[profileId];
  }

  reset(category = null, profileId = this.data.activeProfileId) {
    if (!category) this.data.profiles[profileId] = validateSettings({});
    else if (DEFAULT_SETTINGS[category]) this.data.profiles[profileId] = { ...this.get(profileId), [category]: structuredClone(DEFAULT_SETTINGS[category]) };
    this.save();
    return this.get(profileId);
  }

  replace(settings, profileId = this.data.activeProfileId) {
    this.data.profiles[profileId] = validateSettings(settings);
    this.save();
    return this.data.profiles[profileId];
  }

  copyProfile(fromId, toId) {
    this.data.profiles[toId] = structuredClone(this.get(fromId));
    this.save();
  }

  removeProfile(id) {
    delete this.data.profiles[id];
    this.save();
  }
}
