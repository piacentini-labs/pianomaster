// PianoMaster — Carte des compétences du programme (fonctions pures, testées)
//
// Le programme (114+ leçons, registry.js) est relu sous l'angle des CAPACITÉS réellement exercées par chaque étape :
//   comprendre (question sans support), lire (reconnaître sur la partition), jouer (trouver ou lire puis jouer au
//   clavier), entendre (reconnaître à l'écoute), reproduire d'oreille (rejouer ce qui vient d'être entendu).
// Une compétence = un domaine + UNE capacité + les étapes (leçon × capacité) qui en apportent la preuve. Ainsi,
// reconnaître une note sur la portée (« lire ») ne prouve pas qu'on sait la trouver au clavier (« jouer »), et
// reconnaître un rythme à l'écoute ne prouve pas qu'on sait le lire ou le reproduire : ce sont des compétences
// distinctes, évaluées séparément.
//
// Les états sont calculés UNIQUEMENT à partir des résultats d'étapes enregistrés (activity_results) : lire une
// explication ou valider une leçon ne suffit pas, et aucune donnée n'est inventée. Les règles sont dans
// COMPETENCY_RULES et documentées dans docs/competences-et-recommandations.md.
// Depuis la 1.5, les manches des jeux, les exercices du lecteur, les défis et les épreuves d'examen comptent aussi :
// chacun de ces résultats porte sa compétence (`detail.competency`, voir evidence.js).
// Limite : la preuve d'une leçon est rattachée à la leçon et à la capacité de l'étape, pas à chaque notion d'une question.

import { tx, PERCENT } from '../../Core/I18n/i18n.js';
import { allCourseLessons, findLesson } from '../Course/registry.js';
import { lessonSteps } from '../Course/course.js';

/** Capacités exercées par une étape. `decode` (lire puis jouer) appartient à la famille « jouer ». */
export const CAPACITIES = {
  know: { label: tx('Comprendre'), text: tx('Répondre à des questions sur la notion, sans jouer.') },
  read: { label: tx('Lire'), text: tx('Reconnaître sur la partition : notes, figures, signes.') },
  play: { label: tx('Jouer'), text: tx('Trouver et jouer au clavier, y compris en lisant une partition.') },
  hear: { label: tx('Entendre'), text: tx('Reconnaître à l\'écoute, sans partition.') },
  imitate: { label: tx('Reproduire d\'oreille'), text: tx('Rejouer ou retaper ce qui vient d\'être entendu, sans partition.') },
};
const FAMILY = { know: 'know', read: 'read', play: 'play', decode: 'play', hear: 'hear', imitate: 'imitate' };

/**
 * Capacité exercée par une étape de leçon. Question : à l'écoute → entendre ; avec portée → lire ; sinon comprendre.
 * Rythme : sans partition (`byEar`) → reproduire d'oreille, sinon lire puis taper. Note / suite / accord : après
 * une écoute → reproduire d'oreille ; d'après une portée → lire puis jouer ; sinon jouer.
 */
export function stepCapacity(st) {
  if (!st) return null;
  if (st.type === 'choice') return st.listen || st.listenRhythm ? 'hear' : st.staff ? 'read' : 'know';
  if (st.type === 'rhythm') return st.byEar ? 'imitate' : 'decode';
  if (st.listen) return 'imitate';
  if (st.staff) return 'decode';
  return 'play';
}

export const DOMAINS = [
  { id: 'clavier', title: tx('Clavier et repères'), icon: 'piano' },
  { id: 'notes', title: tx('Noms des notes'), icon: 'eye' },
  { id: 'solfege', title: tx('Solfège et partition'), icon: 'note' },
  { id: 'rythme', title: tx('Rythme'), icon: 'metronome' },
  { id: 'oreille', title: tx('Oreille musicale'), icon: 'volume' },
  { id: 'technique', title: tx('Technique et doigtés'), icon: 'hand' },
  { id: 'gammes', title: tx('Gammes et arpèges'), icon: 'scale' },
  { id: 'accords', title: tx('Accords'), icon: 'chord' },
  { id: 'coordination', title: tx('Coordination et indépendance des mains'), icon: 'layers' },
  { id: 'lecture', title: tx('Lecture à vue'), icon: 'book' },
  { id: 'interpretation', title: tx('Interprétation : nuances, articulation, tempo'), icon: 'sparkles' },
  { id: 'autonomie', title: tx('Pratique autonome et création'), icon: 'edit' },
];

