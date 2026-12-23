// PianoMaster — Moteur pédagogique › Programme de dextérité et de coordination
// Progression du plus simple au plus exigeant. Chaque étape mesure la précision, la régularité (dispersion rythmique)
// et, à deux mains, la synchronisation — pas seulement la vitesse. Aucune douleur n'est « normale » : le programme le dit.

import { tx } from '../../Core/I18n/i18n.js';

const step = (id, title, focus, spec, mode, goal) => ({ id, title, focus, spec: { ...spec, dexterityId: id, title: tx`Dextérité — ${title}` }, mode, goal });

export const DEXTERITY = [
  step('dx-01', tx('Position des mains'), tx('Main posée, doigts arrondis, un doigt par touche'), { type: 'fiveFinger', key: 0, hands: 'R', bpm: 52, level: 0 }, 'wait', 90),
  step('dx-02', tx('Cinq doigts en mesure'), tx('Régularité : chaque note au même intervalle'), { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 0 }, 'play', 85),
  step('dx-03', tx('Main gauche'), tx('Même régularité à la main gauche, souvent plus faible'), { type: 'fiveFinger', key: 0, hands: 'L', bpm: 60, level: 0 }, 'play', 85),
  step('dx-04', tx('Indépendance des doigts'), tx('Croches égales, doigts 4 et 5 compris'), { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 2 }, 'play', 85),
  step('dx-05', tx('Changement de position'), tx('Nouvelle position (Sol), sans tension'), { type: 'fiveFinger', key: 7, hands: 'R', bpm: 60, level: 0 }, 'play', 85),
  step('dx-06', tx('Passage du pouce'), tx('Le pouce passe sous la main sans à-coup (gamme de Do)'), { type: 'scale', key: 0, scale: 'major', hands: 'R', bpm: 56 }, 'wait', 90),
  step('dx-07', tx('Écarts : arpège'), tx('Ouvrir la main progressivement, poignet souple'), { type: 'arpeggio', key: 0, hands: 'R', bpm: 56 }, 'wait', 90),
  step('dx-08', tx('Changements d\'accords'), tx('Garder les notes communes, bouger le moins possible'), { type: 'progression', key: 0, prog: 'pop', hands: 'R', bpm: 60, level: 0 }, 'wait', 90),
  step('dx-09', tx('Coordination : mouvements contraires'), tx('Les deux mains exactement ensemble'), { type: 'contrary', key: 0, hands: 'both', bpm: 56 }, 'play', 85),
  step('dx-10', tx('Gamme à deux mains'), tx('Passages du pouce décalés entre les mains'), { type: 'scale', key: 0, scale: 'major', hands: 'both', bpm: 56 }, 'play', 85),
  step('dx-11', tx('Mélodie et accords'), tx('Indépendance : mélodie liée, accords légers'), { type: 'accompanied', key: 0, prog: 'cadence', level: 1, bpm: 56, seed: 11 }, 'play', 85),
  step('dx-12', tx('Agilité à deux mains'), tx('Égalité des doigts à tempo modéré, puis plus vite'), { type: 'hanon', key: 0, hands: 'both', bpm: 72 }, 'play', 85),
];

export const HEALTH_NOTE = tx('Travaillez détendu : épaules basses, poignets souples. Une gêne ou une douleur n\'est jamais une étape normale de l\'apprentissage : arrêtez-vous, reposez-vous, et consultez un professionnel si elle persiste.');

/** Dernier résultat d'une étape (séance la plus récente de l'étape ; avant la 2.2, les séances ne portaient que le titre). */
export function dexterityResults(sessions) {
  const out = {};
  for (const d of DEXTERITY) {
    const s = sessions.find((x) => (x.exercise?.dexterityId ? x.exercise.dexterityId === d.id : x.exercise?.title === d.spec.title));
    if (s) out[d.id] = { accuracy: s.accuracy, regularity: s.timing_sd_ms ?? null, sync: s.hands_sync_ms ?? null, passed: s.mode === d.mode && (s.accuracy ?? 0) >= d.goal && (s.coverage ?? 0) >= 0.95, at: s.started_at };
  }
  return out;
}
