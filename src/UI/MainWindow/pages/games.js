// PianoMaster — Jeux musicaux : liste des 20 jeux et lecteur de partie commun (manches, score, niveaux, chronomètre
// facultatif, résultats enregistrés). Les manches viennent de Learning/Games/games.js et se vérifient avec les mêmes
// fonctions que les leçons. Entrées : clavier MIDI, clavier d'ordinateur, souris.
//
// 1.5 — une erreur ne fait plus passer automatiquement à la question suivante : l'élève voit ce qui est faux, peut
// réécouter EXACTEMENT le même son (une nouvelle écoute interrompt la précédente), voir la réponse, réessayer la même
// question, puis continuer quand il est prêt. Dans les suites de notes, chaque note validée est marquée ✓, la note
// fausse ✗, la note attendue est signalée et la règle est annoncée (reprendre à la note fausse, ou recommencer toute la
// suite pour les jeux de mémoire). Seules les réussites du premier coup comptent pour le score ; chaque manche est
// enregistrée (première réponse, tentatives, réécoutes, réponse vue, durée) et nourrit la carte des compétences.
// Mode entraînement : longueur de série, « réviser mes acquis » / « découvrir le niveau suivant », notes ciblées,
// même série rejouable, questions manquées rejouables.

import { tx, txc } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, toast } from '../../Components/ui.js';
import { KeyboardView } from '../../Components/keyboard.js';
import { staffSvg } from '../../Components/staff.js';
import { GAMES, gameById, gameRounds, roundPoints, unlockedLevel, bestResults, trainingLevel } from '../../../Learning/Games/games.js';
import { checkNote, checkSeq, checkChord, checkRhythm, checkFree, rhythmOnsets, pitchLabel, chordNoteNames, chordNoteNamer } from '../../../Learning/Course/course.js';
import { computerKeyToPitch } from '../../../MIDI/Devices/devices.js';
import { noteName, keyboardNotation } from '../../../Piano/Notes/notes.js';
import { childRounds } from '../../../Core/Configuration/child-mode.js';
import { BADGES } from '../../../Learning/Progression/path.js';
import { createPlayback, listenEvents } from '../../Components/playback.js';

const VALUE_GLYPH = { 4: '𝅝', 3: '𝅗𝅥.', 2: '𝅗𝅥', 1.5: '♩.', 1: '♩', 0.75: '♪.', 0.5: '♪', 0.25: '𝅘𝅥𝅯' };
const SEQ_RULES = {
  resume: tx('Après une note fausse, rejouez la note attendue : la suite reprend là où vous vous êtes arrêté.'),
  restart: tx('Jeu de mémoire : après une note fausse, la suite se recommence depuis le début (réécoutez-la si besoin).'),
  gameover: tx('Simon : une note fausse termine la partie ; la séquence correcte vous est montrée.'),
};
const COUNTS = [5, 10, 20, 50];