// C(id, domaine, capacité, titre, preuves « leçon:capacité », prérequis, remarque facultative)
const C = (id, domain, capacity, title, evidence, requires = [], note = '') => ({ id, domain, capacity, title, evidence: evidence.split(/\s+/).filter(Boolean).map((x) => x.split(':')), requires, note });
const NOT_MEASURED = tx('Le jeu correspondant n\'est pas mesuré automatiquement : écoutez-vous ou enregistrez-vous (Lecture › Enregistrer) pour vous auto-évaluer.');

export const COMPETENCIES = [
  // ——— Clavier ———
  C('clavier-savoir', 'clavier', 'know', tx('Comprendre l\'organisation du clavier : grave et aigu, groupes de touches noires, octaves'), tx('cours-01:know cours-02:know cours-03:know')),
  C('clavier-jouer', 'clavier', 'play', tx('Se repérer et jouer au clavier : touches, groupes, octaves, Do central'), tx('cours-01:play cours-02:play cours-03:play or-01:play ba-02:play')),
  // ——— Noms des notes ———
  C('notes-noms', 'notes', 'know', tx('Nommer les notes (Do à Si) et les traduire (C à B)'), tx('cours-04:know cours-05:know cle-05:know re-01:know'), ['clavier-savoir']),
  C('notes-clavier', 'notes', 'play', tx('Trouver au clavier une note nommée, sans compter'), tx('cours-04:play cours-05:play cours-07:play cle-05:play re-01:play'), ['clavier-jouer', 'notes-noms']),
  C('alterations-savoir', 'notes', 'know', tx('Comprendre dièse, bémol, bécarre et notes enharmoniques'), tx('cours-06:know solf-04:know re-02:know'), ['notes-noms']),
  C('alterations-clavier', 'notes', 'play', tx('Trouver au clavier les notes altérées'), tx('cours-06:play re-02:play'), ['notes-clavier', 'alterations-savoir']),
  // ——— Solfège et partition ———
  // 2.0 : parcours des clés (cle-01 à cle-07) — portée sans clé, repères, clavier ↔ portée, noms des deux usages,
  // lecture à l'oreille, alternance des mains ; chaque capacité exercée a sa compétence (aucune preuve fictive)
  C('portee-savoir', 'solfege', 'know', tx('Comprendre la portée et les clés'), tx('cle-01:know solf-01:know cle-04:know cle-07:know'), ['notes-noms']),
  C('portee-lire', 'solfege', 'read', tx('Situer une note sur la portée : ligne ou interligne, plus haut ou plus bas, pas ou saut'), 'cle-01:read', ['portee-savoir']),
  C('lecture-oreille', 'solfege', 'hear', tx('Relier ce qu\'on entend à ce qui est écrit : direction, mélodie identique ou note différente'), tx('cle-01:hear cle-02:hear cle-03:hear cle-06:hear'), ['hauteurs-entendre', 'portee-lire']),
  C('lire-cle-sol', 'solfege', 'read', tx('Lire les notes en clé de sol'), tx('solf-01:read cle-02:read le-01:read re-03:read'), ['portee-savoir']),
  C('jouer-cle-sol', 'solfege', 'play', tx('Lire une note en clé de sol et la jouer'), tx('solf-01:decode cle-02:decode cle-06:decode le-01:decode re-03:decode'), ['lire-cle-sol', 'notes-clavier']),
  C('lire-cle-fa', 'solfege', 'read', tx('Lire les notes en clé de fa'), tx('solf-02:read cle-03:read'), ['lire-cle-sol']),
  C('jouer-cle-fa', 'solfege', 'play', tx('Lire une note en clé de fa et la jouer'), tx('solf-02:decode cle-03:decode'), ['lire-cle-fa', 'jouer-cle-sol']),
  C('lire-lignes-sup', 'solfege', 'read', tx('Lire les lignes supplémentaires et le Do central sur les deux clés'), 'solf-03:read', ['lire-cle-fa']),
  C('jouer-lignes-sup', 'solfege', 'play', tx('Jouer les notes écrites sur lignes supplémentaires (et sous 8va / 8vb)'), tx('solf-03:decode cle-04:decode sy-07:decode'), ['lire-lignes-sup', 'jouer-cle-fa']),
  C('touche-portee', 'solfege', 'read', tx('Situer sur la portée une touche du clavier, dans la bonne clé'), 'cle-04:read', ['lire-lignes-sup', 'notes-clavier']),
  C('noms-portee', 'solfege', 'read', tx('Nommer une note écrite en solfège et en lettres, avec son numéro d\'octave (international et français)'), 'cle-05:read', ['lire-cle-fa', 'notes-noms']),
  C('alterner-cles', 'solfege', 'play', tx('Lire la grande portée en passant d\'une clé à l\'autre, chaque note de la bonne main'), 'cle-07:decode', ['jouer-cle-fa', 'cinq-doigts-jouer']),
  C('jouer-alterations-portee', 'solfege', 'play', tx('Lire et jouer les altérations écrites'), 'solf-04:decode', ['jouer-cle-sol', 'alterations-clavier']),
  C('lire-valeurs', 'solfege', 'read', tx('Reconnaître sur la portée les figures de notes et les silences'), tx('solf-05:read solf-06:read le-07:read'), ['valeurs-savoir', 'portee-savoir']),
  C('lire-mesures', 'solfege', 'read', tx('Lire les mesures et les chiffrages'), 'solf-07:read', ['lire-valeurs', 'mesures-savoir']),
  C('lire-armures', 'solfege', 'read', tx('Lire les gammes et les armures sur la portée'), 'solf-09:read', ['lire-cle-sol', 'alterations-savoir']),
  C('signes-savoir', 'solfege', 'know', tx('Comprendre les signes : pédale, 8va, point d\'orgue, ornements'), tx('sy-07:know sy-08:know'), ['valeurs-savoir']),
  C('structure-savoir', 'solfege', 'know', tx('Suivre la structure d\'une pièce : reprises, 1re / 2e fois, D.C., D.S., Coda, formes'), tx('sy-04:know sy-05:know sy-11:know'), ['portee-savoir']),
  // ——— Rythme ———
  C('mesures-savoir', 'rythme', 'know', tx('Comprendre pulsation, tempo, mesures et chiffrages'), tx('ry-01:know cours-09:know solf-07:know ry-08:know ry-09:know ry-12:know')),
  C('valeurs-savoir', 'rythme', 'know', tx('Connaître les durées : valeurs, silences, points, liaisons, syncopes'), tx('cours-08:know ry-02:know ry-03:know ry-04:know ry-05:know ry-06:know ry-07:know ry-10:know ry-13:know re-04:know'), ['mesures-savoir']),
  C('pulsation-jouer', 'rythme', 'play', tx('Taper régulièrement sur la pulsation, avec le métronome'), tx('ry-01:decode cours-09:decode')),
  C('rythme-simple-jouer', 'rythme', 'play', tx('Lire et taper des rythmes simples (rondes à croches, silences, mesures à 2, 3, 4 temps)'), tx('cours-08:decode ry-02:decode ry-03:decode ry-05:decode ry-08:decode solf-05:decode solf-06:decode solf-07:decode le-07:decode ry-12:decode re-04:decode'), ['pulsation-jouer', 'valeurs-savoir']),
  C('rythme-avance-jouer', 'rythme', 'play', tx('Lire et taper des rythmes élaborés (doubles croches, pointées, liaisons, 6/8, syncopes)'), tx('ry-04:decode ry-06:decode ry-07:decode ry-09:decode ry-10:decode ry-13:decode cours-19:decode'), ['rythme-simple-jouer']),
  C('rythme-entendre', 'rythme', 'hear', tx('Reconnaître à l\'écoute quel rythme est joué'), tx('ry-02:hear ry-03:hear ry-04:hear ry-05:hear ry-06:hear ry-08:hear ry-10:hear ry-12:hear ry-13:hear'), ['valeurs-savoir']),
  C('rythme-reproduire', 'rythme', 'imitate', tx('Reproduire d\'oreille un rythme entendu, sans partition'), tx('ry-02:imitate ry-03:imitate ry-05:imitate ry-06:imitate ry-13:imitate cours-19:imitate'), ['pulsation-jouer']),
  // ——— Oreille ———
  C('hauteurs-entendre', 'oreille', 'hear', tx('Distinguer grave et aigu, comparer deux notes'), tx('or-01:hear or-02:hear')),
  C('contours-entendre', 'oreille', 'hear', tx('Reconnaître le dessin d\'une mélodie : monte, descend, par pas ou par sauts'), tx('or-03:hear or-04:hear'), ['hauteurs-entendre']),
  C('intervalles-entendre', 'oreille', 'hear', tx('Reconnaître les intervalles à l\'écoute'), tx('solf-08:hear or-05:hear or-06:hear re-06:hear'), ['contours-entendre']),
  C('accords-entendre', 'oreille', 'hear', tx('Reconnaître la couleur d\'un accord : majeur, mineur, diminué, augmenté'), tx('cours-14:hear solf-10:hear acc-06:hear acc-09:hear or-07:hear or-08:hear re-07:hear'), ['intervalles-entendre']),
  C('gammes-entendre', 'oreille', 'hear', tx('Distinguer à l\'écoute une gamme majeure et les gammes mineures'), 'or-09:hear', ['accords-entendre']),
  C('forme-entendre', 'oreille', 'hear', tx('Comparer deux phrases et reconnaître une forme à l\'écoute (AB, ABA, AABA)'), 'sy-11:hear', ['contours-entendre', 'structure-savoir']),
  C('memoire-reproduire', 'oreille', 'imitate', tx('Rejouer de mémoire une note ou un court motif entendu'), tx('or-02:imitate or-03:imitate or-04:imitate or-10:imitate im-02:imitate im-04:imitate sy-11:imitate re-08:imitate'), ['hauteurs-entendre', 'clavier-jouer']),
  C('dictee', 'oreille', 'imitate', tx('Dictée : retrouver au clavier une mélodie, un intervalle ou un accord entendus'), tx('or-05:imitate or-06:imitate or-07:imitate or-11:imitate'), ['memoire-reproduire']),
  C('ecoute-savoir', 'oreille', 'know', tx('Méthode d\'écoute et de dictée'), 'or-11:know', ['memoire-reproduire']),
  // ——— Technique et doigtés ———
  C('posture-savoir', 'technique', 'know', tx('Posture, installation du clavier, échauffement et prévention'), tx('ba-01:know ba-02:know ba-03:know')),
  C('doigts-numeros', 'technique', 'know', tx('Numéros des doigts et position de Do'), tx('doig-01:know doig-02:know doig-08:know re-05:know'), ['posture-savoir']),
  C('cinq-doigts-jouer', 'technique', 'play', tx('Jouer en position de cinq doigts, main droite et main gauche'), tx('ba-01:play ba-03:play doig-01:play doig-02:play cours-10:play cours-11:play'), ['clavier-jouer']),
  C('doigtes-savoir', 'technique', 'know', tx('Choisir un doigté : positions, passage du pouce, doigtés des gammes'), tx('doig-03:know doig-04:know doig-05:know doig-06:know doig-07:know'), ['doigts-numeros']),
  C('doigtes-jouer', 'technique', 'play', tx('Changer de position : passage du pouce, croisements, extensions'), tx('doig-03:play doig-04:play doig-05:play doig-07:play'), ['cinq-doigts-jouer', 'doigtes-savoir']),
  // ——— Gammes et arpèges ———
  C('gamme-majeure-savoir', 'gammes', 'know', tx('Tons, demi-tons et construction de la gamme majeure'), tx('ga-01:know ga-02:know'), ['alterations-savoir']),
  C('tonalites-savoir', 'gammes', 'know', tx('Armures et tonalités, majeures et relatives'), tx('ga-03:know ga-07:know'), ['gamme-majeure-savoir']),
  C('gammes-mineures-savoir', 'gammes', 'know', tx('Gammes mineures naturelle, harmonique et mélodique'), tx('ga-04:know ga-05:know ga-06:know'), ['gamme-majeure-savoir']),
  C('gammes-particulieres-savoir', 'gammes', 'know', tx('Gammes pentatonique et chromatique, arpèges'), tx('ga-08:know cours-16:know'), ['gamme-majeure-savoir']),
  C('gamme-majeure-jouer', 'gammes', 'play', tx('Jouer les gammes majeures'), tx('ga-01:play ga-02:play ga-03:play doig-05:play solf-09:decode re-06:play'), ['gamme-majeure-savoir', 'cinq-doigts-jouer']),
  C('gammes-mineures-jouer', 'gammes', 'play', tx('Jouer les gammes mineures, pentatonique et chromatique'), tx('ga-04:play ga-05:play ga-06:play ga-07:play ga-08:play'), ['gamme-majeure-jouer', 'gammes-mineures-savoir']),
  C('arpeges-jouer', 'gammes', 'play', tx('Enchaîner gammes et arpèges'), 'cours-16:play', ['gamme-majeure-jouer', 'doigtes-jouer']),
  // ——— Accords ———
  C('triades-savoir', 'accords', 'know', tx('Construire un accord de trois sons et passer de l\'un à l\'autre'), tx('acc-01:know acc-02:know acc-03:know'), ['notes-noms']),
  C('accords-avances-savoir', 'accords', 'know', tx('Renversements, septièmes et enchaînements'), tx('cours-15:know acc-07:know acc-08:know'), ['triades-savoir']),
  C('accords-jouer', 'accords', 'play', tx('Plaquer les accords majeurs et mineurs'), tx('acc-01:decode cours-14:play solf-10:decode acc-06:decode re-07:play'), ['triades-savoir', 'cinq-doigts-jouer']),
  C('enchainements-jouer', 'accords', 'play', tx('Enchaîner des accords sans s\'arrêter, avec renversements'), tx('acc-02:decode acc-03:decode acc-07:decode cours-15:play'), ['accords-jouer']),
  C('accords-avances-jouer', 'accords', 'play', tx('Jouer les accords de septième, diminués, augmentés et suspendus'), tx('acc-08:decode acc-09:decode'), ['enchainements-jouer', 'accords-avances-savoir']),
  // ——— Coordination ———
  C('deux-mains-savoir', 'coordination', 'know', tx('Principes du jeu à deux mains : alternance, mouvements, mélodie accompagnée'), tx('cours-12:know co-01:know co-02:know co-03:know co-04:know co-05:know acc-04:know acc-10:know'), ['doigts-numeros']),
  C('mains-ensemble', 'coordination', 'play', tx('Jouer à deux mains : alterner, ensemble, mouvements parallèle et contraire'), tx('co-01:play cours-12:play co-02:play cours-13:play re-05:play'), ['cinq-doigts-jouer']),
  C('melodie-accompagnee', 'coordination', 'play', tx('Jouer une mélodie à une main et l\'accompagnement à l\'autre'), tx('co-03:decode acc-04:decode acc-05:decode acc-10:decode'), ['mains-ensemble', 'accords-jouer']),
  C('independance-mains', 'coordination', 'play', tx('Indépendance : des rythmes différents à chaque main'), tx('co-04:play co-04:decode co-05:play'), ['melodie-accompagnee', 'rythme-simple-jouer']),
  // ——— Lecture à vue ———
  C('lecture-methode', 'lecture', 'know', tx('Méthode de lecture et de déchiffrage'), tx('le-01:know le-02:know le-05:know le-06:know cours-17:know solf-11:know'), ['lire-cle-sol']),
  C('lire-intervalles', 'lecture', 'read', tx('Lire par intervalles et par motifs, sur les deux clés'), tx('le-02:read le-03:read le-04:read'), ['lire-cle-fa']),
  C('dechiffrer-phrase', 'lecture', 'play', tx('Lire et jouer un intervalle, puis une courte phrase'), tx('solf-08:decode le-02:decode le-03:decode le-04:decode'), ['lire-intervalles', 'jouer-cle-sol']),
  C('lecture-vue', 'lecture', 'play', tx('Lire à vue, à deux mains, sur la grande portée'), tx('solf-11:decode cours-17:play le-05:decode le-06:decode'), ['dechiffrer-phrase', 'mains-ensemble']),
  // ——— Interprétation ———
  C('nuances-savoir', 'interpretation', 'know', tx('Nuances, crescendo et decrescendo'), tx('sy-01:know sy-02:know')),
  C('nuances-jouer', 'interpretation', 'play', tx('Jouer piano, forte, crescendo'), tx('sy-01:play sy-02:play sy-10:play cours-20:play'), ['nuances-savoir'], tx('Mesuré seulement avec un clavier MIDI sensible à la vélocité (la souris et le clavier d\'ordinateur jouent toujours à la même force).')),
  C('articulation-savoir', 'interpretation', 'know', tx('Articulations : legato, staccato, accent, tenuto'), tx('sy-03:know re-08:know'), ['valeurs-savoir'], NOT_MEASURED),
  C('tempo-savoir', 'interpretation', 'know', tx('Termes de tempo, accelerando et ritardando'), tx('sy-06:know ry-11:know'), ['mesures-savoir']),
  C('tempo-jouer', 'interpretation', 'play', tx('Tenir un tempo indiqué et en changer'), tx('sy-06:decode ry-11:decode sy-10:decode'), ['pulsation-jouer', 'tempo-savoir']),
  C('caractere-savoir', 'interpretation', 'know', tx('Caractère, phrasé et choix d\'interprétation'), tx('sy-09:know sy-10:know cours-20:know'), ['nuances-savoir', 'articulation-savoir', 'tempo-savoir'], NOT_MEASURED),
  C('phrase-jouer', 'interpretation', 'play', tx('Jouer une phrase et ses ornements'), tx('sy-08:play sy-09:play'), ['signes-savoir']),
  // ——— Pratique autonome et création ———
  C('pratique-savoir', 'autonomie', 'know', tx('Organiser son travail : apprendre un morceau, vitesse, précision, endurance, évaluation'), tx('cours-18:know en-01:know en-02:know en-03:know en-04:know'), ['posture-savoir']),
  C('travail-morceau', 'autonomie', 'play', tx('Travailler un morceau par passages, puis les assembler'), 'cours-18:play', ['notes-clavier']),
  C('vitesse-precision', 'autonomie', 'play', tx('Gagner en vitesse sans perdre en précision'), tx('en-01:play en-01:decode en-02:play en-03:play en-04:play en-04:decode'), ['doigtes-jouer']),
  C('creation-savoir', 'autonomie', 'know', tx('Principes d\'improvisation et de composition'), tx('im-01:know im-02:know im-03:know im-04:know im-05:know im-06:know')),
  C('improviser', 'autonomie', 'play', tx('Improviser dans un cadre : touches noires, questions-réponses, basse, blues'), tx('im-01:play im-02:play im-03:play im-04:play im-05:play'), ['clavier-jouer']),
];

