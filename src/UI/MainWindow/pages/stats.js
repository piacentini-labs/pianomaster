// PianoMaster — Statistiques et tableau de bord
// Deux lectures distinctes (1.2) : l'historique complet (rien n'est effacé) et la maîtrise actuelle, calculée sur les
// séances récentes (Learning/Statistics/mastery.js) — une erreur ancienne ne pénalise plus une note désormais acquise.

import { icon } from '../../Icons/icons.js';
import { esc, barChart, lineChart, confirmDialog, toast } from '../../Components/ui.js';
import { lastDays, errorPitchTotals } from '../../../Learning/Statistics/stats.js';
import { ERROR_TYPES } from '../../../Learning/Evaluation/evaluator.js';
import { formatDuration, noteName } from '../../../Piano/Notes/notes.js';
import { findLesson, pageOf } from '../../../Learning/Course/registry.js';
import { SKILL_STATUS, SKILL_RULES } from '../../../Learning/Statistics/skills.js';
import { gameTitle } from '../../../Learning/Games/games.js';

const SKILL_CHIP = { mastered: 'on', progress: 'warn', fragile: 'bad', new: '' };
const MODE_LABEL = { listen: 'Écoute', wait: 'Attente', play: 'Jeu' };
const HAND_LABEL = { R: 'MD', L: 'MG', both: '2 mains', none: '—' };
const STATUS_CHIP = { struggling: 'bad', progress: 'warn', new: '', none: '', mastered: 'on' };
const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)} %`);

/** Mesures consécutives regroupées en passages (3, 4, 5, 9 → [3–5], [9]). */
function passages(measures) {
  const out = [];
  for (const m of [...measures].sort((a, b) => a - b)) {
    const last = out[out.length - 1];
    if (last && m === last[1] + 1) last[1] = m; else out.push([m, m]);
  }
  return out;
}

export default {
  title: 'Statistiques',
  async mount(view, ctx) {
    const [bundle, sessions, mastery, skillData, games] = await Promise.all([ctx.api('stats:bundle'), ctx.api('sessions:list', { limit: 1000 }), ctx.api('stats:mastery', {}),
      ctx.api('skills:overview').catch(() => ({ skills: [], lessons: {} })), ctx.api('games:list', {}).catch(() => [])]);
    const { summary, progress } = bundle;
    const s = ctx.settings;
    let range = 30;

    const render = () => {
      const days = lastDays(summary.days, range);
      const fmtDay = (d) => (range > 14 ? d.slice(8, 10) : ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'][new Date(`${d}T12:00:00`).getDay()]);
      const history = errorPitchTotals(sessions).slice(0, 12);
      const maxHist = Math.max(1, ...history.map((e) => e[1]));
      const worked = ctx.pieces.filter((p) => progress[p.id]).sort((a, b) => (progress[b.id].last_session_at || '').localeCompare(progress[a.id].last_session_at || ''));
      const byCategory = {};
      for (const ses of sessions) {
        const p = ctx.piece(ses.piece_id);
        const cat = p ? p.genre || 'Sans genre' : ses.exercise ? 'Exercices' : 'Autres';
        byCategory[cat] = (byCategory[cat] || 0) + ses.duration;
      }
      const cats = Object.entries(byCategory).sort((a, b) => b[1] - a[1]).slice(0, 8);
      const maxCat = Math.max(1, ...cats.map((c) => c[1]));
      const nn = (p) => noteName(p, { lang: s.general.noteNames, octaveStyle: s.general.octaveStyle });
      const perf = mastery.performance;
      const toWork = mastery.pitches.filter((m) => ['struggling', 'progress'].includes(m.status) || (m.status === 'new' && m.recent != null && m.recent < 0.7)).slice(0, 10);
      const acquired = mastery.pitches.filter((m) => m.status === 'mastered');
      const overcame = acquired.filter((m) => m.overcame);
      const legacyOnly = mastery.pitches.filter((m) => m.status === 'none' && m.historyErrors > 0).length;
      const types = Object.entries(mastery.errorTypes.recent).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
      const maxType = Math.max(1, ...types.map((t) => t[1]));
      const exercises = mastery.exercises.slice(0, 8);
      // compétences des leçons (résultats détaillés) agrégées par leçon, les plus fragiles d'abord
      const lessonRows = Object.entries(skillData.lessons).map(([id, st]) => { const f = findLesson(id); return f ? { id, course: f.course, title: f.lesson.title, ...st } : null; })
        .filter(Boolean).sort((a, b) => SKILL_STATUS[a.status].order - SKILL_STATUS[b.status].order || (a.recent ?? 1) - (b.recent ?? 1));
      const gameRows = Object.values(games.reduce((acc, g) => { const k = g.game; acc[k] = acc[k] || { title: gameTitle(k), count: 0, best: 0, total: g.total }; acc[k].count++; if (g.score >= acc[k].best) { acc[k].best = g.score; acc[k].total = g.total; } return acc; }, {}));
      const handRow = (h, label) => {
        const m = mastery.hands[h];
        return `<div class="row" style="margin:6px 0"><strong style="width:110px">${label}</strong><span class="chip ${STATUS_CHIP[m.status]}">${esc(m.label)}</span><span class="spacer"></span><span class="muted">${m.recent == null ? 'pas encore de données' : `récent ${pct(m.recent)} · historique ${pct(m.lifetime.accuracy)}`}</span></div>`;
      };

      view.innerHTML = `<div class="page">
        <div class="grid g-4" style="margin-bottom:18px">
          ${[
            ['clock', formatDuration(summary.totalTime), 'Temps de pratique total'],
            ['music', `${summary.sessionCount}`, `Séances · ${summary.pieceCount} morceau(x) travaillé(s)`],
            ['target', perf.recent != null ? `${Math.round(perf.recent)} %` : '—', `Précision récente (${perf.recentCount} dernières séances) · historique ${perf.lifetime != null ? `${Math.round(perf.lifetime)} %` : '—'}`],
            ['flame', `${summary.bestStreak} j`, `Meilleure série · actuelle ${summary.streak} j`],
          ].map(([ic, v, l]) => `<div class="card stat-card"><span class="stat-ic">${icon(ic, 22)}</span><div class="stat"><span class="v">${v}</span><span class="l">${l}</span></div></div>`).join('')}
        </div>
        <div class="row" style="margin-bottom:12px"><div class="seg" data-range>${[7, 30, 90].map((r) => `<button data-r="${r}" class="${r === range ? 'on' : ''}">${r} jours</button>`).join('')}</div><span class="spacer"></span><span class="muted">Vitesse maximale atteinte : <strong>${Math.round((summary.maxSpeed || 0) * 100)} %</strong></span></div>
        <div class="grid g-2">
          <div class="card"><h2>${icon('chart', 20)}Temps de pratique (minutes)</h2>${barChart(days.map((d) => ({ label: fmtDay(d.day), value: Math.round(d.seconds / 60), title: `${d.day} : ${Math.round(d.seconds / 60)} min · ${d.sessions} séance(s)` })), { goal: s.stats.dailyGoalMinutes, format: (v) => `${Math.round(v)}`, width: 620, height: 210 })}</div>
          <div class="card"><h2>${icon('target', 20)}Précision</h2>${lineChart(days.map((d) => ({ label: fmtDay(d.day), value: d.accuracy })), { width: 620, height: 210 })}</div>
        </div>
        <div class="grid g-2" style="margin-top:18px">
          <div class="card"><h2>${icon('alert', 20)}Notes à travailler <span class="faint" style="font-weight:400;font-size:.8em">maîtrise actuelle</span></h2>
            ${toWork.length ? toWork.map((m) => `<div class="row" style="margin:6px 0"><strong style="width:70px">${esc(nn(m.pitch))}</strong><span class="chip ${STATUS_CHIP[m.status]}" style="width:110px;justify-content:center">${esc(m.label)}</span><div class="progress" style="flex:1;height:10px" title="Réussite récente : ${pct(m.recent)}"><i style="width:${Math.round((m.recent ?? 0) * 100)}%"></i></div><span class="muted" style="width:46px;text-align:right">${pct(m.recent)}</span><button class="btn sm" data-train="${m.pitch}" title="Exercice de lecture ciblé sur cette note">${icon('dumbbell', 14)}S'entraîner</button></div>`).join('')
              : `<p class="muted">${mastery.pitches.length ? 'Aucune note fragile actuellement.' : 'Pas encore assez de données. Jouez en mode Attente ou Jeu pour que PianoMaster repère vos difficultés.'}</p>`}
            <p class="faint" style="font-size:.86em;margin:10px 0 0">Une note est « acquise » après au moins ${mastery.rules.confirmations} séances réussies à ${Math.round(mastery.rules.acquired * 100)} % ou plus, et une réussite récente d'au moins ${Math.round(mastery.rules.recentMin * 100)} % sur au moins ${mastery.rules.windowVolume} notes jouées (les séances les plus récentes comptent davantage). ${acquired.length ? `Notes acquises : ${acquired.length}.` : ''}${overcame.length ? ` Difficultés surmontées : ${overcame.slice(0, 8).map((m) => esc(nn(m.pitch))).join(', ')} 🎉` : ''}${legacyOnly ? ` ${legacyOnly} note(s) n'ont que des erreurs anciennes (avant la version 1.2) : elles seront réévaluées à votre prochaine séance.` : ''}</p>
          </div>
          <div class="card"><h2>${icon('hand', 20)}Mains et nature des erreurs</h2>
            ${handRow('R', 'Main droite')}${handRow('L', 'Main gauche')}
            <hr class="sep"><strong style="font-size:.92em">Nature des erreurs <span class="faint" style="font-weight:400">(20 dernières séances)</span></strong>
            ${types.length ? types.map(([k, v]) => `<div class="row" style="margin:6px 0"><span style="width:150px">${esc(ERROR_TYPES[k] || k)}</span><div class="progress" style="flex:1;height:10px"><i style="width:${(v / maxType) * 100}%;background:linear-gradient(90deg,var(--warning),var(--danger))"></i></div><span class="muted" style="width:40px;text-align:right" title="Historique complet : ${mastery.errorTypes.lifetime[k] || 0}">${v}</span></div>`).join('')
              : '<p class="muted" style="margin:6px 0 0">Aucune erreur récente enregistrée.</p>'}
          </div>
        </div>
        <div class="grid g-2" style="margin-top:18px">
          <div class="card"><h2>${icon('dumbbell', 20)}Exercices et leçons</h2>
            ${exercises.length ? exercises.map((x) => `<div class="row" style="margin:6px 0"><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(x.title)}">${esc(x.title)}</span><span class="chip ${STATUS_CHIP[x.status]}">${esc(x.label)}</span><span class="muted" style="width:46px;text-align:right">${pct(x.recent)}</span>${x.exercise ? `<button class="btn sm" data-ex="${esc(JSON.stringify(x.exercise))}">${icon('restart', 14)}Refaire</button>` : ''}</div>`).join('')
              : '<p class="muted">Les exercices réalisés apparaîtront ici avec leur maîtrise.</p>'}
          </div>
          <div class="card"><h2>${icon('layers', 20)}Temps par catégorie</h2>
            ${cats.length ? cats.map(([c, sec]) => `<div class="row" style="margin:6px 0"><span style="width:140px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c)}</span><div class="progress" style="flex:1;height:10px"><i style="width:${(sec / maxCat) * 100}%"></i></div><span class="muted" style="width:70px;text-align:right">${formatDuration(sec)}</span></div>`).join('') : '<p class="muted">Aucune séance enregistrée.</p>'}
          </div>
        </div>
        <div class="grid g-2" style="margin-top:18px">
          <div class="card"><h2>${icon('book', 20)}Compétences des leçons <span class="faint" style="font-weight:400;font-size:.8em">maîtrise actuelle</span></h2>
            ${lessonRows.length ? `${lessonRows.slice(0, 10).map((x) => `<div class="row" style="margin:6px 0"><span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${esc(x.title)}">${esc(x.title)}</span><span class="chip ${SKILL_CHIP[x.status]}">${esc(SKILL_STATUS[x.status].label)}</span><span class="muted" style="width:150px;text-align:right" title="Réussites du premier coup / avec indice / après correction / non réussies">${x.immediate} · ${x.hint} · ${x.corrected} · ${x.failed}</span><button class="btn sm" data-lesson-go="${esc(x.course)}|${esc(x.id)}">${icon('restart', 14)}Revoir</button></div>`).join('')}
              <p class="faint" style="font-size:.86em;margin:10px 0 0">Chiffres : réussites du premier coup · avec indice · après correction · non réussies. Une compétence est « acquise » après au moins ${SKILL_RULES.minAutonomous} réussites autonomes sur ${SKILL_RULES.minDays} jours différents, avec une réussite récente d'au moins ${Math.round(SKILL_RULES.masteredRate * 100)} %.</p>`
              : '<p class="muted">Les résultats détaillés des leçons (réussite du premier coup, avec indice, après correction) apparaîtront ici.</p>'}
          </div>
          <div class="card"><h2>${icon('sparkles', 20)}Jeux et défis</h2>
            ${gameRows.length ? gameRows.map((g) => `<div class="row" style="margin:6px 0"><span style="flex:1">${esc(g.title)}</span><span class="muted">${g.count} partie${g.count > 1 ? 's' : ''} · meilleur ${g.best} / ${g.total}</span></div>`).join('') : '<p class="muted">Les résultats des jeux musicaux apparaîtront ici.</p>'}
            <hr class="sep"><div class="row"><span style="flex:1">Défis du jour réussis</span><strong>${bundle.challengesDone ?? '—'}</strong></div>
            <div class="row"><span style="flex:1">Défis de la semaine accomplis</span><strong>${bundle.weeklyDone ?? '—'}</strong></div>
          </div>
        </div>
        <div class="card" style="margin-top:18px"><h2>${icon('trophy', 20)}Progression par morceau</h2>
          ${worked.length ? `<div class="table"><div class="thead" style="grid-template-columns:2fr 1fr 110px 110px 80px 220px"><span>Morceau</span><span>Progression</span><span>Meilleure précision</span><span>Temps</span><span>Séances</span><span>Passages à travailler</span></div>
            ${worked.map((p) => {
              const pr = progress[p.id];
              const hard = passages(pr.hard_measures || []);
              return `<div class="trow" data-piece="${p.id}" style="grid-template-columns:2fr 1fr 110px 110px 80px 220px;height:50px"><div class="cell"><span class="t">${esc(p.title)}</span></div><div class="cell"><div class="progress"><i style="width:${Math.min(100, pr.progress)}%"></i></div></div><div class="cell">${Math.round(pr.best_accuracy)} %</div><div class="cell muted">${formatDuration(pr.total_time)}</div><div class="cell muted">${pr.sessions}</div>
                <div class="cell row wrap" style="gap:4px">${hard.length ? hard.slice(0, 4).map(([a, b]) => `<button class="btn sm" data-loop="${p.id}:${a}:${b}" title="Travailler ce passage en boucle au ralenti">${icon('repeat', 13)}m. ${a === b ? a : `${a}–${b}`}</button>`).join('') : '<span class="muted">—</span>'}</div></div>`;
            }).join('')}</div>
            <p class="faint" style="font-size:.86em;margin:10px 0 0">Passages à travailler : mesures dont la réussite récente reste insuffisante. Une mesure réussie lors de plusieurs séances quitte cette liste.</p>`
            : '<p class="muted">Les morceaux travaillés apparaîtront ici avec leur progression.</p>'}
        </div>
        <details class="card" style="margin-top:18px"><summary style="cursor:pointer"><strong>${icon('clock', 16)} Historique complet des erreurs par note</strong> <span class="faint">(toutes les séances, jamais effacé)</span></summary>
          ${history.length ? history.map(([p, n]) => `<div class="row" style="margin:6px 0"><strong style="width:70px">${esc(nn(p))}</strong><div class="progress" style="flex:1;height:10px"><i style="width:${(n / maxHist) * 100}%;background:var(--text-faint)"></i></div><span class="muted" style="width:40px;text-align:right">${n}</span></div>`).join('') : '<p class="muted">Aucune erreur enregistrée.</p>'}
        </details>
        <div class="card" style="margin-top:18px"><div class="card-head"><h2>${icon('clock', 20)}Historique des séances</h2><span class="spacer"></span><span class="muted">${sessions.length} séance(s)</span></div>
          ${sessions.length ? `<div class="table"><div class="thead" style="grid-template-columns:150px 2fr 90px 80px 80px 90px 100px 40px"><span>Date</span><span>Contenu</span><span>Mode</span><span>Mains</span><span>Vitesse</span><span>Durée</span><span>Précision</span><span></span></div>
            ${sessions.slice(0, 100).map((x) => `<div class="trow" style="grid-template-columns:150px 2fr 90px 80px 80px 90px 100px 40px;height:46px;cursor:default"><span class="cell muted">${esc(x.started_at.replace('T', ' ').slice(0, 16))}</span><span class="cell">${esc(x.title || '—')}${x.completed ? ' <span class="chip">terminé</span>' : ''}</span><span class="cell">${MODE_LABEL[x.mode] || x.mode}</span><span class="cell muted">${HAND_LABEL[x.hands] || ''}</span><span class="cell muted">${Math.round((x.max_speed || x.speed || 1) * 100)} %</span><span class="cell muted">${formatDuration(x.duration)}</span><span class="cell"><strong>${x.mode === 'listen' ? '—' : `${Math.round(x.accuracy)} %`}</strong></span><button class="icon-btn sm" data-del="${x.id}" title="Supprimer cette séance" aria-label="Supprimer cette séance">${icon('trash', 14)}</button></div>`).join('')}</div>`
            : '<p class="muted">Aucune séance pour l\'instant.</p>'}
        </div>
      </div>`;
    };

    view.addEventListener('click', async (e) => {
      const r = e.target.closest('[data-r]');
      if (r) { range = Number(r.dataset.r); return render(); }
      const del = e.target.closest('[data-del]');
      if (del) {
        if (!(await confirmDialog('Supprimer la séance', 'Cette séance sera retirée de l\'historique et des statistiques.', { okLabel: 'Supprimer', danger: true }))) return;
        await ctx.api('sessions:delete', Number(del.dataset.del));
        toast('Séance supprimée.');
        return ctx.navigate('stats');
      }
      const train = e.target.closest('[data-train]');
      if (train) {
        // exercice de lecture centré sur la note fragile et ses voisines (même principe que le coach)
        const p = Number(train.dataset.train);
        const pool = [p, p + 2, p - 1, p + 4, p - 3].filter((x) => x >= 21 && x <= 108);
        return ctx.navigate('player', { exercise: { type: 'reading', pool, hands: p < 60 ? 'L' : 'R', length: 12, bpm: 60, seed: p }, mode: 'wait', returnTo: 'stats' });
      }
      const lg = e.target.closest('[data-lesson-go]');
      if (lg) { const [course, lesson] = lg.dataset.lessonGo.split('|'); return ctx.navigate(pageOf(course), { course, lesson }); }
      const ex = e.target.closest('[data-ex]');
      if (ex) return ctx.navigate('player', { exercise: JSON.parse(ex.dataset.ex), returnTo: 'stats' });
      const loop = e.target.closest('[data-loop]');
      if (loop) {
        const [pieceId, a, b] = loop.dataset.loop.split(':').map(Number);
        return ctx.navigate('player', { pieceId, mode: 'wait', loopMeasures: [a, b], speed: 0.6 });
      }
      const p = e.target.closest('[data-piece]');
      if (p) ctx.navigate('player', { pieceId: Number(p.dataset.piece) });
    });
    render();
  },
};
