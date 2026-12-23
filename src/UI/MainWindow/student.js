// PianoMaster — Affichage élève (double écran), interactif
// Fenêtre épurée : notes descendantes, clavier et partition, sans menus. Elle ne produit aucun son et ne tient
// aucune séance : la séance, le son et le clavier MIDI restent ceux de la fenêtre principale. Mais elle n'est plus
// une simple copie visuelle : les touches du clavier affiché se jouent à la souris (ou au toucher), le clavier
// d'ordinateur fonctionne comme sur l'écran principal, et une barre de commandes de type lecteur vidéo donne accès
// à la lecture, à la position, à la boucle A–B, à la vitesse, au volume et à l'enregistrement. Chaque geste est
// transmis à la fenêtre principale, qui l'exécute exactement comme s'il venait de son propre écran.

import { tx, PERCENT } from '../../Core/I18n/i18n.js';
import { applyTheme, motionAllowed } from '../Themes/themes.js';
import { Stage } from '../../Piano/Visualisation/stage.js';
import { ScoreView } from '../../Piano/Visualisation/score.js';
import { SheetView } from '../../Piano/Visualisation/sheet.js';
import { buildScore, validateScore } from '../../MIDI/Score/score-model.js';
import { formatDuration } from '../../Piano/Notes/notes.js';
import { icon } from '../Icons/icons.js';
import { esc } from '../Components/ui.js';

const PIN_KEY = 'pm-student-bar';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* préférence non conservée */ } },
};

