// PianoMaster — Lecture et apprentissage
// Notes descendantes, clavier virtuel, modes (écoute / attente / jeu), mains, vitesse 0–200 %, barre de transport,
// plage de notes réglable, panneaux masquables, boucle intelligente et boucle A–B, répétition, retour intelligent,
// métronome, décompte, enregistrement audio / vidéo, coach (tempo adaptatif, analyse des erreurs) et bilan.

import { i18n, tx, txc, PERCENT, COLON, lower } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { motionAllowed } from '../../Themes/themes.js';
import { esc, el, modal, toast, ring, levelBadge, promptDialog } from '../../Components/ui.js';
import { parseMidi, measureIndexAt } from '../../../MIDI/Parser/midi-parser.js';
import { applyHands, defaultTrackRoles } from '../../../MIDI/Library/analysis.js';
import { songFromBeats } from '../../../MIDI/Library/midi-writer.js';
import { fingeringsFor } from '../../../MIDI/Library/catalog.js';
import { Player } from '../../../MIDI/Player/player.js';
import { computerKeyToPitch, computerKeyMap, keyLabels } from '../../../MIDI/Devices/devices.js';
import { Stage } from '../../../Piano/Visualisation/stage.js';
import { RANGE_MODES } from '../../../Piano/Visualisation/view-range.js';
import { ScoreView } from '../../../Piano/Visualisation/score.js';
import { SheetView } from '../../../Piano/Visualisation/sheet.js';
import { buildScore, validateScore } from '../../../MIDI/Score/score-model.js';
import { readMusicXml } from '../../../MIDI/Parser/musicxml.js';
import { noteName, formatDuration, namesShown, NOTATIONS } from '../../../Piano/Notes/notes.js';
import { detectChord, chordPitchNames } from '../../../Piano/Chords/chords.js';
import { Evaluator, ERROR_TYPES } from '../../../Learning/Evaluation/evaluator.js';
import { generateExercise } from '../../../Learning/Exercises/generator.js';
import { adaptFingering, adaptationMessage, simplifiedSpec } from '../../../Learning/Exercises/finger-adapt.js';
import { TOLERANCES } from '../../../Core/Configuration/defaults.js';
import { hardMeasures, sessionFeedback, adviceAfterSession } from '../../../AI/coach.js';
import { AdaptiveTempo, nameFadeLevel } from '../../../AI/adaptive.js';
import { localIso } from '../../../Learning/Statistics/stats.js';
import { BADGES, allLessons } from '../../../Learning/Progression/path.js';
import { pieceRow } from './home.js';
import { computerKeysDialog } from '../../Components/computer-keys.js';
import { levelById, EXAM_TOLERANCE } from '../../../Learning/Progression/levels.js';

/** Pistes écrites par PianoMaster : nom enregistré en français, traduit à l'affichage. */
const trackName = (name) => ({ 'Main droite': tx('Main droite'), 'Main gauche': tx('Main gauche') }[name] || name);

const MODES = [
  { id: 'listen', label: tx('Écoute'), icon: 'volume', help: tx('Le morceau est joué entièrement : écoutez et observez.') },
  { id: 'wait', label: tx('Attente'), icon: 'target', help: tx('Le morceau attend que vous jouiez la bonne note (ou le bon accord).') },
  { id: 'play', label: tx('Jeu'), icon: 'bolt', help: tx('Le morceau défile en mesure : chaque note est évaluée (justesse et rythme).') },
];
const HANDS = [
  { id: 'L', label: tx('Main gauche'), short: tx('Gauche'), abbr: txc('main', 'G') },
  { id: 'R', label: tx('Main droite'), short: tx('Droite'), abbr: txc('main', 'D') },
  { id: 'both', label: tx('Deux mains'), short: tx('Deux mains'), abbr: tx('2 mains') },
];
const ROLES = [['R', tx('Main droite')], ['L', tx('Main gauche')], ['S', tx('Partage auto.')], ['A', tx('Accompagnement')], ['M', tx('Muet')]];
export const SPEED_PRESETS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 125, 150, 175, 200];

function lowerBound(list, time) {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].time < time) lo = mid + 1; else hi = mid;
  }
  return lo;
}

const keyLabelOf = (code) => String(code || '').replace(/^Key/, '').replace(/^Digit/, '').replace('ArrowLeft', '←').replace('ArrowRight', '→').replace('ArrowUp', '↑').replace('ArrowDown', '↓')
  .replace('Space', tx('Espace')).replace('Home', tx('Début')).replace('End', tx('Fin')).replace('PageUp', tx('Page ↑')).replace('PageDown', tx('Page ↓')).replace('Comma', ',').replace('Period', '.')
  .replace('BracketLeft', '[').replace('BracketRight', ']');

