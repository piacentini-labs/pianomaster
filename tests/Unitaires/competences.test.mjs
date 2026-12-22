// 1.4 — Carte des compétences (capacités distinctes, prérequis, états) et recommandations explicables.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPETENCIES, DOMAINS, CAPACITIES, stepCapacity, competenciesFor, competencyLevel, competencyOf, competencyState,
  competencyMap, resultCapacity, COMPETENCY_RULES,
} from '../../src/Learning/Progression/competencies.js';
import { recommend, RECOMMEND_RULES } from '../../src/Learning/Progression/recommend.js';
import { allCourseLessons, findLesson } from '../../src/Learning/Course/registry.js';
import { lessonSteps, identicalStep } from '../../src/Learning/Course/course.js';
import { fullCatalog } from '../../src/MIDI/Library/catalog.js';

const FAMILY = { know: 'know', read: 'read', play: 'play', decode: 'play', hear: 'hear', imitate: 'imitate' };
const TODAY = '2026-10-20';
const at = (d, h = 10) => `2026-10-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00.000Z`;
/** Résultat d'étape fictif, tel que l'enregistre la page des leçons (capacité dans le détail depuis la 1.4). */
const r = (lesson, capacity, outcome, d, h = 10) => ({ skill: `${lesson}:x`, activity: `lecon:${lesson}`, outcome, at: at(d, h), detail: { capacity } });

const occurring = (() => {
  const seen = new Set();
  for (const { lesson } of allCourseLessons()) for (let s = 1; s <= 12; s++) for (const st of lessonSteps(lesson, s)) seen.add(`${lesson.id}:${stepCapacity(st)}`);
  return seen;
})();

test('couverture : chaque capacité réellement exercée par une leçon fait progresser au moins une compétence, et aucune preuve n\'est fictive', () => {
  const unmapped = [...occurring].filter((k) => { const [l, c] = k.split(':'); return !competenciesFor(l, c).length; });
  assert.deepEqual(unmapped, []);
  const phantom = COMPETENCIES.flatMap((c) => c.evidence.map((e) => e.join(':')).filter((k) => !occurring.has(k)).map((k) => `${c.id} ← ${k}`));
  assert.deepEqual(phantom, [], 'preuve déclarée mais jamais produite par la leçon');
  // chaque leçon du programme est rattachée à au moins une compétence
  for (const { lesson } of allCourseLessons()) assert.ok(COMPETENCIES.some((c) => c.evidence.some(([l]) => l === lesson.id)), lesson.id);
});

test('une compétence = une seule capacité ; domaines et capacités définis ; identifiants uniques', () => {
  assert.equal(new Set(COMPETENCIES.map((c) => c.id)).size, COMPETENCIES.length);
  for (const c of COMPETENCIES) {
    assert.ok(CAPACITIES[c.capacity], c.id);
    assert.ok(DOMAINS.some((d) => d.id === c.domain), c.id);
    for (const [, cap] of c.evidence) assert.equal(FAMILY[cap], c.capacity, `${c.id} : preuve ${cap} hors de la capacité ${c.capacity}`);
  }
  for (const d of DOMAINS) assert.ok(COMPETENCIES.some((c) => c.domain === d.id), d.id);
});

test('prérequis : existants, sans cycle, jamais plus difficiles que la compétence qui les suppose', () => {
  for (const c of COMPETENCIES) {
    for (const id of c.requires) {
      const p = competencyOf(id);
      assert.ok(p, `${c.id} → ${id} inconnu`);
      assert.ok(competencyLevel(p) <= competencyLevel(c), `${c.id} (niveau ${competencyLevel(c)}) suppose ${id} (niveau ${competencyLevel(p)})`);
    }
  }
  const state = new Map();
  const visit = (id, path) => {
    if (state.get(id) === 'done') return;
    assert.notEqual(state.get(id), 'open', `cycle : ${[...path, id].join(' → ')}`);
    state.set(id, 'open');
    for (const p of competencyOf(id).requires) visit(p, [...path, id]);
    state.set(id, 'done');
  };
  for (const c of COMPETENCIES) visit(c.id, []);
});

