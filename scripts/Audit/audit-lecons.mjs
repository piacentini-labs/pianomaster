// PianoMaster — Audit mesuré du programme de leçons (lecture seule : ne modifie aucune leçon)
// Deux catégories :
//  · ANOMALIES CERTAINES — erreurs objectives à corriger (doublons, prérequis absents / circulaires / plus difficiles,
//    objectif absent, réponse absente des choix, correction sans explication, son ≠ réponse attendue, terminologie
//    fautive, critère de réussite absent, note hors du clavier de la leçon, leçon hors programme, erreurs fréquentes
//    manquantes). Le test `tests/Unitaires/audit-programme.test.mjs` exige qu'il n'y en ait aucune.
//  · ALERTES — à examiner avec un jugement pédagogique (leçon courte, uniquement des questions dans un module
//    pratique, ni démonstration ni pratique, explication brève, questions identiques d'une graine à l'autre, saut de
//    niveau, question sans variante). Une alerte n'est pas une faute : une leçon ciblée peut être brève.
// Usage : node scripts/Audit/audit-lecons.mjs [--md] [--json]

import { MODULES, findLesson, allCourseLessons, prerequisitesOf } from '../../src/Learning/Course/registry.js';
import { lessonSteps, setNotation, identicalStep } from '../../src/Learning/Course/course.js';
import { variantStep, isKnowledgeStep } from '../../src/Learning/Course/correction.js';
import { mistakesOf } from '../../src/Learning/Course/mistakes.js';

