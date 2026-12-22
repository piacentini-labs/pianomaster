// PianoMaster — Catalogue : morceaux SOURCÉS (fichiers MIDI tiers à la licence vérifiée, distribués avec le logiciel)
// Fichiers dans `Resources/Catalogue/` (copie d'origine, jamais modifiée ; empreinte SHA-256 contrôlée avant usage).
// Provenance, licence et contrôles : docs/provenance-catalogue.md.
// Les valeurs ci-dessous (durée, tempo, mesure, tonalité, notes, étendue, compétences) sont MESURÉES sur le fichier ;
// le test `tests/Integration/catalogue-source.test.mjs` les recalcule et échoue au moindre écart. Le niveau est une
// décision documentée (profil de difficulté, Library/difficulty-profile.js) : c'est une estimation, révisable.

const PD = 'Domaine public — fichier MIDI du projet Mutopia publié sous « Public Domain » (CC0, aucun droit réservé) ; œuvre du domaine public.';
/** Licence CC BY-SA : attribution du graveur, fichier distribué sans modification et sous la même licence. */
const BYSA = (v, who) => `Creative Commons Attribution – Partage dans les mêmes conditions ${v} (CC BY-SA ${v}), https://creativecommons.org/licenses/by-sa/${v}/ — fichier MIDI du projet Mutopia, gravure de ${who} ; distribué sans modification, sous la même licence ; œuvre du domaine public.`;
const HANDS = 'Deux mains (deux portées du fichier : la plus aiguë jouée par la main droite)';
const LIMITS = 'Reprises non déroulées ; tempo du fichier (indication de la gravure), réglable dans le lecteur ; pas de doigtés.';

/** Morceau du projet Mutopia (identifiant, page, édition, graveur, licence vérifiés sur la page de la pièce). */
function mutopia({ id, title, composer, genre, style, level, file, sha256, mutopiaId, edition, maintainer, license, facts, skills, exclude = [], excludeReason = '', knownWarnings = [], limits = LIMITS, originalName = null }) {
  const num = mutopiaId.split('-').pop();
  return {
    id, title, composer, genre, style, level, skills, exclude, excludeReason, hands: 'both', handsInfo: HANDS, file, sha256, knownWarnings,
    source: { name: 'The Mutopia Project', id: mutopiaId, url: `https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=${num}`, edition, maintainer, retrieved: '2026-10-12', originalName },
    provenance: `The Mutopia Project, https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=${num} (${mutopiaId}) — gravure LilyPond de ${maintainer} d'après : ${edition} ; récupéré le 12/10/2026.`,
    license, status: 'intégré', checked: '2026-10-12', limits,
    ...facts,
  };
}

/** Burgmüller, 25 Études faciles et progressives, op. 100, n° 1 à 10 (Mutopia, domaine public). */
const burgmuller = (n, num, title, level, facts, skills, sha256) => mutopia({
  id: `mut-burgmuller-100-${String(n).padStart(2, '0')}`, title: `${title} (op. 100 n° ${n})`,
  composer: 'Johann Friedrich Franz Burgmüller (1806-1874)', genre: 'Études', style: 'Romantique', level,
  file: `Mutopia/BurgmullerJFF-O100/25EF-${String(n).padStart(2, '0')}.mid`, sha256, mutopiaId: `Mutopia-2013/01/12-${num}`,
  edition: 'Collection Litolff, XIXe siècle', maintainer: 'Bas Wassink', license: PD, facts, skills,
});

// `opts` (1.4) : niveau, identifiant Mutopia complet, version de licence ou limites propres à une pièce
const schumann = (n, num, title, facts, skills, sha256, file, opts = {}) => mutopia({
  id: `mut-schumann-68-${String(n).padStart(2, '0')}`, title: `${title} (Album pour la jeunesse, op. 68 n° ${n})`,
  composer: 'Robert Schumann (1810-1856)', genre: 'Pièces pour enfants', style: 'Romantique', level: opts.level ?? 2,
  file: `Mutopia/SchumannR-O68/${file}`, sha256, mutopiaId: opts.mutopiaId || `Mutopia-2007/02/11-${num}`, edition: 'Peters', maintainer: 'Philippe Hézaine',
  license: BYSA(opts.licenseVersion || '2.5', 'Philippe Hézaine'), facts, skills, ...(opts.limits ? { limits: opts.limits } : {}),
});