test('capacité d\'une étape : écouter, lire, jouer et reproduire sont distingués', () => {
  assert.equal(stepCapacity({ type: 'choice', prompt: '?' }), 'know');
  assert.equal(stepCapacity({ type: 'choice', staff: {} }), 'read');
  assert.equal(stepCapacity({ type: 'choice', listen: [60] }), 'hear');
  assert.equal(stepCapacity({ type: 'choice', listenRhythm: { pattern: [1], bpm: 60 } }), 'hear');
  assert.equal(stepCapacity({ type: 'rhythm', pattern: [1] }), 'decode');
  assert.equal(stepCapacity({ type: 'rhythm', pattern: [1], byEar: true }), 'imitate');
  assert.equal(stepCapacity({ type: 'seq', notes: [60], listen: [60] }), 'imitate');
  assert.equal(stepCapacity({ type: 'note', pc: 0, staff: {} }), 'decode');
  assert.equal(stepCapacity({ type: 'note', pc: 0 }), 'play');
});

test('capacités séparées : lire la note sur la portée ne valide pas « la jouer » ; reconnaître un rythme ne valide pas « le taper »', () => {
  const reads = [1, 1, 3, 3, 9].map((d) => r('solf-01', 'read', 'immediate', d));
  const map = new Map(competencyMap(reads, TODAY).map((c) => [c.id, c]));
  assert.notEqual(map.get('lire-cle-sol').state, 'undiscovered');
  assert.equal(map.get('jouer-cle-sol').state, 'undiscovered');
  const hears = [1, 1, 2, 2].map((d) => r('ry-03', 'hear', 'immediate', d));
  const m2 = new Map(competencyMap(hears, TODAY).map((c) => [c.id, c]));
  assert.notEqual(m2.get('rythme-entendre').state, 'undiscovered');
  assert.equal(m2.get('rythme-simple-jouer').state, 'undiscovered');
  assert.equal(m2.get('rythme-reproduire').state, 'undiscovered');
});

test('états : non découverte → en apprentissage → pratiquée → récemment réussie → consolidée ; critères explicites', () => {
  const st = (list, today = '2026-10-10') => competencyState(list, today);
  const ok = (d, h) => ({ at: at(d, h), outcome: 'immediate' });
  assert.equal(st([]).state, 'undiscovered');
  assert.equal(st([ok(1)]).state, 'learning', 'une réussite ne suffit jamais');
  assert.equal(st([ok(1, 9), ok(1, 10), ok(1, 11)], '2026-10-01').state, 'practiced', 'plusieurs réussites le même jour');
  const succeeded = st([ok(1), ok(2), ok(2, 11)], '2026-10-02');
  assert.equal(succeeded.state, 'succeeded');
  assert.match(succeeded.reason, /2 jours/);
  const consolidated = st([ok(1), ok(4), ok(8), ok(8, 11)], '2026-10-08');
  assert.equal(consolidated.state, 'consolidated');
  // trois jours mais en moins d'une semaine : pas encore consolidée
  assert.equal(st([ok(1), ok(2), ok(3)], '2026-10-03').state, 'succeeded');
  // réussites aidées (indice, correction) : jamais « consolidée »
  assert.notEqual(st([1, 4, 8, 12].map((d) => ({ at: at(d), outcome: 'hint' })), '2026-10-12').state, 'consolidated');
});

test('à réviser : échéance de répétition espacée dépassée, ou deux erreurs de suite — jamais pour une erreur isolée', () => {
  const ok = (d) => ({ at: at(d), outcome: 'immediate' });
  const base = [ok(1), ok(4), ok(8), ok(8)];
  assert.equal(competencyState(base, '2026-10-12').state, 'consolidated');
  const late = competencyState(base, '2026-10-20');
  const interval = COMPETENCY_RULES.intervals[3];
  assert.equal(late.state, 'review', `pas pratiquée depuis 12 jours (intervalle ${interval} j)`);
  assert.match(late.reason, /12 jours/);
  const isolated = competencyState([...base, { at: at(9), outcome: 'failed' }], '2026-10-09');
  assert.notEqual(isolated.state, 'review', 'une erreur isolée ne fait pas basculer');
  const decline = competencyState([...base, { at: at(9), outcome: 'failed' }, { at: at(9, 11), outcome: 'corrected' }], '2026-10-09');
  assert.equal(decline.state, 'review');
  assert.equal(decline.declining, true);
  // l'historique est conservé
  assert.equal(decline.failed, 1);
  assert.equal(decline.attempts, 6);
});