export default {
  title: txc('lecteur', 'Lecture'),
  handlesMidi: true,
  async mount(view, ctx, params) {
    const s = ctx.settings;
    const L = s.learning;
    const page = this;
    const st = {
      source: null, // { kind: 'piece' | 'exercise' | 'lesson', ... }
      song: null,
      roles: {},
      mode: params.mode || L.mode,
      hands: params.hands || L.hands,
      speedTouched: false,
      loopMode: 'off',
      loopA: null,
      abA: null,
      successes: 0,
      passSnap: null,
      session: null,
      octave: s.midi.computerOctave,
      combo: 0,
      bestCombo: 0,
      hudMsg: null,
      heldKeys: new Map(),
      mouseKey: null,
      raf: 0,
      adaptive: new AdaptiveTempo(L),
      progress: null,
    };
    page.st = st;
    // 2.0 : mains réellement apprises (conseils de fin de séance : jamais « deux mains » avant la coordination)
    ctx.api('notions:summary').then((n) => { st.notionHands = n?.hands || null; }).catch(() => {});

    // ——— Choix du contenu ———
    if (!params.pieceId && !params.exercise && !params.lesson) {
      renderPicker(view, ctx);
      return;
    }

    const sc = () => ctx.settings.shortcuts;
    const tip = (label, key) => `${label}${key ? ` (${keyLabelOf(sc()[key])})` : ''}`;
    view.innerHTML = `<div class="page full"><div class="player with-panel" data-player>
      <div class="p-top">
        <button class="icon-btn" data-a="back" title="${tx`Retour`}" aria-label="${tx`Retour`}">${icon('chevronLeft', 20)}</button>
        <div class="p-title"><strong data-title>${tx`Chargement…</strong>`}<span data-sub></span></div>
        <div class="seg" data-modes>${MODES.map((m) => `<button data-mode="${m.id}" title="${esc(m.help)}" aria-label="${m.label}">${icon(m.icon, 15)}<span class="mode-label">${m.label}</span></button>`).join('')}</div>
        <div class="seg" data-hands>${HANDS.map((h) => `<button data-hand="${h.id}" title="${h.label}" aria-label="${h.label}">${h.id === 'both' ? icon('hand', 15) : ''}<span class="hand-full">${h.short}</span><span class="hand-abbr" aria-hidden="true">${h.abbr}</span></button>`).join('')}</div>
        <span class="spacer"></span>
        <div data-extra class="row"></div>
        <button class="icon-btn" data-a="view" title="${tx`Mode de lecture : notes qui tombent → partition défilante → vue partagée`}" aria-label="${tx`Mode de lecture : notes qui tombent → partition défilante → vue partagée`}">${icon('note', 19)}</button>
        <button class="icon-btn" data-a="range" title="${tx`Plage de notes et zoom`}" aria-label="${tx`Plage de notes et zoom`}">${icon('zoomIn', 19)}</button>
        <button class="icon-btn" data-a="metronome" title="${esc(tip(tx('Métronome'), 'metronome'))}" aria-label="${esc(tip(tx('Métronome'), 'metronome'))}">${icon('metronome', 19)}</button>
        <button class="icon-btn" data-a="loop" title="${esc(tip(tx('Boucle intelligente par mesures'), 'loop'))}" aria-label="${esc(tip(tx('Boucle intelligente par mesures'), 'loop'))}">${icon('repeat', 19)}</button>
        <button class="icon-btn" data-a="options" title="${tx`Affichage et options`}" aria-label="${tx`Affichage et options`}">${icon('sliders', 19)}</button>
        <span class="tb-sep"></span>
        <button class="icon-btn" data-a="nav" title="${esc(tip(tx('Afficher / masquer le menu de navigation'), 'toggleNav'))}" aria-label="${esc(tip(tx('Afficher / masquer le menu de navigation'), 'toggleNav'))}">${icon('sidebar', 19)}</button>
        <button class="icon-btn active" data-a="panel" title="${esc(tip(tx('Afficher / masquer le panneau d\'informations'), 'togglePanel'))}" aria-label="${esc(tip(tx('Afficher / masquer le panneau d\'informations'), 'togglePanel'))}">${icon('panelRight', 19)}</button>
        <button class="icon-btn" data-a="immersive" title="${esc(tip(tx('Mode jeu immersif (masque les deux panneaux)'), 'immersive'))}" aria-label="${esc(tip(tx('Mode jeu immersif (masque les deux panneaux)'), 'immersive'))}">${icon('eye', 19)}</button>
        <button class="icon-btn" data-a="mirror" title="${tx`Double écran : affichage élève dans une seconde fenêtre (sur le second écran s'il existe)`}" aria-label="${tx`Double écran : affichage élève dans une seconde fenêtre (sur le second écran s'il existe)`}">${icon('monitor', 19)}</button>
        <button class="icon-btn" data-a="stage" title="${tx`Plein écran (F11 ; Échap pour sortir)`}" aria-label="${tx`Plein écran (F11 ; Échap pour sortir)`}">${icon('maximize', 19)}</button>
      </div>
      <div class="p-stage" data-stage><canvas class="score-canvas hidden" data-score></canvas><canvas class="sheet-canvas hidden" data-sheet></canvas><canvas class="stage-canvas"></canvas><div class="score-note hidden" data-scorenote></div><div class="hud" data-hud></div><div class="p-overlay" data-overlay></div>
        <div class="rec-badge hidden" data-recbadge></div><button class="resume-btn hidden" data-a="resume"></button></div>
      <aside class="p-panel" data-panel></aside>
      <div class="p-bottom">
        <div class="tp-group">
          <button class="icon-btn" data-a="prevpiece" title="${esc(tip(tx('Morceau précédent'), 'prevPiece'))}" aria-label="${esc(tip(tx('Morceau précédent'), 'prevPiece'))}">${icon('skipBack', 17)}</button>
          <button class="icon-btn" data-a="rewind" title="${esc(tip(tx('Retour rapide'), 'rewind'))}" aria-label="${esc(tip(tx('Retour rapide'), 'rewind'))}">${icon('rewind', 17)}</button>
          <button class="icon-btn" data-a="restart" title="${esc(tip(tx('Retour au début et lecture'), 'restart'))}" aria-label="${esc(tip(tx('Retour au début et lecture'), 'restart'))}">${icon('restart', 18)}</button>
          <button class="icon-btn" data-a="prev" title="${esc(tip(tx('Mesure précédente'), 'back'))}" aria-label="${esc(tip(tx('Mesure précédente'), 'back'))}">${icon('back', 18)}</button>
          <button class="play-btn" data-a="play" title="${esc(tip(tx('Lecture / pause'), 'playPause'))}">${icon('play', 22)}</button>
          <button class="icon-btn" data-a="stop" title="${esc(tip(tx('Arrêt : retour au début'), 'stop'))}" aria-label="${esc(tip(tx('Arrêt : retour au début'), 'stop'))}">${icon('stop', 16)}</button>
          <button class="icon-btn" data-a="next" title="${esc(tip(tx('Mesure suivante'), 'forward'))}" aria-label="${esc(tip(tx('Mesure suivante'), 'forward'))}">${icon('forward', 18)}</button>
          <button class="icon-btn" data-a="ff" title="${esc(tip(tx('Avance rapide'), 'fastForward'))}" aria-label="${esc(tip(tx('Avance rapide'), 'fastForward'))}">${icon('fastForward', 17)}</button>
          <button class="icon-btn" data-a="nextpiece" title="${esc(tip(tx('Morceau suivant'), 'nextPiece'))}" aria-label="${esc(tip(tx('Morceau suivant'), 'nextPiece'))}">${icon('skipForward', 17)}</button>
        </div>
        <div class="seek"><div class="seek-bar" data-seek><div class="seek-track"><div class="seek-fill" data-fill></div><div data-heat></div></div><div data-loopbar></div><div class="seek-knob" data-knob></div></div>
          <div class="seek-info"><span data-time>0:00</span><span data-measure></span><span data-dur>0:00</span></div></div>
        <div class="tp-group tp-ab">
          <button class="icon-btn" data-a="repeat" title="${esc(tip(tx('Répéter le morceau'), 'repeat'))}" aria-label="${esc(tip(tx('Répéter le morceau'), 'repeat'))}">${icon('repeat', 17)}<small class="tp-badge">∞</small></button>
          <button class="btn sm ab" data-a="setA" title="${esc(tip(tx('Point A de la boucle (position actuelle)'), 'setA'))}">A</button>
          <button class="btn sm ab" data-a="setB" title="${esc(tip(tx('Point B : la boucle A–B commence'), 'setB'))}">B</button>
          <button class="icon-btn sm" data-a="clearab" title="${tx`Effacer la boucle`}" aria-label="${tx`Effacer la boucle`}">${icon('x', 14)}</button>
        </div>
        <div class="speed" title="${tx`Vitesse (flèches haut / bas). 0 % = pause. La hauteur des notes ne change pas.`}">
          <button class="icon-btn sm" data-a="slower" title="${tx`Plus lent`}" aria-label="${tx`Plus lent`}">${icon('minus', 15)}</button>
          <select class="select sm" data-speedpreset><option value="">—</option><option value="0">${tx`0 % (pause)`}</option>${SPEED_PRESETS.map((v) => `<option value="${v}">${v}${PERCENT}</option>`).join('')}</select>
          <input type="range" min="0" max="200" step="1" data-speed>
          <input type="number" class="input sm" min="0" max="200" step="1" data-speednum title="${tx`Vitesse en %`}">
          <button class="icon-btn sm" data-a="faster" title="${tx`Plus rapide`}" aria-label="${tx`Plus rapide`}">${icon('plus', 15)}</button>
        </div>
        <div class="tp-group">
          <button class="icon-btn" data-a="mute" title="${esc(tip(tx('Couper / rétablir le son'), 'mute'))}" aria-label="${esc(tip(tx('Couper / rétablir le son'), 'mute'))}">${icon('volume', 18)}</button>
          <button class="icon-btn rec" data-a="rec" title="${esc(tip(tx('Enregistrer la séance (audio ou vidéo)'), 'record'))}" aria-label="${esc(tip(tx('Enregistrer la séance (audio ou vidéo)'), 'record'))}">${icon('record', 16)}</button>
        </div>
      </div>
    </div></div>`;

    const $ = (q) => view.querySelector(q);
    const canvas = $('.stage-canvas');
    const stage = new Stage(canvas);
    const score = new ScoreView($('[data-score]'));
    page.score = score;
    // 2.1 : partition défilante (modèle de partition structuré, même lecteur, même évaluateur, même séance)
    const sheet = new SheetView($('[data-sheet]'));
    page.sheet = sheet;
    st.view = 'roll';
    st.markers = [];
    st.annotations = [];
    const VIEW_LABELS = { roll: tx('Notes qui tombent'), sheet: tx('Partition défilante'), score: tx('Vue partagée : partition simplifiée et notes qui tombent') };
    function setView(v) {
      if (!VIEW_LABELS[v]) v = 'roll';
      st.view = v;
      const on = v === 'score';
      const sh = v === 'sheet';
      $('[data-stage]').classList.toggle('with-score', on);
      $('[data-stage]').classList.toggle('with-sheet', sh);
      $('[data-score]').classList.toggle('hidden', !on);
      $('[data-sheet]').classList.toggle('hidden', !sh);
      $('[data-scorenote]').classList.toggle('hidden', !on && !sh);
      $('[data-a="view"]').classList.toggle('active', v !== 'roll');
      $('[data-a="view"]').title = tx`Mode de lecture : ${VIEW_LABELS[v]} (cliquer pour changer)`;
      if (sh) $('[data-scorenote]').textContent = st.sheetNote || '';
      stage.setOptions({ keyboardOnly: sh });
      requestAnimationFrame(() => { stage.resize(); if (on) score.resize(); if (sh) sheet.resize(); });
    }
    const nextView = () => ({ roll: 'sheet', sheet: 'score', score: 'roll' }[st.view] || 'roll');
    async function chooseView(v) {
      setView(v);
      if (ctx.settings.display.readerView !== st.view) await ctx.patchSettings({ 'display.readerView': st.view });
    }
    const player = new Player(ctx.sound, ctx.synth);
    page.player = player;
    page.stage = stage;
    let evaluator = null;
    // armure en vigueur (celle de l'exercice s'il ne vient pas d'un fichier) : un accord de la tonalité s'écrit comme sur la partition
    const signatureAt = (time) => (st.song?.keySignatures || []).filter((k) => (k.time ?? 0) <= time + 0.01).at(-1)?.sf ?? st.exercise?.keySignature?.sf ?? 0;
    const nn = (p) => noteName(p, { lang: ctx.settings.general.noteNames, octaveStyle: ctx.settings.general.octaveStyle });

    const applyStageOptions = () => {
      const cs = ctx.settings;
      const fade = cs.learning.fadeNames && st.progress ? nameFadeLevel(st.progress.progress) : 0;
      // noms des notes qui tombent : réglage distinct pour les exercices / leçons et pour les morceaux
      const drill = st.source?.kind === 'exercise' || st.source?.kind === 'lesson';
      stage.setOptions({ ...cs.display, showNoteNames: drill ? cs.display.exerciseNoteNames : cs.display.showNoteNames, noteNames: cs.general.noteNames, octaveStyle: cs.general.octaveStyle, animations: motionAllowed(cs), nameFade: fade });
      // jeu sans aide (réglage de la séance) : prioritaire sur les réglages d'affichage
      if (st.noHelp) stage.setOptions({ showNoteNames: false, showFingers: false, keyLabels: 'none', computerHints: false });
      stage.setColors(getComputedStyle(document.documentElement));
    };
    applyStageOptions();
    stage.onRangeChange = () => updateRangeLabel();

    // Lettres du clavier d'ordinateur affichées sur le clavier virtuel (disposition réelle : AZERTY, QWERTY…)
    let labelOf = null;
    async function updateHints() {
      const cs = ctx.settings;
      if (!cs.midi.computerKeyboard || !cs.display.computerHints) { stage.keyHints = null; return; }
      labelOf = labelOf || await keyLabels();
      const hints = new Map();
      for (const [pitch, code] of computerKeyMap(st.octave)) hints.set(pitch, labelOf(code));
      stage.keyHints = hints;
      if (st.song && evaluator) renderPanel();
    }
    updateHints();
    const offSettings = ctx.on('settings', () => { applyStageOptions(); updateHints(); renderPanel(); syncToggles(); });

    // ——— Présentation : panneaux, immersion ———
    function applyLayout() {
      const l = ctx.layout || {};
      const panelVisible = !l.panelHidden && !l.immersive;
      $('[data-player]').classList.toggle('with-panel', panelVisible);
      $('[data-panel]').classList.toggle('hidden', !panelVisible);
      syncToggles();
      requestAnimationFrame(() => { stage.resize(); if (st.view === 'score') score.resize(); });
    }
    function syncToggles() {
      const l = ctx.layout || {};
      $('[data-a="panel"]')?.classList.toggle('active', !l.panelHidden && !l.immersive);
      $('[data-a="nav"]')?.classList.toggle('active', !l.navHidden && !l.immersive);
      $('[data-a="immersive"]')?.classList.toggle('active', Boolean(l.immersive));
      $('[data-a="repeat"]')?.classList.toggle('active', player.repeat);
      $('[data-a="mirror"]')?.classList.toggle('active', Boolean(ctx.mirror?.active));
      $('[data-a="metronome"]')?.classList.toggle('active', player.metronome);
      const fsb = $('[data-a="stage"]');
      if (fsb) {
        const fs = Boolean(ctx.win?.fullscreen);
        fsb.classList.toggle('active', fs);
        fsb.innerHTML = icon(fs ? 'minimize' : 'maximize', 19);
        fsb.title = fs ? tx('Quitter le plein écran (Échap ou F11)') : tx('Plein écran (F11 ; Échap pour sortir)');
      }
      const muted = ctx.settings.audio.muted;
      const mb = $('[data-a="mute"]');
      if (mb) { mb.innerHTML = icon(muted ? 'mute' : 'volume', 18); mb.classList.toggle('active', muted); }
    }
    const offLayout = ctx.on('layout', applyLayout);
    const offMirror = ctx.on('mirror', () => syncToggles());
    const offWindow = ctx.on('window', () => syncToggles());
    // mode immersif : lecture / pause et arrêt restent accessibles dans la barre immersive
    const immSlot = ctx.immersiveSlot?.();
    if (immSlot) {
      immSlot.innerHTML = `<button class="ib-btn" data-ib="play" title="${esc(tip(tx('Lecture / pause'), 'playPause'))}" aria-label="${esc(tip(tx('Lecture / pause'), 'playPause'))}">${icon('play', 16)}<span>${tx`Lecture`}</span></button>
        <button class="ib-btn" data-ib="stop" title="${esc(tip(tx('Arrêt : retour au début'), 'stop'))}" aria-label="${esc(tip(tx('Arrêt : retour au début'), 'stop'))}">${icon('stop', 15)}<span>${tx`Arrêt`}</span></button>`;
      immSlot.insertAdjacentHTML('beforeend', `<button class="ib-btn" data-ib="controls" title="${esc(tip(tx('Barre de commandes : toujours affichée ou masquée automatiquement'), 'toggleControls'))}" aria-label="${esc(tip(tx('Barre de commandes : toujours affichée ou masquée automatiquement'), 'toggleControls'))}">${icon('sliders', 15)}<span>${tx`Commandes`}</span></button>`);
      immSlot.onclick = (e) => {
        const b = e.target.closest('[data-ib]');
        if (b?.dataset.ib === 'play') togglePlay();
        else if (b?.dataset.ib === 'stop') stop();
        else if (b?.dataset.ib === 'controls') toggleControlsPinned();
      };
    }
    // barre de transport en mode immersif : comme un lecteur vidéo, elle réapparaît au mouvement de la souris et se
    // masque après quelques secondes ; « épinglée » (F4), elle reste affichée sous les notes sans les masquer
    const TP_KEY = 'pm-transport-pinned';
    let tpPinned = false;
    try { tpPinned = localStorage.getItem(TP_KEY) === '1'; } catch { /* préférence non conservée */ }
    let tpTimer = 0;
    const playerEl = $('[data-player]');
    const syncControlsPin = () => {
      playerEl.classList.toggle('tp-pinned', tpPinned);
      immSlot?.querySelector('[data-ib="controls"]')?.classList.toggle('active', tpPinned);
      requestAnimationFrame(() => { stage.resize(); if (st.view === 'score') score.resize(); });
    };
    function showControls() {
      playerEl.classList.add('tp-show');
      clearTimeout(tpTimer);
      tpTimer = setTimeout(() => { if (!playerEl.querySelector('.p-bottom:hover')) playerEl.classList.remove('tp-show'); else showControls(); }, 2800);
    }
    function toggleControlsPinned() {
      tpPinned = !tpPinned;
      try { localStorage.setItem(TP_KEY, tpPinned ? '1' : '0'); } catch { /* préférence non conservée */ }
      syncControlsPin();
      if (ctx.layout?.immersive) hud(tpPinned ? tx('Commandes toujours affichées (F4 pour les masquer automatiquement)') : tx('Commandes masquées automatiquement : bougez la souris pour les afficher (F4)'));
      if (!tpPinned) showControls();
    }
    playerEl.addEventListener('mousemove', () => { if (ctx.layout?.immersive && !tpPinned) showControls(); });
    syncControlsPin();

    // ——— Chargement ———
    async function load() {
      let song;
      let title;
      let sub;
      try {
        if (params.lesson) {
          const lesson = params.lesson;
          if (lesson.kind === 'piece') {
            const p = ctx.pieces.find((x) => x.source === `demo:${lesson.demoId}`);
            if (!p) throw new Error(tx('Le morceau de cette leçon n\'est plus dans la bibliothèque. Réimportez la bibliothèque de démonstration (Paramètres › Bibliothèque).'));
            ({ song, title, sub } = await loadPiece(p.id));
            st.hands = lesson.hands || st.hands;
          } else {
            const ex = generateExercise(lesson.spec);
            song = songFromBeats(ex);
            title = lesson.title;
            sub = tx('Exercice généré');
            st.mode = params.mode || ex.mode;
            st.hands = lesson.spec.hands === 'both' ? 'both' : lesson.spec.hands;
            st.exercise = ex;
          }
          st.source = { kind: 'lesson', lesson };
          sub = tx`Leçon · objectif ${lesson.goal} % de précision`;
        } else if (params.exercise) {
          const ex = generateExercise(params.exercise);
          song = songFromBeats(ex);
          title = ex.title;
          sub = tx`Exercice · ${ex.bpm} bpm`;
          st.mode = params.mode || ex.mode;
          st.hands = ex.spec.hands === 'both' ? 'both' : ex.spec.hands;
          st.source = { kind: 'exercise', spec: ex.spec };
          st.exercise = ex;
          // épreuve d'examen ou de positionnement : mode, mains, vitesse et critères imposés par le programme
          if (params.exam) {
            st.exam = params.exam;
            st.mode = params.exam.part.mode;
            sub = tx`${params.exam.kind === 'placement' ? tx('Évaluation de départ · étape') : tx('Examen · épreuve')} ${params.exam.partIndex + 1} / ${params.exam.total} · seuil ${params.exam.part.accuracy} %${params.exam.part.speed < 1 ? ` ${tx`à ${Math.round(params.exam.part.speed * 100)} % de la vitesse`}` : ''}`;
          }
        } else if (params.resourceId) {
          // partition MusicXML associée à un morceau : notes, portées et doigtés du fichier
          const { resource, bytes } = await ctx.api('resources:read', params.resourceId);
          song = await readMusicXml(bytes);
          st.piece = params.pieceId ? ctx.piece(params.pieceId) || null : null;
          title = st.piece?.title || song.title || resource.label;
          sub = tx`Partition MusicXML · ${resource.label}`;
          st.source = st.piece ? { kind: 'piece', pieceId: st.piece.id } : { kind: 'exercise', spec: null };
          st.fromXml = true;
        } else {
          ({ song, title, sub } = await loadPiece(params.pieceId));
          st.source = { kind: 'piece', pieceId: params.pieceId };
        }
      } catch (e) {
        view.querySelector('[data-player]').outerHTML = `<div class="page"><div class="card flat empty">${icon('alert', 40)}<h3>${tx`Impossible d'ouvrir ce morceau`}</h3><p>${esc(e.message)}</p><button class="btn primary" data-go="library">${icon('library', 16)}${tx`Bibliothèque`}</button></div></div>`;
        view.querySelector('[data-go]').onclick = () => ctx.navigate('library');
        return false;
      }
      // doigts utilisables déclarés (Paramètres › Apprentissage) : doigtés connus adaptés et signalés comme tels ;
      // l'évaluation ne porte jamais sur le doigt utilisé (aucune pénalité, examens inchangés)
      st.fingerAdapt = null;
      if (L.adaptFingering && song.notes.some((n) => n.finger)) {
        const available = { R: ctx.settings.learning.fingersR, L: ctx.settings.learning.fingersL };
        const report = adaptFingering(song.notes, available);
        if (report.adapted || report.chordsTooBig) {
          for (let i = 0; i < song.notes.length; i++) if (report.notes[i] !== song.notes[i]) Object.assign(song.notes[i], { finger: report.notes[i].finger, originalFinger: report.notes[i].originalFinger, adapted: true });
          st.fingerAdapt = { report, message: adaptationMessage(report, available), simplified: st.exercise ? simplifiedSpec(st.exercise.spec, available) : null };
        }
      }
      st.song = song;
      st.title = title;
      if (!song.notes.some((n) => n.hand === 'R' || n.hand === 'L')) {
        st.roles = defaultTrackRoles(song);
        applyHands(song, st.roles, L.splitPoint);
      }
      $('[data-title]').textContent = title;
      $('[data-sub]').textContent = sub;
      $('[data-dur]').textContent = formatDuration(song.duration);
      document.getElementById('page-title').textContent = txc('lecteur', 'Lecture');
      player.load(song);
      stage.setSong(song);
      score.setSong(song);
      $('[data-scorenote]').textContent = st.fromXml
        ? tx('Partition MusicXML : orthographe, figures et doigtés du fichier. Vue simplifiée (silences, ligatures et liaisons non dessinés).')
        : tx('Partition déduite du fichier MIDI : durées arrondies, altérations selon l\'armure. Vue simplifiée (silences, ligatures et liaisons non dessinés).');
      // partition structurée : construite et CONTRÔLÉE avant d'être montrée ; jamais présentée comme exacte quand elle
      // est reconstituée depuis un fichier MIDI
      try {
        st.scoreDoc = buildScore(song);
        const check = validateScore(st.scoreDoc, song);
        if (!check.ok) throw new Error(check.errors[0]);
        sheet.setScore(st.scoreDoc);
        st.sheetNote = st.scoreDoc.source === 'musicxml' && !st.scoreDoc.approximate
          ? tx('Partition du fichier MusicXML : notes, figures et orthographe d\'origine.')
          : tx`Partition reconstituée depuis le fichier MIDI : durées et voix estimées${st.scoreDoc.approxReasons.length ? ` (${st.scoreDoc.approxReasons.join(', ')})` : ''}.`;
      } catch (e) {
        st.scoreDoc = null;
        sheet.setScore(null);
        st.sheetNote = tx`Partition défilante indisponible pour ce contenu : ${e.message}`;
      }
      setView(['roll', 'sheet', 'score'].includes(params.view) ? params.view : ctx.settings.display.readerView || 'roll');
      if (st.exam) {
        player.setSpeed(st.exam.part.speed);
        $('[data-player]').classList.add('exam-locked');
      } else if (params.speed != null) player.setSpeed(params.speed);
      else if (st.mode === 'play' && !st.exercise) player.setSpeed(L.tempoStart / 100);
      if (params.metronome) player.metronome = true;
      setupEvaluator();
      if (params.loopMeasures) setLoopMeasures(params.loopMeasures[0], params.loopMeasures[1], true);
      if (params.loopTimes) {
        player.setLoop(params.loopTimes[0], params.loopTimes[1]);
        st.loopMode = 'simple';
        st.passSnap = { ...evaluator.stats };
        player.seek(params.loopTimes[0]);
        evaluator.reset(params.loopTimes[0]);
      }
      ctx.lastPlayer = { ...params };
      renderExtra();
      if (st.piece) {
        [st.progress, st.markers, st.annotations] = await Promise.all([
          ctx.api('progress:get', st.piece.id).catch(() => null), ctx.api('markers:list', st.piece.id).catch(() => []), ctx.api('annotations:list', st.piece.id).catch(() => []),
        ]);
        applyStageOptions();
        if (!params.loopTimes) offerResume();
        renderPanel();
      }
      applyStageOptions();
      ctx.mirror?.load({ title, song });
      return true;
    }

    async function loadPiece(id) {
      const { piece, bytes } = await ctx.api('library:read', id);
      const song = parseMidi(bytes);
      st.roles = defaultTrackRoles(song);
      applyHands(song, st.roles, L.splitPoint);
      // doigtés écrits des morceaux générés par PianoMaster (démonstrations et arrangements du catalogue)
      const fingers = fingeringsFor(piece.source, song.ppq);
      if (Object.keys(fingers).length) for (const n of song.notes) n.finger = fingers[`${n.tick}:${n.pitch}`];
      st.piece = piece;
      return { song, title: piece.title, sub: [piece.composer, piece.key_name, piece.time_signature].filter(Boolean).join(' · ') };
    }

    /** Dernier point de reprise de ce morceau (enregistré à chaque séance). */
    function offerResume() {
      const pr = st.progress;
      const btn = $('[data-a="resume"]');
      if (!ctx.settings.learning.resumePrompt || !pr || !(pr.last_position > player.startTime() + 3) || pr.last_position > st.song.duration - 3) return;
      const pos = player.position(pr.last_position);
      btn.innerHTML = `${icon('play', 15)}${tx`Reprendre à la mesure ${pos.measure} (${formatDuration(pr.last_position)})`}`;
      btn.dataset.t = String(pr.last_position);
      btn.classList.remove('hidden');
    }

    const userHands = () => (st.mode === 'listen' || st.hands === 'none' ? [] : st.hands === 'both' ? ['R', 'L'] : [st.hands]);

    function setupEvaluator() {
      // examen : tolérance et comportement officiels, jamais les réglages personnels
      evaluator = new Evaluator(st.song, {
        mode: st.mode,
        hands: userHands(),
        tolerance: TOLERANCES[st.exam ? EXAM_TOLERANCE : ctx.settings.learning.tolerance],
        rewindAfter: ctx.settings.learning.rewindAfter,
        errorBehavior: st.exam ? 'wait' : ctx.settings.learning.errorBehavior,
        speed: player.speed || 1,
      });
      evaluator.reset(player.time);
      page.evaluator = evaluator;
      player.gate = evaluator.gate;
      const hands = new Set(userHands());
      player.shouldSound = (n) => {
        if (st.mode === 'listen') return true;
        if (hands.has(n.hand)) return ctx.settings.learning.guideSound;
        return ctx.settings.learning.playOtherHands;
      };
      stage.judge = (n) => evaluator.judgment(n);
      stage.activeHands = st.mode === 'listen' || hands.size === 0 ? null : hands;
      score.judge = stage.judge;
      sheet.judge = (noteId) => evaluator.judgments.get(noteId);
      sheet.activeHands = stage.activeHands;
      evaluator.on('wrong', (w) => sheet.flashWrong(w.pitch));
      // arrêt puis reprise (mode Jeu) : la lecture attend les notes manquées, puis repart seule
      evaluator.on('hold', (step) => hud(tx`Notes manquées : la lecture attend ${[...step.pitches].map(nn).join(' + ')}`, 'bad'));
      evaluator.on('resume', () => hud(tx('Reprise de la lecture')));
      evaluator.on('step', () => { st.combo++; st.bestCombo = Math.max(st.bestCombo, st.combo); });
      evaluator.on('hit', () => { st.combo++; st.bestCombo = Math.max(st.bestCombo, st.combo); });
      // « Arrêt sur erreur » : la lecture se met en pause à la première fausse note ou note manquée
      const pauseOnError = (text) => {
        if (st.exam || ctx.settings.learning.errorBehavior !== 'pause' || !player.playing) return;
        player.pause();
        hud(text, 'bad');
      };
      evaluator.on('wrong', (w) => {
        st.combo = 0;
        if (w.expected?.length && st.mode === 'wait') hud(tx`${w.type === 'chord' ? tx('Accord incomplet') : tx('Fausse note')} : ${nn(w.pitch)} au lieu de ${w.expected.map(nn).join(' + ')}`, 'bad');
        pauseOnError(tx('Fausse note : lecture en pause'));
      });
      evaluator.on('miss', (n) => { st.combo = 0; stage.pulse(n.pitch, 'wrong'); pauseOnError(tx('Note manquée : lecture en pause')); });
      evaluator.on('stuck', (step) => smartRewind(step));
      view.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
      // 2.0 : mains réellement présentes dans le contenu (un exercice à une main n'a pas de partie « deux mains » : la
      // choisir donnait une séance sans aucune note attendue, enregistrée comme un échec)
      const present = new Set(st.song.notes.map((n) => n.hand).filter((h) => h === 'R' || h === 'L'));
      st.songHands = present;
      view.querySelectorAll('[data-hand]').forEach((b) => {
        const h = b.dataset.hand;
        const ok = h === 'both' ? present.has('R') && present.has('L') : present.has(h);
        const label = HANDS.find((x) => x.id === h)?.label || h;
        b.disabled = !ok && h !== st.hands;
        b.title = ok ? label : tx`${label} : ce contenu n'a pas de partie ${h === 'both' ? tx('à deux mains') : h === 'L' ? tx('main gauche') : tx('main droite')}`;
        b.classList.toggle('on', h === st.hands);
      });
      $('[data-hands]').style.display = st.mode === 'listen' ? 'none' : '';
      renderPanel();
    }

    // ——— Séance ———
    function ensureSession() {
      if (st.session) return;
      st.session = { started: localIso(), active: 0, minTime: player.time, maxTime: player.time, maxSpeed: player.speed, minSpeed: player.speed || 1, mode: st.mode, hands: st.hands, completed: false, recorded: Boolean(ctx.recorder?.busy) };
    }

    async function saveSession({ showSummary = false } = {}) {
      const sess = st.session;
      st.session = null;
      if (!sess || !evaluator) return;
      const sum = evaluator.summary();
      if (sess.active < 8 && sum.hits + sum.wrong < 5) return;
      const userNotes = evaluator.userNotes;
      const covered = userNotes.filter((n) => n.time >= sess.minTime - 0.05 && n.time <= sess.maxTime + 0.05).length;
      const coverage = st.mode === 'listen' ? (sess.maxTime - sess.minTime) / Math.max(1, st.song.duration) : covered / Math.max(1, userNotes.length);
      const hard = hardMeasures(sum.errors_by_measure);
      const record = {
        piece_id: st.source.kind === 'piece' || (st.source.kind === 'lesson' && st.piece) ? st.piece?.id ?? null : null,
        lesson_id: st.source.kind === 'lesson' ? st.source.lesson.id : null,
        lesson_goal: st.source.kind === 'lesson' ? st.source.lesson.goal : null,
        exercise: st.exercise ? st.exercise.spec : null,
        title: st.title || '',
        mode: st.mode,
        hands: st.hands,
        speed: player.speed,
        max_speed: sess.maxSpeed,
        min_speed: sess.minSpeed,
        exam: st.exam ? { runId: st.exam.runId, partIndex: st.exam.partIndex } : null,
        started_at: sess.started,
        duration: Math.round(sess.active),
        expected: sum.expected, hits: sum.hits, wrong: sum.wrong, misses: sum.misses,
        accuracy: st.mode === 'listen' ? 0 : Math.round(sum.accuracy * 10) / 10,
        timing_ms: sum.timing_ms, reaction_ms: sum.reaction_ms, timing_bias_ms: sum.timing_bias_ms,
        timing_sd_ms: sum.timing_sd_ms, hands_sync_ms: sum.hands_sync_ms,
        completed: sess.completed, coverage: Math.min(1, coverage), last_position: player.time,
        errors_by_measure: sum.errors_by_measure, error_pitches: sum.error_pitches, hard_measures: hard,
        error_types: sum.error_types, played_measures: sum.played_measures, idle_measures: sum.idle_measures,
        hit_pitches: sum.hit_pitches, measure_stats: sum.measure_stats, hand_stats: sum.hand_stats, rhythm_by_measure: sum.rhythm_by_measure,
      };
      let saved = null;
      try {
        saved = await ctx.api('sessions:save', record);
        // séance jouée sans aide et terminée : réussite (ou non) autonome, distincte des réussites aidées
        if (st.noHelp && sess.completed && st.mode !== 'listen') {
          const skill = st.piece ? `morceau:${st.piece.id}` : `exercice:${st.exercise?.spec?.type || 'libre'}`;
          ctx.api('activity:add', { skill, activity: 'performance', outcome: record.accuracy >= 85 ? 'immediate' : 'failed', correct: record.accuracy >= 85, detail: { accuracy: record.accuracy, title: st.title } }).catch(() => {});
        }
        for (const b of saved.badges || []) {
          const badge = BADGES.find((x) => x.id === b);
          if (badge) toast(tx`${badge.icon} Nouvelle récompense : ${badge.title} — ${badge.description}`, { kind: 'success', timeout: 7000 });
        }
        const ch = saved.challenge;
        // 2.0 : tentative trop courte : ni réussite ni échec, et l'élève sait ce qui manque
        if (ch?.insufficient) toast(tx`Défi : tentative non comptée — ${ch.insufficient}. Rejouez l'exercice jusqu'au bout.`, { timeout: 7000 });
        if (ch?.weekly?.insufficient) toast(tx`Défi de la semaine : tentative non comptée — ${ch.weekly.insufficient}.`, { timeout: 7000 });
        if (ch?.completed) toast(tx`🎯 ${ch.special ? tx('Défi spécial') : tx('Défi du jour')} réussi : ${ch.title} !`, { kind: 'success', timeout: 7000 });
        else if (ch?.failed && sess.completed) toast(tx`Défi du jour : objectif ${ch.goal} % non atteint cette fois. Un rattrapage et une nouvelle variante vous attendent.`, { timeout: 8000, action: { label: tx('Rattrapage'), run: () => ctx.navigate('challenges') } });
        if (ch?.weekly?.stepDone) toast(ch.weekly.completed ? tx`🧩 Défi de la semaine accompli : les quatre étapes sont réussies !` : tx`Défi de la semaine : étape « ${ch.weekly.step.replace(/^\d+\. /, '')} » réussie.`, { kind: 'success', timeout: 7000, action: { label: tx('Voir'), run: () => ctx.navigate('challenges') } });
        else if (ch?.weekly && !ch.weekly.passed && sess.completed) toast(tx`Défi de la semaine : objectif ${ch.weekly.goal} % non atteint pour cette étape. Vous avez toute la semaine pour la réussir.`, { timeout: 6000 });
        ctx.refreshLibrary();
      } catch (e) {
        ctx.error(e, tx('Séance non enregistrée : '));
      }
      if (saved?.exam?.counted) showExamResult(saved.exam, record);
      else if (showSummary && st.mode !== 'listen') showSessionSummary(record, hard);
      // nouvelle séance pour la suite
      evaluator.resetStats();
      st.combo = 0;
    }

    function showSessionSummary(rec, hard) {
      const goal = st.source.kind === 'lesson' ? st.source.lesson.goal : null;
      const passed = goal != null && rec.accuracy >= goal && rec.coverage >= 0.95;
      const types = Object.entries(rec.error_types || {}).filter(([, v]) => v > 0);
      const advice = adviceAfterSession(rec, { hard, hands: st.notionHands || null, songHands: st.songHands || null, freePiece: st.source?.kind === 'piece' && !st.exam });
      const body = el(`<div class="col">
        <div class="row" style="gap:24px;align-items:center">
          ${ring(rec.accuracy / 100, { label: `${Math.round(rec.accuracy)}${PERCENT}`, sub: tx('précision') })}
          <div class="col" style="gap:6px;flex:1">
            <strong style="font-size:1.1em;color:var(--text)">${esc(sessionFeedback(rec))}</strong>
            ${goal != null ? `<span class="chip ${passed ? 'on' : ''}" style="align-self:flex-start">${passed ? tx('✅ Leçon validée !') : tx`Objectif : ${goal} % sur tout l'exercice`}</span>` : ''}
            <div class="mini-stats" style="margin-top:6px">
              <div><b>${rec.hits}</b><span>${tx`notes justes`}</span></div><div><b>${rec.wrong}</b><span>${tx`fausses notes`}</span></div>
              ${st.mode === 'play' ? `<div><b>${rec.misses}</b><span>${tx`notes manquées`}</span></div><div><b>${rec.timing_ms != null ? tx`${Math.round(rec.timing_ms)} ms` : '—'}</b><span>${tx`écart rythmique moyen`}</span></div>
                ${rec.timing_sd_ms != null ? `<div title="${tx`Dispersion des écarts : plus elle est faible, plus le jeu est régulier`}">${tx`<b>± ${Math.round(rec.timing_sd_ms)} ms</b>`}<span>${tx`régularité`}</span></div>` : ''}
                ${rec.hands_sync_ms != null ? `<div title="${tx`Écart moyen entre les deux mains sur les notes à jouer ensemble`}">${tx`<b>${Math.round(rec.hands_sync_ms)} ms</b>`}<span>${tx`synchronisation des mains`}</span></div>` : ''}` : `${rec.reaction_ms != null ? `<div><b>${(rec.reaction_ms / 1000).toFixed(1)} s</b><span>${tx`temps de réaction`}</span></div>` : `<div><b>${formatDuration(rec.duration || 0)}</b><span>${tx`durée de jeu`}</span></div>`}<div><b>${st.bestCombo}</b><span>${tx`meilleure série`}</span></div>`}
            </div>
          </div>
        </div>
        ${types.length ? `<div class="card flat" style="padding:12px">${tx`<strong>Nature des erreurs :</strong>`} ${types.map(([k, v]) => `<span class="chip">${esc(ERROR_TYPES[k])}${COLON}${v}</span>`).join(' ')}</div>` : ''}
        ${rec.idle_measures?.length ? `<p class="faint" style="margin:0">${tx`Mesures où vous n'avez rien joué (non comptées) : ${rec.idle_measures.slice(0, 12).join(', ')}${rec.idle_measures.length > 12 ? '…' : ''}.`}</p>` : ''}
        <div class="card flat" style="padding:12px">${tx`<strong>${icon('sparkles', 15)} Conseils du coach</strong>`}${advice.map((a) => `<div class="advice"><b>${esc(a.title)}</b><span>${esc(a.reason)}</span></div>`).join('')}</div>
      </div>`);
      const actions = [];
      const first = advice.find((a) => a.action && a.action !== 'restart');
      const run = {
        loop: () => { setLoopMeasures(Math.max(1, hard[0] - 1), hard[hard.length - 1] + 1, true); player.setSpeed(Math.max(0.4, player.speed - 0.2)); syncSpeed(); },
        slower: () => { player.setSpeed(Math.max(0.2, player.speed - 0.2)); syncSpeed(); restart(); },
        faster: () => { player.setSpeed(Math.min(2, player.speed + 0.1)); syncSpeed(); restart(); },
        wait: () => view.querySelector('[data-mode="wait"]').click(),
        // passage en mode Jeu : le tempo de départ réglé par l'élève s'applique (gestionnaire des modes)
        play: () => view.querySelector('[data-mode="play"]').click(),
        metronome: () => { player.metronome = true; syncToggles(); restart(); },
        both: () => view.querySelector('[data-hand="both"]').click(),
        left: () => view.querySelector('[data-hand="L"]').click(),
        right: () => view.querySelector('[data-hand="R"]').click(),
        coordination: () => ctx.navigate('lessons', { course: 'coordination', lesson: 'co-01' }),
        chords: () => ctx.navigate('player', { exercise: { type: 'chords', key: 0, hands: 'R', bpm: 60 } }),
        // suite : retour à la page d'origine (Accueil, Défis, Parcours…), et non une page fixe
        next: () => ctx.back(st.source.kind === 'lesson' ? 'path' : 'home'),
      };
      if (first && run[first.action]) actions.push({ label: first.title, kind: 'primary', icon: 'sparkles', run: run[first.action] });
      actions.push({ label: tx('Rejouer'), icon: 'restart', run: () => restart() });
      actions.push({ label: tx('Fermer'), kind: 'ghost' });
      modal({ title: passed ? tx('Bravo, leçon validée !') : tx('Bilan de la séance'), icon: passed ? 'trophy' : 'chart', body, actions, wide: true });
    }

    /** Bilan d'une épreuve d'examen ou de positionnement, puis épreuve suivante ou bilan complet. */
    function showExamResult(ex, rec) {
      const placement = ex.kind === 'placement';
      const levelTitle = (id) => levelById(id)?.title || id;
      let headline;
      const partWord = placement ? tx('Étape') : tx('Épreuve');
      // 2.0 : chaque épreuve garde son état ; un niveau est validé quand toutes ses épreuves ont été réussies (passages différents admis)
      const states = ex.states || [];
      const passedTotal = ex.passedTotal ?? states.filter((x) => x.state === 'passed').length;
      const remaining = states.filter((x) => x.state !== 'passed');
      if (!ex.finished) headline = ex.passed ? tx`${partWord} réussie` : tx`${partWord} non réussie`;
      else if (placement) headline = tx`Niveau de départ conseillé : ${levelTitle(ex.outcome.recommended)}`;
      else headline = ex.runPassed ? tx`🎓 Niveau ${levelTitle(st.exam.levelId)} validé !` : tx`Épreuves réussies : ${passedTotal} / ${states.length || ex.total}`;
      const body = `<div class="col">
        <div class="row" style="gap:20px;align-items:center">${ring(rec.accuracy / 100, { label: `${Math.round(rec.accuracy)}${PERCENT}`, sub: tx('précision') })}
          <div class="col" style="gap:6px;flex:1"><strong style="font-size:1.1em;color:var(--text)">${esc(headline)}</strong>
            <span class="chip ${ex.passed ? 'on' : 'bad'}" style="align-self:flex-start">${partWord} ${ex.partIndex + 1} / ${ex.total}${COLON}${ex.passed ? tx('réussie') : tx('non réussie')}</span>
            ${ex.reasons?.length ? `<span class="muted">${esc(ex.reasons.join(' · '))}</span>` : ''}</div></div>
        ${states.length && !placement ? `<div class="row wrap" style="gap:6px" data-exam-parts>${states.map((x) => `<span class="chip ${x.state === 'passed' ? 'on' : x.state === 'failed' ? 'bad' : ''}">${esc(tx`Épreuve ${x.index + 1} : ${lower(x.label)}`)}${x.best != null ? ` ${tx`(meilleur ${Math.round(x.best)} %)`}` : ''}</span>`).join('')}</div>` : ''}
        ${ex.finished && placement ? `<p style="margin:0">${tx`${ex.outcome.validated.length ? `${tx`Niveaux ouverts par l'évaluation : ${esc(ex.outcome.validated.map(levelTitle).join(', '))} (chacun reste à confirmer par ses autres épreuves).`} ` : ''}${ex.outcome.failedSkill ? tx`Compétence à consolider : ${esc(lower(ex.outcome.failedSkill))}.` : tx('Toutes les étapes sont réussies.')} C'est un conseil, pas un verdict : vous choisissez où commencer, et vous pourrez refaire l'évaluation quand vous voulez.`}</p>` : ''}
        ${!ex.finished && placement ? `<p class="muted" style="margin:0">${tx`Vous pouvez enchaîner avec l'étape suivante ou faire une pause : l'évaluation reprendra où vous l'avez laissée (page Niveaux).`}</p>` : ''}
        ${ex.finished && !placement && !ex.runPassed ? `<p style="margin:0">${tx`Les épreuves réussies sont conservées. ${remaining.length ? tx`Il reste à réussir : ${esc(remaining.map((x) => x.skill || x.title).join(', '))}. Le prochain passage ne proposera que ${remaining.length > 1 ? tx('ces épreuves') : tx('cette épreuve')}.` : ''} Le bilan propose des exercices pour la préparer.`}</p>` : ''}
        ${!ex.finished && !ex.passed && !placement ? `<p class="muted" style="margin:0">${tx`L'examen continue : les épreuves restantes sont évaluées pour établir un bilan complet.`}</p>` : ''}
      </div>`;
      const actions = [];
      if (ex.next != null) {
        actions.push({ label: tx`${partWord} suivante (${ex.next + 1} / ${ex.total})`, kind: 'primary', icon: 'play', run: () => ctx.navigate('player', { exercise: ex.nextPart.spec, mode: ex.nextPart.mode, exam: { ...st.exam, partIndex: ex.next, part: ex.nextPart }, returnTo: 'levels' }, { replace: true }) });
        if (placement) actions.push({ label: tx('Faire une pause'), icon: 'pause', run: () => ctx.navigate('levels', { runId: ex.runId }, { replace: true }) });
      } else {
        actions.push({ label: tx('Voir le bilan'), kind: 'primary', icon: 'chart', run: () => ctx.navigate('levels', { runId: ex.runId }, { replace: true }) });
      }
      actions.push({ label: tx('Fermer'), kind: 'ghost' });
      modal({ title: placement ? tx('Évaluation de départ') : tx('Examen de fin de niveau'), icon: placement ? 'target' : 'trophy', body, actions, wide: true });
    }

    // ——— Boucles ———
    function setLoopMeasures(a, b, smart = false) {
      const ms = st.song.measures;
      const ia = Math.max(0, Math.min(ms.length - 1, a - 1));
      const ib = Math.max(ia, Math.min(ms.length - 1, b - 1));
      const start = ms[ia].time;
      const end = ib + 1 < ms.length ? ms[ib + 1].time : st.song.duration;
      player.setLoop(start, end);
      st.loopMode = smart ? 'smart' : 'simple';
      st.successes = 0;
      st.passSnap = { ...evaluator.stats };
      player.seek(start);
      evaluator.reset(start);
      renderPanel();
    }

    function clearLoop() {
      player.setLoop(null, null);
      st.loopMode = 'off';
      st.loopA = null;
      st.abA = null;
      updateAbButtons();
      renderPanel();
    }

    function loopButton() {
      const m = currentMeasure();
      if (st.loopMode !== 'off') return clearLoop();
      if (st.loopA == null) {
        st.loopA = m;
        hud(tx`Début de boucle : mesure ${m}. Appuyez encore pour la fin.`);
        return renderPanel();
      }
      setLoopMeasures(Math.min(st.loopA, m), Math.max(st.loopA, m), true);
      st.loopA = null;
      hud(tx('Boucle intelligente activée'));
    }

    /** Boucle A–B précise (à la position exacte, pas seulement à la mesure). */
    function setA() {
      st.abA = Math.max(player.startTime(), player.time);
      if (player.loop) player.setLoop(null, null);
      st.loopMode = 'off';
      hud(tx`Point A : ${formatDuration(st.abA)} (mesure ${player.position(st.abA).measure})`);
      updateAbButtons();
    }
    function setB() {
      if (st.abA == null) { setA(); return; }
      const a = st.abA;
      const b = player.time;
      if (Math.abs(b - a) < 0.3) return hud(tx('Le point B doit être après le point A (au moins 0,3 s)'), 'bad');
      player.setLoop(Math.min(a, b), Math.max(a, b));
      st.loopMode = 'simple';
      st.passSnap = { ...evaluator.stats };
      player.seek(Math.min(a, b));
      evaluator.reset(Math.min(a, b));
      st.abA = null;
      hud(tx`Boucle A–B : ${formatDuration(player.loop.start)} → ${formatDuration(player.loop.end)}`, 'ok');
      updateAbButtons();
      renderPanel();
    }
    function updateAbButtons() {
      $('[data-a="setA"]').classList.toggle('on', st.abA != null || Boolean(player.loop));
      $('[data-a="setB"]').classList.toggle('on', Boolean(player.loop));
    }

    /** Résultat d'un passage (boucle ou morceau) : uniquement s'il a réellement été joué. */
    function passResult() {
      const now = evaluator.stats;
      const snap = st.passSnap || { hits: 0, wrong: 0, misses: 0 };
      const hits = now.hits - snap.hits;
      const wrong = now.wrong - snap.wrong;
      const errs = wrong + now.misses - snap.misses;
      const played = hits + wrong;
      return { hits, errs, played, accuracy: hits + errs ? (hits / (hits + errs)) * 100 : 0 };
    }

    function applyAdaptive(r) {
      const cfg = ctx.settings.learning;
      if (!cfg.adaptiveTempo || st.mode === 'listen' || st.exam) return;
      st.adaptive.cfg = { ...st.adaptive.cfg, ...cfg };
      const d = st.adaptive.record({ accuracy: r.accuracy, played: r.played }, player.speed);
      if (d.action) { player.setSpeed(d.speed); syncSpeed(); }
      hud(d.reason, d.action === 'lower' ? 'bad' : d.action === 'raise' ? 'ok' : '');
    }

    player.on('loop', () => {
      if (!evaluator || st.mode === 'listen') { evaluator?.reset(player.loop?.start ?? 0); return; }
      const r = passResult();
      const cfg = ctx.settings.learning;
      if (st.loopMode === 'smart' && r.played > 0) {
        if (r.accuracy >= cfg.loopThreshold) {
          if (player.speed < 0.999) {
            player.setSpeed(Math.min(1, player.speed + cfg.tempoStep / 100));
            hud(tx`Réussi (${Math.round(r.accuracy)} %) : vitesse ${Math.round(player.speed * 100)} %`, 'ok');
          } else {
            st.successes++;
            hud(tx`Réussi à pleine vitesse : ${st.successes} / ${cfg.loopSuccesses}`, 'ok');
            if (st.successes >= cfg.loopSuccesses) {
              ctx.synth.cue('success');
              toast(tx('🎉 Passage maîtrisé ! La boucle est terminée.'), { kind: 'success' });
              clearLoop();
            }
          }
        } else {
          st.successes = 0;
          if (cfg.autoSlowDown && player.speed > 0.35) player.setSpeed(Math.max(0.3, player.speed - cfg.tempoStep / 200));
          hud(tx`${Math.round(r.accuracy)} % : on recommence${cfg.autoSlowDown ? ` à ${Math.round(player.speed * 100)}${PERCENT}` : ''}`, 'bad');
        }
        syncSpeed();
      } else if (st.loopMode === 'smart') {
        hud(tx('Passage non joué : il ne compte ni comme réussite ni comme échec.'));
      } else {
        applyAdaptive(r);
      }
      st.passSnap = { ...evaluator.stats };
      evaluator.reset(player.loop ? player.loop.start : 0);
    });

    // ——— Retour intelligent ———
    function smartRewind(step) {
      const cfg = ctx.settings.learning;
      let t;
      if (cfg.rewindTo === 'seconds') t = step.time - cfg.rewindSeconds;
      else if (cfg.rewindTo === 'notes') {
        const i = evaluator.steps.indexOf(step);
        t = evaluator.steps[Math.max(0, i - 4)].time - 0.3;
      } else {
        const ms = st.song.measures;
        let mi = measureIndexAt(ms, step.time);
        if (mi > 0 && step.time - ms[mi].time < 0.05) mi--;
        t = ms[Math.max(0, mi)].time - 0.2;
      }
      t = Math.max(player.startTime(), t);
      player.seek(t);
      evaluator.reset(t);
      hud(tx('Retour en arrière : reprenons calmement'), 'bad');
    }

    // ——— Entrées de l'élève ———
    function userNoteOn(pitch, velocity = 96, at = null) {
      if (!st.song) return;
      const vel = ctx.settings.midi.velocitySensitive ? velocity : 96;
      if (ctx.settings.midi.thru) ctx.sound.noteOn(pitch, vel, null, 'user');
      let r = null;
      if (evaluator?.active) {
        if (!player.playing && st.mode === 'wait') {
          const step = evaluator.currentStep();
          if (step && step.pitches.has(pitch)) {
            // l'élève commence en jouant la note attendue : elle compte tout de suite (pas besoin de la rejouer)
            ensureSession();
            if (step.time - player.time > 0.5) player.seek(step.time - 0.05);
            player.play();
          }
        }
        // horodatage du message MIDI : la note est jugée à l'instant où elle a été jouée, pas à celui où elle est traitée
        r = evaluator.noteOn(pitch, at != null ? player.timeAt(at) : player.time);
        if (r) ensureSession();
      }
      stage.press(pitch, r === 'hit' ? 'hit' : r === 'wrong' ? 'wrong' : 'neutral');
      if (r) stage.pulse(pitch, r === 'hit' ? 'hit' : 'wrong');
    }

    function userNoteOff(pitch) {
      stage.release(pitch);
      if (ctx.settings.midi.thru) ctx.sound.noteOff(pitch, 'user');
    }

    const offOn = ctx.devices.on('noteon', (e) => userNoteOn(e.pitch, e.velocity, e.at));
    const offOff = ctx.devices.on('noteoff', (e) => userNoteOff(e.pitch));
    const offPedal = ctx.devices.on('pedal', (e) => { stage.userPedal = e.down; if (ctx.settings.midi.thru) ctx.sound.setSustain(e.down, 'user'); });

    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      const p = stage.pitchAt(e.clientX - r.left, e.clientY - r.top);
      if (p == null) return;
      canvas.setPointerCapture(e.pointerId);
      st.mouseKey = p;
      userNoteOn(p, 90);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (st.mouseKey == null) return;
      const r = canvas.getBoundingClientRect();
      const p = stage.pitchAt(e.clientX - r.left, e.clientY - r.top);
      if (p != null && p !== st.mouseKey) {
        userNoteOff(st.mouseKey);
        st.mouseKey = p;
        userNoteOn(p, 90);
      }
    });
    const mouseUp = () => {
      if (st.mouseKey != null) userNoteOff(st.mouseKey);
      st.mouseKey = null;
    };
    canvas.addEventListener('pointerup', mouseUp);
    canvas.addEventListener('pointercancel', mouseUp);

    // ——— Transport ———
    function togglePlay() {
      if (!st.song) return;
      if (player.playing) {
        player.pause();
      } else {
        ensureSession();
        $('[data-a="resume"]').classList.add('hidden');
        player.play({ countIn: ctx.settings.learning.countIn && st.mode !== 'listen' });
      }
    }

    function restart() {
      const t = player.loop ? player.loop.start : player.startTime();
      player.seek(t);
      evaluator.reset(t);
      st.passSnap = { ...evaluator.stats };
      st.combo = 0;
      ensureSession();
      player.play({ countIn: ctx.settings.learning.countIn && st.mode !== 'listen' });
    }

    function stop() {
      player.stop();
      evaluator.reset(player.time);
      st.combo = 0;
      return saveSession();
    }

    function currentMeasure() {
      return st.song?.measures[Math.max(0, measureIndexAt(st.song.measures, player.time + 0.01))]?.number ?? 1;
    }

    function seekMeasure(delta) {
      const ms = st.song.measures;
      let i = measureIndexAt(ms, player.time + 0.01) + delta;
      if (delta < 0 && player.time - ms[Math.max(0, i + 1)]?.time > 0.4) i++;
      i = Math.max(0, Math.min(ms.length - 1, i));
      const t = Math.max(0, ms[i].time - 0.05);
      player.seek(t);
      evaluator.reset(t);
    }

    function seekBy(seconds) {
      player.seekBy(seconds);
      evaluator.reset(player.time);
    }

    /** Morceau (ou leçon) précédent / suivant, dans l'ordre alphabétique de la bibliothèque. */
    async function neighbour(delta) {
      if (st.source.kind === 'lesson') {
        const list = allLessons();
        const i = list.findIndex((l) => l.id === st.source.lesson.id);
        if (i < 0) return toast(tx('Précédent / suivant : revenez au cours pour choisir un autre exercice.'));
        const next = list[i + delta];
        if (!next) return toast(delta > 0 ? tx('C\'est la dernière leçon du parcours.') : tx('C\'est la première leçon du parcours.'));
        await saveSession();
        return ctx.navigate('player', { lesson: next, mode: next.kind === 'piece' ? 'wait' : undefined }, { replace: true });
      }
      if (st.source.kind !== 'piece') return toast(tx('Précédent / suivant : disponible pour les morceaux et les leçons.'));
      const list = ctx.pieces.filter((p) => !p.missing).sort((a, b) => a.title.localeCompare(b.title, i18n.language));
      const i = list.findIndex((p) => p.id === st.piece.id);
      const next = list[(i + delta + list.length) % list.length];
      if (!next || next.id === st.piece.id) return;
      await saveSession();
      ctx.navigate('player', { pieceId: next.id, mode: st.mode, hands: st.hands }, { replace: true });
    }

    player.on('state', ({ playing }) => {
      $('[data-a="play"]').innerHTML = icon(playing ? 'pause' : 'play', 22);
      const ib = immSlot?.querySelector('[data-ib="play"]');
      if (ib) ib.innerHTML = `${icon(playing ? 'pause' : 'play', 16)}<span>${playing ? tx('Pause') : txc('bouton', 'Lecture')}</span>`;
    });
    player.on('blocked', (b) => hud(b.text, 'bad'));
    player.on('end', ({ repeat }) => {
      if (st.mode !== 'listen' && evaluator) applyAdaptive(passResult());
      st.passSnap = evaluator ? { ...evaluator.stats } : null;
      if (repeat) {
        evaluator?.reset(player.startTime());
        return;
      }
      if (st.session) st.session.completed = true;
      saveSession({ showSummary: true });
    });
    player.on('speed', () => {
      if (st.session) st.session.maxSpeed = Math.max(st.session.maxSpeed, player.speed);
      evaluator?.setSpeed(player.speed || 1);
    });

    function syncSpeed() {
      const v = Math.round(player.speed * 100);
      $('[data-speed]').value = v;
      $('[data-speednum]').value = v;
      const sel = $('[data-speedpreset]');
      sel.value = v === 0 || SPEED_PRESETS.includes(v) ? String(v) : '';
      evaluator?.setSpeed(player.speed || 1);
    }

    function setSpeedPct(v) {
      player.setSpeed(Math.max(0, Math.min(200, Math.round(Number(v) || 0))) / 100);
      st.speedTouched = true;
      syncSpeed();
      if (player.speed === 0) hud(tx('Vitesse 0 % : lecture en pause'), 'bad');
    }

    // ——— HUD ———
    function hud(text, kind = '') {
      st.hudMsg = { text, kind, until: performance.now() + 2800 };
    }

    let lastHud = '';
    function renderHud() {
      const parts = [];
      if (evaluator?.active && (st.session || evaluator.stats.hits + evaluator.stats.wrong)) {
        const sum = evaluator.summary();
        // statistiques en direct : masquées en mode immersif (classe « stat »)
        parts.push(`<span class="pill stat">${icon('target', 15)}${Math.round(sum.accuracy)}${PERCENT}</span>`);
        if (st.combo >= 5) parts.push(`<span class="pill ok stat">${icon('flame', 15)}${st.combo}</span>`);
      }
      if (ctx.settings.display.showChordName && st.chord) parts.push(`<span class="pill chord-pill">${esc(st.chord)}</span>`);
      if (player.loop) parts.push(`<span class="pill">${icon('repeat', 15)}${st.loopMode === 'smart' ? tx('Boucle intelligente') : tx('Boucle A–B')} · ${Math.round(player.speed * 100)}${PERCENT}</span>`);
      else if (st.loopA != null) parts.push(`<span class="pill">${icon('repeat', 15)}${tx`Début : mesure ${st.loopA}`}</span>`);
      else if (st.abA != null) parts.push(`<span class="pill">${tx`A : ${formatDuration(st.abA)} — placez B`}</span>`);
      if (player.speed === 0) parts.push(`<span class="pill bad">${tx`Vitesse 0 %`}</span>`);
      if (st.hudMsg && performance.now() < st.hudMsg.until) parts.push(`<span class="pill ${st.hudMsg.kind}">${esc(st.hudMsg.text)}</span>`);
      const html = parts.join('');
      if (html !== lastHud) {
        $('[data-hud]').innerHTML = html;
        lastHud = html;
      }
    }

    // ——— Panneau d'apprentissage ———
    function renderPanel() {
      const panel = $('[data-panel]');
      if (!panel || !st.song) return;
      const mode = MODES.find((m) => m.id === st.mode);
      const tracks = st.song.tracks.filter((t) => t.noteCount > 0);
      const devs = ctx.devices.list().listening;
      const cfg = ctx.settings.learning;
      const fade = cfg.fadeNames && st.progress ? nameFadeLevel(st.progress.progress) : 0;
      panel.innerHTML = `
        <div><h3>${tx`Consigne`}</h3><p style="margin:0;line-height:1.5">${esc(mode.help)}${st.mode !== 'listen' ? ` ${tx`Vous jouez : <strong>${esc(lower(HANDS.find((h) => h.id === st.hands)?.label || ''))}</strong>${cfg.playOtherHands && st.hands !== 'both' ? tx(', l\'ordinateur joue le reste') : ''}.`}` : ''}</p></div>
        <div class="row wrap" style="gap:6px"><span class="chip ${devs.length ? 'on' : ''}">${icon('usb', 13)}${devs.length ? esc(devs.map((d) => d.name).join(', ')) : tx('Aucun clavier MIDI')}</span><span class="chip"><i class="legend-key user">${tx`</i>vos notes`}</span><span class="chip"><i class="legend-key auto">${tx`</i>jouées par le logiciel`}</span></div>
        ${st.fingerAdapt ? `<div class="card flat" style="padding:12px"><strong style="display:flex;align-items:center;gap:6px">${icon('hand', 14)}${tx`Doigté adapté</strong>`}<p class="muted" style="margin:6px 0 8px;font-size:.88em">${esc(st.fingerAdapt.message)}</p>
          <div class="row wrap">${st.fingerAdapt.simplified ? `<button class="btn sm" data-a="simplified">${icon('wand', 13)}${tx`Version simplifiée`}</button>` : ''}<button class="btn sm ghost" data-a="fingersettings">${icon('settings', 13)}${tx`Doigts utilisables`}</button></div></div>` : ''}
        ${st.noHelp ? `<div class="chip on" style="align-self:flex-start">${tx`Jeu sans aide (performance)`}</div>` : ''}
        ${st.mode === 'wait' && !st.noHelp ? `<div><h3>${tx`Prochaine note`}</h3><div class="big-note" data-next>—</div><div class="muted" data-nextsub></div></div>` : ''}
        ${st.mode !== 'listen' ? `<div><h3>${tx`Séance`}</h3><div class="mini-stats" data-ministats></div><div class="err-types" data-errtypes></div></div>` : ''}
        ${player.loop ? `<div class="card flat" style="padding:12px"><strong>${st.loopMode === 'smart' ? tx('Boucle intelligente') : tx('Boucle A–B')}</strong><p class="muted" style="margin:6px 0 10px;font-size:.9em">${st.loopMode === 'smart' ? tx`Réussissez le passage à ${cfg.loopThreshold} % : la vitesse augmente de ${cfg.tempoStep} % jusqu'à 100 %, puis ${cfg.loopSuccesses} réussites consécutives terminent la boucle.` : tx`${formatDuration(player.loop.start)} → ${formatDuration(player.loop.end)} : le passage est répété en continu${cfg.adaptiveTempo ? tx(', avec tempo adaptatif') : ''}.`}</p><button class="btn sm" data-a="clearloop">${icon('x', 14)}${tx`Arrêter la boucle`}</button></div>` : ''}
        ${st.mode !== 'listen' ? `<div class="adult-only"><h3>${tx`Coach`}</h3><div class="col" style="gap:4px;font-size:.9em">
          <label class="track-row" style="cursor:pointer"><span class="name">${tx`Tempo adaptatif`}</span>${`<span class="switch"><input type="checkbox" data-o="learning.adaptiveTempo" ${cfg.adaptiveTempo ? 'checked' : ''}><span></span></span>`}</label>
          <span class="faint">${cfg.adaptiveTempo ? tx`+${cfg.adaptStep} % après ${cfg.adaptRaiseAfter} passages ≥ ${cfg.adaptThreshold} %, −${cfg.adaptStep} % après ${cfg.adaptLowerAfter} passages < ${cfg.adaptFailBelow} % (entre ${cfg.adaptMin} et ${cfg.adaptMax} %).` : tx('Désactivé : la vitesse ne change que si vous la modifiez.')}</span>
          <label class="track-row" style="cursor:pointer"><span class="name">${tx`Masquer progressivement les noms`}</span><span class="switch"><input type="checkbox" data-o="learning.fadeNames" ${cfg.fadeNames ? 'checked' : ''}><span></span></span></label>
          ${cfg.fadeNames ? `<span class="faint">${st.progress ? tx`Progression ${Math.round(st.progress.progress)} % : ${Math.round(fade * 100)} % des noms masqués.` : tx('Selon votre progression sur ce morceau (aucune séance pour l\'instant : tous les noms sont visibles).')}</span>` : ''}
        </div></div>` : ''}
        ${st.piece ? `<div><h3>${tx`Passages`}</h3>${st.markers.map((m) => `<div class="track-row"><span class="name" data-marker="${m.id}" style="cursor:pointer" title="${tx`Boucler ce passage`}">${icon('repeat', 13)} ${esc(m.name)} <span class="faint">${formatDuration(m.start)}${m.end ? `–${formatDuration(m.end)}` : ''}</span></span><button class="icon-btn sm" data-marker-del="${m.id}" title="${tx`Supprimer`}" aria-label="${tx`Supprimer`}">${icon('x', 13)}</button></div>`).join('')}
          <button class="btn sm" data-a="addmarker" style="margin-top:6px">${icon('plus', 13)}${player.loop ? tx('Marquer la boucle actuelle') : tx('Marquer la mesure actuelle')}</button></div>
        <div><h3>${tx`Notes personnelles`}</h3>${st.annotations.map((a) => `<div class="track-row ${a.measure && a.measure === currentMeasure() ? 'note-now' : ''}"><span class="name" style="white-space:normal">${a.measure ? `<span class="chip">m. ${a.measure}</span> ` : ''}${esc(a.text)}</span></div>`).join('') || `<p class="faint" style="margin:0;font-size:.86em">${tx`Aucune note : ajoutez un rappel (doigté, conseil, difficulté).`}</p>`}
          <button class="btn sm" data-a="addnote" style="margin-top:6px">${icon('edit', 13)}${tx`Note sur la mesure actuelle`}</button></div>` : ''}
        <div class="adult-only"><h3>${tx`Pistes et mains`}</h3>${tracks.map((t) => {
          const role = st.roles[t.index] ?? 'A';
          return `<div class="track-row"><span class="dot" style="background:${role === 'R' ? 'var(--right-hand)' : role === 'L' ? 'var(--left-hand)' : role === 'S' ? 'linear-gradient(90deg,var(--left-hand),var(--right-hand))' : 'var(--accomp)'}"></span><span class="name" title="${esc(trackName(t.name))}">${esc(trackName(t.name) || tx`Piste ${t.index + 1}`)} <span class="faint">(${t.noteCount})</span></span>
            <select class="select" data-role="${t.index}" aria-label="${tx`Rôle de la piste ${esc(trackName(t.name) || tx`Piste ${t.index + 1}`)}`}">${ROLES.map(([id, l]) => `<option value="${id}" ${id === role ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`;
        }).join('')}
        <p class="faint" style="font-size:.85em;margin:6px 0 0">${tx`Main droite / gauche : pistes à apprendre. Accompagnement : joué par le logiciel. Muet : ni affiché ni joué.`}</p>
        ${Object.values(st.roles).includes('S') ? `<label class="field" style="margin-top:10px">${tx`Point de partage des mains :`} <strong data-splitv>${esc(nn(cfg.splitPoint))}</strong><input type="range" min="48" max="72" value="${cfg.splitPoint}" data-split></label>` : ''}</div>
        ${st.piece ? `<div><h3>${tx`Morceau`}</h3><div class="row wrap">${levelBadge(st.piece.level)}${st.piece.key_name ? `<span class="chip" title="${tx`Tonalité estimée automatiquement`}">${esc(st.piece.key_name)} ${tx`(estimation)`}</span>` : ''}${st.piece.tempo ? `<span class="chip">${tx`${Math.round(st.piece.tempo)} bpm`}</span>` : ''}${st.progress ? `<span class="chip">${tx`Progression ${Math.round(st.progress.progress)} %`}</span>` : ''}</div></div>` : ''}
        <div><h3>${tx`Raccourcis`}</h3><div class="shortcut-list muted" style="font-size:.88em">${[
          ['playPause', tx('Lecture / pause')], ['stop', tx('Arrêt (retour au début)')], ['back', tx('Mesure précédente')], ['forward', tx('Mesure suivante')], ['rewind', tx('Retour rapide')], ['fastForward', tx('Avance rapide')],
          ['slower', tx('Ralentir')], ['faster', tx('Accélérer')], ['loop', tx('Boucle intelligente')], ['setA', tx('Point A')], ['setB', tx('Point B')], ['repeat', tx('Répétition')], ['toggleNav', tx('Menu')], ['togglePanel', tx('Ce panneau')], ['immersive', tx('Mode immersif')], ['toggleControls', tx('Commandes (immersif)')], ['record', tx('Enregistrer')],
        ].map(([k, l]) => `<span class="kbd">${esc(keyLabelOf(sc()[k]))}</span><span>${l}</span>`).join('')}${ctx.settings.midi.computerKeyboard ? `<span class="kbd">${labelOf ? esc(['KeyA', 'KeyS', 'KeyD', 'KeyF'].map(labelOf).join(' ')) : 'A S D F'}…</span><span>${tx`Jouer avec les lettres inscrites sur les touches (octave ${st.octave} ; ${esc(labelOf ? labelOf(sc().octaveDown) : keyLabelOf(sc().octaveDown))} / ${esc(labelOf ? labelOf(sc().octaveUp) : keyLabelOf(sc().octaveUp))} pour changer d'octave)`}</span>` : ''}</div>
        ${ctx.settings.midi.computerKeyboard ? `<button class="btn sm" data-a="ckeys" style="margin-top:8px">${icon('keyboard', 14)}${tx`Schéma des touches du clavier d'ordinateur`}</button>` : ''}
        <p class="faint" style="font-size:.85em">${tx`Modifiables dans Paramètres › Raccourcis clavier.`}</p></div>`;
      updatePanelLive(true);
    }

    let lastLive = '';
    function updatePanelLive(force = false) {
      const panel = $('[data-panel]');
      if (!panel || !evaluator || panel.classList.contains('hidden')) return;
      const step = evaluator.currentStep();
      const sum = evaluator.summary();
      const raw = evaluator.stats;
      const key = `${step?.time}|${step?.pressed.size}|${raw.hits}|${raw.wrong}|${raw.misses}`;
      if (!force && key === lastLive) return;
      lastLive = key;
      const next = panel.querySelector('[data-next]');
      if (next) {
        if (step && !namesShown(ctx.settings.general.noteNames)) {
          // notation « aucun nom » : la consigne ne révèle pas le nom de la note
          const fingers = step.notes.filter((n) => n.finger).map((n) => n.finger);
          next.textContent = step.pitches.size > 1 ? tx`${step.pitches.size} notes` : tx('1 note');
          panel.querySelector('[data-nextsub]').textContent = tx`Touche${step.pitches.size > 1 ? 's' : ''} mise${step.pitches.size > 1 ? 's' : ''} en évidence sur le clavier${fingers.length ? ` ${tx`· doigt${fingers.length > 1 ? 's' : ''} ${fingers.join(', ')}`}` : ''} · mesure ${step.measure}`;
        } else if (step) {
          const pitches = [...step.pitches].sort((a, b) => a - b);
          const chord = pitches.length >= 3 ? detectChord(pitches, { lang: ctx.settings.general.noteNames, sf: signatureAt(step.time) }) : null;
          next.textContent = chord ? chord.name : pitches.map(nn).join(' + ');
          const fingers = step.notes.filter((n) => n.finger).map((n) => tx`${nn(n.pitch)} : doigt ${n.finger}`);
          panel.querySelector('[data-nextsub]').textContent = chord ? tx`Accord attendu : ${chordPitchNames(chord, pitches, { lang: ctx.settings.general.noteNames, octaveStyle: ctx.settings.general.octaveStyle }).join(' + ')}` : fingers.length ? fingers.join(', ') : tx`Mesure ${step.measure} · ${step.notes[0].hand === 'L' ? tx('main gauche') : tx('main droite')}`;
        } else {
          next.textContent = '✓';
          panel.querySelector('[data-nextsub]').textContent = tx('Toutes les notes ont été jouées.');
        }
      }
      const ms = panel.querySelector('[data-ministats]');
      if (ms) {
        ms.innerHTML = `<div><b>${Math.round(sum.accuracy)}${PERCENT}</b><span>${tx`précision`}</span></div><div><b>${sum.hits}</b><span>${tx`notes justes`}</span></div>
          <div><b>${sum.wrong}</b><span>${tx`fausses notes`}</span></div>${st.mode === 'play' ? `<div><b>${raw.misses}</b><span>${tx`manquées`}</span></div>` : `<div><b>${st.bestCombo}</b><span>${tx`meilleure série`}</span></div>`}`;
      }
      const et = panel.querySelector('[data-errtypes]');
      if (et) {
        const types = Object.entries(raw.types).filter(([, v]) => v > 0);
        et.innerHTML = types.length ? types.map(([k, v]) => `<span class="chip">${esc(ERROR_TYPES[k])}${COLON}${v}</span>`).join('') : '';
      }
    }

    function renderExtra() {
      const extra = $('[data-extra]');
      if (st.exam) {
        const p = st.exam.part;
        extra.innerHTML = `<span class="chip on" title="${tx`Critères fixés par le programme : ils ne dépendent pas de vos réglages`}">${icon('trophy', 13)}${esc(p.skill)} · ${p.mode === 'play' ? tx('en mesure') : tx('mode Attente')} · ${p.accuracy}${PERCENT}</span>`;
      } else if (st.exercise) {
        extra.innerHTML = `${['reading', 'rhythm', 'sight', 'intervals'].includes(st.exercise.spec.type) ? `<button class="btn sm" data-a="variant">${icon('refresh', 15)}${tx`Nouvelle variante`}</button>` : ''}
          <button class="btn sm" data-a="savelib" title="${tx`Ajouter à la bibliothèque`}">${icon('plus', 15)}${tx`Bibliothèque`}</button>
          <button class="icon-btn" data-a="export" title="${tx`Exporter en fichier MIDI`}" aria-label="${tx`Exporter en fichier MIDI`}">${icon('download', 18)}</button>`;
      } else extra.innerHTML = '';
      $('[data-a="prevpiece"]').disabled = st.source.kind === 'exercise';
      $('[data-a="nextpiece"]').disabled = st.source.kind === 'exercise';
    }

    // ——— Popovers ———
    function popover(anchor, html, { right = 12, top = 58, bottom = null } = {}) {
      document.querySelector('.popover')?.remove();
      const pop = el(`<div class="popover" style="right:${right}px;${bottom != null ? `bottom:${bottom}px` : `top:${top}px`}">${html}</div>`);
      $('[data-player]').append(pop);
      const close = (e) => {
        if (!pop.isConnected) { document.removeEventListener('mousedown', close, true); return; }
        if (!pop.contains(e.target) && e.target !== anchor && !anchor.contains(e.target)) {
          pop.remove();
          document.removeEventListener('mousedown', close, true);
        }
      };
      setTimeout(() => document.addEventListener('mousedown', close, true), 0);
      return pop;
    }

    function bindSettingInputs(pop, after) {
      pop.addEventListener('input', async (e) => {
        const k = e.target.dataset.o;
        if (!k) return;
        const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' || e.target.type === 'number' ? Number(e.target.value) : e.target.value;
        await ctx.patchSettings({ [k]: v });
        if (k.startsWith('learning.')) setupEvaluator();
        after?.(k, v, e.target);
      });
    }

    function optionsPopover(anchor) {
      const cs = ctx.settings;
      const pop = popover(anchor, `
        <label class="track-row" style="cursor:pointer" title="${tx`Évaluation autonome : noms des notes, doigtés et touches attendues masqués ; la séance compte comme réussite sans aide`}"><span class="name">${tx`<strong>Jouer sans aide</strong> (performance)`}</span><span class="switch"><input type="checkbox" data-nohelp ${st.noHelp ? 'checked' : ''}><span></span></span></label>
        <label class="field">${tx`Notation des notes`}<select class="select" data-o="general.noteNames">${NOTATIONS.map(([v, l]) => `<option value="${v}" ${cs.general.noteNames === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label class="field">${tx`Repères sur le clavier`}<select class="select" data-o="display.keyLabels">${[['none', tx('Aucun')], ['c', tx('Les Do (repères d\'octave)')], ['all', tx('Toutes les touches blanches')], ['every', tx('Toutes les touches (blanches et noires)')]].map(([v, l]) => `<option value="${v}" ${cs.display.keyLabels === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        <label class="field">${tx`Notation sur les touches`}<select class="select" data-o="display.keyNoteNames">${[['same', tx('Comme la notation des notes')], ...NOTATIONS].map(([v, l]) => `<option value="${v}" ${(cs.display.keyNoteNames || 'same') === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
        ${[['display.showNoteNames', tx('Noms des notes qui tombent (morceaux)')], ['display.exerciseNoteNames', tx('Noms des notes qui tombent (exercices et leçons)')], ['display.showFingers', tx('Doigtés 1 à 5 (lorsqu\'ils sont connus)')], ['display.showMeasures', tx('Barres de mesure')], ['display.showChordName', tx('Nom de l\'accord')], ['display.computerHints', tx('Lettres du clavier d\'ordinateur sur les touches')], ['learning.countIn', tx('Décompte avant de jouer')], ['learning.playOtherHands', tx('L\'ordinateur joue l\'autre main')], ['learning.guideSound', tx('Entendre aussi mes notes (guide)')], ['display.particles', tx('Effets lumineux')], ['display.flame', tx('Flamme des notes tenues')], ['learning.resumePrompt', tx('Proposer de reprendre là où j\'en étais')]].map(([k, l]) => {
          const [a, b] = k.split('.');
          return `<label class="track-row" style="cursor:pointer"><span class="name">${l}</span><span class="switch"><input type="checkbox" data-o="${k}" ${cs[a][b] ? 'checked' : ''}><span></span></span></label>`;
        }).join('')}
        <label class="field">${tx`En cas d'erreur`}<select class="select" data-o="learning.errorBehavior"><option value="wait" ${cs.learning.errorBehavior === 'wait' ? 'selected' : ''}>${tx`Attendre la bonne note`}</option><option value="pause" ${cs.learning.errorBehavior === 'pause' ? 'selected' : ''}>${tx`Mettre la lecture en pause`}</option><option value="retry" ${cs.learning.errorBehavior === 'retry' ? 'selected' : ''}>${tx`Arrêt puis reprise (mode Jeu)`}</option><option value="rewind" ${cs.learning.errorBehavior === 'rewind' ? 'selected' : ''}>${tx`Retour intelligent après ${cs.learning.rewindAfter} erreurs`}</option><option value="ignore" ${cs.learning.errorBehavior === 'ignore' ? 'selected' : ''}>${tx`Ignorer`}</option></select></label>
        <label class="field">${tx`Tolérance rythmique (mode jeu)`}<select class="select" data-o="learning.tolerance">${Object.entries(TOLERANCES).map(([k, t]) => `<option value="${k}" ${cs.learning.tolerance === k ? 'selected' : ''}>${t.label}</option>`).join('')}</select></label>`);
      bindSettingInputs(pop);
      pop.querySelector('[data-nohelp]').onchange = (e) => setNoHelp(e.target.checked);
    }

    /** Jouer sans aide : rien n'indique la note à jouer (évaluation autonome). Réglage de la séance, pas du profil. */
    function setNoHelp(on) {
      st.noHelp = Boolean(on);
      applyStageOptions();
      hud(st.noHelp ? tx('Jeu sans aide : noms, doigtés et notes attendues masqués') : tx('Aides rétablies'));
      renderPanel();
    }

    function updateRangeLabel() {
      const out = document.querySelector('.popover [data-rangev]');
      if (!out) return;
      const [lo, hi] = stage.range;
      let whites = 0;
      for (let p = lo; p <= hi; p++) if (![1, 3, 6, 8, 10].includes(p % 12)) whites++;
      out.textContent = tx`${nn(lo)} → ${nn(hi)} · ${hi - lo + 1} notes, ${whites} touches blanches`;
    }

    function rangePopover(anchor) {
      const cs = ctx.settings;
      const d = cs.display;
      const pitchOptions = (sel) => Array.from({ length: 128 }, (_, p) => `<option value="${p}" ${p === sel ? 'selected' : ''}>${esc(nn(p))} (${p})</option>`).join('');
      const locked = d.rangeLocked;
      const pop = popover(anchor, `
        ${tx`<strong>Plage de notes affichée</strong>`}
        <div class="muted" data-rangev style="font-size:.88em"></div>
        <label class="field">${tx`Étendue`}<select class="select" data-o="display.keyboardRange" ${locked ? 'disabled' : ''}>${RANGE_MODES.map(([v, l]) => `<option value="${v}" ${d.keyboardRange === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div class="row wrap"><button class="btn sm" data-preset="88" ${locked ? 'disabled' : ''} title="${tx`Afficher les 88 touches du piano`}">${icon('piano', 14)}${tx`Clavier complet`}</button><button class="btn sm" data-preset="auto" ${locked ? 'disabled' : ''} title="${tx`Plage choisie automatiquement selon le morceau, recentrage actif`}">${icon('wand', 14)}${tx`Automatique`}</button><button class="btn sm" data-preset="custom" ${locked ? 'disabled' : ''} title="${tx`Choisir la première note et le nombre de touches`}">${icon('sliders', 14)}${tx`Choisir…`}</button></div>
        ${d.keyboardRange === 'custom' ? `<div class="row"><label class="field" style="flex:1">${tx`Première note (la plus grave)`}<select class="select" data-o="display.rangeLow" ${locked ? 'disabled' : ''}>${pitchOptions(d.rangeLow)}</select></label><label class="field" style="width:120px">${tx`Nombre de touches`}<input type="number" class="input" min="8" max="128" step="1" value="${d.rangeHigh - d.rangeLow + 1}" data-keys ${locked ? 'disabled' : ''}></label></div>
          <label class="field">${tx`Note la plus aiguë`}<select class="select" data-o="display.rangeHigh" ${locked ? 'disabled' : ''}>${pitchOptions(d.rangeHigh)}</select></label>` : ''}
        <div class="row"><span class="muted" style="flex:1">${tx`Déplacer la plage`}</span>
          <button class="btn sm" data-shift="-12" ${locked ? 'disabled' : ''} title="${tx`Une octave plus grave`}">${tx`◀◀ Octave`}</button><button class="btn sm" data-shift="-1" ${locked ? 'disabled' : ''} title="${tx`Un demi-ton plus grave`}">◀</button>
          <button class="btn sm" data-shift="1" ${locked ? 'disabled' : ''} title="${tx`Un demi-ton plus aigu`}">▶</button><button class="btn sm" data-shift="12" ${locked ? 'disabled' : ''} title="${tx`Une octave plus aiguë`}">${tx`Octave ▶▶`}</button></div>
        <label class="track-row" style="cursor:pointer"><span class="name">${tx`Recentrer automatiquement sur les notes à jouer`}</span><span class="switch"><input type="checkbox" data-o="display.rangeFollow" ${d.rangeFollow ? 'checked' : ''} ${locked ? 'disabled' : ''}><span></span></span></label>
        <label class="track-row" style="cursor:pointer"><span class="name">${icon(locked ? 'lock' : 'unlock', 15)} ${tx`Verrouiller la plage actuelle`}</span><span class="switch"><input type="checkbox" data-lock ${locked ? 'checked' : ''}><span></span></span></label>
        <label class="field">${tx`Zoom temporel :`} <strong data-fallv>${tx`${d.fallSeconds} s visibles</strong> (moins de secondes = notes plus longues)`}<input type="range" min="1" max="10" step="0.5" value="${d.fallSeconds}" data-o="display.fallSeconds"></label>
        <label class="field">${tx`Hauteur du clavier :`} <strong data-khv>${tx`${d.keyboardHeight} px</strong>`}<input type="range" min="80" max="320" step="10" value="${d.keyboardHeight}" data-o="display.keyboardHeight"></label>
        <label class="field">${tx`Largeur occupée :`} <strong data-kwv>${d.keyboardWidth}${PERCENT}</strong><input type="range" min="40" max="100" step="5" value="${d.keyboardWidth}" data-o="display.keyboardWidth"></label>
        <p class="faint" style="font-size:.85em;margin:0">${tx`Moins de touches = notes plus larges. La plage d'affichage ne modifie jamais le morceau ; les notes hors plage sont signalées sur les bords.`}</p>`);
      updateRangeLabel();
      bindSettingInputs(pop, (k, v) => {
        if (k === 'display.fallSeconds') pop.querySelector('[data-fallv]').textContent = tx`${v} s visibles`;
        if (k === 'display.keyboardHeight') pop.querySelector('[data-khv]').textContent = `${v} px`;
        if (k === 'display.keyboardWidth') pop.querySelector('[data-kwv]').textContent = `${v}${PERCENT}`;
        if (k === 'display.rangeLow' && ctx.settings.display.keyboardRange === 'custom') {
          // nouvelle première note : le nombre de touches choisi est conservé
          const n = Math.max(8, Number(pop.querySelector('[data-keys]')?.value) || 25);
          const lo = Math.min(Number(v), 128 - n);
          ctx.patchSettings({ 'display.rangeLow': lo, 'display.rangeHigh': lo + n - 1 }).then(() => rangePopover(anchor));
        }
        if (k === 'display.keyboardRange') {
          ctx.patchSettings({ 'display.rangeShift': 0 }).then(() => { rangePopover(anchor); requestAnimationFrame(() => stage.resize()); });
        }
        updateRangeLabel();
      });
      pop.addEventListener('click', async (e) => {
        const pre = e.target.closest('[data-preset]');
        if (pre) {
          const v = pre.dataset.preset;
          const [lo, hi] = stage.range;
          await ctx.patchSettings(v === 'custom'
            ? { 'display.keyboardRange': 'custom', 'display.rangeLow': lo, 'display.rangeHigh': hi, 'display.rangeShift': 0 }
            : { 'display.keyboardRange': v, 'display.rangeShift': 0, 'display.rangeFollow': v === 'auto' });
          rangePopover(anchor);
          return requestAnimationFrame(() => stage.resize());
        }
        const b = e.target.closest('[data-shift]');
        if (!b) return;
        await ctx.patchSettings({ 'display.rangeShift': ctx.settings.display.rangeShift + Number(b.dataset.shift), 'display.rangeFollow': false });
        rangePopover(anchor);
      });
      // nombre de touches : la note la plus aiguë suit (première note + nombre de touches − 1)
      pop.querySelector('[data-keys]')?.addEventListener('change', async (e) => {
        const n = Math.max(8, Math.min(128, Math.round(Number(e.target.value) || 0)));
        const lo = Math.min(ctx.settings.display.rangeLow, 128 - n);
        await ctx.patchSettings({ 'display.rangeLow': lo, 'display.rangeHigh': lo + n - 1 });
        rangePopover(anchor);
      });
      pop.querySelector('[data-lock]').addEventListener('change', async (e) => {
        if (e.target.checked) {
          const [lo, hi] = stage.range;
          await ctx.patchSettings({ 'display.keyboardRange': 'custom', 'display.rangeLow': lo, 'display.rangeHigh': hi, 'display.rangeShift': 0, 'display.rangeLocked': true });
        } else await ctx.patchSettings({ 'display.rangeLocked': false });
        rangePopover(anchor);
      });
    }

    // ——— Enregistrement ———
    const recorder = ctx.recorder;
    const recName = () => `${(st.title || tx('Séance')).slice(0, 60)} - ${new Date().toLocaleString(i18n.locale).replace(/[/:]/g, '-').replace(',', '')}`;
    async function startRecording(opts) {
      const meta = {
        morceau: st.title, piece_id: st.piece?.id ?? null, fichier_source: st.piece?.path ?? null, mode: MODES.find((m) => m.id === st.mode)?.label,
        mains: HANDS.find((h) => h.id === st.hands)?.label, vitesse_debut: Math.round(player.speed * 100), tempo_bpm: Math.round(player.tempoAt(Math.max(0, player.time))),
        exercice: st.exercise?.spec ?? null,
      };
      await recorder.start({ ...opts, canvas, fps: ctx.settings.recording.videoFps, meta });
      toast(tx`Enregistrement ${opts.kind === 'audio' ? 'audio' : tx('vidéo')} commencé.`, { kind: 'success', timeout: 2000 });
    }
    async function stopRecording() {
      const r = await recorder.stop({ vitesse_fin: Math.round(player.speed * 100), position_fin: Math.round(player.time * 10) / 10 });
      if (!r) return;
      if (r.empty) return toast(tx('Enregistrement vide : rien n\'a été enregistré, aucun fichier conservé.'), { kind: 'warning' });
      toast(tx`Enregistrement terminé : ${r.file}`, { kind: 'success', timeout: 8000, action: { label: tx('Afficher'), run: () => ctx.api('rec:reveal', r.file) } });
    }
    async function recordPopover(anchor) {
      if (recorder.busy) {
        const pop = popover(anchor, `${tx`<strong>${icon('record', 14)} Enregistrement ${recorder.kind === 'audio' ? 'audio' : tx('vidéo')} ${recorder.state === 'paused' ? tx('en pause') : tx('en cours')}</strong>`}
          <div class="muted" style="word-break:break-all;font-size:.85em">${esc(recorder.file || '')}</div>
          <div class="row"><button class="btn" data-r="${recorder.state === 'paused' ? 'resume' : 'pause'}">${icon(recorder.state === 'paused' ? 'play' : 'pause', 15)}${recorder.state === 'paused' ? tx('Reprendre') : tx('Pause')}</button><button class="btn primary" data-r="stop">${icon('stop', 14)}${tx`Terminer`}</button></div>`, { bottom: 86, right: 12 });
        pop.addEventListener('click', async (e) => {
          const b = e.target.closest('[data-r]');
          if (!b) return;
          try {
            if (b.dataset.r === 'pause') recorder.pause();
            else if (b.dataset.r === 'resume') recorder.resume();
            else await stopRecording();
          } catch (err) { ctx.error(err); }
          pop.remove();
        });
        return;
      }
      const folder = await ctx.api('rec:folder');
      const cs = ctx.settings;
      const warn = [];
      if (cs.audio.muted) warn.push(tx('Le son est coupé : l\'enregistrement sera silencieux.'));
      if (cs.audio.output === 'midi') warn.push(tx('Le son est produit par l\'instrument MIDI externe : PianoMaster ne peut pas l\'enregistrer (cochez le micro pour capter le son ambiant).'));
      if (cs.audio.output !== 'synth' && !cs.audio.muted && cs.audio.output === 'both') warn.push(tx('Seul le synthétiseur intégré est enregistré ; l\'instrument MIDI externe ne l\'est pas.'));
      const pop = popover(anchor, `${tx`<strong>Enregistrer la séance</strong>`}
        <div class="seg" data-kind><button data-v="audio" class="on">${icon('mic', 14)}${tx`Audio (WAV)`}</button><button data-v="video">${icon('video', 14)}${tx`Vidéo (scène de jeu)`}</button></div>
        <label class="field">${tx`Nom du fichier`}<input class="input" data-name value="${esc(recName())}"></label>
        <div class="muted" style="font-size:.85em;word-break:break-all">${tx`Dossier : ${esc(folder)}`} <button class="btn sm ghost" data-r="folder">${icon('folder', 13)}${tx`Changer`}</button></div>
        <label class="track-row" style="cursor:pointer"><span class="name">${tx`Inclure le micro<br>`}<small class="faint">${tx`Capte le son de la pièce (piano acoustique, voix). Windows peut demander l'autorisation.</small>`}</span><span class="switch"><input type="checkbox" data-mic ${cs.recording.includeMic ? 'checked' : ''}><span></span></span></label>
        ${warn.map((w) => `<p class="warn-line">${esc(w)}</p>`).join('')}
        <p class="faint" style="font-size:.85em;margin:0">${tx`Audio : son produit par PianoMaster. Vidéo : notes descendantes et clavier avec le son ; MP4 si disponible, sinon WebM. Un indicateur rouge reste affiché pendant l'enregistrement.`}</p>
        <button class="btn primary" data-r="start">${icon('record', 14)}${tx`Commencer l'enregistrement`}</button>`, { bottom: 86, right: 12 });
      let kind = 'audio';
      pop.addEventListener('click', async (e) => {
        const k = e.target.closest('[data-kind] [data-v]');
        if (k) {
          kind = k.dataset.v;
          pop.querySelectorAll('[data-kind] button').forEach((x) => x.classList.toggle('on', x === k));
          return;
        }
        const b = e.target.closest('[data-r]');
        if (!b) return;
        try {
          if (b.dataset.r === 'folder') {
            const f = await ctx.api('rec:chooseFolder');
            if (f) { await ctx.loadSettings(); recordPopover(anchor); }
            return;
          }
          const includeMic = pop.querySelector('[data-mic]').checked;
          if (includeMic !== cs.recording.includeMic) await ctx.patchSettings({ 'recording.includeMic': includeMic });
          await startRecording({ kind, name: pop.querySelector('[data-name]').value, includeMic });
          pop.remove();
        } catch (err) { ctx.error(err, tx('Enregistrement impossible : ')); }
      });
    }
    function renderRecBadge() {
      const b = $('[data-recbadge]');
      const btn = $('[data-a="rec"]');
      if (!recorder?.busy) {
        if (!b.classList.contains('hidden')) b.classList.add('hidden');
        btn.classList.remove('on');
        stage.caption = null;
        return;
      }
      const t = Math.floor(recorder.elapsed);
      b.classList.remove('hidden');
      b.classList.toggle('paused', recorder.state === 'paused');
      const txt = `${recorder.state === 'paused' ? '❚❚' : '●'} ${recorder.kind === 'audio' ? tx('REC audio') : tx('REC vidéo')} ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
      if (b.textContent !== txt) b.textContent = txt;
      btn.classList.add('on');
      if (recorder.kind === 'video') {
        const pos = player.position();
        stage.caption = tx`${st.title || ''} · mesure ${pos.measure} · ${Math.round(player.speed * 100)} %`;
      }
    }

    // ——— Événements de l'interface ———
    view.addEventListener('click', async (e) => {
      const mk = e.target.closest('[data-marker]');
      if (mk) {
        const m = st.markers.find((x) => x.id === Number(mk.dataset.marker));
        if (m) {
          player.setLoop(m.start, m.end ?? m.start + 4);
          st.loopMode = 'simple';
          st.passSnap = { ...evaluator.stats };
          player.seek(m.start);
          evaluator.reset(m.start);
          hud(tx`Passage « ${m.name} » en boucle`, 'ok');
          renderPanel();
        }
        return;
      }
      const b = e.target.closest('button');
      if (!b || b.closest('.popover')) return;
      try {
        if (b.dataset.markerDel) {
          await ctx.api('markers:delete', Number(b.dataset.markerDel));
          st.markers = await ctx.api('markers:list', st.piece.id);
          return renderPanel();
        }
        if (st.exam && (b.dataset.mode || b.dataset.hand)) return;
        if (b.dataset.mode && b.dataset.mode !== st.mode) {
          await saveSession();
          st.mode = b.dataset.mode;
          if (st.mode === 'listen') player.setSpeed(1);
          else if (st.mode === 'play' && !st.speedTouched && !st.exercise) player.setSpeed(ctx.settings.learning.tempoStart / 100);
          syncSpeed();
          setupEvaluator();
          return;
        }
        if (b.dataset.hand && b.dataset.hand !== st.hands) {
          await saveSession();
          st.hands = b.dataset.hand;
          setupEvaluator();
          return;
        }
        switch (b.dataset.a) {
          // 2.0 : retour à la page réellement précédente (Accueil, Défis, Parcours…) ; l'ancienne destination fixe ne sert
          // plus que de repli quand l'historique est vide (avant : toujours la Bibliothèque pour un morceau)
          case 'back': return ctx.back(st.source?.kind === 'lesson' ? (st.source.lesson.returnTo || 'path') : st.source?.kind === 'exercise' ? (params.returnTo || 'exercises') : 'library', st.source?.lesson?.returnParams || params.returnParams || {});
          case 'play': return togglePlay();
          case 'stop': return stop();
          case 'restart': return restart();
          case 'prev': return seekMeasure(-1);
          case 'next': return seekMeasure(1);
          case 'rewind': return seekBy(-ctx.settings.display.seekStep);
          case 'ff': return seekBy(ctx.settings.display.seekStep);
          case 'prevpiece': return neighbour(-1);
          case 'nextpiece': return neighbour(1);
          case 'repeat':
            player.setRepeat(!player.repeat);
            syncToggles();
            return hud(player.repeat ? tx('Répétition du morceau activée') : tx('Répétition désactivée'));
          case 'setA': return setA();
          case 'setB': return setB();
          case 'clearab': return clearLoop();
          case 'slower': return setSpeedPct(Math.round(player.speed * 100) - 5);
          case 'faster': return setSpeedPct(Math.round(player.speed * 100) + 5);
          case 'mute': return ctx.patchSettings({ 'audio.muted': !ctx.settings.audio.muted });
          case 'rec': return recordPopover(b);
          case 'resume': {
            const t = Number(b.dataset.t);
            player.seek(t);
            evaluator.reset(t);
            b.classList.add('hidden');
            return hud(tx`Reprise à la mesure ${player.position(t).measure}`, 'ok');
          }
          case 'metronome':
            player.metronome = !player.metronome;
            syncToggles();
            return hud(player.metronome ? tx('Métronome activé') : tx('Métronome désactivé'));
          case 'loop': return loopButton();
          case 'clearloop': return clearLoop();
          case 'options': return optionsPopover(b);
          case 'ckeys': return computerKeysDialog(ctx, st.octave);
          case 'range': return rangePopover(b);
          case 'view': return chooseView(nextView());
          case 'mirror': {
            if (ctx.mirror.active) { await ctx.mirror.close(); return syncToggles(); }
            const r = await ctx.mirror.open();
            ctx.mirror.load({ title: st.title, song: st.song });
            st.mirrorJ = -1;
            syncToggles();
            return toast(r.secondary ? tx('Affichage élève ouvert en plein écran sur le second écran.') : tx('Affichage élève ouvert dans une seconde fenêtre (un seul écran détecté).'), { kind: 'success' });
          }
          case 'addmarker': {
            const ms = st.song.measures;
            const i = Math.max(0, measureIndexAt(ms, player.time + 0.01));
            const start = player.loop ? player.loop.start : ms[i].time;
            const end = player.loop ? player.loop.end : (ms[i + 1]?.time ?? st.song.duration);
            const pos = player.position(start);
            const name = await promptDialog(tx('Marquer un passage'), tx('Nom du passage'), player.loop ? tx`Mesures ${pos.measure} à ${player.position(end - 0.01).measure}` : tx`Mesure ${pos.measure}`);
            if (!name) return;
            await ctx.api('markers:add', st.piece.id, { name, start, end });
            st.markers = await ctx.api('markers:list', st.piece.id);
            return renderPanel();
          }
          case 'addnote': {
            const m = currentMeasure();
            const text = await promptDialog(tx`Note sur la mesure ${m}`, tx('Votre note (doigté, conseil, difficulté…)'));
            if (!text) return;
            await ctx.api('annotations:add', st.piece.id, { measure: m, time: player.time, text });
            st.annotations = await ctx.api('annotations:list', st.piece.id);
            return renderPanel();
          }
          case 'nav': return ctx.setLayout({ navHidden: !(ctx.layout.navHidden || ctx.layout.immersive), immersive: false });
          case 'panel': return ctx.setLayout({ panelHidden: !(ctx.layout.panelHidden || ctx.layout.immersive), immersive: false });
          case 'immersive': return ctx.toggleLayout('immersive');
          case 'stage':
            // plein écran natif uniquement : le morceau, la séance et la présentation sont conservés
            await ctx.setFullscreen(!ctx.win?.fullscreen);
            return;
          case 'simplified': {
            if (!st.fingerAdapt?.simplified) return;
            await saveSession();
            return ctx.navigate('player', { ...params, exercise: st.fingerAdapt.simplified, lesson: undefined }, { replace: true });
          }
          case 'fingersettings': return ctx.navigate('settings', { section: 'learning' });
          case 'variant': {
            // 2.0 : variante contrôlée (mêmes notes possibles, même main, même tonalité ; évite les variantes récentes)
            await saveSession();
            const v = await ctx.api('exercises:variant', st.exercise.spec, { exclude: [st.exercise.spec.variantKey].filter(Boolean) }).catch(() => null);
            const spec = v?.spec || { ...st.exercise.spec, seed: (st.exercise.spec.seed || 1) + 1 + Math.floor(Math.random() * 1000) };
            if (v?.notice) toast(v.notice, { timeout: 5000 });
            return ctx.navigate('player', { ...params, exercise: spec }, { replace: true });
          }
          case 'savelib': {
            const r = await ctx.api('library:importBytes', { bytes: [...st.song.bytes], name: st.exercise.title });
            await ctx.refreshLibrary();
            return toast(r.added.length ? tx('Exercice ajouté à la bibliothèque.') : tx('Cet exercice est déjà dans la bibliothèque.'), { kind: 'success' });
          }
          case 'export': {
            const f = await ctx.api('midi:saveFile', { bytes: [...st.song.bytes], name: st.exercise.title });
            if (f) toast(tx`Exporté : ${f}`, { kind: 'success' });
            return;
          }
          default:
        }
      } catch (err) {
        ctx.error(err);
      }
    });

    view.addEventListener('change', (e) => {
      if (e.target.closest('.popover')) return;
      if (e.target.dataset.role !== undefined) {
        st.roles[Number(e.target.dataset.role)] = e.target.value;
        applyHands(st.song, st.roles, ctx.settings.learning.splitPoint);
        stage.setSong(st.song);
        setupEvaluator();
        ctx.mirror?.load({ title: st.title, song: st.song });
      }
      if (e.target.dataset.split !== undefined) {
        ctx.patchSettings({ 'learning.splitPoint': Number(e.target.value) }).then(() => {
          applyHands(st.song, st.roles, Number(e.target.value));
          stage.setSong(st.song);
          setupEvaluator();
        });
      }
      if (e.target.dataset.speedpreset !== undefined && e.target.value !== '') setSpeedPct(e.target.value);
      if (e.target.dataset.speednum !== undefined) setSpeedPct(e.target.value);
      if (e.target.dataset.o) {
        const k = e.target.dataset.o;
        ctx.patchSettings({ [k]: e.target.checked }).then(() => { setupEvaluator(); applyStageOptions(); });
      }
    });
    view.addEventListener('input', (e) => {
      if (e.target.closest('.popover')) return;
      if (e.target.dataset.speed !== undefined) setSpeedPct(e.target.value);
      if (e.target.dataset.split !== undefined) {
        view.querySelector('[data-splitv]').textContent = nn(Number(e.target.value));
      }
    });

    // barre de progression
    const seekBar = $('[data-seek]');
    const seekTo = (clientX) => {
      const r = seekBar.getBoundingClientRect();
      const t = Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * player.duration;
      player.seek(t);
      evaluator?.reset(t);
    };
    seekBar.addEventListener('pointerdown', (e) => {
      seekBar.setPointerCapture(e.pointerId);
      seekTo(e.clientX);
      const move = (ev) => seekTo(ev.clientX);
      const up = () => { seekBar.removeEventListener('pointermove', move); seekBar.removeEventListener('pointerup', up); };
      seekBar.addEventListener('pointermove', move);
      seekBar.addEventListener('pointerup', up);
    });

    // ——— Clavier ———
    page.onKey = (e, phase) => {
      const k = sc();
      if (phase === 'down') {
        if (e.repeat && ![k.faster, k.slower, k.rewind, k.fastForward].includes(e.code)) { if (computerKeyToPitch(e.code) != null) e.preventDefault(); return; }
        // Échap : sortie du plein écran (processus principal) et du mode immersif (coquille de l'application)
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        // épreuve d'examen : vitesse, mode, boucles et déplacements verrouillés
        if (st.exam && [k.faster, k.slower, k.mode, k.loop, k.setA, k.setB, k.rewind, k.fastForward, k.back, k.forward, k.prevPiece, k.nextPiece, k.repeat].includes(e.code)) { e.preventDefault(); return; }
        const act = {
          [k.playPause]: togglePlay, [k.restart]: restart, [k.stop]: stop, [k.back]: () => seekMeasure(-1), [k.forward]: () => seekMeasure(1),
          [k.rewind]: () => seekBy(-ctx.settings.display.seekStep), [k.fastForward]: () => seekBy(ctx.settings.display.seekStep),
          [k.prevPiece]: () => neighbour(-1), [k.nextPiece]: () => neighbour(1), [k.setA]: setA, [k.setB]: setB,
          [k.repeat]: () => $('[data-a="repeat"]').click(), [k.loop]: loopButton, [k.metronome]: () => $('[data-a="metronome"]').click(),
          [k.togglePanel]: () => $('[data-a="panel"]').click(),
          [k.toggleControls || 'F4']: toggleControlsPinned,
          [k.record]: () => (recorder.busy ? stopRecording().catch((err) => ctx.error(err)) : recordPopover($('[data-a="rec"]'))),
          [k.faster]: () => setSpeedPct(Math.round(player.speed * 100) + 5), [k.slower]: () => setSpeedPct(Math.round(player.speed * 100) - 5),
        }[e.code];
        if (act) { e.preventDefault(); return act(); }
        if (e.code === k.mode) {
          const i = MODES.findIndex((m) => m.id === st.mode);
          return view.querySelector(`[data-mode="${MODES[(i + 1) % MODES.length].id}"]`).click();
        }
        if (ctx.settings.midi.computerKeyboard) {
          if (e.code === k.octaveDown || e.code === k.octaveUp) {
            st.octave = Math.max(1, Math.min(7, st.octave + (e.code === k.octaveUp ? 1 : -1)));
            hud(tx`Clavier d'ordinateur : la première touche blanche joue ${nn((st.octave + 1) * 12)}`);
            updateHints();
            renderPanel();
            return;
          }
          const p = computerKeyToPitch(e.code, st.octave);
          if (p != null && !st.heldKeys.has(e.code)) {
            e.preventDefault();
            st.heldKeys.set(e.code, p);
            userNoteOn(p, 90);
          }
        }
      } else {
        const p = st.heldKeys.get(e.code);
        if (p != null) {
          st.heldKeys.delete(e.code);
          userNoteOff(p);
        }
      }
    };
    // ——— Second écran interactif : gestes de l'élève reçus de la fenêtre élève ———
    // Mêmes fonctions que les boutons et le clavier de cet écran : une seule séance, un seul moteur de son.
    const EXAM_LOCKED = new Set(['prev', 'next', 'rewind', 'ff', 'setA', 'setB', 'clearab', 'repeat', 'slower', 'faster']);
    const mirrorHeld = new Set();
    page.onMirrorInput = (m) => {
      if (!st.song) return;
      try {
        if (m.type === 'note') {
          if (m.on) { if (!mirrorHeld.has(m.pitch)) { mirrorHeld.add(m.pitch); userNoteOn(m.pitch, 90); } } else if (mirrorHeld.delete(m.pitch)) userNoteOff(m.pitch);
        } else if (m.type === 'blur') {
          for (const p of mirrorHeld) userNoteOff(p);
          mirrorHeld.clear();
          onBlur();
        } else if (m.type === 'seek') {
          if (st.exam) return;
          const t = m.ratio * player.duration;
          player.seek(t);
          evaluator?.reset(t);
        } else if (m.type === 'speed') {
          if (!st.exam) setSpeedPct(m.pct);
        } else if (m.type === 'volume') {
          ctx.patchSettings({ 'audio.volume': m.value, ...(m.value > 0 && ctx.settings.audio.muted ? { 'audio.muted': false } : {}) });
        } else if (m.type === 'action') {
          if (st.exam && EXAM_LOCKED.has(m.a)) return hud(tx('Commande indisponible pendant une épreuve d\'examen'));
          if (m.a === 'rec') {
            // depuis le second écran : enregistrement audio direct (le choix détaillé reste sur l'écran principal)
            if (recorder.busy) return stopRecording().catch((err) => ctx.error(err));
            return startRecording({ kind: 'audio', name: recName(), includeMic: ctx.settings.recording.includeMic }).catch((err) => ctx.error(err, tx('Enregistrement impossible : ')));
          }
          if (m.a === 'view') return chooseView(nextView());
          $(`[data-a="${m.a}"]`)?.click();
        }
      } catch (err) { ctx.error(err); }
    };
    page.onResize = () => { stage.resize(); if (st.view === 'score') score.resize(); if (st.view === 'sheet') sheet.resize(); };
    // fenêtre qui perd le focus : les touches du clavier d'ordinateur ne restent jamais enfoncées
    const onBlur = () => { for (const p of st.heldKeys.values()) userNoteOff(p); st.heldKeys.clear(); mouseUp(); };
    window.addEventListener('blur', onBlur);

    // ——— Boucle d'affichage ———
    const sounding = new Map();
    let lastMirror = 0;
    function frame(now) {
      st.raf = requestAnimationFrame(frame);
      if (!st.song) return;
      const wasPlaying = player.playing;
      player.update(now);
      if (st.session && wasPlaying && !player.counting) {
        st.session.minSpeed = Math.min(st.session.minSpeed, player.speed || 1);
        st.session.active += Math.min(0.1, (now - (st.lastFrame || now)) / 1000);
        st.session.maxTime = Math.max(st.session.maxTime, player.time);
        st.session.minTime = Math.min(st.session.minTime, player.time);
      }
      st.lastFrame = now;
      evaluator?.update(player.time);
      // touches sonnantes (hors mains de l'élève) et touches attendues
      sounding.clear();
      stage.expected.clear();
      stage.expectedFingers.clear();
      const t = player.time;
      const notes = st.song.notes;
      const hands = new Set(userHands());
      const chordPitches = [];
      for (let i = lowerBound(notes, t - stage.maxDuration - 0.05); i < notes.length && notes[i].time <= t + 0.02; i++) {
        const n = notes[i];
        if (n.time + n.duration <= t || n.hand === 'M') continue;
        chordPitches.push(n.pitch);
        if (hands.has(n.hand)) { if (st.mode === 'play') stage.expected.set(n.pitch, n.hand); } else sounding.set(n.pitch, n.hand);
      }
      const step = evaluator?.currentStep();
      if (st.noHelp) stage.expected.clear(); // sans aide : aucune touche attendue signalée
      else if (step && step.time - t < 0.8) {
        for (const n of step.notes) {
          if (step.pressed.has(n.pitch)) continue;
          stage.expected.set(n.pitch, n.hand);
          if (n.finger) stage.expectedFingers.set(n.pitch, n.finger);
        }
      }
      const chordSrc = step && step.pitches.size >= 3 && step.time - t < 0.3 ? [...step.pitches] : chordPitches;
      const c = chordSrc.length >= 3 ? detectChord(chordSrc, { lang: ctx.settings.general.noteNames, sf: signatureAt(t) }) : null;
      st.chord = c ? c.name : null;
      const pedal = st.song.pedals.some((p) => p.time <= t && p.end > t);
      stage.loop = player.loop;
      stage.draw(t, { soundingAuto: sounding, pedal, speed: player.speed });
      if (st.view === 'score') score.draw(t, { expected: stage.expected });
      if (st.view === 'sheet') sheet.draw(t, { step: evaluator?.active ? evaluator.awaitedStep() : null });
      // décompte
      const ov = $('[data-overlay]');
      if (player.counting && player.countInBeats) {
        const k = player.countInBeats.count - Math.floor((now - player.countInBeats.start) / (player.countInBeats.beat * 1000));
        if (ov.dataset.n !== String(k)) { ov.dataset.n = String(k); ov.innerHTML = `<div class="countdown">${k}</div>`; }
      } else if (ov.dataset.n) { ov.dataset.n = ''; ov.innerHTML = ''; }
      // barre et informations
      const d = player.duration || 1;
      const ratio = Math.max(0, Math.min(1, t / d));
      $('[data-fill]').style.width = `${ratio * 100}%`;
      $('[data-knob]').style.left = `${ratio * 100}%`;
      $('[data-time]').textContent = formatDuration(t);
      const pos = player.position(t);
      $('[data-measure]').textContent = tx`Mesure ${pos.measure} / ${pos.total} · temps ${pos.beat}/${pos.beats}`;
      const lb = $('[data-loopbar]');
      const loopKey = `${player.loop ? `${player.loop.start}-${player.loop.end}` : st.abA != null ? `a${st.abA}` : ''}|${st.markers.length}`;
      if (lb.dataset.k !== loopKey) {
        lb.dataset.k = loopKey;
        lb.innerHTML = (player.loop ? `<div class="seek-loop" style="left:${(Math.max(0, player.loop.start) / d) * 100}%;width:${((player.loop.end - Math.max(0, player.loop.start)) / d) * 100}%"></div>`
          : st.abA != null ? `<div class="seek-a" style="left:${(Math.max(0, st.abA) / d) * 100}%"></div>` : '')
          + st.markers.map((m) => `<div class="seek-marker" style="left:${(Math.max(0, m.start) / d) * 100}%" title="${esc(m.name)}"></div>`).join('');
        updateAbButtons();
      }
      if (evaluator && now - (st.heatAt || 0) > 500) {
        st.heatAt = now;
        const ebm = evaluator.stats.errorsByMeasure;
        const max = Math.max(1, ...Object.values(ebm));
        const ms = st.song.measures;
        $('[data-heat]').innerHTML = Object.entries(ebm).map(([m, n]) => {
          const i = Number(m) - 1;
          if (!ms[i]) return '';
          const end = ms[i + 1]?.time ?? d;
          return `<div class="seek-heat" style="left:${(ms[i].time / d) * 100}%;width:${((end - ms[i].time) / d) * 100}%;opacity:${0.25 + 0.6 * (n / max)}"></div>`;
        }).join('');
      }
      renderHud();
      updatePanelLive();
      renderRecBadge();
      if (ctx.mirror?.active && now - lastMirror > 33) {
        lastMirror = now;
        const jsize = evaluator ? evaluator.judgments.size : 0;
        const sendJ = jsize !== st.mirrorJ;
        st.mirrorJ = jsize;
        const au = ctx.settings.audio;
        ctx.mirror.frame({
          t, playing: player.playing, speed: player.speed, loop: player.loop, pressed: [...stage.pressed], expected: [...stage.expected], sounding: [...sounding],
          pedal: pedal || stage.userPedal, measure: pos, chord: st.chord, view: st.view, judgments: sendJ && evaluator ? [...evaluator.judgments] : null,
          // commandes du second écran
          duration: player.duration, abA: st.abA, repeat: player.repeat, metronome: player.metronome, volume: au.volume, muted: au.muted,
          rec: recorder.busy ? { kind: recorder.kind, state: recorder.state, elapsed: Math.floor(recorder.elapsed) } : null,
          exam: Boolean(st.exam), counting: Boolean(player.counting), mode: st.mode, hands: st.hands, range: stage.range,
          fingers: [...stage.expectedFingers],
        });
      }
    }

    page.cleanup = () => {
      cancelAnimationFrame(st.raf);
      saveSession();
      player.pause();
      ctx.sound.allOff();
      offOn();
      offOff();
      offPedal();
      offSettings();
      offLayout();
      offMirror();
      offWindow();
      window.removeEventListener('blur', onBlur);
      document.querySelector('.popover')?.remove();
      if (immSlot) { immSlot.innerHTML = ''; immSlot.onclick = null; }
      if (recorder?.busy) stopRecording().catch((err) => ctx.error(err));
    };
    // fermeture de l'application : la séance en cours est enregistrée (appelé par la coquille)
    page.flush = () => saveSession();

    applyLayout();
    syncSpeed();
    if (!(await load())) return;
    syncSpeed();
    syncToggles();
    requestAnimationFrame(() => stage.resize());
    st.raf = requestAnimationFrame(frame);
    if (params.autoplay) togglePlay();
  },

  unmount() {
    this.cleanup?.();
    this.cleanup = null;
    this.onKey = null;
    this.flush = null;
  },
};

function renderPicker(view, ctx) {
  const recent = ctx.pieces.filter((p) => p.last_opened_at).sort((a, b) => b.last_opened_at.localeCompare(a.last_opened_at)).slice(0, 6);
  const suggestions = ctx.pieces.filter((p) => !p.last_opened_at).sort((a, b) => a.level - b.level).slice(0, 6);
  view.innerHTML = `<div class="page"><div class="hero"><div style="flex:1"><h2>${tx`Que voulez-vous jouer ?`}</h2><p>${tx`Choisissez un morceau ci-dessous, ouvrez la bibliothèque ou glissez un fichier MIDI dans la fenêtre.`}</p>
    <div class="row"><button class="btn primary lg" data-go="library">${icon('library', 18)}${tx`Ouvrir la bibliothèque`}</button><button class="btn lg" data-open>${icon('file', 18)}${tx`Ouvrir un fichier MIDI`}</button></div></div></div>
    <div class="grid g-2"><div class="card"><h2>${icon('clock', 20)}${tx`Récemment joués`}</h2>${recent.map((p) => pieceRow(p)).join('') || `<p class="muted">${tx`Rien pour l'instant.`}</p>`}</div>
    <div class="card"><h2>${icon('sparkles', 20)}${tx`À découvrir`}</h2>${suggestions.map((p) => pieceRow(p)).join('') || `<p class="muted">${tx`Tous vos morceaux ont déjà été ouverts.`}</p>`}</div></div></div>`;
  view.onclick = async (e) => {
    if (e.target.closest('[data-go]')) return ctx.navigate('library');
    if (e.target.closest('[data-open]')) {
      const r = await ctx.importWith('library:pick', 'files');
      if (r?.added.length) ctx.navigate('player', { pieceId: r.added[0] });
      return;
    }
    const p = e.target.closest('[data-piece]');
    if (p) ctx.navigate('player', { pieceId: Number(p.dataset.piece) });
  };
}