const BY_ID = new Map(COMPETENCIES.map((c) => [c.id, c]));
export const competencyOf = (id) => BY_ID.get(id) || null;

/** Niveau d'une compétence : celui de la leçon la plus facile qui l'exerce. */
export function competencyLevel(c) {
  return Math.min(...c.evidence.map(([id]) => findLesson(id)?.lesson.level ?? 9));
}

/** Leçons qui exercent une compétence, de la plus facile à la plus difficile (ordre du programme à niveau égal). */
export function competencyLessons(c) {
  const ids = [...new Set(c.evidence.map(([id]) => id))];
  return ids.map((id) => findLesson(id)).filter(Boolean).sort((a, b) => a.lesson.level - b.lesson.level);
}

/** Compétences qu'une étape (leçon × capacité de l'étape) fait progresser. */
export function competenciesFor(lessonId, capacity) {
  return COMPETENCIES.filter((c) => c.evidence.some(([l, k]) => l === lessonId && k === capacity));
}

// ——— Capacité des résultats enregistrés avant la 1.4 (sans `detail.capacity`) ———
// Seul le type d'étape a été enregistré (`<leçon>:<type>`) : on retient la capacité la plus fréquente de ce type
// d'étape dans la leçon (estimation signalée comme telle, jamais présentée comme une mesure).
let legacyCache = null;
function legacyCapacities() {
  if (legacyCache) return legacyCache;
  legacyCache = new Map();
  for (const { lesson } of allCourseLessons()) {
    const count = {};
    for (let s = 1; s <= 6; s++) {
      for (const st of lessonSteps(lesson, s)) {
        const k = `${lesson.id}:${st.type}`;
        count[k] ||= {};
        const cap = stepCapacity(st);
        count[k][cap] = (count[k][cap] || 0) + 1;
      }
    }
    for (const [k, c] of Object.entries(count)) legacyCache.set(k, Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]);
  }
  return legacyCache;
}