test('résultats antérieurs à la 1.4 : capacité estimée (signalée), jamais présentée comme mesurée', () => {
  const legacy = resultCapacity({ skill: 'or-05:choice', activity: 'lecon:or-05', outcome: 'immediate', at: at(1) });
  assert.deepEqual(legacy, { lesson: 'or-05', capacity: 'hear', estimated: true });
  const measured = resultCapacity({ skill: 'solf-01:choice', detail: { capacity: 'read' } });
  assert.equal(measured.estimated, false);
  assert.equal(resultCapacity({ skill: 'inconnue:choice' }), null);
  const map = competencyMap([{ skill: 'or-05:choice', activity: 'lecon:or-05', outcome: 'immediate', at: at(1) }], TODAY);
  assert.equal(map.find((c) => c.id === 'intervalles-entendre').estimated, true);
  // les activités qui ne sont pas des leçons (révision, jeux) n'entrent pas dans la carte
  assert.ok(competencyMap([{ skill: 'x', activity: 'jeu:detective', outcome: 'immediate', at: at(1) }], TODAY).every((c) => c.state === 'undiscovered'));
});

// ——— Recommandations : profils fictifs (aucune base) ———
const progressOf = (...ids) => Object.fromEntries(ids.map((id) => [id, { completed: true, best_accuracy: 90 }]));
const first = { course: 'bases', lesson: 'ba-01', title: findLesson('ba-01').lesson.title, level: 0 };
const catalog = fullCatalog().map(({ build, ...p }) => p);
const days = (lesson, cap, list) => list.map(([d, o = 'immediate', h = 10]) => r(lesson, cap, o, d, h));

test('profil neuf : aucune conclusion, l\'ordre du programme est proposé', () => {
  const out = recommend({ map: competencyMap([], TODAY), firstLesson: first, catalog });
  assert.equal(out.enoughData, false);
  assert.equal(out.items[0].rule, 'R0');
  assert.equal(out.items[0].lesson.lesson, 'ba-01');
  assert.match(out.items[0].reason, /aucune conclusion/);
  // deux réponses ne suffisent pas non plus
  const two = recommend({ map: competencyMap(days('cours-01', 'know', [[1], [1, 'failed']]), TODAY), firstLesson: first });
  assert.equal(two.enoughData, false);
});

test('débutant qui progresse : nouvelles compétences dont les prérequis sont assurés, dans des domaines variés', () => {
  const acts = [...days('cours-01', 'know', [[10], [10, 'immediate', 11], [12]]), ...days('cours-01', 'play', [[10], [10, 'immediate', 11], [12]])];
  const out = recommend({ map: competencyMap(acts, '2026-10-12'), lessonProgress: progressOf('cours-01'), catalog });
  assert.equal(out.enoughData, true);
  const news = out.items.filter((x) => x.rule === 'R4');
  assert.ok(news.length >= 1);
  assert.ok(news.some((x) => x.competency === 'notes-noms' || x.competency === 'cinq-doigts-jouer' || x.competency === 'hauteurs-entendre'));
  for (const x of news) {
    const c = competencyOf(x.competency);
    assert.ok(c.requires.every((p) => ['clavier-savoir', 'clavier-jouer'].includes(p)), `${c.id} : prérequis non assurés`);
    assert.match(x.reason, /Prérequis assurés|Aucun prérequis/);
  }
  assert.equal(new Set(news.map((x) => competencyOf(x.competency).domain)).size, news.length, 'domaines variés');
});

