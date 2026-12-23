// PianoMaster — Niveaux, examens de fin de niveau et évaluation de départ (positionnement, sans enjeu)
// Les critères des examens sont fixés par le programme (Learning/Progression/levels.js) : aucun réglage personnel ne
// les modifie. Chaque passage est conservé ; un échec n'efface rien et l'examen peut être repassé à tout moment.

import { i18n, tx, COLON, PERCENT } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, el, modal, toast } from '../../Components/ui.js';
import { staffSvg } from '../../Components/staff.js';
import { theoryQuestions, theorySummary, placementAdvice } from '../../../Learning/Progression/placement-theory.js';
import { findLesson, pageOf } from '../../../Learning/Course/registry.js';
import { levelById } from '../../../Learning/Progression/levels.js';
import { diagnosticDialog } from '../../Components/progress-diagnostic.js';

/**
 * Partie « théorie » de l'évaluation de départ : questions à choix multiple, à la souris ou au clavier, sans jouer.
 * Résout { summary } (réponses validées), { skip: true } (théorie passée) ou { cancel: true } (évaluation annulée).
 */
function runTheory(targetId) {
  return new Promise((resolve) => {
    const qs = theoryQuestions(targetId, Math.floor(Math.random() * 1e6) + 1);
    if (!qs.length) return resolve({ skip: true });
    const body = el(`<div class="col" style="gap:12px">
      <p style="margin:0">${tx`<strong>Partie 1 — théorie, sans jouer</strong> (${qs.length} questions, du plus simple au plus exigeant). Répondez à la souris ou au clavier ; vous pouvez laisser une question sans réponse. <strong>Partie 2</strong> : les épreuves jouées. Les deux bilans sont présentés séparément : connaître une notion et savoir la jouer sont deux choses différentes.`}</p>
      ${qs.map((q, i) => `<fieldset class="card flat theory-q" style="padding:10px 12px;margin:0" data-q="${i}"><legend style="font-weight:600;padding:0 4px">${i + 1}. ${esc(q.prompt)} <span class="faint" style="font-weight:400;font-size:.85em">— ${esc(q.levelTitle)}</span></legend>
        ${q.staff ? `<div class="staff-host">${staffSvg(q.staff)}</div>` : ''}
        <div class="row wrap" style="gap:6px">${q.choices.map((c) => `<label class="chip" style="cursor:pointer"><input type="radio" name="theory-${i}" value="${esc(c)}"> ${esc(c)}</label>`).join('')}</div></fieldset>`).join('')}
    </div>`);
    const answers = (b) => qs.map((_, i) => b.querySelector(`input[name="theory-${i}"]:checked`)?.value ?? null);
    modal({
      title: tx('Évaluation de départ — théorie'), icon: 'book', wide: true, body,
      actions: [
        { label: tx('Passer la théorie'), kind: 'ghost', value: 'skip' },
        { label: tx('Valider et passer aux épreuves jouées'), kind: 'primary', icon: 'play', run: (b) => ({ summary: theorySummary(qs, answers(b)) }) },
      ],
      onClose: (v) => resolve(v == null ? { cancel: true } : v === 'skip' ? { skip: true } : v),
    });
  });
}

/** Bilan de théorie d'une évaluation de départ (enregistré avec le passage). */
function theoryBox(t) {
  if (!t) return `<p class="faint" style="margin:8px 0 0">${tx`Partie théorie : non passée.`}</p>`;
  return `<div style="margin-top:10px"><strong style="font-size:.92em">${tx`Théorie, sans jouer : ${t.correct} / ${t.total} réponse${t.total > 1 ? 's' : ''} juste${t.correct > 1 ? 's' : ''}${t.answered < t.total ? ` ${tx`(${t.total - t.answered} sans réponse)`}` : ''}</strong>`}
    <div class="row wrap" style="gap:6px;margin-top:6px">${t.byLevel.map((x) => `<span class="chip ${x.correct === x.total ? 'on' : ''}">${esc(levelById(x.levelId)?.title || x.levelTitle)}${COLON}${x.correct} / ${x.total}</span>`).join('')}</div>
    ${t.review.length ? `<p class="muted" style="margin:8px 0 4px;font-size:.9em">${tx`Leçons pour revoir les notions manquées :`}</p><div class="row wrap" style="gap:6px">${t.review.map((x) => `<button class="btn sm" data-golesson="${esc(x.lessonId)}">${icon('book', 13)}${esc(x.lessonTitle)}</button>`).join('')}</div>` : ''}</div>`;
}