/** Leçon et capacité d'un résultat d'étape ({ skill: '<leçon>:<type>', detail: { capacity } }). */
export function resultCapacity(r) {
  const [lesson, type] = String(r.skill || '').split(':');
  if (r.detail?.capacity && FAMILY[r.detail.capacity]) return { lesson, capacity: r.detail.capacity, estimated: false };
  const cap = legacyCapacities().get(`${lesson}:${type}`);
  return cap ? { lesson, capacity: cap, estimated: true } : null;
}

// ——— États ———
export const COMPETENCY_RULES = Object.freeze({
  window: 10, // derniers résultats pris en compte pour le résultat récent
  decay: 0.8, // poids d'un résultat par rapport au suivant, plus récent
  practicedMin: 2, // réussites du premier coup pour « pratiquée »
  practicedRate: 0.6,
  succeededRate: 0.8, // résultat récent pour « récemment réussie »
  succeededDays: 2, // jours distincts avec une réussite du premier coup
  consolidatedRate: 0.85,
  consolidatedDays: 3,
  consolidatedSpan: 7, // jours entre la première et la dernière réussite du premier coup
  declineRun: 2, // erreurs consécutives après des réussites → à réviser (une erreur isolée ne suffit jamais)
  intervals: [1, 2, 4, 7, 14, 30], // répétition espacée : jours avant révision, selon le nombre de jours réussis
});
const WEIGHT = { immediate: 1, hint: 0.6, corrected: 0.3, remediated: 0.5, failed: 0 };