test('difficulté persistante : leçon préparatoire si un prérequis n\'est pas assuré, sinon leçon plus simple', () => {
  // clé de fa : 5 essais, 4 non réussis — la lecture en clé de fa (prérequis) n'a jamais été travaillée
  const struggling = days('solf-02', 'decode', [[10, 'failed'], [10, 'failed', 11], [11, 'corrected'], [11, 'failed', 11], [12]]);
  // la clé de sol (autre prérequis, plus fondamental) est assurée : sinon c'est elle qui serait proposée d'abord
  const base = [...days('cours-01', 'know', [[10], [11], [12]]), ...days('solf-01', 'decode', [[10], [11], [12]])];
  const out = recommend({ map: competencyMap([...base, ...struggling], '2026-10-12'), catalog });
  const prep = out.items.find((x) => x.rule === 'R2');
  assert.ok(prep, JSON.stringify(out.items.map((x) => x.rule)));
  assert.equal(prep.kind, 'prepare');
  assert.equal(prep.lesson.lesson, 'solf-02', 'la lecture en clé de fa s\'apprend dans solf-02 (étapes « lire »)');
  assert.match(prep.reason, /Lire les notes en clé de fa/);
  // mêmes difficultés, mais lecture en clé de fa et en clé de sol assurées → leçon la plus simple de la compétence
  const secured = days('solf-02', 'read', [[10], [11], [12]]);
  const out2 = recommend({ map: competencyMap([...base, ...struggling, ...secured], '2026-10-12'), catalog });
  const easier = out2.items.find((x) => x.rule === 'R2');
  assert.equal(easier.kind, 'easier');
  assert.match(easier.reason, /prérequis sont assurés/);
});

test('une erreur isolée ne déclenche ni rattrapage ni jugement', () => {
  const acts = [...days('cours-04', 'play', [[10], [10, 'failed', 11], [11]]), ...days('cours-01', 'know', [[10], [11], [12]])];
  const out = recommend({ map: competencyMap(acts, '2026-10-12'), catalog });
  assert.ok(!out.items.some((x) => x.rule === 'R2'));
});

test('révision : une compétence qui décline passe en tête, avec sa raison', () => {
  const acts = [...days('or-05', 'hear', [[1], [4], [8], [8, 'immediate', 11], [12, 'failed'], [12, 'failed', 11]]), ...days('cours-01', 'know', [[10], [11], [12]])];
  const out = recommend({ map: competencyMap(acts, '2026-10-12'), catalog });
  assert.equal(out.items[0].rule, 'R1');
  assert.equal(out.items[0].competency, 'intervalles-entendre');
  assert.match(out.items[0].reason, /2 dernières réponses/);
});

test('répertoire : un morceau du catalogue pour une compétence réussie ; toutes les propositions sont justifiées et ouvrables', () => {
  const acts = [...days('acc-01', 'decode', [[1], [3], [9], [9, 'immediate', 11]]), ...days('cours-01', 'know', [[9], [10]])];
  const out = recommend({ map: competencyMap(acts, '2026-10-10'), catalog, max: 6 });
  const piece = out.items.find((x) => x.rule === 'R5');
  assert.ok(piece, 'un morceau proposé');
  assert.ok(catalog.some((p) => p.id === piece.piece.id));
  for (const x of out.items) {
    assert.ok(x.reason && x.reason.length > 20, x.title);
    if (x.lesson) assert.ok(findLesson(x.lesson.lesson), x.lesson.lesson);
  }
  assert.ok(out.items.length <= 6);
  assert.equal(RECOMMEND_RULES.minResults, 6);
});

test('documentation : chaque compétence figure dans competences-et-recommandations.md (table générée, à jour)', async () => {
  const fs = await import('node:fs');
  const doc = fs.readFileSync(new URL('../../docs/competences-et-recommandations.md', import.meta.url), 'utf8');
  for (const c of COMPETENCIES) assert.ok(doc.includes(`\`${c.id}\``), `${c.id} absente de la documentation (relancer scripts/Audit/carte-competences.mjs)`);
  assert.match(doc, new RegExp(`${COMPETENCIES.length} compétences`));
});

test('leçons : jamais deux fois la même question dans une même séance (toutes les leçons, 100 graines)', () => {
  for (const { lesson } of allCourseLessons()) {
    for (let s = 1; s <= 100; s++) {
      const st = lessonSteps(lesson, s);
      const dup = st.findIndex((a, i) => st.slice(0, i).some((b) => identicalStep(a, b)));
      assert.equal(dup, -1, `${lesson.id}, graine ${s} : « ${st[dup]?.prompt} » posée deux fois`);
    }
  }
});