// 2.0 : un niveau est validé quand chacune de ses épreuves a été réussie (passages différents admis) ; un niveau
// seulement « positionné » par l'évaluation de départ reste ouvert, avec ses épreuves restantes affichées
const STATUS = (l) => (l.validated ? { cls: 'on', text: tx('Validé') } : l.placed ? { cls: 'warn', text: tx`Positionné · ${l.partsPassed} / ${l.partsTotal} épreuves` } : l.unlocked ? { cls: 'warn', text: tx`En cours · ${l.partsPassed} / ${l.partsTotal} épreuves` } : { cls: '', text: tx('Verrouillé') });
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(i18n.locale, { dateStyle: 'short', timeStyle: 'short' }) : '');
const PART_TEXT = { passed: tx('réussie'), failed: tx('non réussie'), 'in-progress': tx('en cours'), 'not-started': tx('non commencée'), revalidate: tx('à revalider') };
/** État d'une épreuve, lisible : « réussie le 13/10 avec 100 % », « non réussie (2 essais, meilleur 62 %) »… */
const partStateText = (p) => (p.state === 'passed' ? tx`réussie le ${fmtDate(p.passedAt)} avec ${Math.round(p.passedAccuracy ?? p.best ?? 0)} %`
  : p.state === 'failed' ? tx`non réussie (${p.attempts} essai${p.attempts > 1 ? 's' : ''}, meilleur ${Math.round(p.best ?? 0)} %)`
    : p.state === 'revalidate' ? tx`à revalider : ${p.reason}` : PART_TEXT[p.state] || p.label);