export const COMPETENCY_STATES = {
  undiscovered: { label: tx('Non découverte'), mark: '○', order: 5, text: tx('Aucune étape de cette compétence n\'a encore été faite.') },
  learning: { label: tx('En apprentissage'), mark: '◔', order: 1, text: tx('Premiers essais : moins de deux réussites du premier coup, ou des réussites encore irrégulières.') },
  practiced: { label: tx('Pratiquée'), mark: '◑', order: 2, text: tx('Plusieurs réussites du premier coup, mais un seul jour ou un résultat récent encore moyen.') },
  succeeded: { label: tx('Récemment réussie'), mark: '●', order: 3, text: tx('Réussie du premier coup sur au moins deux jours différents, résultat récent d\'au moins 80 %.') },
  review: { label: tx('À réviser'), mark: '↻', order: 0, text: tx('Déjà réussie, mais pas pratiquée depuis l\'intervalle de révision, ou deux erreurs de suite.') },
  consolidated: { label: tx('Consolidée'), mark: '★', order: 4, text: tx('Réussie du premier coup sur au moins trois jours répartis sur une semaine ou plus, résultat récent d\'au moins 85 %.') },
};

const DAY = 86400000;
const dayOf = (at) => String(at).slice(0, 10);
const SECURE_BASE = new Set(['practiced', 'succeeded', 'consolidated']);

