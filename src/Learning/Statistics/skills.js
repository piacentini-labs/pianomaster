// PianoMaster — Statistiques › Maîtrise des compétences des leçons (fonctions pures, testées)
// Source : les résultats détaillés des étapes (activity_results) — réussite immédiate, avec indice, après correction,
// non réussie. Pour chaque compétence : tentatives, réussites, réussites autonomes / aidées, dernière pratique,
// résultat récent pondéré, niveau de confiance et statut. Une seule bonne réponse ne suffit JAMAIS à déclarer une
// compétence acquise : il faut des réussites autonomes sur au moins deux jours différents.

import { tx } from '../../Core/I18n/i18n.js';

export const SKILL_RULES = Object.freeze({ window: 8, decay: 0.7, masteredRate: 0.85, minAutonomous: 3, minDays: 2, fragileRate: 0.6 });
const WEIGHT = { immediate: 1, hint: 0.6, corrected: 0.3, remediated: 0.5, failed: 0 };

export const SKILL_STATUS = {
  mastered: { label: tx('Acquise'), order: 3 },
  progress: { label: tx('En progrès'), order: 2 },
  fragile: { label: tx('Fragile'), order: 0 },
  new: { label: tx('En découverte'), order: 1 },
};

/** Maîtrise d'une compétence à partir de ses résultats (plus récents en premier ou non : triés ici). */
export function skillState(results, rules = SKILL_RULES) {
  const list = [...results].filter((r) => WEIGHT[r.outcome] != null).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const out = {
    attempts: list.length, successes: list.filter((r) => r.outcome !== 'failed').length,
    immediate: list.filter((r) => r.outcome === 'immediate').length, hint: list.filter((r) => r.outcome === 'hint').length,
    corrected: list.filter((r) => r.outcome === 'corrected').length, failed: list.filter((r) => r.outcome === 'failed').length,
    lastAt: list.length ? list[list.length - 1].at : null, recent: null, confidence: 0, status: 'new',
  };
  if (!list.length) return out;
  const win = list.slice(-rules.window);
  let w = 0;
  let s = 0;
  win.forEach((r, i) => { const k = rules.decay ** (win.length - 1 - i); w += k; s += k * WEIGHT[r.outcome]; });
  out.recent = s / w;
  const autonomousDays = new Set(list.filter((r) => r.outcome === 'immediate').map((r) => String(r.at).slice(0, 10)));
  // confiance : résultat récent × quantité de preuves (plafonnée)
  out.confidence = Math.round(out.recent * Math.min(1, out.immediate / rules.minAutonomous) * Math.min(1, autonomousDays.size / rules.minDays) * 100) / 100;
  if (out.recent >= rules.masteredRate && out.immediate >= rules.minAutonomous && autonomousDays.size >= rules.minDays && win[win.length - 1].outcome === 'immediate') out.status = 'mastered';
  else if (out.attempts >= 2 && out.recent < rules.fragileRate) out.status = 'fragile';
  else if (out.attempts >= 2) out.status = 'progress';
  return out;
}

/** Toutes les compétences d'un profil : { skill, lesson, …état }, les plus fragiles d'abord. */
export function skillsOverview(activityResults, rules = SKILL_RULES) {
  const groups = new Map();
  for (const r of activityResults) {
    if (!groups.has(r.skill)) groups.set(r.skill, []);
    groups.get(r.skill).push(r);
  }
  return [...groups.entries()].map(([skill, list]) => ({ skill, lesson: skill.split(':')[0], ...skillState(list, rules) }))
    .sort((a, b) => SKILL_STATUS[a.status].order - SKILL_STATUS[b.status].order || (a.recent ?? 1) - (b.recent ?? 1));
}

/** État par leçon (agrégat de ses compétences) : utile au tableau de bord et aux révisions. */
export function lessonSkillStates(activityResults, rules = SKILL_RULES) {
  const byLesson = new Map();
  for (const r of activityResults) {
    const lesson = String(r.skill).split(':')[0];
    if (!byLesson.has(lesson)) byLesson.set(lesson, []);
    byLesson.get(lesson).push(r);
  }
  const out = {};
  for (const [lesson, list] of byLesson) out[lesson] = skillState(list, rules);
  return out;
}