export async function startStudent() {
  document.title = tx('PianoMaster — affichage élève');
  let settings = (await window.pm.call('settings:get')).settings;
  applyTheme(settings);
  const tb = (a, ic, title, extra = '') => `<button class="icon-btn" data-a="${a}" title="${esc(title)}" aria-label="${esc(title)}" ${extra}>${icon(ic, 18)}</button>`;
  document.body.innerHTML = `<div class="student" data-student>
    <header class="st-head"><strong data-title>${tx`En attente du morceau choisi sur l'écran principal…</strong>`}<span class="spacer"></span><span data-info class="muted"></span>
      <button class="icon-btn" data-local="bar" title="${tx`Afficher / masquer automatiquement les commandes (F4)`}" aria-label="${tx`Afficher / masquer automatiquement les commandes (F4)`}">${icon('sliders', 18)}</button>
      <button class="icon-btn" data-local="fullscreen" title="${tx`Plein écran de cet écran (F11 ; Échap pour sortir)`}" aria-label="${tx`Plein écran de cet écran (F11 ; Échap pour sortir)`}">${icon('maximize', 18)}</button>
      <button class="icon-btn" data-local="close" title="${tx`Fermer l'affichage élève`}" aria-label="${tx`Fermer l'affichage élève`}">${icon('x', 18)}</button></header>
    <div class="p-stage st-stage" data-stage><canvas class="score-canvas hidden" data-score></canvas><canvas class="sheet-canvas hidden" data-sheet></canvas><canvas class="stage-canvas"></canvas><div class="hud" data-hud></div></div>
    <div class="st-bar" data-bar>
      <div class="seek-bar st-seek" data-seek title="${tx`Position dans le morceau (cliquer ou glisser)`}"><div class="seek-track"><div class="seek-fill" data-fill></div></div><div data-loopbar></div><div class="seek-knob" data-knob></div></div>
      <div class="st-row">
        ${tb('restart', 'restart', tx('Retour au début et lecture'))}
        ${tb('prev', 'back', tx('Mesure précédente'))}
        <button class="play-btn" data-a="play" title="${tx`Lecture / pause (Espace)`}">${icon('play', 22)}</button>
        ${tb('stop', 'stop', tx('Arrêt : retour au début'))}
        ${tb('next', 'forward', tx('Mesure suivante'))}
        <span class="st-time" data-time>0:00 / 0:00</span>
        <span class="st-measure muted" data-measure></span>
        <span class="spacer"></span>
        <button class="btn sm ab" data-a="setA" title="${tx`Point A de la boucle (position actuelle)`}">A</button>
        <button class="btn sm ab" data-a="setB" title="${tx`Point B : la boucle A–B commence`}">B</button>
        ${tb('clearab', 'x', tx('Effacer la boucle'))}
        ${tb('repeat', 'repeat', tx('Répéter le morceau'))}
        <span class="tb-sep"></span>
        ${tb('slower', 'minus', tx('Plus lent'))}
        <input type="range" min="0" max="200" step="5" data-speed title="${tx`Vitesse`}"><b class="st-speed" data-speedv>100 %</b>
        ${tb('faster', 'plus', tx('Plus rapide'))}
        ${tb('metronome', 'metronome', tx('Métronome'))}
        <span class="tb-sep"></span>
        ${tb('mute', 'volume', tx('Couper / rétablir le son'))}
        <input type="range" min="0" max="1" step="0.05" data-volume title="${tx`Volume général`}">
        ${tb('rec', 'record', tx('Enregistrer la séance en audio (WAV) / terminer l\'enregistrement'))}
        ${tb('view', 'note', tx('Partition / notes descendantes'))}
      </div>
    </div>
  </div>`;
  const $ = (q) => document.querySelector(q);
  const root = $('[data-student]');
  const canvas = $('.stage-canvas');
  const stage = new Stage(canvas);
  const score = new ScoreView($('[data-score]'));
  // 2.1 : partition défilante, construite ici à partir du même morceau (même modèle, même contrôle)
  const sheet = new SheetView($('[data-sheet]'));
  const setSheetSong = (s) => {
    try { const doc = buildScore(s); sheet.setScore(validateScore(doc, s).ok ? doc : null); } catch { sheet.setScore(null); }
  };
  const resizeAll = () => { stage.resize(); score.resize(); sheet.resize(); };
  // la plage affichée est celle de l'écran principal (mêmes touches aux mêmes endroits)
  stage.follow = () => {};
  const applyOptions = () => {
    stage.setOptions({ ...settings.display, noteNames: settings.general.noteNames, octaveStyle: settings.general.octaveStyle, animations: motionAllowed(settings) });
    stage.setColors(getComputedStyle(document.documentElement));
  };
  applyOptions();
  let song = null;
  let state = null;
  let view = 'roll';
  const judgments = new Map();
  stage.judge = (n) => judgments.get(n.id);
  score.judge = stage.judge;
  sheet.judge = (id) => judgments.get(id);
  const send = (m) => window.pm.mirrorInput(m);

  // ——— Barre de commandes : ancrée (ne masque pas les notes) ou masquée automatiquement (réapparaît au mouvement) ———
  let autoHide = store.get(PIN_KEY) === 'auto';
  let hideTimer = 0;
  const showBar = () => {
    root.classList.add('bar-show');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if (!$('[data-bar]').matches(':hover')) root.classList.remove('bar-show'); }, 2800);
  };
  const applyBarMode = () => {
    root.classList.toggle('bar-auto', autoHide);
    $('[data-local="bar"]').classList.toggle('active', !autoHide);
    requestAnimationFrame(resizeAll);
  };
  applyBarMode();
  const toggleBarMode = () => { autoHide = !autoHide; store.set(PIN_KEY, autoHide ? 'auto' : 'pinned'); applyBarMode(); if (autoHide) showBar(); };
  document.addEventListener('mousemove', () => { if (autoHide) showBar(); });

  // ——— Messages de la fenêtre principale ———
  window.pm.onMirror(async (msg) => {
    if (msg.type === 'load') {
      settings = (await window.pm.call('settings:get').catch(() => ({ settings }))).settings;
      applyTheme(settings);
      applyOptions();
      song = msg.song;
      stage.setSong(song);
      score.setSong(song);
      setSheetSong(song);
      judgments.clear();
      $('[data-title]').textContent = msg.title || '';
      requestAnimationFrame(resizeAll);
    } else if (msg.type === 'frame') {
      state = msg;
      if (msg.view && msg.view !== view) {
        view = msg.view;
        $('[data-stage]').classList.toggle('with-score', view === 'score');
        $('[data-stage]').classList.toggle('with-sheet', view === 'sheet');
        $('[data-score]').classList.toggle('hidden', view !== 'score');
        $('[data-sheet]').classList.toggle('hidden', view !== 'sheet');
        stage.setOptions({ keyboardOnly: view === 'sheet' });
        requestAnimationFrame(resizeAll);
      }
      if (msg.judgments) {
        judgments.clear();
        for (const [id, j] of msg.judgments) judgments.set(id, j);
      }
      if (msg.range && (msg.range[0] !== stage.range[0] || msg.range[1] !== stage.range[1])) {
        stage.range = [msg.range[0], msg.range[1]];
        stage.layout();
      }
    } else if (msg.type === 'clear') {
      judgments.clear();
    }
  });

  // ——— Touches du clavier affiché : jouables à la souris / au toucher ———
  let mouseKey = null;
  const pitchOf = (e) => { const r = canvas.getBoundingClientRect(); return stage.pitchAt(e.clientX - r.left, e.clientY - r.top); };
  canvas.addEventListener('pointerdown', (e) => {
    const p = pitchOf(e);
    if (p == null) return;
    canvas.setPointerCapture(e.pointerId);
    mouseKey = p;
    send({ type: 'note', on: true, pitch: p });
  });
  canvas.addEventListener('pointermove', (e) => {
    if (mouseKey == null) return;
    const p = pitchOf(e);
    if (p != null && p !== mouseKey) {
      send({ type: 'note', on: false, pitch: mouseKey });
      mouseKey = p;
      send({ type: 'note', on: true, pitch: p });
    }
  });
  const mouseUp = () => { if (mouseKey != null) send({ type: 'note', on: false, pitch: mouseKey }); mouseKey = null; };
  canvas.addEventListener('pointerup', mouseUp);
  canvas.addEventListener('pointercancel', mouseUp);

  // ——— Clavier d'ordinateur : même comportement que sur l'écran principal (raccourcis et touches de jeu) ———
  const keyMsg = (e, phase) => ({ type: 'key', phase, code: e.code, key: e.key, repeat: e.repeat, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, metaKey: e.metaKey });
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof Element && e.target.closest('input[type="number"], input[type="text"]')) return;
    if (e.code === 'F4') { e.preventDefault(); if (!e.repeat) toggleBarMode(); return; }
    if (e.code === 'Tab') return;
    e.preventDefault();
    send(keyMsg(e, 'down'));
  });
  window.addEventListener('keyup', (e) => { if (e.code !== 'F4' && e.code !== 'Tab') send(keyMsg(e, 'up')); });
  // fenêtre qui perd le focus : aucune note ne reste enfoncée
  window.addEventListener('blur', () => { mouseUp(); send({ type: 'blur' }); });

  // ——— Commandes ———
  document.addEventListener('click', async (e) => {
    const local = e.target.closest('[data-local]');
    if (local) {
      if (local.dataset.local === 'bar') return toggleBarMode();
      if (local.dataset.local === 'fullscreen') return window.pm.call('mirror:toggleFullscreen').catch(() => {});
      if (local.dataset.local === 'close') return window.pm.call('mirror:close').catch(() => {});
    }
    const b = e.target.closest('[data-a]');
    if (b && !b.disabled) { send({ type: 'action', a: b.dataset.a }); b.blur(); }
  });
  const seek = $('[data-seek]');
  let lastSeek = 0;
  const seekTo = (clientX, force = false) => {
    const now = performance.now();
    if (!force && now - lastSeek < 40) return;
    lastSeek = now;
    const r = seek.getBoundingClientRect();
    send({ type: 'seek', ratio: (clientX - r.left) / r.width });
  };
  seek.addEventListener('pointerdown', (e) => {
    if (state?.exam) return;
    seek.setPointerCapture(e.pointerId);
    seekTo(e.clientX, true);
    const move = (ev) => seekTo(ev.clientX);
    const up = (ev) => { seekTo(ev.clientX, true); seek.removeEventListener('pointermove', move); seek.removeEventListener('pointerup', up); };
    seek.addEventListener('pointermove', move);
    seek.addEventListener('pointerup', up);
  });
  $('[data-speed]').addEventListener('change', (e) => send({ type: 'speed', pct: Number(e.target.value) }));
  $('[data-volume]').addEventListener('input', (e) => send({ type: 'volume', value: Number(e.target.value) }));

  // ——— Affichage ———
  let last = {};
  const setIf = (key, value, apply) => { if (last[key] !== value) { last[key] = value; apply(value); } };
  const pressedAt = new Map();
  const frame = () => {
    requestAnimationFrame(frame);
    if (!song || !state) return;
    // touches enfoncées (avec leur instant d'appui pour la flamme des notes tenues)
    const pressed = new Map(state.pressed);
    for (const p of pressed.keys()) if (!pressedAt.has(p)) pressedAt.set(p, performance.now());
    for (const p of [...pressedAt.keys()]) if (!pressed.has(p)) pressedAt.delete(p);
    stage.pressed = pressed;
    stage.pressedAt = pressedAt;
    stage.expected = new Map(state.expected);
    stage.expectedFingers = new Map(state.fingers || []);
    stage.loop = state.loop;
    stage.userPedal = false;
    stage.draw(state.t, { soundingAuto: new Map(state.sounding), pedal: state.pedal, speed: state.speed });
    if (view === 'score') score.draw(state.t, { expected: stage.expected });
    // notes attendues maintenant : celles que la fenêtre principale attend (hauteurs), à l'instant courant
    if (view === 'sheet') sheet.draw(state.t, { step: stage.expected.size ? { notes: song.notes.filter((n) => stage.expected.has(n.pitch) && n.time >= state.t - 0.06 && n.time <= state.t + 0.6) } : null });
    const d = state.duration || 0;
    const ratio = d ? Math.max(0, Math.min(1, state.t / d)) : 0;
    $('[data-fill]').style.width = `${ratio * 100}%`;
    $('[data-knob]').style.left = `${ratio * 100}%`;
    setIf('time', `${formatDuration(Math.max(0, state.t))} / ${formatDuration(d)}`, (v) => { $('[data-time]').textContent = v; });
    setIf('measure', state.measure ? tx`Mesure ${state.measure.measure} / ${state.measure.total}` : '', (v) => { $('[data-measure]').textContent = v; });
    const info = `${Math.round(state.speed * 100)}${PERCENT}${state.counting ? tx(' · décompte') : state.playing ? '' : tx(' · en pause')}${state.exam ? tx(' · épreuve d\'examen') : ''}`;
    setIf('info', info, (v) => { $('[data-info]').textContent = v; });
    setIf('playing', state.playing || state.counting, (v) => { $('[data-a="play"]').innerHTML = icon(v ? 'pause' : 'play', 22); });
    setIf('speed', Math.round(state.speed * 100), (v) => { $('[data-speedv]').textContent = `${v}${PERCENT}`; if (document.activeElement !== $('[data-speed]')) $('[data-speed]').value = String(v); });
    setIf('volume', state.volume, (v) => { if (document.activeElement !== $('[data-volume]')) $('[data-volume]').value = String(v ?? 0.8); });
    setIf('muted', state.muted, (v) => { const m = $('[data-a="mute"]'); m.innerHTML = icon(v ? 'mute' : 'volume', 18); m.classList.toggle('active', Boolean(v)); });
    setIf('repeat', state.repeat, (v) => $('[data-a="repeat"]').classList.toggle('active', Boolean(v)));
    setIf('metronome', state.metronome, (v) => $('[data-a="metronome"]').classList.toggle('active', Boolean(v)));
    setIf('view', view, (v) => $('[data-a="view"]').classList.toggle('active', v === 'score'));
    setIf('rec', state.rec ? `${state.rec.state}-${state.rec.elapsed}` : '', () => {
      const r = $('[data-a="rec"]');
      r.classList.toggle('on', Boolean(state.rec));
      r.title = state.rec ? tx`Enregistrement ${state.rec.kind === 'audio' ? 'audio' : tx('vidéo')} en cours (${formatDuration(state.rec.elapsed)}) : cliquer pour terminer` : tx('Enregistrer la séance en audio (WAV)');
    });
    setIf('ab', `${state.abA ?? ''}|${state.loop ? `${state.loop.start}-${state.loop.end}` : ''}|${d}`, () => {
      $('[data-a="setA"]').classList.toggle('on', state.abA != null || Boolean(state.loop));
      $('[data-a="setB"]').classList.toggle('on', Boolean(state.loop));
      $('[data-loopbar]').innerHTML = !d ? '' : state.loop ? `<div class="seek-loop" style="left:${(Math.max(0, state.loop.start) / d) * 100}%;width:${((state.loop.end - Math.max(0, state.loop.start)) / d) * 100}%"></div>`
        : state.abA != null ? `<div class="seek-a" style="left:${(Math.max(0, state.abA) / d) * 100}%"></div>` : '';
    });
    // épreuve d'examen : déplacements, vitesse et boucles verrouillés (comme sur l'écran principal)
    setIf('exam', state.exam, (v) => {
      for (const a of ['prev', 'next', 'setA', 'setB', 'clearab', 'repeat', 'slower', 'faster']) $(`[data-a="${a}"]`).disabled = Boolean(v);
      $('[data-speed]').disabled = Boolean(v);
      seek.classList.toggle('locked', Boolean(v));
    });
    const hud = state.chord ? `<span class="pill chord-pill">${esc(state.chord)}</span>` : '';
    setIf('hud', hud, (v) => { $('[data-hud]').innerHTML = v; });
  };
  requestAnimationFrame(frame);
  window.addEventListener('resize', resizeAll);
  // 2.1.0 : la barre de commandes peut changer de hauteur sans que la fenêtre change de taille (textes, retour à la
  // ligne) ; le clavier est alors recalculé, sinon il reste écrasé et ses touches sont décalées sous le pointeur
  new ResizeObserver(() => requestAnimationFrame(resizeAll)).observe(canvas);
  // pour les essais automatisés
  window.pianomasterStudent = { stage, get state() { return state; }, get song() { return song; }, toggleBarMode, get autoHide() { return autoHide; } };
  window.pm.mirrorReady();
}