/** État sans la règle de révision (sert à savoir si la compétence était acquise avant une série d'erreurs). */
function baseState(list, rules) {
  if (!list.length) return 'undiscovered';
  const win = list.slice(-rules.window);
  let w = 0;
  let s = 0;
  win.forEach((r, i) => { const k = rules.decay ** (win.length - 1 - i); w += k; s += k * WEIGHT[r.outcome]; });
  const recent = s / w;
  const immediate = list.filter((r) => r.outcome === 'immediate').length;
  const okDays = [...new Set(list.filter((r) => r.outcome === 'immediate').map((r) => dayOf(r.at)))].sort();
  const span = okDays.length ? daysBetween(okDays[0], okDays[okDays.length - 1]) : 0;
  const last = list[list.length - 1].outcome;
  if (okDays.length >= rules.consolidatedDays && span >= rules.consolidatedSpan && recent >= rules.consolidatedRate && last === 'immediate') return 'consolidated';
  if (okDays.length >= rules.succeededDays && recent >= rules.succeededRate && last === 'immediate') return 'succeeded';
  if (immediate >= rules.practicedMin && recent >= rules.practicedRate) return 'practiced';
  return 'learning';
}
const daysBetween = (a, b) => Math.round((new Date(`${dayOf(b)}T12:00:00Z`) - new Date(`${dayOf(a)}T12:00:00Z`)) / DAY);