setNotation({ lang: 'fr', octaveStyle: 'intl' });
const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const PLAYED = new Set(['note', 'seq', 'chord', 'rhythm', 'velocity', 'free']);
/** Modules où l'écoute ou la connaissance suffisent parfois (pas d'alerte « uniquement des questions »). */
const KNOWLEDGE_MODULES = new Set(['K']);
/** Termes fautifs fréquents → forme correcte. */
export const TERMINOLOGY = [
  [/\bgrand portée\b/i, 'grande portée'], [/\bdièze/i, 'dièse'], [/\bbécare\b/i, 'bécarre'], [/\bbemol\b/i, 'bémol'],
  [/\bclef de fa\b.*\bclé de fa\b|\bclé de sol\b.*\bclef de sol\b/i, 'clé / clef : une seule graphie par texte'],
  // valeurs énoncées directement (« soupir = 2 temps », « soupir (2 temps) », « soupir vaut 2 temps »)
  [/\b(?<!demi-)soupir\s*(=|:|\(|vaut)\s*2 temps/i, 'soupir = 1 temps'], [/\bdemi-pause\s*(=|:|\(|vaut)\s*1 temps/i, 'demi-pause = 2 temps'],
  [/\btierce (majeure|mineure)?\s*\(?\s*7 demi-tons/i, 'tierce ≠ 7 demi-tons'], [/\bquinte juste\s*\(?\s*(5|6|8) demi-tons/i, 'quinte juste = 7 demi-tons'],
];
const signature = (st) => JSON.stringify({ t: st.type, p: st.prompt, a: st.answer, n: st.notes, pc: st.pc, pitch: st.pitch, s: st.staff, l: st.listen, r: st.pattern });

export function auditLesson(lesson) {
  const s1 = lessonSteps(lesson, 1);
  const s2 = lessonSteps(lesson, 2);
  const types = {};
  for (const st of s1) types[st.type] = (types[st.type] || 0) + 1;
  // 1.4 : une étape à critère ouvert (`accept` : « une touche noire »…) ne ferme pas la question après une erreur (on
  // réessaie) : elle n'a pas besoin de variante. Pour « jouer une note précise », la variante guidée (trois touches
  // marquées) EST la nouvelle présentation prévue (correction.js) : elle compte comme une variante.
  const knowledge = s1.filter((st) => isKnowledgeStep(st) && !st.accept);
  let variants = 0;
  s1.forEach((st, i) => { if (isKnowledgeStep(st) && !st.accept) { const v = variantStep(lesson, 1, i, 1); if (v && (!v.guided || st.type === 'note')) variants++; } });
  const sameAcrossSeeds = s1.length === s2.length && s1.every((st, i) => signature(st) === signature(s2[i]));
  return {
    id: lesson.id, title: lesson.title, level: lesson.level, minutes: lesson.minutes,
    steps: s1.length, types, played: s1.filter((st) => PLAYED.has(st.type)).length,
    explainChars: strip(lesson.explain).length, demo: (lesson.demo || []).length, practice: (lesson.practice || []).length,
    seeded: !sameAcrossSeeds, variants, knowledge: knowledge.length, prereq: prerequisitesOf(lesson.id), mistakes: mistakesOf(lesson).length,
  };
}

/** Anomalies certaines d'une leçon (plusieurs graines et notations examinées). */
function certainOf(lesson, moduleOf) {
  const out = [];
  const add = (msg) => out.push(`${lesson.id} : ${msg}`);
  if (!strip(lesson.objective)) add('objectif absent');
  if (strip(lesson.explain).length < 80) add('explication absente ou quasi vide');
  if (!(lesson.pass > 0 && lesson.pass <= 1)) add('critère de réussite (seuil) absent');
  if (!moduleOf[lesson.id]) add('rangée dans aucun module');
  if (!mistakesOf(lesson).length) add('erreurs fréquentes absentes');
  for (const p of prerequisitesOf(lesson.id)) {
    const f = findLesson(p);
    if (!f) add(`prérequis inexistant : ${p}`);
    else if (f.lesson.level > lesson.level) add(`prérequis plus difficile : ${p} (niv. ${f.lesson.level} > ${lesson.level})`);
  }
  const text = `${lesson.title} ${strip(lesson.objective)} ${strip(lesson.explain)} ${mistakesOf(lesson).join(' ')}`;
  for (const [re, fix] of TERMINOLOGY) if (re.test(text)) add(`terminologie : « ${text.match(re)[0]} » → ${fix}`);
  for (const lang of ['fr', 'en', 'both']) {
    setNotation({ lang, octaveStyle: 'intl' });
    for (let seed = 1; seed <= 6; seed++) {
      for (const st of lessonSteps(lesson, seed)) {
        if (st.type === 'choice') {
          if (!st.choices.includes(st.answer)) add(`réponse absente des choix : « ${st.prompt} »`);
          if (new Set(st.choices).size !== st.choices.length) add(`choix en double : « ${st.prompt} »`);
          if (!strip(st.explain)) add(`correction sans explication : « ${st.prompt} »`);
          for (const [re, fix] of TERMINOLOGY) if (re.test(`${st.prompt} ${st.explain}`)) add(`terminologie : ${fix}`);
        }
        if ((st.type === 'seq' || st.type === 'chord') && st.listen && JSON.stringify([...st.listen].sort()) !== JSON.stringify([...st.notes].sort())) add('son entendu ≠ notes attendues');
        const pitches = [...(st.notes || []), ...(st.pitch != null ? [st.pitch] : [])];
        if (lesson.range && pitches.some((p) => p < lesson.range[0] || p > lesson.range[1])) add(`note hors du clavier de la leçon (${pitches.join(',')})`);
      }
    }
  }
  // 1.4 : la même question deux fois dans une même séance (défaut mesuré en 1.3.3 sur 23 leçons, corrigé dans lessonSteps)
  for (let seed = 1; seed <= 60; seed++) {
    const st = lessonSteps(lesson, seed);
    const dup = st.findIndex((a, i) => st.slice(0, i).some((b) => identicalStep(a, b)));
    if (dup >= 0) { add(`question posée deux fois dans une séance : « ${st[dup].prompt} »`); break; }
  }
  setNotation({ lang: 'fr', octaveStyle: 'intl' });
  return [...new Set(out)];
}

export function auditProgramme() {
  const rows = [];
  const moduleOf = {};
  for (const m of MODULES) for (const [, id] of m.items) moduleOf[id] = m.id;
  for (const m of MODULES) {
    let prev = null;
    for (const [course, id] of m.items) {
      const a = auditLesson(findLesson(id).lesson);
      a.module = m.id; a.course = course;
      a.jump = prev != null && a.level - prev >= 2;
      prev = a.level;
      rows.push(a);
    }
  }
  const all = allCourseLessons().map((x) => x.lesson);
  const certain = [];
  const ids = all.map((l) => l.id);
  for (const id of new Set(ids)) if (ids.filter((x) => x === id).length > 1) certain.push(`identifiant en double : ${id}`);
  const titles = {};
  for (const l of all) (titles[l.title.toLowerCase()] ||= []).push(l.id);
  for (const v of Object.values(titles)) if (v.length > 1) certain.push(`titre en double : ${v.join(', ')}`);
  // cycles de prérequis
  const state = {};
  const visit = (id, path) => {
    if (state[id] === 'done') return;
    if (state[id] === 'open') { certain.push(`prérequis circulaires : ${[...path, id].join(' → ')}`); return; }
    state[id] = 'open';
    for (const p of prerequisitesOf(id)) if (findLesson(p)) visit(p, [...path, id]);
    state[id] = 'done';
  };
  for (const id of ids) visit(id, []);
  for (const l of all) certain.push(...certainOf(l, moduleOf));
  const alerts = {
    'moins de 5 étapes': rows.filter((r) => r.steps < 5),
    'uniquement des questions (module pratique)': rows.filter((r) => r.played === 0 && !KNOWLEDGE_MODULES.has(r.module)),
    'ni démonstration ni pratique': rows.filter((r) => !r.demo && !r.practice),
    'explication de moins de 250 caractères': rows.filter((r) => r.explainChars < 250),
    'mêmes questions quelle que soit la graine': rows.filter((r) => !r.seeded),
    'questions sans nouvelle variante après erreur': rows.filter((r) => r.variants < r.knowledge),
    'saut de 2 niveaux dans l\'ordre du module': rows.filter((r) => r.jump),
  };
  return { rows, certain, alerts };
}

if (process.argv[1] && process.argv[1].endsWith('audit-lecons.mjs')) {
  const { rows, certain, alerts } = auditProgramme();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify({ lessons: rows.length, certain, alerts: Object.fromEntries(Object.entries(alerts).map(([k, v]) => [k, v.map((r) => r.id)])) }, null, 2));
  } else {
    const by = (k) => rows.reduce((o, r) => ((o[r[k]] = (o[r[k]] || 0) + 1), o), {});
    console.log('Leçons :', rows.length, '· par module', JSON.stringify(by('module')), '· par niveau', JSON.stringify(by('level')));
    console.log(`\nANOMALIES CERTAINES (${certain.length})${certain.length ? '' : ' : aucune'}`);
    for (const c of certain) console.log('  ✗', c);
    console.log('\nALERTES (jugement pédagogique requis)');
    for (const [k, v] of Object.entries(alerts)) console.log(`  · ${k} (${v.length}) : ${v.map((r) => r.id).join(', ') || '—'}`);
    if (process.argv.includes('--md')) {
      console.log('\n| Module | Leçon | Niv. | Étapes | Jouées | Expl. | Démo | Pratique | Graine | Variantes | Prérequis | Erreurs fréq. |');
      console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
      for (const r of rows) console.log(`| ${r.module} | ${r.id} ${r.title} | ${r.level} | ${r.steps} | ${r.played} | ${r.explainChars} | ${r.demo} | ${r.practice} | ${r.seeded ? 'oui' : 'non'} | ${r.variants}/${r.knowledge} | ${r.prereq.join(', ') || '—'} | ${r.mistakes} |`);
    }
  }
}