const czerny = (n, mutopiaId, level, facts, skills, sha256) => mutopia({
  id: `mut-czerny-840-${String(n).padStart(2, '0')}`, title: `Étude mélodique n° ${n} (50 Études mélodiques, op. 840)`,
  composer: 'Carl Czerny (1791-1857)', genre: 'Études', style: 'Romantique', level,
  file: `Mutopia/CzernyC-O840/op840-${n}.mid`, sha256, mutopiaId, edition: 'Schott, Mayence, [1855], cotage 13253 (via IMSLP)', maintainer: 'Manuela',
  license: PD, facts, skills,
});

/**
 * Petit livre d'Anna Magdalena Bach (1725), pièces de l'annexe du catalogue BWV : gravures Mutopia d'après la
 * Bach-Gesellschaft, domaine public. Ces pièces sont anonymes (Anh. 114 et 115 : Christian Petzold) ; elles ont
 * longtemps été attribuées à J.-S. Bach, d'où leur numéro BWV.
 */
const notebook = ({ id, title, bwv, composer = ANON, file, mutopiaId, maintainer, edition = 'Bach-Gesellschaft', level, facts, skills, sha256, limits }) => mutopia({
  id, title: `${title} (BWV Anh. ${bwv})`, composer, genre: 'Danses', style: 'Baroque', level,
  file: `Mutopia/BachJS-NotenbuchAMB/${file}`, sha256, mutopiaId, edition, maintainer, license: PD, facts, skills, ...(limits ? { limits } : {}),
});
const ANON = 'Anonyme — Petit livre d\'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach';
const PETZOLD = 'Christian Petzold (1677-1733) — Petit livre d\'Anna Magdalena Bach (1725), autrefois attribué à J.-S. Bach';
const BGA43 = 'Bach-Gesellschaft Ausgabe 1851-1899, volume 43 (1894)';

