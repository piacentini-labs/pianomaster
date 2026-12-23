// PianoMaster — Identité du logiciel (source unique)
// Nom, créateur, éditeur, présentation et crédits : toute mention du créateur et de l'éditeur dans l'interface provient de ce fichier
// (la version vient de package.json, transmise par le processus principal).
// Les licences des composants tiers restent celles de leurs auteurs : elles sont citées, jamais remplacées.

import { tx } from '../I18n/i18n.js';

export const PRODUCT = Object.freeze({
  name: 'PianoMaster',
  creator: tx('Jessy Piacentini'),
  publisher: tx('Piacentini Labs'),
  signature: tx('PianoMaster — Créé par Jessy Piacentini · Édité par Piacentini Labs'),
  tagline: tx('Apprentissage du piano assisté par MIDI'),
  license: 'GPL-3.0-only',
  repository: 'https://github.com/piacentini-labs/pianomaster',
  year: 2026,
  presentation: [
    tx('PianoMaster accompagne l\'apprentissage du piano, de la découverte du clavier jusqu\'aux morceaux à deux mains : notes qui tombent, clavier virtuel, mode « attendre la bonne note », cours progressif, gammes, exercices générés, statistiques de progression et conseils.'),
    tx('Il fonctionne entièrement hors ligne, avec un clavier MIDI USB, le clavier de l\'ordinateur ou la souris. Vos données (bibliothèque, progression, paramètres) restent sur cet ordinateur.'),
  ],
  creatorText: tx('PianoMaster a été créé et conçu par Jessy Piacentini, avec l\'ambition d\'offrir un professeur de piano patient, précis et disponible à tout moment.'),
  publisherText: tx('PianoMaster est un logiciel libre édité par Piacentini Labs. Son code source est public : chacun peut l\'étudier, le modifier et le redistribuer selon les termes de la licence GPL-3.0.'),
  thirdParty: [
    [tx('Electron'), tx('licence MIT — moteur de l\'application (Chromium et Node.js)')],
    [tx('Chromium'), tx('licences de ses auteurs — détail dans LICENSES.chromium.html, fourni avec l\'application')],
    [tx('Node.js / SQLite'), tx('licence MIT / domaine public — base de données intégrée')],
    [tx('Noto Music'), tx('SIL Open Font License 1.1 — symboles musicaux, © 2022 The Noto Project Authors')],
    [tx('The Mutopia Project'), tx('33 fichiers MIDI, domaine public ou CC BY-SA 2.5 / 3.0 / 4.0 — source, graveur et licence indiqués dans la fiche de chaque morceau')],
  ],
  content: tx('Catalogue : œuvres du domaine public en arrangements ou compositions propres à PianoMaster (27 morceaux), et fichiers MIDI du projet Mutopia (33 morceaux). Les fichiers MIDI que vous importez restent soumis aux droits de leurs auteurs.'),
});

/** Mention de copyright (année de création, éventuellement prolongée jusqu'à l'année en cours). */
export function copyright(now = new Date()) {
  const y = now.getFullYear();
  return tx`© ${PRODUCT.year}${y > PRODUCT.year ? `–${y}` : ''} ${PRODUCT.publisher}. Logiciel libre sous licence ${PRODUCT.license}, sans aucune garantie.`;
}