/**
 * État d'une compétence à partir de ses résultats d'étapes [{ at, outcome }] (n'importe quel ordre).
 * Retourne { state, reason, attempts, immediate, aided, failed, days, recent, lastAt, elapsed, dueIn }.
 */
export function competencyState(results, today, rules = COMPETENCY_RULES) {
  const list = results.filter((r) => WEIGHT[r.outcome] != null).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const out = { state: 'undiscovered', reason: COMPETENCY_STATES.undiscovered.text, attempts: list.length, immediate: 0, aided: 0, failed: 0, days: 0, recent: null, lastAt: null, elapsed: null, dueIn: null, estimated: results.some((r) => r.estimated) };
  if (!list.length) return out;
  out.immediate = list.filter((r) => r.outcome === 'immediate').length;
  out.aided = list.filter((r) => ['hint', 'corrected', 'remediated'].includes(r.outcome)).length;
  out.failed = list.filter((r) => r.outcome === 'failed').length;
  const win = list.slice(-rules.window);
  let w = 0;
  let s = 0;
  win.forEach((r, i) => { const k = rules.decay ** (win.length - 1 - i); w += k; s += k * WEIGHT[r.outcome]; });
  out.recent = s / w;
  const okDays = [...new Set(list.filter((r) => r.outcome === 'immediate').map((r) => dayOf(r.at)))].sort();
  out.days = okDays.length;
  out.lastAt = list[list.length - 1].at;
  out.elapsed = today ? daysBetween(out.lastAt, today) : 0;
  const last = list[list.length - 1].outcome;
  const span = okDays.length ? daysBetween(okDays[0], okDays[okDays.length - 1]) : 0;
  const pct = (x) => `${Math.round(x * 100)}${PERCENT}`;

  let state = 'learning';
  let reason = out.immediate < rules.practicedMin
    ? tx`${out.attempts} essai${out.attempts > 1 ? 's' : ''}, ${out.immediate} réussite${out.immediate > 1 ? 's' : ''} du premier coup : il en faut au moins ${rules.practicedMin}.`
    : tx`Résultat récent de ${pct(out.recent)} : encore irrégulier (${pct(rules.practicedRate)} attendus pour « pratiquée »).`;
  if (out.days >= rules.consolidatedDays && span >= rules.consolidatedSpan && out.recent >= rules.consolidatedRate && last === 'immediate') {
    state = 'consolidated';
    reason = tx`Réussie du premier coup sur ${out.days} jours répartis sur ${span} jours, résultat récent ${pct(out.recent)}.`;
  } else if (out.days >= rules.succeededDays && out.recent >= rules.succeededRate && last === 'immediate') {
    state = 'succeeded';
    reason = tx`Réussie du premier coup sur ${out.days} jours différents, résultat récent ${pct(out.recent)}. Pour la consolider : la réussir encore sur ${Math.max(1, rules.consolidatedDays - out.days)} jour(s) de plus, répartis sur au moins ${rules.consolidatedSpan} jours.`;
  } else if (out.immediate >= rules.practicedMin && out.recent >= rules.practicedRate) {
    state = 'practiced';
    reason = out.days < rules.succeededDays
      ? tx`${out.immediate} réussites du premier coup, toutes le même jour : à confirmer un autre jour.`
      : tx`Résultat récent de ${pct(out.recent)} : visez ${pct(rules.succeededRate)} et une dernière réponse juste du premier coup.`;
  }
  // révision : une compétence déjà réussie qui décline (plusieurs erreurs de suite) ou arrive à échéance.
  // 1.5 : « déjà réussie » est vérifié sur les résultats qui précèdent ces erreurs (au moins « pratiquée » à ce
  // moment-là) ; avant, deux réussites suivies d'erreurs suffisaient à passer « à réviser » — un état compté comme
  // assuré — alors que la compétence n'avait jamais été réussie de façon stable.
  const tail = list.slice(-rules.declineRun);
  const declining = out.immediate >= rules.practicedMin && tail.length === rules.declineRun && tail.every((r) => r.outcome === 'failed' || r.outcome === 'corrected')
    && SECURE_BASE.has(baseState(list.slice(0, -rules.declineRun), rules));
  if (out.days >= 1 && out.immediate >= rules.practicedMin) {
    const interval = rules.intervals[Math.min(out.days, rules.intervals.length - 1)];
    out.dueIn = interval - out.elapsed;
    out.declining = declining;
    if (declining) {
      state = 'review';
      reason = tx`Déjà réussie, mais les ${rules.declineRun} dernières réponses étaient fausses ou corrigées : une révision s'impose.`;
    } else if (state !== 'learning' && out.elapsed >= interval) {
      state = 'review';
      reason = tx`Pas pratiquée depuis ${out.elapsed} jour${out.elapsed > 1 ? 's' : ''} (révision conseillée après ${interval} jour${interval > 1 ? 's' : ''} pour une compétence réussie sur ${out.days} jour${out.days > 1 ? 's' : ''}).`;
    }
  }
  out.state = state;
  out.reason = reason;
  return out;
}