export const SOURCED = [
  burgmuller(1, 202, 'La Candeur', 2, { duration: 36, bpm: 152, timeSignature: [4, 4], key: 'Do majeur', notes: 241, range: [47, 84] },
    ['Tonalité de Do majeur', 'Mesure à 4/4', 'Croches', 'Deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], 'ad185dbf3cb7e3e187cbe6e38c5ead706cf375b9d441f7191429027436b2a8e4'),
  burgmuller(2, 203, 'L\'Arabesque', 3, { duration: 26, bpm: 152, timeSignature: [2, 4], key: 'La mineur', notes: 283, range: [45, 93] },
    ['Tonalité de La mineur', 'Mesure à 2/4', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Coordination des deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], '9b689a9b3f178e7bb2b5899d0559e223e9d8de7081d83fc087760ac2b4d378e1'),
  burgmuller(3, 218, 'La Pastorale', 3, { duration: 51, bpm: 100, timeSignature: [6, 8], key: 'Sol majeur', notes: 355, range: [43, 91] },
    ['Tonalité de Sol majeur', 'Mesure à 6/8', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], '192500ee12358537bf92811064ee4ad0b680c78302d5762175a3c32fe573a577'),
  burgmuller(4, 219, 'La Petite Réunion', 2, { duration: 47, bpm: 152, timeSignature: [4, 4], key: 'Do majeur', notes: 395, range: [48, 88] },
    ['Tonalité de Do majeur', 'Mesure à 4/4', 'Croches', 'Agilité des doigts', 'Deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], 'c88010cace8858c30ca95e3075cf5e4afdde19b5ad7c37cceb96159f6c55326c'),
  burgmuller(5, 214, 'Innocence', 3, { duration: 27, bpm: 112, timeSignature: [3, 4], key: 'Fa majeur', notes: 215, range: [41, 96] },
    ['Tonalité de Fa majeur', 'Mesure à 3/4', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], '39768b50abb623d24986b0e3993518ca92a6f1340d6154fc092f218cb6b97fee'),
  burgmuller(6, 215, 'Progrès', 2, { duration: 29, bpm: 132, timeSignature: [4, 4], key: 'Do majeur', notes: 213, range: [48, 88] },
    ['Tonalité de Do majeur', 'Mesure à 4/4', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Coordination des deux mains', 'Lecture hors portée (lignes supplémentaires)'], 'd28e280d333d8a97262a4ffeba00fab251d382cd9a17e45a517d6613cb03f722'),
  burgmuller(7, 216, 'Le Courant limpide', 2, { duration: 22, bpm: 176, timeSignature: [4, 4], key: 'Sol majeur', notes: 219, range: [43, 91] },
    ['Tonalité de Sol majeur', 'Mesure à 4/4', 'Triolets', 'Deux mains', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'], '9547c21afbaa004cd95174752098bf6997a541d97759d2ef34f499432c5ecab5'),
  burgmuller(8, 217, 'La Gracieuse', 3, { duration: 29, bpm: 100, timeSignature: [3, 4], key: 'Fa majeur', notes: 318, range: [41, 101] },
    ['Tonalité de Fa majeur', 'Mesure à 3/4', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Coordination des deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], 'f103bc6cb67cdbbad517170d6a7c51428e9a8481c74eec10258ea34a58b832fd'),
  burgmuller(9, 220, 'La Chasse', 2, { duration: 51, bpm: 200, timeSignature: [6, 8], key: 'Do majeur', notes: 525, range: [43, 84] },
    ['Tonalité de Do majeur', 'Mesure à 6/8', 'Croches', 'Deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], 'eb2d52c7df1681e23b8dc258d6933060984c7013d32c1a140c121fda48801848'),
  burgmuller(10, 221, 'Tendre fleur', 2, { duration: 37, bpm: 152, timeSignature: [4, 4], key: 'Ré majeur', notes: 269, range: [52, 90] },
    ['Tonalité de Ré majeur', 'Mesure à 4/4', 'Croches', 'Deux mains', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'], '58dd9eec57bfcb7fb8a924530e8f6c1e1599a02fc10cc4f79ae6d1ef6e2a0c85'),

  // Lot n° 2 (12/10/2026) : répertoire pour enfants (Schumann), études (Czerny), baroque, XXe siècle
  schumann(1, 647, 'Mélodie', { duration: 96, bpm: 60, timeSignature: [4, 4], key: 'Do majeur', notes: 303, range: [55, 81] },
    ['Tonalité de Do majeur', 'Mesure à 4/4', 'Croches', 'Deux mains', 'Lecture hors portée (lignes supplémentaires)'], 'f05a2e1f1fa397f4617d13d6b7bf679550ad9ae8032ed8c6b0f8446d519f5419', 'schumann-op68-01-melodie.mid'),
  schumann(2, 650, 'Marche militaire', { duration: 47, bpm: 120, timeSignature: [2, 4], key: 'Sol majeur', notes: 312, range: [48, 79] },
    ['Tonalité de Sol majeur', 'Mesure à 2/4', 'Doubles croches ou valeurs plus brèves', 'Deux mains', 'Accords et plusieurs voix'], '7af6c1c20db09d34963adf9e18d99266e51b6b26c361f0ba8d0d09d001a46bb7', 'schumann-op68-02-marche-militaire.mid'),
  schumann(5, 653, 'Petite pièce', { duration: 86, bpm: 68, timeSignature: [4, 4], key: 'Do majeur', notes: 279, range: [53, 81] },
    ['Tonalité de Do majeur', 'Mesure à 4/4', 'Croches', 'Deux mains', 'Lecture hors portée (lignes supplémentaires)'], '85e286ab96e4929d6d2c1fd340f57ce9452f21cedfed84504e9ad01d05577193', 'schumann-op68-05-petite-piece.mid'),
  schumann(8, 655, 'Le Cavalier sauvage', { duration: 38, bpm: 152, timeSignature: [6, 8], key: 'La mineur', notes: 417, range: [48, 77] },
    ['Tonalité de La mineur', 'Mesure à 6/8', 'Croches', 'Agilité des doigts', 'Deux mains', 'Accords et plusieurs voix'], '197f870dea372a09c7905b9b02c6ed3b4c6b10b18a3b79c421ca01947dc45991', 'schumann-op68-08-cavalier-sauvage.mid'),
  czerny(1, 'Mutopia-2016/11/15-2146', 3, { duration: 55, bpm: 140, timeSignature: [4, 4], key: 'Do mineur', notes: 450, range: [43, 100] },
    ['Tonalité de Do mineur', 'Mesure à 4/4', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'], '6ee0bf432211a3e3372ea67266a255d99b0cf9db5ad35ba6dd2787e06b087f14'),
  czerny(2, 'Mutopia-2016/11/15-2147', 4, { duration: 49, bpm: 118, timeSignature: [6, 8], key: 'Fa majeur', notes: 498, range: [41, 98] },
    ['Tonalité de Fa majeur', 'Mesure à 6/8', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Coordination des deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'], '7d8ba07e3836e2a5fac7f7ce3eabc94238b63ed0435b3927f14807677ef64f5a'),
  czerny(3, 'Mutopia-2016/11/16-2148', 4, { duration: 55, bpm: 78, timeSignature: [3, 8], key: 'Do mineur', notes: 410, range: [43, 91] },
    ['Tonalité de Do mineur', 'Mesure à 3/8', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Coordination des deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'], '8bbe2f4e99c5cffc46904c927e326e1ec084f580fe142fb5397131a896fb7399'),
  mutopia({
    id: 'mut-bach-anh-117a', title: 'Polonaise en fa majeur (BWV Anh. 117a)',
    composer: 'Attribuée à Johann Sebastian Bach (1685-1750) — catalogue BWV, annexe (attribution incertaine)', genre: 'Danses', style: 'Baroque', level: 3,
    file: 'Mutopia/BachJS-BWVAnh117a/BWV-117a.mid', sha256: '46ea4fbc4812fb97ca05294a80704fa242e2cdd707804ea545d94a6b4e457b36', mutopiaId: 'Mutopia-2007/07/26-1013',
    edition: 'Bach-Gesellschaft Ausgabe, volume 43 (1894)', maintainer: 'Steven McDougall', license: PD,
    facts: { duration: 48, bpm: 60, timeSignature: [3, 4], key: 'Fa majeur', notes: 235, range: [36, 82] },
    skills: ['Tonalité de Fa majeur', 'Mesure à 3/4', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Coordination des deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'],
  }),
  mutopia({
    id: 'mut-satie-gnossienne-1', title: 'Gnossienne n° 1',
    composer: 'Erik Satie (1866-1925)', genre: 'Pièces de caractère', style: 'Moderne', level: 2,
    file: 'Mutopia/SatieE-Gnossiennes/satie-gnossienne-1.mid', originalName: 'no_1.mid', sha256: 'f49fc6c6653295e09350d64479d09b4c31091aa5dade81f2494383ab7e71708a', mutopiaId: 'Mutopia-2015/07/23-2035',
    edition: 'Éditions Salabert, Paris, 1913', maintainer: 'Knute Snortum', license: BYSA('4.0', 'Knute Snortum'),
    facts: { duration: 197, bpm: 100, timeSignature: [4, 4], key: 'Fa mineur', notes: 832, range: [34, 83] },
    skills: ['Tonalité de Fa mineur', 'Doubles croches ou valeurs plus brèves', 'Deux mains', 'Accords et plusieurs voix', 'Touches noires fréquentes'],
    exclude: ['Mesure à 4/4'], excludeReason: 'La partition originale n\'a ni chiffrage ni barres de mesure : le 4/4 du fichier est technique.',
    knownWarnings: ['20 relâchement(s) sans note correspondante (ignorés à la lecture).'],
    limits: 'Partition sans barres de mesure (le fichier emploie un 4/4 technique) ; 20 relâchements de note orphelins, sans effet sur la lecture ; tempo du fichier, réglable ; pas de doigtés. Niveau technique estimé « Facile », interprétation plus exigeante.',
  }),

  // Lot n° 3 (1.4, 12/10/2026) : premières pièces originales du répertoire (Petit livre d'Anna Magdalena Bach,
  // Mozart à six ans, pièces faciles de l'Album pour la jeunesse) — catégorie « débutant / facile » demandée
  notebook({ id: 'mut-notebook-anh-113', title: 'Menuet en fa majeur', bwv: 113, file: 'anna-magdalena-03.mid', mutopiaId: 'Mutopia-2013/01/06-74', maintainer: 'Allen Garvin', level: 2,
    facts: { duration: 48, bpm: 120, timeSignature: [3, 4], key: 'Fa majeur', notes: 259, range: [40, 84] },
    skills: ['Tonalité de Fa majeur', 'Mesure à 3/4', 'Doubles croches ou valeurs plus brèves', 'Deux mains', 'Touches noires fréquentes'], sha256: 'aef4b7f879bec1feb9970df6ac8b8f69314a3ba0ad69512be8d0834acd54c499' }),
  notebook({ id: 'mut-notebook-anh-114', title: 'Menuet en sol majeur, version originale', bwv: 114, composer: PETZOLD, file: 'anna-magdalena-04.mid', mutopiaId: 'Mutopia-2017/01/19-75', maintainer: 'Allen Garvin', level: 2,
    facts: { duration: 41, bpm: 140, timeSignature: [3, 4], key: 'Sol majeur', notes: 204, range: [43, 83] },
    skills: ['Tonalité de Sol majeur', 'Mesure à 3/4', 'Croches', 'Deux mains', 'Accords et plusieurs voix'], sha256: 'fd87a6673e18104047842a1c858d2c9d8eb9ad845d7a8fa46e3664b17642cb75' }),
  notebook({ id: 'mut-notebook-anh-115', title: 'Menuet en sol mineur', bwv: 115, composer: PETZOLD, file: 'anna-magdalena-05.mid', mutopiaId: 'Mutopia-2015/08/21-76', maintainer: 'Allen Garvin', level: 2,
    facts: { duration: 41, bpm: 140, timeSignature: [3, 4], key: 'Sol mineur', notes: 199, range: [43, 82] },
    skills: ['Tonalité de Sol mineur', 'Mesure à 3/4', 'Croches', 'Deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'], sha256: '6584a133df31cc3635af7c616b14e8c67f8d99df96a91371c54daf3745d4f444' }),
  notebook({ id: 'mut-notebook-anh-116', title: 'Menuet en sol majeur', bwv: 116, file: 'anna-magdalena-07.mid', mutopiaId: 'Mutopia-2013/01/06-77', maintainer: 'Allen Garvin', level: 2,
    facts: { duration: 58, bpm: 125, timeSignature: [3, 4], key: 'Sol majeur', notes: 310, range: [38, 81] },
    skills: ['Tonalité de Sol majeur', 'Mesure à 3/4', 'Croches', 'Deux mains'], sha256: 'd304586f42030116f2996a140022dc4b93eee63f12226a337c6f29117441dc7c' }),
  notebook({ id: 'mut-notebook-anh-118', title: 'Menuet en si bémol majeur', bwv: 118, file: 'BWV-118.mid', mutopiaId: 'Mutopia-2007/07/30-1014', maintainer: 'Steven McDougall', edition: BGA43, level: 2,
    facts: { duration: 78, bpm: 60, timeSignature: [3, 4], key: 'Si♭ majeur', notes: 225, range: [39, 79] },
    skills: ['Tonalité de Si♭ majeur', 'Mesure à 3/4', 'Doubles croches ou valeurs plus brèves', 'Coordination des deux mains', 'Touches noires fréquentes'], sha256: '6b4c28b80a5a4ce6119468a75a020ad94ea4de227f62d175bd626b4e32307f07' }),
  notebook({ id: 'mut-notebook-anh-120', title: 'Menuet en la mineur', bwv: 120, file: 'BWV-120.mid', mutopiaId: 'Mutopia-2009/01/06-1612', maintainer: 'Steven McDougall', edition: BGA43, level: 2,
    facts: { duration: 64, bpm: 80, timeSignature: [3, 4], key: 'La mineur', notes: 165, range: [36, 81] },
    skills: ['Tonalité de La mineur', 'Mesure à 3/4', 'Doubles croches ou valeurs plus brèves', 'Deux mains', 'Lecture hors portée (lignes supplémentaires)'], sha256: '0946fa8ab89a3340e53edacb213bbc3e21e45522057b062614ccdfc8e99ffc66',
    limits: `${LIMITS} Le fichier n'écrit pas d'armure (La mineur n'en a pas : sans conséquence pour la lecture).` }),
  notebook({ id: 'mut-notebook-anh-121', title: 'Menuet en do mineur', bwv: 121, file: 'BWV-121.mid', mutopiaId: 'Mutopia-2011/06/15-1613', maintainer: 'Steven McDougall', edition: BGA43, level: 2,
    facts: { duration: 40, bpm: 108, timeSignature: [3, 4], key: 'Do mineur', notes: 149, range: [41, 80] },
    skills: ['Tonalité de Do mineur', 'Mesure à 3/4', 'Triolets', 'Deux mains', 'Touches noires fréquentes'], sha256: '197d23ad4db1d3d6bb1963d3898e1cb0a4419d8078fbd34f9e9a1210357f1485' }),
  notebook({ id: 'mut-notebook-anh-126', title: 'Musette en ré majeur', bwv: 126, file: 'anna-magdalena-22.mid', mutopiaId: 'Mutopia-2013/01/06-79', maintainer: 'Allen Garvin', level: 3,
    facts: { duration: 20, bpm: 120, timeSignature: [2, 4], key: 'Ré majeur', notes: 171, range: [38, 81] },
    skills: ['Tonalité de Ré majeur', 'Mesure à 2/4', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Coordination des deux mains', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'], sha256: '3b03c3939b767a0d46b77eba058d6decc0f191bfb1aa81a1a3bafc9c49098275' }),
  mutopia({
    id: 'mut-mozart-k2', title: 'Menuet en fa majeur (K. 2)', composer: 'Wolfgang Amadeus Mozart (1756-1791), pièce d\'enfance (1762)', genre: 'Danses', style: 'Classique', level: 1,
    file: 'Mutopia/MozartWA-KV2/menuet_k2.mid', sha256: '7446008d77c7237d814b64f698e8fadbb3ee1e7bf914a8dd643ee9f99523d120', mutopiaId: 'Mutopia-2016/11/30-1770',
    edition: 'Breitkopf & Härtel, Leipzig, 1877-1910 (cotage W.A.M. 2.4)', maintainer: 'Nicolas Morant', license: PD,
    facts: { duration: 72, bpm: 60, timeSignature: [3, 4], key: 'Fa majeur', notes: 130, range: [41, 81] },
    skills: ['Tonalité de Fa majeur', 'Mesure à 3/4', 'Croches', 'Deux mains', 'Touches noires fréquentes'],
  }),
  schumann(3, 651, 'Chanson fredonnée', { duration: 95, bpm: 60, timeSignature: [4, 4], key: 'Do majeur', notes: 277, range: [50, 81] },
    ['Tonalité de Do majeur', 'Mesure à 4/4', 'Croches', 'Coordination des deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], '9d8872ff88f556e4426b1c304947e8eb396807d06d593bc3e9a5e29c364c1462', 'schumann-op68-03-chanson-fredonnee.mid',
    { mutopiaId: 'Mutopia-2011/09/18-651', licenseVersion: '3.0' }),
  schumann(4, 782, 'Un choral', { duration: 94, bpm: 92, timeSignature: [4, 4], key: 'Sol majeur', notes: 230, range: [43, 76] },
    ['Tonalité de Sol majeur', 'Mesure à 4/4', 'Deux mains', 'Accords et plusieurs voix'], 'bd9d599df0929ae20a211fb40e528a1e17125c656ad979cebad2ad37499f2c86', 'schumann-op68-04-choral.mid',
    { limits: `${LIMITS} Rythme simple mais quatre voix à tenir : le niveau « Facile » (et non « Débutant ») tient compte de la polyphonie.` }),
  schumann(6, 687, 'Pauvre orpheline', { duration: 99, bpm: 40, timeSignature: [2, 4], key: 'La mineur', notes: 373, range: [52, 79] },
    ['Tonalité de La mineur', 'Mesure à 2/4', 'Doubles croches ou valeurs plus brèves', 'Agilité des doigts', 'Coordination des deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)'], 'e69b6b3a8bd76079bd3550e233b31c1bf49018e34352dfe9245e2903b9a3a509', 'schumann-op68-06-pauvre-orpheline.mid',
    { level: 3, limits: `${LIMITS} Pièce lente notée en petites valeurs : le profil, indépendant du tempo, surestime probablement la technique (estimé « Intermédiaire » ; souvent enseignée plus tôt). À juger à l'usage.` }),
  schumann(10, 659, 'Le Gai Laboureur', { duration: 48, bpm: 100, timeSignature: [4, 4], key: 'Fa majeur', notes: 352, range: [46, 77] },
    ['Tonalité de Fa majeur', 'Mesure à 4/4', 'Croches', 'Agilité des doigts', 'Coordination des deux mains', 'Accords et plusieurs voix'], '2cdada01ea988df090bfd0ab4bc377b28d97c7dee390a862822e541a47d921de', 'schumann-op68-10-gai-laboureur.mid'),
  schumann(16, 676, 'Premier chagrin', { duration: 79, bpm: 74, timeSignature: [2, 4], key: 'Mi mineur', notes: 314, range: [40, 79] },
    ['Tonalité de Mi mineur', 'Mesure à 2/4', 'Croches', 'Agilité des doigts', 'Deux mains', 'Accords et plusieurs voix', 'Lecture hors portée (lignes supplémentaires)', 'Touches noires fréquentes'], '55156715e3a34eeebb8cc6e8066b6c77c703ecd6f2a76de2d98928efdc619a9c', 'schumann-op68-16-premier-chagrin.mid'),
];

/**
 * Règle de niveau (estimation, documentée au registre) : synthèse du profil (moyenne lecture / rythme / technique /
 * coordination) ≤ 1,0 → 0 « Découverte » et ≤ 1,8 → 1 « Débutant », À CONDITION de ne jamais dépasser 2 (resp. 3)
 * notes simultanées — la synthèse ignore la polyphonie : un choral à quatre voix n'est pas une pièce de débutant ;
 * ≤ 3,0 → 2 « Facile » ; ≤ 3,7 → 3 « Intermédiaire » ; au-delà → 4 « Avancé ». `poly` : notes simultanées (profil).
 * 1.4 : paliers 0 et 1 ajoutés (biais démontré : le Menuet K. 2 de Mozart, synthèse 1,7, était classé comme
 * La Candeur, 2,2) ; les 19 pièces de la 1.3.3 gardent leur niveau (synthèses ≥ 2,2).
 */
export const SOURCED_LEVEL_RULE = (summary, poly = Infinity) => (summary <= 1.0 && poly <= 2 ? 0 : summary <= 1.8 && poly <= 3 ? 1 : summary <= 3.0 ? 2 : summary <= 3.7 ? 3 : 4);