export default {
  title: tx('Niveaux et examens'),
  async mount(view, ctx, params) {
    const data = await ctx.api('levels:status');
    const { status, levels, future, runs, announced } = data;
    const byId = Object.fromEntries(levels.map((l) => [l.id, l]));
    const st = Object.fromEntries(status.levels.map((l) => [l.id, l]));
    const current = status.current ? byId[status.current] : null;
    const curSt = current ? st[current.id] : null;
    const run = params.runId ? await ctx.api('exams:get', params.runId).catch(() => null) : null;

    const partRow = (p) => `<div class="track-row"><span class="name" style="white-space:normal">${esc(p.skill)} <span class="faint">${tx`— ${p.mode === 'play' ? tx('en mesure') : tx('mode Attente')}, ${p.accuracy} % minimum${p.speed < 1 ? tx`, vitesse ${Math.round(p.speed * 100)} %` : ''}`}</span></span></div>`;
    const runResult = (r) => {
      if (!r) return '';
      const placement = r.kind === 'placement';
      const latest = new Map(r.parts.map((p) => [p.part_index, p]));
      const title = placement
        ? tx`Évaluation de départ vers « ${esc(byId[r.target_level]?.title || r.target_level)} »`
        : tx`Examen du niveau ${esc(byId[r.level_id]?.title || r.level_id)}`;
      const verdict = !r.finished_at ? `<span class="chip warn">${placement ? tx('En pause') : tx('Non terminé')}</span>`
        : placement ? `<span class="chip on">${tx`Point de départ conseillé : ${esc(byId[r.result?.recommended]?.title || '—')}`}</span>`
          : r.passed ? `<span class="chip on">${tx`Réussi — niveau validé`}</span>` : `<span class="chip bad">${tx`Non validé`}</span>`;
      // évaluation de départ : compétences démontrées / à travailler, et le choix reste à l'élève
      const shown = placement ? r.plan.filter((_, i) => latest.get(i)?.passed) : [];
      const toWork = placement ? r.plan.filter((_, i) => latest.get(i) && !latest.get(i).passed) : [];
      // conseils explicites : raison du point de départ, points forts, écart théorie / jeu (règles : placement-theory.js)
      const advice = placement && r.finished_at ? placementAdvice(r.target_level, r.result, r.result?.theory, r.parts.length) : null;
      const adviceBox = advice ? `<div class="col" style="gap:6px;margin-top:10px" data-advice><p style="margin:0">${esc(advice.reason)}</p>
          ${advice.strengths.length ? `<div><strong style="font-size:.92em">${tx`Points forts</strong>`}<ul class="muted" style="margin:4px 0">${advice.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}
          ${advice.notes.map((n) => `<p class="muted" style="margin:0">${esc(n)}</p>`).join('')}</div>` : '';
      const placementBox = placement ? `${adviceBox}<div class="grid g-2" style="margin-top:10px">
          <div><strong style="font-size:.92em">${tx`Compétences démontrées</strong>`}<ul class="muted" style="margin:6px 0">${shown.map((p) => `<li>${esc(p.skill)}</li>`).join('') || `<li>${tx`— (aucune étape terminée)`}</li>`}</ul></div>
          <div><strong style="font-size:.92em">${tx`À travailler</strong>`}<ul class="muted" style="margin:6px 0">${toWork.map((p) => `<li>${esc(p.skill)}</li>`).join('') || `<li>${tx`Rien de particulier relevé.`}</li>`}</ul></div></div>
        ${theoryBox(r.result?.theory)}
        <p class="faint" style="margin:6px 0 0">${tx`Ce n'est ni un examen ni une certification : c'est un conseil. Les leçons déjà validées ne sont jamais effacées, et vous pouvez commencer où vous le souhaitez.`}</p>
        <div class="row wrap" style="margin-top:10px">${!r.finished_at ? `<button class="btn primary" data-resume="${r.id}">${icon('play', 15)}${tx`Reprendre l'évaluation`}</button>` : `<button class="btn primary" data-startat="${esc(r.result?.recommended || 'decouverte')}">${icon('play', 15)}${tx`Commencer au niveau conseillé`}</button>`}
          <button class="btn" data-startat="decouverte">${tx`Commencer au niveau Découverte`}</button><button class="btn ghost" data-goprog>${tx`Voir le programme`}</button></div>` : '';
      return `<div class="card" style="margin-bottom:18px;border-color:var(--accent)"><div class="card-head"><h2>${icon('trophy', 20)}${title}</h2><span class="spacer"></span>${verdict}</div>
        ${r.plan.map((p, i) => {
          const res = latest.get(i);
          // 2.0 : une épreuve réussie lors d'un passage précédent n'est pas reproposée ; elle reste réussie
          const kept = !res && (r.result?.skipped || []).includes(p.id);
          return `<div class="track-row"><span class="dot" style="background:${res ? (res.passed ? 'var(--success)' : 'var(--danger)') : kept ? 'var(--success)' : 'var(--text-faint)'}"></span><span class="name" style="white-space:normal">${tx`<strong>Épreuve ${i + 1}</strong> · ${esc(p.skill)}`}${res ? ` — ${Math.round(res.accuracy ?? 0)}${PERCENT}${res.reasons?.length ? ` <span class="faint">(${esc(res.reasons.join(' · '))})</span>` : ''}` : kept ? ` <span class="faint">${tx`— déjà réussie lors d'un passage précédent (conservée)`}</span>` : ` <span class="faint">${tx`— non passée`}</span>`}</span></div>`;
        }).join('')}
        ${!placement && r.finished_at && !r.passed && r.result?.remaining?.length ? `<p class="muted" style="margin:8px 0 0">${tx`Il reste à réussir : ${esc(r.result.remaining.map((id) => r.plan.find((p) => p.id === id)?.skill || id).join(', '))}. Le prochain passage ne proposera que ${r.result.remaining.length > 1 ? tx('ces épreuves') : tx('cette épreuve')}.`}</p>` : ''}
        ${placementBox}
        ${r.remediation?.length ? `<h3 style="margin:14px 0 6px;font-size:.95em">${tx`Exercices conseillés pour progresser`}</h3><div class="col" style="gap:6px">${r.remediation.map((x, i) => `<button class="btn sm" style="justify-content:flex-start" data-remedy="${i}">${icon(x.lesson ? 'book' : 'dumbbell', 14)}${esc(x.title)}</button>`).join('')}</div>` : ''}
        ${r.finished_at && !r.passed && !placement ? `<div class="row" style="margin-top:12px"><span class="spacer"></span><button class="btn primary" data-exam="${esc(r.level_id)}">${icon('restart', 15)}${tx`Repasser l'examen`}</button></div>` : ''}
      </div>`;
    };

    view.innerHTML = `<div class="page">
      ${runResult(run)}
      <section class="hero">
        <div style="flex:1">
          <h2>${current ? tx`Niveau en cours : ${esc(current.title)}` : tx('Tous les niveaux sont validés 🎓')}</h2>
          <p>${tx`${current ? `${esc(current.goal)} ${announced ? esc(`${announced.text}.`) : ''}` : tx('Bravo ! De nouveaux niveaux viendront compléter le programme.')} Chaque niveau se conclut par trois épreuves aux critères fixes. Une épreuve réussie le reste : un nouveau passage ne propose que les épreuves qui restent à réussir. Le niveau est validé quand les trois sont réussies, même lors de passages différents. L'évaluation de départ (ce n'est pas un examen) conseille un point de départ et ouvre des niveaux, sans les valider.`}</p>
          <div class="row wrap">${current ? `<button class="btn primary lg" data-exam="${esc(current.id)}">${icon('trophy', 18)}${curSt?.partsPassed ? tx`Reprendre l'examen « ${esc(current.title)} » (épreuve ${(curSt.nextPart ?? 0) + 1})` : tx`Passer l'examen « ${esc(current.title)} »`}</button>` : ''}
            <button class="btn lg" data-placement>${icon('target', 18)}${tx`Évaluation de départ`}</button>
            <button class="btn lg ghost" data-diagnostic>${icon('info', 18)}${tx`Comprendre ma progression`}</button></div>
        </div>
        <div class="col" style="align-items:center;gap:4px"><strong style="font-size:2.2em;font-family:var(--font-display)">${status.validatedCount} / ${levels.length}</strong><span class="muted">${tx`niveaux validés`}</span></div>
      </section>
      <div class="grid g-2">
        ${levels.map((l) => {
          const s = st[l.id];
          const badge = STATUS(s);
          return `<div class="stage-card" style="opacity:${s.unlocked ? 1 : 0.6}">
            <div class="row" style="margin-bottom:6px"><span class="chip">${tx`Niveau ${l.rank}`}</span><h2 style="margin:0;font-family:var(--font-display);font-size:1.15em">${esc(l.title)}</h2><span class="spacer"></span><span class="chip ${badge.cls}">${badge.text}</span></div>
            <p class="muted" style="margin:0 0 8px">${esc(l.goal)}</p>
            <p class="faint" style="margin:0 0 8px;font-size:.88em">${tx`Leçons du parcours validées : ${s.lessonsDone} / ${s.lessonsTotal}`}</p>
            <strong style="font-size:.9em">${tx`Épreuves de l'examen</strong>
            ${l.exam.map((p, i) => { const ps = s.parts[i]; return `<div class="track-row" data-part="${esc(p.id)}"><span class="dot" style="background:${ps.state === 'passed' ? 'var(--success)' : ps.state === 'failed' ? 'var(--danger)' : ps.state === 'in-progress' ? 'var(--accent)' : 'var(--text-faint)'}"></span><span class="name" style="white-space:normal">${esc(p.skill)} <span class="faint">${tx`— ${p.mode === 'play' ? tx('en mesure') : tx('mode Attente')}, ${p.accuracy} % minimum${p.speed < 1 ? tx`, vitesse ${Math.round(p.speed * 100)} %` : ''}`}</span><br><span class="chip state-${ps.state}" style="font-size:.8em" data-part-state="${ps.state}">${esc(partStateText(ps))}</span></span></div>`; }).join('')}`}
            <div class="row" style="margin-top:10px"><span class="spacer"></span>${s.unlocked ? `<button class="btn sm ${s.validated ? '' : 'primary'}" data-exam="${esc(l.id)}">${icon('trophy', 14)}${s.validated ? tx('Repasser l\'examen') : s.partsPassed ? tx`Épreuves restantes (${s.partsTotal - s.partsPassed})` : tx('Passer l\'examen')}</button>` : `<span class="faint" style="font-size:.86em">${icon('lock', 13)} ${tx`Validez d'abord le niveau précédent`}</span>`}</div>
          </div>`;
        }).join('')}
      </div>
      <p class="faint" style="margin-top:14px">${tx`Niveaux en préparation : ${esc(future.join(', '))}. Ils seront ajoutés lorsque leur contenu pédagogique sera prêt (aucun niveau vide n'est proposé).`}</p>
      <div class="card" style="margin-top:18px"><h2>${icon('clock', 20)}${tx`Historique des examens et évaluations`}</h2>
        ${runs.filter((r) => r.kind === 'exam' || r.result?.recommended).length ? runs.filter((r) => r.kind === 'exam' || r.result?.recommended).map((r) => `<div class="track-row" data-run="${r.id}" style="cursor:pointer"><span class="dot" style="background:${!r.finished_at ? 'var(--text-faint)' : r.kind === 'placement' || r.passed ? 'var(--success)' : 'var(--danger)'}"></span><span class="name">${esc(fmtDate(r.started_at))} · ${r.kind === 'placement' ? tx`Évaluation de départ vers ${esc(byId[r.target_level]?.title || '')} → conseillé : ${esc(byId[r.result?.recommended]?.title || '—')}` : tx`Examen ${esc(byId[r.level_id]?.title || r.level_id)} · ${!r.finished_at ? tx('non terminé') : r.passed ? tx('réussi') : tx('non validé')}`}</span>${icon('chevronRight', 16)}</div>`).join('')
          : `<p class="muted">${tx`Aucun examen passé pour l'instant.`}</p>`}
      </div>
    </div>`;

    const startPart = (res, i) => {
      const p = res.parts[i];
      return ctx.navigate('player', { exercise: p.spec, mode: p.mode, exam: { runId: res.runId, kind: res.kind, levelId: res.levelId || p.levelId, partIndex: i, total: res.parts.length, part: p }, returnTo: 'levels' });
    };

    view.addEventListener('click', async (e) => {
      try {
        if (e.target.closest('[data-diagnostic]')) return diagnosticDialog(ctx);
        const ex = e.target.closest('[data-exam]');
        if (ex) {
          const level = byId[ex.dataset.exam];
          const ls = st[level.id];
          const passed = ls.parts.filter((p) => p.state === 'passed');
          const remaining = ls.parts.filter((p) => p.state !== 'passed');
          // 2.0 : seules les épreuves restantes sont proposées ; « Tout repasser » est un choix explicite, sans perte
          const choice = await new Promise((resolve) => modal({
            title: tx`Examen « ${level.title} »`, icon: 'trophy', wide: true,
            body: `<p>${tx`Les critères (mode, mains, vitesse, précision, tolérance rythmique « normale ») sont fixés par le programme : vos réglages personnels ne s'appliquent pas. Une épreuve interrompue avant la fin peut être recommencée ; une épreuve terminée compte. Chaque passage propose d'autres notes quand l'exercice est tiré au hasard (mêmes critères).`}</p>
              ${level.exam.map((p, i) => `<div class="track-row"><span class="name" style="white-space:normal">${tx`<strong>Épreuve ${i + 1}</strong> · ${esc(p.skill)}`} <span class="chip state-${ls.parts[i].state}" style="font-size:.8em">${esc(partStateText(ls.parts[i]))}</span></span></div>`).join('')}
              <p class="${passed.length ? '' : 'faint'}">${passed.length && remaining.length ? tx`Les épreuves réussies sont conservées : ce passage ne propose que ${remaining.length > 1 ? tx`les ${remaining.length} épreuves restantes` : tx('l\'épreuve restante')}. Le niveau sera validé quand toutes seront réussies.` : passed.length ? tx('Toutes les épreuves sont déjà réussies : vous pouvez les repasser pour améliorer vos résultats (rien n\'est retiré).') : tx('Le niveau est validé quand les trois épreuves sont réussies (lors d\'un même passage ou de passages différents).')}</p>`,
            actions: [{ label: tx('Plus tard'), kind: 'ghost', value: null },
              ...(passed.length && remaining.length ? [{ label: tx('Tout repasser'), icon: 'restart', value: 'retake' }] : []),
              { label: remaining.length ? tx`Commencer l'épreuve ${remaining[0].index + 1}` : tx('Repasser l\'examen'), kind: 'primary', icon: 'play', value: remaining.length ? 'remaining' : 'retake' }],
            onClose: (v) => resolve(v),
          }));
          if (!choice) return;
          const res = await ctx.api('exams:start', level.id, { retake: choice === 'retake' });
          return startPart(res, res.startIndex ?? 0);
        }
        if (e.target.closest('[data-placement]')) {
          const body = `<p>${tx`<strong>Ce n'est pas un examen</strong> : l'évaluation de départ vous aide à choisir où commencer. Choisissez le niveau que vous souhaitez évaluer ; elle vérifie, étape par étape, une compétence clé de chaque niveau précédent, du plus simple au plus exigeant, et s'arrête à la première difficulté.`}</p>
            <ul class="muted"><li>${tx`Partie 1 : quelques questions de théorie, sans jouer, à la souris (vous pouvez la passer). Partie 2 : les épreuves jouées.`}</li>
            <li>${tx`Chaque étape est expliquée avant de commencer ; vous pouvez faire une pause entre deux étapes et reprendre plus tard (page Niveaux).`}</li>
            <li>${tx`Sans clavier MIDI, jouez avec le clavier de l'ordinateur ou la souris ; les étapes « en mesure » demandent un peu plus de précision rythmique.`}</li>
            <li>${tx`À la fin : un point de départ conseillé, les compétences démontrées et celles à travailler. Vous décidez ensuite ; rien n'est effacé.`}</li></ul>
            <label class="field">${tx`Niveau à évaluer`}<select class="select" data-target>${levels.map((l) => `<option value="${esc(l.id)}">${esc(`${l.rank}. ${l.title}`)}</option>`).join('')}</select></label>`;
          const target = await new Promise((resolve) => {
            const m = modal({ title: tx('Évaluation de départ'), icon: 'target', wide: true, body, actions: [{ label: tx('Annuler'), kind: 'ghost', value: null }, { label: tx('Commencer'), kind: 'primary', icon: 'play', run: (b) => b.querySelector('[data-target]').value }], onClose: (v) => resolve(v) });
            m.body.querySelector('[data-target]').value = levels[Math.min(levels.length - 1, 2)].id;
          });
          if (!target) return;
          const theory = await runTheory(target);
          if (theory.cancel) return;
          if (theory.summary) toast(tx`Théorie : ${theory.summary.correct} / ${theory.summary.total}. Place aux épreuves jouées.`, { kind: 'success', timeout: 2500 });
          const res = await ctx.api('placement:start', target, theory.summary || null);
          if (!res.parts.length) { toast(tx('Le niveau Découverte ne demande aucun test : vous pouvez commencer directement.'), { kind: 'success' }); return; }
          return startPart(res, 0);
        }
        const resume = e.target.closest('[data-resume]');
        if (resume && run) {
          const latest = new Map(run.parts.map((p) => [p.part_index, p]));
          const next = run.plan.findIndex((_, i) => !latest.get(i));
          return startPart({ runId: run.id, kind: run.kind, levelId: run.level_id, parts: run.plan }, Math.max(0, next));
        }
        const at = e.target.closest('[data-startat]');
        if (at) return ctx.navigate('path', { level: at.dataset.startat });
        if (e.target.closest('[data-goprog]')) return ctx.navigate('modules');
        const gl = e.target.closest('[data-golesson]');
        if (gl) { const f = findLesson(gl.dataset.golesson); if (f) return ctx.navigate(pageOf(f.course), { course: f.course, lesson: f.lesson.id }); }
        const remedy = e.target.closest('[data-remedy]');
        if (remedy && run) {
          const x = run.remediation[Number(remedy.dataset.remedy)];
          if (x.lesson) return ctx.navigate('player', { lesson: x.lesson, returnTo: 'levels' });
          return ctx.navigate('player', { exercise: x.spec, mode: x.mode, speed: x.speed, returnTo: 'levels', returnParams: { runId: run.id } });
        }
        const r = e.target.closest('[data-run]');
        if (r) return ctx.navigate('levels', { runId: Number(r.dataset.run) });
      } catch (err) {
        ctx.error(err);
      }
    });
    if (run) view.scrollTop = 0;
    // arrivée depuis l'accueil (« Faire l'évaluation de départ »)
    if (params.placement) view.querySelector('[data-placement]')?.click();
  },
};