export default {
  title: tx('Jeux musicaux'),
  handlesMidi: true,
  async mount(view, ctx, params) {
    const page = this;
    const s = () => ctx.settings;
    const nn = (p, octave = true) => noteName(p, { lang: s().general.noteNames, octaveStyle: s().general.octaveStyle, octave });
    let results = await ctx.api('games:list', {}).catch(() => []);
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    const clearTimers = () => { for (const t of timers) clearTimeout(t); timers.clear(); };
    let game = null;
    let play = null; // état de la partie
    let kb = null;
    let lastOptions = null; // pour « rejouer la même série »
    let pendingList = []; // 2.1 : parties interrompues proposées à la reprise
    const held = new Set();
    const heldKeys = new Map();

    // ——— Liste des jeux ———
    // « Retour » d'une partie : vers la liste si elle a été affichée, sinon vers la page d'origine (défi, accueil…)
    let listVisited = false;
    function renderList() {
      listVisited = true;
      clearTimers();
      stopListen();
      play = null;
      game = null;
      const best = bestResults(results);
      view.innerHTML = `<div class="page">
        <section class="hero"><div style="flex:1;position:relative;z-index:1">
          <h2>${icon('sparkles', 24)} ${tx`Jeux musicaux`}</h2>
          <p>${tx`Vingt jeux pour s'entraîner autrement : notes, oreille, rythme, accords, mémoire, doigtés, création. Chaque jeu a cinq niveaux ; le suivant s'ouvre à 80 % de réussite du premier coup. Après une erreur, vous pouvez réécouter, voir la réponse et réessayer. « Entraînement » génère de nouvelles séries à la demande.`}</p>
        </div></section>
        <div class="grid g-3">${GAMES.map((g) => {
          const top = unlockedLevel(results, g.id);
          const b = [1, 2, 3, 4, 5].map((l) => best[`${g.id}:${l}`]).filter(Boolean);
          const last = b[b.length - 1];
          return `<div class="card game-card"><div class="card-head"><h3 style="margin:0;display:flex;gap:8px;align-items:center">${icon(g.icon, 18)}${esc(g.title)}</h3></div>
            <p class="muted" style="margin:6px 0">${esc(g.text)}</p>
            <div class="row wrap" style="gap:6px;margin-bottom:8px"><span class="chip">${esc(g.skill)}</span><span class="chip ${top > 1 ? 'on' : ''}">${tx`Niveau ${top} / 5 ouvert`}</span>${last ? `<span class="chip">${tx`meilleur : ${last.score} / ${last.total} (niv. ${last.level})`}</span>` : ''}</div>
            <div class="row wrap" style="gap:6px"><label class="sr-only" for="lv-${g.id}">${tx`Niveau de ${esc(g.title)}`}</label><select class="select sm" id="lv-${g.id}" data-level="${g.id}" style="width:120px">${[1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${l === top ? 'selected' : ''} ${l > top ? 'disabled' : ''}>${tx`Niveau ${l}${l > top ? ' 🔒' : ''}`}</option>`).join('')}</select>
            <span class="spacer"></span><button class="btn sm ghost" data-train="${g.id}" title="${tx`Entraînement : nouvelles séries, longueur et notions au choix`}">${icon('refresh', 14)}${tx`Entraînement`}</button><button class="btn primary sm" data-play="${g.id}">${icon('play', 14)}${txc('jeux', 'Jouer')}</button></div>
            <div data-trainbox="${g.id}"></div></div>`;
        }).join('')}</div></div>`;
      // 2.1 : parties interrompues (fermeture, changement de page) : reprise à la manche suivante, mêmes questions
      ctx.api('games:pending').then((list) => {
        if (!list?.length || play || !view.querySelector('.hero')) return;
        const box = document.createElement('div');
        box.className = 'card';
        box.dataset.pending = '';
        box.style.marginBottom = '14px';
        box.innerHTML = `<h3 style="margin:0 0 8px">${icon('restart', 18)} ${tx`Parties interrompues`}</h3>${list.map((p) => `<div class="row wrap" style="gap:8px;margin:4px 0"><span class="grow">${tx`${esc(gameById(p.game)?.title || p.game)} — niveau ${p.level} : ${p.k} manche${p.k > 1 ? 's' : ''} sur ${p.n} déjà enregistrée${p.k > 1 ? 's' : ''}`}</span><button class="btn primary sm" data-resume="${esc(p.game)}">${icon('play', 14)}${tx`Reprendre`}</button><button class="btn ghost sm" data-drop="${esc(p.game)}">${tx`Abandonner`}</button></div>`).join('')}`;
        view.querySelector('.hero').after(box);
        pendingList = list;
      }).catch(() => {});
      view.onclick = (e) => {
        const r = e.target.closest('[data-resume]');
        if (r) {
          const p = pendingList.find((x) => x.game === r.dataset.resume);
          if (p) return start(p.game, p.level, { seed: p.seed, count: p.n, focus: p.focus, clef: p.clef, training: p.training, challengeTag: p.challengeTag, timed: p.timed, resume: p });
        }
        const d = e.target.closest('[data-drop]');
        if (d) return ctx.api('games:pending:clear', d.dataset.drop).then(() => renderList());
        const b = e.target.closest('[data-play]');
        if (b) return start(b.dataset.play, Number(view.querySelector(`[data-level="${b.dataset.play}"]`).value));
        const t = e.target.closest('[data-train]');
        if (t) return toggleTraining(t.dataset.train);
        const go = e.target.closest('[data-traingo]');
        if (go) return startTraining(go.dataset.traingo);
        const f = e.target.closest('[data-focus]');
        if (f) { f.classList.toggle('on'); f.setAttribute('aria-pressed', f.classList.contains('on')); }
        return null;
      };
    }

    /** Panneau d'entraînement d'un jeu : mode, longueur, notes ciblées (jeux de notes). */
    function toggleTraining(id, preset = {}) {
      const box = view.querySelector(`[data-trainbox="${id}"]`);
      if (!box) return;
      if (box.innerHTML && !preset.force) { box.innerHTML = ''; return; }
      const g = gameById(id);
      const review = trainingLevel(results, id, 'review');
      const discover = trainingLevel(results, id, 'discover');
      const top = unlockedLevel(results, id);
      const focus = new Set(preset.focus || []);
      box.innerHTML = `<div class="train-box" style="margin-top:10px;padding:10px;border:1px solid var(--border);border-radius:10px">
        <div class="col" style="gap:8px">
          <label class="row" style="gap:8px"><span class="muted" style="min-width:90px">${tx`Objectif`}</span><select class="select sm" data-tmode="${id}">
            <option value="review">${esc(review.label)}</option><option value="discover">${esc(discover.label)}</option>
            ${[1, 2, 3, 4, 5].filter((l) => l <= top).map((l) => `<option value="level:${l}">${tx`Niveau ${l} au choix`}</option>`).join('')}</select></label>
          ${g.mode ? '' : `<label class="row" style="gap:8px"><span class="muted" style="min-width:90px">${tx`Questions`}</span><select class="select sm" data-tcount="${id}">${COUNTS.map((n) => `<option value="${n}" ${n === (preset.count || 10) ? 'selected' : ''}>${n}${n === 50 ? tx(' (série longue)') : ''}</option>`).join('')}</select></label>`}
          ${g.focusable ? `<div><span class="muted">${tx`Notes à travailler (facultatif) :`}</span><div class="row wrap" style="gap:4px;margin-top:4px">${[0, 2, 4, 5, 7, 9, 11, 1, 3, 6, 8, 10].map((pc) => `<button class="chip ${focus.has(pc) ? 'on' : ''}" data-focus="${pc}" aria-pressed="${focus.has(pc)}">${esc(pitchLabel(pc))}</button>`).join('')}</div></div>` : ''}
          <div class="row"><span class="faint" style="font-size:.85em">${tx`« Réviser » reste dans ce que vous avez déjà réussi ; « découvrir » propose le niveau suivant, présenté comme une nouveauté.`}</span><span class="spacer"></span><button class="btn primary sm" data-traingo="${id}">${icon('play', 14)}${tx`Commencer`}</button></div>
        </div></div>`;
    }

    function startTraining(id) {
      const mode = view.querySelector(`[data-tmode="${id}"]`)?.value || 'review';
      const count = Number(view.querySelector(`[data-tcount="${id}"]`)?.value) || null;
      const focus = [...view.querySelectorAll(`[data-trainbox="${id}"] [data-focus].on`)].map((b) => Number(b.dataset.focus));
      const level = mode.startsWith('level:') ? Number(mode.split(':')[1]) : trainingLevel(results, id, mode).level;
      start(id, level, { training: mode.startsWith('level:') ? 'niveau' : mode === 'review' ? 'revision' : 'decouverte', count, focus: focus.length ? focus : null });
    }

    // ——— Partie ———
    /**
     * Démarre une partie. Options : `timed`, `seed` (même série), `count`, `focus`, `training` (revision | decouverte |
     * niveau), `rounds` (manches imposées : questions manquées), `challengeTag` (partie de défi).
     */
    function start(id, level, opts = {}) {
      clearTimers();
      stopListen();
      game = gameById(id);
      if (!game) return renderList();
      const seed = opts.seed ?? Math.floor(Math.random() * 1e6);
      // mode enfant : parties plus courtes, chronomètre désactivé par défaut, aucun recul dans le labyrinthe
      const child = Boolean(s().interface.childMode);
      const all = opts.rounds || gameRounds(game, level, seed, { count: opts.count, focus: opts.focus, clef: opts.clef });
      const rounds = game.mode || opts.rounds || opts.count || opts.challengeTag ? all : all.slice(0, childRounds(all.length, child));
      lastOptions = { id, level, opts: { ...opts, seed, rounds: opts.rounds } };
      play = {
        level, child, seed, timed: opts.timed ?? (Boolean(game.timedDefault) && !child && !opts.challengeTag), rounds, k: 0, correct: 0, corrected: 0, failed: 0, points: 0, maze: 0,
        startedAt: performance.now(), roundAt: 0, state: {}, done: false, log: [], training: opts.training || null, focus: opts.focus || null, challengeTag: opts.challengeTag || null, replay: Boolean(opts.rounds),
        // 2.1 : identifiant de partie et manches déjà enregistrées une à une (jamais deux fois)
        partId: `${Date.now().toString(36)}-${seed}`, savedK: new Set(), clef: opts.clef || null, resumed: Boolean(opts.resume),
      };
      // 2.1 : reprise d'une partie interrompue — mêmes questions (même graine, même longueur), à la manche suivante
      if (opts.resume) {
        const r = opts.resume;
        Object.assign(play, { k: Math.min(r.k, rounds.length - 1), correct: r.correct, corrected: r.corrected, failed: r.failed, points: r.points, maze: r.maze || 0 });
      }
      const label = play.challengeTag ? tx('Partie de défi') : play.training === 'revision' ? tx('Révision') : play.training === 'decouverte' ? tx('Découverte') : play.replay ? tx('Questions à revoir') : play.training ? tx('Entraînement') : '';
      view.innerHTML = `<div class="page"><div class="card game-play">
        <div class="card-head"><button class="icon-btn" data-a="back" title="${tx`Retour aux jeux`}" aria-label="${tx`Retour aux jeux`}">${icon('chevronLeft', 18)}</button><h2 style="margin:0">${icon(game.icon, 20)}${esc(game.title)}</h2><span class="chip">${tx`Niveau ${level}`}</span>${label ? `<span class="chip on">${esc(label)}</span>` : ''}${play.focus ? `<span class="chip">${tx`Notes : ${esc(play.focus.map((pc) => pitchLabel(pc)).join(', '))}`}</span>` : ''}<span class="spacer"></span>
          <label class="row" style="gap:6px;cursor:pointer" title="${tx`Chronomètre : bonus de points pour les réponses rapides`}"><span class="muted">${tx`Chronomètre`}</span><span class="switch"><input type="checkbox" data-timed ${play.timed ? 'checked' : ''} aria-label="${tx`Chronomètre`}"><span></span></span></label>
          <span class="chip" data-progress aria-live="polite"></span><span class="chip on" data-points>${tx`0 pt`}</span><span class="chip" data-clock></span></div>
        <p class="faint" style="margin:0 0 6px">${esc(game.rules)}</p>
        ${game.seqRule ? `<p class="faint" style="margin:0 0 10px" data-seqrule>${icon('info', 13)} ${esc(SEQ_RULES[game.seqRule])}</p>` : ''}
        ${game.mode === 'maze' ? `<div class="maze" data-maze>${Array.from({ length: game.mazeLength + 1 }, (_, i) => `<i class="${i === 0 ? 'here' : ''}">${i === game.mazeLength ? '🏁' : ''}</i>`).join('')}</div>` : ''}
        <div class="step-box" data-step style="margin-bottom:14px"></div>
        <div class="kv-host" data-kb></div>
      </div></div>`;
      const [lo, hi] = game.range;
      kb = new KeyboardView(view.querySelector('[data-kb]'), { low: lo, high: hi, labels: 'c', lang: keyboardNotation(s()), octaveStyle: s().general.octaveStyle, height: 120, onPress: (p) => input(p, 90, 'souris'), onRelease: (p) => release(p) });
      view.onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return null;
        // 2.0 : partie ouverte depuis une autre page (défi, accueil, compétences…) → retour à cette page ; partie lancée
        // depuis la liste des jeux → retour à la liste
        if (b.dataset.a === 'back') { stopListen(); return listVisited ? renderList() : ctx.back('games'); }
        if (b.dataset.choice != null) return answerChoice(b);
        switch (b.dataset.a) {
          case 'listen': return listen(current(), true, b);
          case 'rhythm': return startRhythm(false);
          case 'rhythmdemo': return startRhythm(true, b);
          case 'retry': return retry();
          case 'reveal': return reveal();
          case 'next': return nextRound();
          case 'finish': return finish();
          case 'again': return start(game.id, play.level, { timed: play.timed, count: lastOptions.opts.count, focus: play.focus, training: play.training, challengeTag: play.challengeTag });
          case 'same': return start(game.id, play.level, { ...lastOptions.opts, timed: play.timed });
          case 'missed': return replayMissed();
          case 'nextlevel': return start(game.id, Math.min(5, play.level + 1), { timed: play.timed, count: lastOptions.opts.count, focus: play.focus, training: play.training });
          case 'list': return renderList();
          case 'challenges': return ctx.navigate('challenges');
          default: return null;
        }
      };
      view.querySelector('[data-timed]').onchange = (e) => { play.timed = e.target.checked; };
      tick();
      renderRound();
      return play;
    }
    const current = () => play?.rounds[play.k];
    function tick() {
      if (!play || play.done) return;
      const el = view.querySelector('[data-clock]');
      if (el) el.textContent = play.timed ? `${Math.floor((performance.now() - play.startedAt) / 1000)} s` : '—';
      later(tick, 500);
    }
    function header() {
      const p = view.querySelector('[data-progress]');
      if (!p) return;
      p.textContent = game.mode === 'simon' ? tx`Séquence : ${play.k + 3} notes` : game.mode === 'maze' ? tx`Case ${play.maze} / ${game.mazeLength}` : tx`Manche ${Math.min(play.k + 1, play.rounds.length)} / ${play.rounds.length}`;
      view.querySelector('[data-points]').textContent = `${play.points} pt`;
      const mz = view.querySelector('[data-maze]');
      if (mz) mz.querySelectorAll('i').forEach((c, i) => { c.classList.toggle('here', i === play.maze); c.classList.toggle('past', i < play.maze); });
    }

    /** Pastilles de progression d'une suite : ✓ jouée, ✗ fausse, ● attendue, · à venir (noms montrés une fois joués). */
    function seqChips(st) {
      const S = play.state;
      const n = st.type === 'free' ? st.count : st.notes.length;
      if (st.type === 'free') return `${S.count || 0} / ${n}`;
      const idx = S.index || 0;
      const showNames = !st.listen || S.revealed;
      return `<span class="seq-chips" role="list" aria-label="${tx`Progression dans la suite`}">${st.notes.map((p, i) => {
        const done = i < idx;
        const bad = S.errorAt === i && S.errorOpen;
        const cur = i === idx && !bad;
        const name = done || S.revealed || (showNames && !st.listen) ? esc(nn(p, !st.anyOctave)) : String(i + 1);
        return `<span role="listitem" class="chip ${done ? 'on' : bad ? 'bad' : ''}" style="${cur ? 'outline:2px solid var(--accent);' : ''}" title="${done ? tx('Note réussie') : bad ? tx('Note fausse') : cur ? tx('Note attendue') : tx('À venir')}">${done ? '✓ ' : bad ? '✗ ' : ''}${name}</span>`;
      }).join(' ')}</span> <span class="muted">${idx} / ${n}</span>`;
    }
    function updateSeq() {
      const el = view.querySelector('[data-seqp]');
      const st = current();
      if (el && st) el.innerHTML = seqChips(st);
    }

    function renderRound() {
      header();
      stopListen();
      held.clear();
      kb.setMarks({});
      kb.setTexts({});
      const st = current();
      if (!st) return finish();
      play.state = { attempts: 0, replays: 0, firstOk: null, revealed: false, errorOpen: false, locked: false, index: 0, tried: [] };
      play.roundAt = performance.now();
      const box = view.querySelector('[data-step]');
      let extra = '';
      const listenBtn = st.listen ? `<button class="btn" data-a="listen">${icon('volume', 15)}${tx`Réécouter`}</button>` : '';
      if (st.type === 'choice') extra = `${listenBtn}<div class="choice-row">${st.choices.map((c) => `<button class="btn" data-choice="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
      else if (st.type === 'seq' || st.type === 'free') extra = `${listenBtn}<div class="muted" data-seqp></div>`;
      else if (st.type === 'chord') extra = `${listenBtn}<div class="muted">${tx`Tenez toutes les notes ensemble (à la souris : cliquez-les une par une, elles restent sélectionnées 1,5 s).`}</div>`;
      else if (st.type === 'rhythm') extra = `<div class="row wrap" style="gap:6px;font-size:1.6em">${st.pattern.map((d) => `<span class="chip" style="font-size:.7em">${d < 0 ? tx`silence ${Math.abs(d)}` : VALUE_GLYPH[d] || d}</span>`).join('')}</div>
        <div class="muted">${tx`${rhythmOnsets(st.pattern).onsets.length} frappes · ${st.bpm} bpm${st.silent ? tx(' · le métronome se tait après le décompte') : ''}.`}</div>
        <div class="row"><button class="btn primary" data-a="rhythm">${icon('metronome', 15)}${tx`Commencer`}</button>${st.silent ? '' : `<button class="btn ghost" data-a="rhythmdemo">${icon('volume', 15)}${tx`Écouter le modèle`}</button>`}</div>`;
      box.innerHTML = `${st.from ? `<div class="faint" style="font-size:.85em">${esc(st.from)}</div>` : ''}${st.staff ? `<div class="staff-host" data-staff>${staffSvg(st.staff)}</div>` : ''}<div class="step-q">${esc(st.prompt)}</div>${extra}<div class="step-feedback" data-feedback role="status" aria-live="polite"></div><div data-actions></div>`;
      updateSeq();
      const marks = {};
      for (const p of st.show || []) marks[p] = 'mark-target';
      kb.setMarks(marks);
      // première écoute automatique, différée et annulable (une réécoute demandée avant ne la superpose pas)
      if (st.listen) autoListen = later(() => listen(st, false), 350);
      if (st.flash) later(() => { const sh = view.querySelector('[data-staff]'); if (sh && current() === st && !play.state.locked && !play.state.revealed) sh.classList.add('faded'); }, st.flash);
      return null;
    }

    // ——— Écoute (2.0 : composant commun Components/playback.js) : une nouvelle écoute arrête la précédente et rejoue
    // depuis le début ; le bouton indique la lecture en cours ; une écoute impossible est expliquée ———
    const playback = createPlayback(ctx);
    let autoListen = 0;
    function stopListen() {
      clearTimeout(autoListen);
      playback.stop();
    }
    function playNotes(notes, show, button = null) {
      clearTimeout(autoListen);
      const r = playback.play(notes.map(([pitch, at, d]) => ({ pitch, at, dur: d * 0.95 })), { button, onNote: show ? (p, d) => kb.flash(p, 'demo', Math.max(150, d * 900)) : null });
      if (!r.ok) feedback(tx`${r.error} Vous pouvez continuer avec les notes affichées.`, 'bad');
      return r;
    }
    /** Rejoue EXACTEMENT le son de la question (`voluntary` : réécoute demandée par l'élève, comptée comme aide). */
    function listen(st, voluntary, button = null) {
      if (!st?.listen || !play) return;
      if (voluntary) play.state.replays++;
      const ev = listenEvents(st.listen, { melodic: Boolean(st.melodic), step: 0.6, dur: 0.55, chordDur: 1.5, gap: st.listenGap });
      playNotes(ev.map((e) => [e.pitch, e.at, e.dur / 0.95]), Boolean(st.lightUp), button || view.querySelector('[data-step] [data-a="listen"]'));
    }

    function feedback(text, kind = '') {
      const f = view.querySelector('[data-feedback]');
      if (f) { f.textContent = text; f.className = `step-feedback ${kind}`; }
    }

    /** Barre d'actions après une erreur : réécouter, réessayer, voir la réponse, continuer. */
    function errorActions(st) {
      const a = view.querySelector('[data-actions]');
      if (!a) return;
      if (st.seqRule === 'gameover' || game.mode === 'simon') {
        a.innerHTML = `<div class="row wrap" style="gap:6px;margin-top:8px">${st.listen ? `<button class="btn" data-a="listen">${icon('volume', 15)}${tx`Réécouter la séquence`}</button>` : ''}<span class="spacer"></span><button class="btn primary" data-a="finish">${tx`Voir le bilan`}${icon('chevronRight', 15)}</button></div>`;
        return;
      }
      const canRetry = st.type !== 'free';
      const retryText = st.type === 'rhythm' ? tx('Réessayer ce rythme') : st.type === 'seq' ? (st.seqRule === 'restart' ? tx('Recommencer la suite') : tx('Reprendre à la note fausse')) : tx('Réessayer la même question');
      a.innerHTML = `<div class="row wrap" style="gap:6px;margin-top:8px" data-erroractions>
        ${st.listen ? `<button class="btn" data-a="listen">${icon('volume', 15)}${tx`Réécouter`}</button>` : ''}
        ${st.type === 'rhythm' && !st.silent ? `<button class="btn" data-a="rhythmdemo">${icon('volume', 15)}${tx`Écouter le modèle`}</button>` : ''}
        ${canRetry ? `<button class="btn" data-a="retry">${icon('refresh', 15)}${retryText}</button>` : ''}
        ${play.state.revealed || st.type === 'free' ? '' : `<button class="btn ghost" data-a="reveal">${icon('eye', 15)}${tx`Voir la réponse`}</button>`}
        <span class="spacer"></span><button class="btn primary" data-a="next">${play.k + 1 >= play.rounds.length && !game.mode ? tx('Voir le bilan') : tx('Question suivante')}${icon('chevronRight', 15)}</button></div>`;
    }

    /** Termine une phrase par un seul point (les messages de correction en ont parfois déjà un). */
    const sentence = (t) => { const x = String(t || '').trim().replace(/\.+$/, ''); return x ? `${x}.` : ''; };
    const expectedOf = (st) => (st.type === 'choice' ? st.answer : st.type === 'note' ? (st.pitch != null ? nn(st.pitch) : pitchLabel(st.pc)) : st.type === 'chord' ? chordNoteNames(st.notes, '-') : st.type === 'seq' ? st.notes.map((p) => (st.anyOctave ? pitchLabel(p % 12) : nn(p))).join(' ') : null);
    const pcOf = (p) => ((p % 12) + 12) % 12;

    /** Mauvaise réponse : rien n'avance tout seul. La règle et les actions possibles sont affichées. */
    function wrong(message, { given = null, givenPc = null, expectedPc = null } = {}) {
      const S = play.state;
      const st = current();
      if (S.attempts === 0) { S.first = given; S.firstPc = givenPc; S.expectedPc = expectedPc; S.firstOk = false; }
      S.attempts++;
      ctx.synth.cue?.('error');
      // labyrinthe : la règle du jeu (reculer d'une case) ne s'applique qu'à la première réponse de la question
      if (game.mode === 'maze' && S.attempts === 1) { play.maze = play.child ? play.maze : Math.max(0, play.maze - 1); header(); }
      if (st.seqRule === 'gameover' || game.mode === 'simon') {
        S.locked = true;
        S.revealed = true;
        feedback(tx`${message} Séquence réussie la plus longue : ${play.k ? st.notes.length - 1 : 0} notes. La séquence était : ${st.notes.map((p) => nn(p, false)).join(' – ')}.`, 'bad');
        kb.setMarks(Object.fromEntries(st.notes.map((p) => [p, 'mark-target'])));
        updateSeq();
        logRound(false);
        errorActions(st);
        return;
      }
      // peu de choix : la correction est montrée tout de suite (sinon l'élimination suffirait à « réussir »)
      const canHear = Boolean(st.listen) || (st.type === 'rhythm' && !st.silent);
      if (st.type === 'choice' && st.choices.length <= 3) { reveal(true); feedback(tx`${sentence(message)} La bonne réponse est marquée : ${canHear ? tx('réécoutez pour comparer, ') : ''}réessayez quand vous voulez, ou passez à la suite.`, 'bad'); }
      else feedback(`${sentence(message)} ${S.attempts >= 2 ? tx('Vous pouvez voir la réponse.') : tx`Réessayez${canHear ? tx(', réécoutez') : ''} ou passez à la suite.`}`, 'bad');
      S.errorOpen = true;
      updateSeq();
      errorActions(st);
    }

    /** Réponse juste : du premier coup (points), ou après correction (aucun point, mais apprentissage enregistré). */
    function right(message) {
      const S = play.state;
      const st = current();
      if (S.locked) return;
      S.locked = true;
      const first = S.attempts === 0;
      if (S.firstOk == null) S.firstOk = first;
      const seconds = (performance.now() - play.roundAt) / 1000;
      if (first) {
        play.correct++;
        play.points += roundPoints(play.level, { timed: play.timed, seconds, par: st.type === 'seq' ? 2 + st.notes.length : 6 });
        if (st.type === 'free' && st.endOn != null && S.last != null && S.last % 12 === st.endOn) { play.points += 5; message = tx`${message} Bonus : fin sur la tonique (+5).`; }
        if (game.mode === 'maze') play.maze++;
      } else {
        play.corrected++;
        message = tx`${message} Réussi après ${S.attempts} essai${S.attempts > 1 ? 's' : ''} : cette manche compte comme « à revoir », sans point.`;
      }
      ctx.synth.cue?.('success');
      feedback(message, 'ok');
      header();
      logRound(true);
      view.querySelector('[data-actions]').innerHTML = '';
      if (game.mode === 'maze' && play.maze >= game.mazeLength) return later(finish, 1200);
      if (st.type === 'free' && st.playback) playNotes(S.notes.map((p, i) => [p, 0.4 + i * 0.4, 0.38]), true);
      const k = play.k;
      later(() => { if (play && !play.done && play.k === k) nextRound(); }, st.type === 'free' && st.playback ? 1200 + S.notes.length * 400 : first ? 1300 : 2200);
      return null;
    }

    function logRound(finalOk) {
      const S = play.state;
      const st = current();
      if (S.logged) return;
      S.logged = true;
      if (!finalOk) play.failed++;
      const round = { type: st.type, prompt: st.prompt, fromId: st.fromId, fromLevel: st.fromLevel, lessonId: st.lessonId, pc: st.pc, pitch: st.pitch, notes: st.notes, show: st.show, listen: st.listen ? true : undefined, staff: st.staff ? { clef: st.staff.clef } : undefined, answer: st.answer };
      const entry = {
        k: play.k, round, roundObj: st, firstOk: Boolean(S.firstOk), finalOk, attempts: Math.max(1, S.attempts + (finalOk && S.attempts ? 1 : 0)) || 1, replays: S.replays, hinted: false, revealed: S.revealed,
        seconds: (performance.now() - play.roundAt) / 1000, first: S.first ?? null, expected: expectedOf(st), firstPc: S.firstPc ?? null, expectedPc: S.expectedPc ?? null,
      };
      play.log.push(entry);
      persistRound(entry);
    }

    /** 2.1 : la manche est enregistrée tout de suite, avec l'état de la série (reprise possible après une interruption). */
    function persistRound(entry) {
      const p = play;
      const { roundObj, ...x } = entry;
      void roundObj;
      p.savedK.add(entry.k);
      const progress = p.replay || game.mode === 'simon' ? null : {
        game: game.id, level: p.level, seed: p.seed, n: p.rounds.length, k: entry.k + 1, correct: p.correct, corrected: p.corrected, failed: p.failed,
        points: p.points, maze: p.maze, training: p.training, focus: p.focus, clef: p.clef, challengeTag: p.challengeTag, timed: p.timed,
      };
      ctx.api('games:round', { game: game.id, level: p.level, mode: p.challengeTag ? 'defi' : p.replay ? 'questions-a-revoir' : p.training || 'partie', seed: p.seed, partId: p.partId, round: x, progress })
        .catch(() => p.savedK.delete(entry.k)); // non enregistrée : elle le sera avec le bilan de la partie
    }

    function retry() {
      const S = play.state;
      const st = current();
      if (!st || S.locked) return;
      S.errorOpen = false;
      feedback(st.type === 'seq' ? (st.seqRule === 'restart' ? tx('Recommencez la suite depuis la première note.') : tx`Rejouez la note ${(S.index || 0) + 1}.`) : tx('À vous : nouvel essai.'));
      if (st.type === 'seq' && st.seqRule === 'restart') S.index = 0;
      // les réponses déjà essayées restent écartées
      if (st.type === 'choice') view.querySelectorAll('[data-choice]').forEach((x) => { x.disabled = S.tried.includes(x.dataset.choice); });
      const marks = {};
      for (const p of st.show || []) marks[p] = 'mark-target';
      if (S.revealed && st.type === 'seq') marks[st.notes[S.index || 0]] = 'mark-target';
      kb.setMarks(marks);
      updateSeq();
      view.querySelector('[data-actions]').innerHTML = `<div class="row wrap" style="gap:6px;margin-top:8px">${st.listen ? `<button class="btn" data-a="listen">${icon('volume', 15)}${tx`Réécouter`}</button>` : ''}<span class="spacer"></span><button class="btn ghost" data-a="next">${tx`Passer`}${icon('chevronRight', 15)}</button></div>`;
      if (st.type === 'rhythm') startRhythm(false);
    }

    /** Montre la réponse (sans la valider) : bonne réponse, touches attendues, notes de la suite, modèle rythmique. */
    function reveal(silent = false) {
      const S = play.state;
      const st = current();
      if (!st) return;
      S.revealed = true;
      if (st.type === 'choice') view.querySelectorAll('[data-choice]').forEach((x) => { if (x.dataset.choice === st.answer) x.classList.add('ok'); });
      else if (st.type === 'note') kb.setMarks({ [st.pitch != null ? st.pitch : 60 + st.pc]: 'mark-target' });
      else if (st.type === 'chord' || st.type === 'seq') kb.setMarks(Object.fromEntries(st.notes.map((p) => [p, 'mark-target'])));
      else if (st.type === 'rhythm' && !st.silent) startRhythm(true);
      view.querySelector('[data-staff]')?.classList.remove('faded');
      if (!silent) feedback(tx`Réponse : ${expectedOf(st) || tx('écoutez le modèle')}.${st.explain ? ` ${st.explain}` : ''}`, '');
      updateSeq();
      const btn = view.querySelector('[data-a="reveal"]');
      if (btn) btn.remove();
    }

    function nextRound() {
      if (!play || play.done) return;
      if (!play.state.logged) logRound(false); // question passée sans être réussie
      stopListen();
      play.k++;
      if (game.mode !== 'simon' && play.k >= play.rounds.length) return finish();
      renderRound();
    }

    function answerChoice(b) {
      const st = current();
      const S = play?.state;
      if (!st || st.type !== 'choice' || S.locked) return;
      if (b.dataset.choice === st.answer) {
        view.querySelectorAll('[data-choice]').forEach((x) => { x.disabled = true; if (x.dataset.choice === st.answer) x.classList.add('ok'); });
        return right(tx`Exact ! ${st.explain || ''}`);
      }
      b.classList.add('bad');
      b.disabled = true;
      S.tried.push(b.dataset.choice);
      // jeux de noms de notes (puzzle, notes fugitives) : notes confondues, pour les révisions ciblées
      const notePc = st.show?.length === 1 ? pcOf(st.show[0]) : st.staff?.notes?.length === 1 ? pcOf(st.staff.notes[0].pitch) : null;
      const givenPc = notePc != null ? [...Array(12).keys()].find((pc) => pitchLabel(pc) === b.dataset.choice) ?? null : null;
      wrong(tx`Votre réponse : ${b.dataset.choice}. Ce n'est pas la bonne réponse.`, { given: b.dataset.choice, givenPc, expectedPc: notePc });
      view.querySelectorAll('[data-choice]').forEach((x) => { if (x !== b && !S.revealed) x.disabled = true; });
    }

    function input(pitch, velocity = 90, source = 'midi') {
      kb.press(pitch);
      if (source !== 'midi' || s().midi.thru) ctx.sound.noteOn(pitch, s().midi.velocitySensitive ? velocity : 96, null, 'user');
      held.add(pitch);
      const st = current();
      const S = play?.state;
      if (!st || !S || S.locked || play.done) return;
      if (st.type === 'rhythm') return tap();
      // après une erreur, jouer de nouveau vaut nouvel essai (« Réessayer » n'est pas obligatoire)
      if (S.errorOpen && st.type !== 'rhythm') retry();
      if (st.type === 'note') {
        const r = checkNote(st, pitch);
        if (r.ok) { kb.press(pitch, 'hit'); return right(tx`Bravo ! (${nn(pitch)})`); }
        kb.press(pitch, 'wrong');
        return wrong(r.message, { given: nn(pitch, st.pitch != null), givenPc: pcOf(pitch), expectedPc: st.pc ?? (st.pitch != null ? pcOf(st.pitch) : null) });
      }
      if (st.type === 'seq') {
        const r = checkSeq(st, S, pitch);
        if (!r.ok) {
          kb.press(pitch, 'wrong');
          S.errorAt = S.index || 0;
          const n = S.index || 0;
          const kept = n === 0 ? tx('Rejouez la première note.') : n === 1 ? tx('La première note reste validée : rejouez la note 2.') : tx`Les ${n} premières notes restent validées : rejouez la note ${n + 1}.`;
          const rule = st.seqRule === 'restart' ? tx(' La suite est à recommencer depuis le début.') : st.seqRule === 'resume' ? ` ${kept}` : '';
          return wrong(`${sentence(r.message)}${rule}`, { given: nn(pitch, !st.anyOctave), givenPc: pcOf(pitch), expectedPc: pcOf(st.notes[n]) });
        }
        kb.press(pitch, 'hit');
        S.index = r.index;
        updateSeq();
        if (r.done) right(tx('Suite complète !'));
        return null;
      }
      if (st.type === 'free') {
        const r = checkFree(st, S, pitch);
        if (!r.ok) { kb.press(pitch, 'wrong'); S.misses = (S.misses || 0) + 1; feedback(r.message, 'bad'); return null; }
        kb.press(pitch, 'hit');
        S.count = r.count;
        S.notes = [...(S.notes || []), pitch];
        S.last = pitch;
        updateSeq();
        if (r.done) {
          const ok = (S.misses || 0) <= Math.floor(st.count / 4);
          if (ok) right(tx('Belle phrase ! Écoutez-la.'));
          else { S.locked = true; logRound(false); feedback(tx('Trop de notes hors de la gamme cette fois : les touches marquées sont celles de la gamme.'), 'bad'); errorActions(st); }
        }
        return null;
      }
      if (st.type === 'chord') {
        if (source === 'souris') later(() => { held.delete(pitch); kb.release(pitch); }, 1500);
        if (held.size >= st.notes.length) {
          const r = checkChord(st, held);
          if (r.ok) { for (const p of held) kb.press(p, 'hit'); return right(`${r.message} ${st.explain || ''}`); }
          return wrong(r.message, { given: [...held].map((p) => chordNoteNamer(st.notes)(p)).join('-') });
        }
      }
      return null;
    }
    function release(pitch) {
      held.delete(pitch);
      kb.release(pitch);
      ctx.sound.noteOff(pitch, 'user');
    }

    // rythme : décompte de 4 clics ; métronome pendant l'exercice, sauf « silent » (pulsation intérieure)
    function startRhythm(listenOnly, button = null) {
      const st = current();
      const S = play?.state;
      if (!st || st.type !== 'rhythm' || S.locked || S.rhythm) return;
      stopListen();
      const beat = 60 / st.bpm;
      const { onsets, beats } = rhythmOnsets(st.pattern);
      const countIn = Array.from({ length: 4 }, (_, i) => ({ accent: i === 0, at: 0.15 + i * beat }));
      const metronome = st.silent ? [] : Array.from({ length: Math.ceil(beats) }, (_, i) => ({ accent: i % 4 === 0, at: 0.15 + (4 + i) * beat }));
      if (listenOnly) {
        // écoute du modèle : composant commun (arrête l'écoute précédente, bouton « en cours », message si impossible)
        if (S.attempts) S.replays++;
        const r = playback.play(onsets.map((o) => ({ pitch: 60, velocity: 90, at: 4 * beat + o * beat + 0.15, dur: beat * 0.4 })), { clicks: [...countIn, ...metronome], button });
        if (!r.ok) feedback(r.error, 'bad');
        return;
      }
      let actx;
      try { actx = ctx.synth.ensure(); } catch (e) { feedback(tx`Le son ne démarre pas : ${e.message}`, 'bad'); return; }
      // bouton activé au clavier : on lui retire le focus, sinon Espace le réactiverait au lieu de taper le rythme
      document.activeElement?.blur?.();
      const lat = (actx.baseLatency || 0) + (actx.outputLatency || 0);
      for (const c of [...countIn, ...metronome]) ctx.synth.click(c.accent, c.at);
      S.rhythm = { t0: performance.now() + 4 * beat * 1000 + 150, beat, lat, taps: [] };
      S.errorOpen = false;
      feedback(tx('Écoutez le décompte… puis tapez !'));
      later(() => {
        if (!play || current() !== st) return;
        const r = checkRhythm(onsets, S.rhythm.taps, Math.min(0.3, 0.16 / beat));
        S.rhythm = null;
        if (r.score >= 0.75) right(r.message); else wrong(r.message);
      }, (4 * beat + beats * beat) * 1000 + 600);
    }
    function tap() {
      const r = play.state.rhythm;
      if (!r) return feedback(tx('Cliquez d\'abord sur « Commencer » (ou « Réessayer ce rythme »).'));
      r.taps.push((performance.now() - r.lat * 1000 - r.t0) / 1000 / r.beat);
      return null;
    }

    /** Rejoue uniquement les questions manquées ou réussies après correction (mêmes questions, nouvel essai). */
    function replayMissed() {
      const missed = play.log.filter((x) => !x.firstOk).map((x) => x.roundObj);
      if (!missed.length) return;
      start(game.id, play.level, { rounds: missed, training: 'niveau', timed: false });
    }

    async function finish() {
      if (!play || play.done) return;
      play.done = true;
      clearTimers();
      stopListen();
      if (game.mode !== 'simon' && game.mode !== 'maze' && current() && !play.state.logged) logRound(false);
      const seconds = Math.round((performance.now() - play.startedAt) / 1000);
      const simon = game.mode === 'simon';
      const maze = game.mode === 'maze';
      const played = play.log.length;
      // Simon : longueur de la dernière séquence réussie (la manche k joue k + 3 notes)
      const score = simon ? (play.k ? play.k + 2 : 0) : maze ? play.maze : play.correct;
      const total = simon ? score : maze ? game.mazeLength : play.rounds.length;
      const accuracy = simon ? null : maze ? Math.round((play.correct / Math.max(1, played)) * 100) : Math.round((play.correct / play.rounds.length) * 100);
      // une partie « questions à revoir » n'a pas valeur de partie (elle ne débloque pas de niveau)
      const counts = !play.replay;
      const before = unlockedLevel(results, game.id);
      let saved = null;
      try {
        saved = await ctx.api('games:add', {
          game: game.id, replay: !counts, level: play.level, score: Math.max(0, score), total, accuracy, seconds,
          detail: { points: play.points, timed: play.timed, rounds: played, corrected: play.corrected, failed: play.failed, training: play.training, focus: play.focus, replay: play.replay },
          mode: play.challengeTag ? 'defi' : play.replay ? 'questions-a-revoir' : play.training || 'partie', seed: play.seed, challengeTag: play.challengeTag,
          rounds: play.log.map(({ roundObj, ...x }) => x), savedRounds: [...play.savedK],
        });
      } catch (e) { ctx.error?.(e, tx('Résultat non enregistré : ')); }
      results = await ctx.api('games:list', {}).catch(() => results);
      const after = unlockedLevel(results, game.id);
      const box = view.querySelector('[data-step]');
      const won = maze ? play.maze >= game.mazeLength : simon ? score >= 6 + play.level : accuracy >= 80;
      const ch = saved?.challenge;
      const missed = play.log.filter((x) => !x.firstOk).length;
      for (const id of saved?.badges || []) {
        const badge = BADGES.find((x) => x.id === id);
        if (badge) toast(tx`${badge.icon} Nouvelle récompense : ${badge.title} — ${badge.description}`, { kind: 'success', timeout: 7000 });
      }
      box.innerHTML = `<div class="row" style="gap:14px"><span class="stat-ic">${icon(won ? 'trophy' : 'refresh', 22)}</span><div class="grow">
        <div class="step-q" data-summary>${simon ? tx`Séquence atteinte : ${Math.max(0, score)} notes` : maze ? (won ? tx('Sortie atteinte !') : tx`Case atteinte : ${play.maze} / ${game.mazeLength}`) : tx`${play.correct} / ${play.rounds.length} manches réussies du premier coup`}</div>
        <div class="muted">${tx`${simon ? '' : `${tx`${play.corrected} réussie${play.corrected > 1 ? 's' : ''} après un nouvel essai · ${play.failed} non réussie${play.failed > 1 ? 's' : ''} ·`} `}${play.points} points${play.timed ? ` · ${seconds} s` : ''}${accuracy != null ? ` ${tx`· ${accuracy} % du premier coup`}` : ''}${after > before ? ` ${tx`· niveau ${after} débloqué 🎉`}` : ''}`}</div>
        ${ch ? `<div class="${ch.completed ? 'ok-text' : 'muted'}" data-challenge-result style="margin-top:6px">${ch.completed ? tx`🎯 Défi réussi : ${esc(ch.title)} !` : ch.failed ? tx`Défi : objectif ${ch.goalCount} / ${ch.rounds} du premier coup non atteint cette fois. Vous pouvez réessayer (nouvelles questions) ou vous entraîner d'abord.` : ''}${ch.weekly?.stepDone ? tx(' Étape du défi de la semaine réussie.') : ''}</div>` : ''}
        ${play.replay ? `<div class="faint" style="margin-top:4px">${tx`Questions à revoir : partie d'entraînement (elle ne débloque pas de niveau).`}</div>` : ''}</div></div>
        <div class="row wrap" style="margin-top:12px;gap:6px">
          <button class="btn primary" data-a="again">${icon('restart', 15)}${tx`Nouvelle série`}</button>
          ${game.mode === 'simon' ? '' : `<button class="btn" data-a="same" title="${tx`Exactement les mêmes questions`}">${icon('repeat', 15)}${tx`Rejouer la même série`}</button>`}
          ${missed && !simon ? `<button class="btn" data-a="missed">${icon('refresh', 15)}${tx`Revoir les ${missed} question${missed > 1 ? 's' : ''} manquée${missed > 1 ? 's' : ''}`}</button>` : ''}
          ${play.level < 5 && after > play.level ? `<button class="btn" data-a="nextlevel">${tx`Niveau ${play.level + 1}`}${icon('chevronRight', 15)}</button>` : ''}
          ${play.challengeTag ? `<button class="btn ghost" data-a="challenges">${icon('target', 15)}${tx`Retour aux défis`}</button>` : ''}
          <button class="btn ghost" data-a="list">${tx`Autres jeux`}</button></div>`;
    }

    // ——— Entrées ———
    const offs = [ctx.devices.on('noteon', (e) => play && input(e.pitch, e.velocity, 'midi')), ctx.devices.on('noteoff', (e) => play && release(e.pitch))];
    page.onKey = (e, phase) => {
      if (!play || e.ctrlKey || e.altKey || e.metaKey) return;
      if (phase === 'down') {
        if (e.repeat) return;
        if (e.code === 'Space' && current()?.type === 'rhythm' && !play.done) { e.preventDefault(); tap(); return; }
        if (!s().midi.computerKeyboard) return;
        const p = computerKeyToPitch(e.code, s().midi.computerOctave);
        if (p == null || heldKeys.has(e.code)) return;
        e.preventDefault();
        heldKeys.set(e.code, p);
        input(p, 90, 'clavier');
      } else if (heldKeys.has(e.code)) { release(heldKeys.get(e.code)); heldKeys.delete(e.code); }
    };
    page.cleanup = () => { clearTimers(); stopListen(); offs.forEach((o) => o()); ctx.sound.allOff(); };
    // état en lecture seule et commandes pour les essais automatisés de l'application réelle
    page.state = { get play() { return play; }, get game() { return game; }, start, input, listenCount: () => playback.pending, get listening() { return playback.playing; } };
    if (params.game) {
      if (params.train) { renderList(); toggleTraining(params.game, { force: true, focus: params.focus || [], count: params.count }); view.querySelector(`[data-trainbox="${params.game}"]`)?.scrollIntoView?.({ block: 'center' }); }
      // graine fournie (nouvelle tentative d'un défi : nouvelles questions, reproductibles) ou tirée au hasard
      else start(params.game, Number(params.level) || 1, { count: params.rounds ? Number(params.rounds) : null, challengeTag: params.challengeTag || null, focus: params.focus || null, clef: params.clef || null, training: params.focus || params.clef ? 'revision' : null, ...(params.seed != null ? { seed: Number(params.seed) } : {}) });
    } else renderList();
  },
  unmount() {
    this.cleanup?.();
    this.cleanup = null;
    this.onKey = null;
  },
};