/**
 * Carte complète d'un profil : état de chaque compétence d'après ses résultats d'étapes.
 * `activityResults` : lignes activity_results ({ skill, activity, outcome, at, detail }). `today` : AAAA-MM-JJ.
 */
export function competencyMap(activityResults, today, rules = COMPETENCY_RULES) {
  const byCompetency = new Map(COMPETENCIES.map((c) => [c.id, []]));
  for (const r of activityResults) {
    if (/^lecon:/.test(r.activity || '')) {
      const rc = resultCapacity(r);
      if (!rc) continue;
      for (const c of competenciesFor(rc.lesson, rc.capacity)) byCompetency.get(c.id).push({ at: r.at, outcome: r.outcome, estimated: rc.estimated, lesson: rc.lesson, source: 'lecon' });
      continue;
    }
    // 1.5 : jeux, exercices du lecteur, défis et examens — la compétence est enregistrée avec le résultat (evidence.js)
    const id = r.detail?.competency;
    if (id && byCompetency.has(id)) byCompetency.get(id).push({ at: r.at, outcome: r.outcome, estimated: false, lesson: null, source: sourceOf(r) });
  }
  return COMPETENCIES.map((c) => {
    const res = byCompetency.get(c.id);
    const sources = {};
    for (const x of res) sources[x.source] = (sources[x.source] || 0) + 1;
    return { ...c, level: competencyLevel(c), ...competencyState(res, today, rules), lessonsTried: [...new Set(res.map((r) => r.lesson).filter(Boolean))], sources };
  });
}

/** Origine d'une preuve : leçon, jeu, exercice, défi ou examen (affichée sur la page Compétences). */
function sourceOf(r) {
  const a = String(r.activity || '');
  if (a.startsWith('jeu:')) return 'jeu';
  if (a.startsWith('examen:')) return 'examen';
  if (r.detail?.source === 'defi') return 'defi';
  return 'exercice';
}
export const SOURCE_LABELS = { lecon: tx('leçons'), jeu: tx('jeux'), exercice: tx('exercices'), defi: tx('défis'), examen: tx('examens') };

/** Les prérequis d'une compétence sont-ils assurés (au moins « pratiquée », ou en révision après réussite) ? */
export const SECURE = new Set(['practiced', 'succeeded', 'consolidated', 'review']);
export function prerequisitesMet(c, byId) {
  return c.requires.every((r) => SECURE.has(byId.get(r)?.state));
}
