// PianoMaster — Interface : coquille de l'application (navigation, contexte partagé, MIDI, profils, import)

import { icon, LOGO } from '../Icons/icons.js';
import { applyTheme, resolveTheme, motionAllowed } from '../Themes/themes.js';
import { setKeyEffects } from '../../Piano/Visualisation/key-effects.js';
import { toast, modal, esc, el, friendlyError, confirmDialog } from '../Components/ui.js';
import { Synth } from '../../MIDI/Player/synth.js';
import { MidiDevices, SoundRouter } from '../../MIDI/Devices/devices.js';
import { Emitter } from '../../Core/Events/emitter.js';
import { SessionRecorder } from '../../Recording/recorder.js';
import { setNotation as setCourseNotation } from '../../Learning/Course/course.js';
import { i18n, t, tx, LANGUAGES } from '../../Core/I18n/i18n.js';
import { defaultNotation } from '../../Piano/Notes/notes.js';
import { PRODUCT } from '../../Core/Configuration/product.js';
import { aboutDialog } from '../Components/about.js';
import { onboardingDialog } from '../Components/onboarding.js';
import { CHILD_NAV } from '../../Core/Configuration/child-mode.js';
import { installA11y } from '../Components/a11y.js';
import { NavHistory, historyAction } from '../Components/nav-history.js';
import home from './pages/home.js';
import missions from './pages/missions.js';
import lexique from './pages/lexique.js';
import library from './pages/library.js';
import player from './pages/player.js';
import exercises from './pages/exercises.js';
import learningPath from './pages/path.js';
import stats from './pages/stats.js';
import kb from './pages/kb.js';
import settingsPage from './pages/settings.js';
import help from './pages/help.js';
import devicesPage from './pages/devices.js';
import lessons from './pages/lessons.js';
import scales from './pages/scales.js';
import levels from './pages/levels.js';
import solfege from './pages/solfege.js';
import accords from './pages/accords.js';
import compose from './pages/compose.js';
import challenges from './pages/challenges.js';
import doigtes from './pages/doigtes.js';
import modules from './pages/modules.js';
import revision from './pages/revision.js';
import games from './pages/games.js';
import competences from './pages/competences.js';

const PAGES = { home, library, player, exercises, path: learningPath, stats, kb, settings: settingsPage, help, devices: devicesPage, lessons, scales, levels, solfege, accords, compose, challenges, doigtes, modules, revision, games, competences, missions, lexique };
// 2.0 : menu regroupé par OBJECTIF (apprendre, s'entraîner, jouer, faire de la musique, suivre sa progression) ; aucune
// page n'est retirée. Chaque section porte une aide (infobulle) qui dit à quoi elle sert.
const NAV = [
  { id: 'home', icon: 'home' },
  { section: 'learn' },
  { id: 'modules', icon: 'grid' },
  { id: 'lessons', icon: 'book' },
  { id: 'solfege', icon: 'note' },
  { id: 'doigtes', icon: 'hand' },
  { id: 'path', icon: 'path' },
  { id: 'lexique', icon: 'list' },
  { section: 'practice' },
  { id: 'challenges', icon: 'target' },
  { id: 'revision', icon: 'refresh' },
  { id: 'exercises', icon: 'dumbbell' },
  { id: 'scales', icon: 'scale' },
  { id: 'accords', icon: 'chord' },
  { section: 'play' },
  { id: 'missions', icon: 'star' },
  { id: 'games', icon: 'sparkles' },
  { section: 'music' },
  { id: 'library', icon: 'library' },
  { id: 'player', icon: 'piano' },
  { id: 'compose', icon: 'edit' },
  { section: 'progress' },
  { id: 'levels', icon: 'stairs' },
  { id: 'competences', icon: 'target' },
  { id: 'stats', icon: 'chart' },
  { section: 'application' },
  { id: 'kb', icon: 'database' },
  { id: 'devices', icon: 'usb' },
  { id: 'settings', icon: 'settings' },
  { id: 'help', icon: 'help' },
];

const navLabel = (id) => t(`nav.pages.${id}`);

/** Textes fixes de la page (index.html) : data-i18n (texte), data-i18n-title, -aria-label, -placeholder (attributs). */
function applyLanguage() {
  document.documentElement.lang = i18n.language;
  for (const e of document.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
  for (const a of ['title', 'aria-label', 'placeholder']) for (const e of document.querySelectorAll(`[data-i18n-${a}]`)) e.setAttribute(a, t(e.getAttribute(`data-i18n-${a}`)));
  document.getElementById('brand-by').textContent = t('about.createdBy', { name: PRODUCT.creator });
}

const api = (channel, ...args) => window.pm.call(channel, ...args);
// système : la barre de titre réserve la place des boutons de fenêtre (à droite sous Windows, à gauche sous macOS)
document.documentElement.classList.add(`platform-${window.pm?.platform || 'win32'}`);
// police musicale chargée dès le démarrage : la partition du lecteur (canvas) ne l'attend pas d'elle-même
document.fonts?.load('40px "Noto Music"', '\u{1D11E}').catch(() => {});

class AppContext extends Emitter {
  constructor() {
    super();
    this.api = api;
    this.settings = null;
    this.profileId = null;
    this.pieces = [];
    this.collections = [];
    this.synth = new Synth();
    this.devices = new MidiDevices();
    this.sound = new SoundRouter(this.synth, this.devices);
    this.recorder = new SessionRecorder({ synth: this.synth, api });
    this.mirror = createMirror(this);
    this.route = null;
    this.params = {};
    this.page = null;
    this.lastPlayer = null;
    this.layout = null;
  }

  /** Matériel disponible (choix des défis, 1.5) : clavier MIDI à l'écoute, clavier d'ordinateur activé. */
  hardware() {
    let midi = false;
    try { midi = this.devices.list().listening.length > 0; } catch { /* accès MIDI pas encore prêt */ }
    return { midi, computerKeyboard: this.settings?.midi?.computerKeyboard !== false };
  }

  /** Défi du jour (le premier appel de la journée le fixe, en tenant compte du matériel). */
  challengeToday() {
    return api('challenge:today', this.hardware());
  }

  async loadSettings() {
    const r = await api('settings:get');
    this.settings = r.settings;
    this.profileId = r.profileId;
    const i = this.settings.interface;
    this.layout = i.rememberLayout ? { navHidden: i.navHidden, panelHidden: i.panelHidden, immersive: i.immersive } : (this.layout || { navHidden: false, panelHidden: false, immersive: false });
    this.applySettings();
  }

  /** Réglage de langue modifié (paramètres, autre profil, import) : la langue est fixée au démarrage. */
  async proposeRestart() {
    const { current, wanted } = await api('app:language');
    if (wanted === current) return;
    if (!(await confirmDialog(tx('Changer de langue'), tx`PianoMaster doit redémarrer pour s'afficher dans cette langue : ${LANGUAGES[wanted].name}. Votre progression est conservée.`, { okLabel: tx('Redémarrer') }))) return;
    // le nom des notes suit la langue s'il était resté celui de la langue quittée
    if (this.settings.general.noteNames === defaultNotation(current)) await api('settings:patch', { 'general.noteNames': defaultNotation(wanted) });
    if (this.settings.display.keyNoteNames === 'de' && wanted !== 'de') await api('settings:patch', { 'display.keyNoteNames': 'same' });
    api('app:restart');
  }

  applySettings() {
    const s = this.settings;
    if (this.language !== s.general.language) {
      if (this.language === undefined) applyLanguage();
      else this.proposeRestart();
      this.language = s.general.language;
    }
    const theme = applyTheme(s);
    api('app:titlebar', { symbolColor: theme.mode === 'light' ? '#3a3f55' : '#c9cde4' }).catch(() => {});
    document.getElementById('app').classList.toggle('collapsed', s.interface.sidebarCollapsed);
    // mode enfant : présentation simplifiée dans toute l'application (styles + navigation réduite)
    const child = Boolean(s.interface.childMode);
    if (document.body.classList.contains('child-mode') !== child || !this.navRendered) {
      document.body.classList.toggle('child-mode', child);
      renderNav();
      this.navRendered = true;
    }
    // 2.0 : effets des touches tenues dans TOUS les claviers (leçons, jeux, gammes, mode libre, lecteur)
    const cs = getComputedStyle(document.documentElement);
    const rgbOf = (name, fallback) => { const v = (cs.getPropertyValue(name) || '').trim(); const m = /^#([0-9a-f]{6})$/i.exec(v); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : fallback; };
    setKeyEffects({ enabled: s.display.flame !== false, style: s.display.holdEffect || 'flame', animations: motionAllowed(s), color: rgbOf('--accent', [139, 92, 246]), hit: rgbOf('--success', [52, 211, 153]) });
    this.synth.setInstrument(s.audio.instrument);
    this.synth.setVolume(s.audio.volume);
    this.synth.setSourceVolume('music', s.audio.musicVolume);
    this.synth.setSourceVolume('user', s.audio.userVolume);
    this.synth.setMuted(s.audio.muted);
    this.synth.setReverb(s.audio.reverb);
    this.synth.setMetronomeVolume(s.audio.metronomeVolume);
    if (s.audio.sinkId !== this.synth.sinkId) this.synth.setOutputDevice(s.audio.sinkId).catch((e) => toast(e.message, { kind: 'warning' }));
    this.sound.mode = s.audio.output;
    this.devices.setInput(s.midi.input);
    this.devices.setOutput(s.midi.output);
    // une seule notation pour tout le logiciel : journal MIDI, consignes et corrections du cours
    const notation = { lang: s.general.noteNames, octaveStyle: s.general.octaveStyle };
    this.devices.notation = notation;
    setCourseNotation(notation);
    if (s.interface.rememberLayout) this.layout = { navHidden: s.interface.navHidden, panelHidden: s.interface.panelHidden, immersive: s.interface.immersive };
    this.applyLayout();
    this.emit('settings', s);
  }

  /** Présentation : menu de navigation, panneau d'informations, mode immersif (mémorisés si demandé). */
  applyLayout() {
    const l = this.layout || {};
    document.getElementById('app').classList.toggle('nav-hidden', Boolean(l.navHidden || l.immersive));
    document.body.classList.toggle('immersive', Boolean(l.immersive));
    this.emit('layout', l);
  }

  /** Plein écran natif de la fenêtre (distinct du mode immersif, qui ne concerne que l'interface). */
  setFullscreen(value) {
    return api('app:fullscreen', value);
  }

  async setLayout(patch) {
    this.layout = { ...this.layout, ...patch };
    this.applyLayout();
    if (this.settings.interface.rememberLayout) {
      this.settings = await api('settings:patch', Object.fromEntries(Object.entries(patch).map(([k, v]) => [`interface.${k}`, v])));
    }
    return this.layout;
  }

  toggleLayout(key) {
    return this.setLayout({ [key]: !this.layout?.[key] });
  }

  async patchSettings(patch) {
    this.settings = await api('settings:patch', patch);
    this.applySettings();
    return this.settings;
  }

  async refreshLibrary() {
    [this.pieces, this.collections] = await Promise.all([api('library:list'), api('collections:list')]);
    this.emit('library', this.pieces);
    updateNavBadges();
    return this.pieces;
  }

  piece(id) {
    return this.pieces.find((p) => p.id === id);
  }

  navigate(route, params = {}, opts = {}) {
    return navigate(route, params, opts);
  }

  toast(msg, opts) {
    return toast(msg, opts);
  }

  error(e, prefix = '') {
    toast(`${prefix}${friendlyError(e)}`, { kind: 'error', timeout: 6500 });
    api('app:log', 'ERROR', prefix || tx('Erreur interface'), friendlyError(e)).catch(() => {});
  }

  /** Import avec barre de progression. */
  async importWith(channel, ...args) {
    const bar = el(`<div class="import-bar"><div class="row">${tx`<strong>Import en cours…</strong>`}<span class="spacer"></span><span class="muted" data-n></span></div><div class="progress"><i style="width:0%"></i></div><span class="muted" data-f style="font-size:.85em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"></span></div>`);
    let shown = false;
    const showTimer = setTimeout(() => { document.body.append(bar); shown = true; }, 250);
    const off = window.pm.onLibraryProgress((p) => {
      bar.querySelector('[data-n]').textContent = `${p.done} / ${p.total}`;
      bar.querySelector('i').style.width = `${p.total ? (p.done / p.total) * 100 : 0}%`;
      bar.querySelector('[data-f]').textContent = p.current || '';
    });
    try {
      const report = await api(channel, ...args);
      if (!report) return null;
      await this.refreshLibrary();
      const parts = [tx`${report.added.length} morceau${report.added.length > 1 ? 'x' : ''} ajouté${report.added.length > 1 ? 's' : ''}`];
      if (report.duplicates.length) parts.push(tx`${report.duplicates.length} doublon${report.duplicates.length > 1 ? 's' : ''} ignoré${report.duplicates.length > 1 ? 's' : ''}`);
      if (report.corrupted.length) parts.push(`${report.corrupted.length} fichier${report.corrupted.length > 1 ? 's' : ''} illisible${report.corrupted.length > 1 ? 's' : ''}`);
      if (report.empty.length) parts.push(tx`${report.empty.length} sans note`);
      toast(tx`Import terminé : ${parts.join(', ')}.`, {
        kind: report.corrupted.length ? 'warning' : 'success', timeout: 6000,
        action: report.corrupted.length ? { label: tx('Détails'), run: () => showImportDetails(report) } : null,
      });
      return report;
    } catch (e) {
      this.error(e, tx('Import impossible : '));
      return null;
    } finally {
      clearTimeout(showTimer);
      off();
      if (shown) bar.remove();
    }
  }
}

/** Double écran : publication de l'état de jeu vers la fenêtre élève (si elle est ouverte). */
function createMirror(context) {
  const m = {
    active: false,
    last: null,
    async open(opts = {}) {
      const r = await api('mirror:open', opts);
      m.active = true;
      context.emit('mirror', true);
      return r;
    },
    async close() {
      await api('mirror:close');
      m.active = false;
      context.emit('mirror', false);
    },
    load({ title, song }) {
      // la fenêtre élève n'a besoin ni des octets du fichier ni des listes de notes par piste
      m.last = { title, song: { ...song, bytes: undefined, tracks: song.tracks.map((t) => ({ ...t, notes: [] })) } };
      if (m.active) window.pm.mirrorSend({ type: 'load', ...m.last });
    },
    frame(state) {
      if (m.active) window.pm.mirrorSend({ type: 'frame', ...state });
    },
  };
  if (window.pm?.onMirrorReady) {
    window.pm.onMirrorReady(() => { if (m.last) window.pm.mirrorSend({ type: 'load', ...m.last }); });
    window.pm.onMirrorClosed(() => { m.active = false; context.emit('mirror', false); });
  }
  return m;
}

function showImportDetails(report) {
  modal({
    title: tx('Fichiers non importés'), icon: 'alert', wide: true,
    body: `<p>${tx`Ces fichiers n'ont pas pu être lus. Ils sont peut-être endommagés ou ne sont pas de vrais fichiers MIDI.`}</p>
      <div style="max-height:320px;overflow:auto">${report.corrupted.map((c) => `<div class="track-row"><span class="name" title="${esc(c.file)}">${esc(c.file)}</span><span class="faint" style="font-size:.85em">${esc(c.reason)}</span></div>`).join('')}</div>`,
    actions: [{ label: tx('Fermer'), kind: 'primary' }],
  });
}

const ctx = new AppContext();
window.pianomaster = ctx;

// ——— Navigation ———
function renderNav() {
  const nav = document.getElementById('nav');
  // mode enfant : seules les pages essentielles (les sections vides disparaissent)
  const child = Boolean(ctx.settings?.interface?.childMode);
  // 1.5 : MIDI Knowledge Base absente du poste (cas des testeurs) et aucun dossier choisi : entrée masquée
  // (le lien reste possible depuis Paramètres › Knowledge Base)
  const kbHidden = ctx.kbAvailable === false && !ctx.settings?.kb?.path;
  const items = NAV.filter((n) => n.section || !child || CHILD_NAV.includes(n.id)).filter((n) => !(kbHidden && n.id === 'kb'))
    .filter((n, i, all) => !n.section || (all[i + 1] && !all[i + 1].section));
  nav.innerHTML = items.map((n) => (n.section
    ? `<div class="nav-section"${n.section === 'application' ? '' : ` title="${esc(t(`nav.hints.${n.section}`))}"`}>${esc(t(`nav.sections.${n.section}`))}</div>`
    : `<button class="nav-item" data-route="${n.id}" title="${esc(navLabel(n.id))}">${icon(n.icon, 19)}<span class="nav-label">${esc(navLabel(n.id))}</span>${n.id === 'library' ? '<span class="nav-badge nav-label" data-count></span>' : ''}${n.id === 'challenges' ? `<span class="nav-badge nav-label hidden" data-challenge-dot title="${tx`Défi du jour à relever`}">1</span>` : ''}</button>`)).join('');
  nav.onscroll = updateNavFade;
  nav.onclick = (e) => {
    const b = e.target.closest('[data-route]');
    if (b) navigate(b.dataset.route, b.dataset.route === 'player' && ctx.lastPlayer ? ctx.lastPlayer : {});
  };
  // menu reconstruit (changement de mode) : page active, compteurs et pastille des défis
  markActiveNav(ctx.route);
  if (ctx.pieces) updateNavBadges();
  if (ctx.route) updateChallengeBadge();
}

/** Page active dans le menu : mise en évidence et annonce aux lecteurs d'écran (aria-current). */
function markActiveNav(route) {
  document.querySelectorAll('.nav-item[data-route]').forEach((b) => {
    b.classList.toggle('active', b.dataset.route === route);
    if (b.dataset.route === route) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  updateNavFade();
}

/** Menu plus long que la fenêtre : fondu en haut et/ou en bas pour signaler les entrées masquées (2.2). */
function updateNavFade() {
  const nav = document.getElementById('nav');
  if (!nav) return;
  nav.classList.toggle('fade-top', nav.scrollTop > 2);
  nav.classList.toggle('fade-bottom', nav.scrollTop + nav.clientHeight < nav.scrollHeight - 2);
}

function updateNavBadges() {
  const c = document.querySelector('[data-count]');
  if (c) c.textContent = ctx.pieces.length || '';
}

/** Pastille « Défis » : défi du jour non encore réussi (et étapes de la semaine restantes, dans l'infobulle). */
async function updateChallengeBadge() {
  const dot = document.querySelector('[data-challenge-dot]');
  if (!dot) return;
  try {
    const [d, w] = await Promise.all([ctx.challengeToday(), api('challenge:week')]);
    const left = w.steps.filter((s) => !w.done[s.id]).length;
    const n = (d.completed ? 0 : 1) + (w.completed ? 0 : left);
    dot.textContent = String(n);
    dot.classList.toggle('hidden', n === 0);
    dot.title = tx`${d.completed ? tx('Défi du jour réussi') : tx('Défi du jour à relever')} · défi de la semaine : ${w.steps.length - left} / ${w.steps.length} étapes`;
  } catch { dot.classList.add('hidden'); }
}

let navToken = 0;
// 2.0 : historique réel des pages (Components/nav-history.js) — « Retour » revient à la page précédente avec son
// contexte, au lieu d'une destination codée en dur dans chaque page
const navHistory = new NavHistory(50);
ctx.navHistory = navHistory;
/** Retour à la page précédente (avec ses paramètres) ; `fallback` si l'historique est vide. */
ctx.back = (fallback = 'home', fallbackParams = {}) => {
  const prev = navHistory.pop({ route: ctx.route, params: ctx.params });
  return prev ? navigate(prev.route, prev.params, { back: true }) : navigate(fallback, fallbackParams, { back: true });
};
ctx.canGoBack = () => navHistory.size > 0;
function syncBackButton() {
  const b = document.getElementById('nav-back');
  if (!b) return;
  const prev = navHistory.peek();
  b.classList.toggle('hidden', !prev);
  const label = prev ? (NAV.some((n) => n.id === prev.route) ? navLabel(prev.route) : PAGES[prev.route]?.title || prev.route) : '';
  b.title = prev ? tx`Retour : ${label} (Alt+←)` : tx('Retour');
  b.setAttribute('aria-label', b.title);
}

/**
 * Navigation. `opts.replace` : remplace la page courante (variante, épreuve suivante, bilan d'une activité terminée) ;
 * `opts.back` : retour arrière (rien n'est empilé).
 */
async function navigate(route, params = {}, opts = {}) {
  const Page = PAGES[route] || home;
  const token = ++navToken;
  if (historyAction({ route: ctx.route, params: ctx.params }, opts) === 'push') navHistory.push({ route: ctx.route, params: ctx.params });
  try { ctx.page?.unmount?.(); } catch (e) { console.error(e); }
  ctx.route = route;
  ctx.params = params;
  syncBackButton();
  markActiveNav(route);
  document.getElementById('page-title').textContent = params.title || Page.title;
  const search = document.getElementById('global-search');
  if (route !== 'library') search.value = '';
  document.getElementById('titlebar-actions').innerHTML = '';
  // nouvel élément à chaque page : aucun écouteur d'une page précédente ne subsiste
  const old = document.getElementById('view');
  const view = old.cloneNode(false);
  old.replaceWith(view);
  document.querySelector('.drawer')?.remove();
  ctx.page = Page;
  if (route !== 'player') updateChallengeBadge();
  try {
    await Page.mount(view, ctx, params);
  } catch (e) {
    if (token === navToken) {
      view.innerHTML = `<div class="page"><div class="empty">${icon('alert', 40)}<h3>${tx`Cette page n'a pas pu s'afficher`}</h3><p>${esc(friendlyError(e))}</p></div></div>`;
      ctx.error(e, tx('Affichage : '));
    }
  }
}

// ——— Statut MIDI ———
// Indicateur permanent « clavier connecté / non connecté » (en bas du menu) ; un clic ouvre le diagnostic.
function renderMidiStatus() {
  const b = document.getElementById('midi-status');
  const list = ctx.devices.list();
  const listening = list.listening;
  const connected = list.connected;
  const on = listening.length > 0;
  const text = on ? tx('Clavier connecté') : connected.length ? tx('Clavier non écouté') : tx('Aucun clavier');
  const sub = on ? listening.map((i) => i.name).join(', ') : connected.length ? tx('Choisissez-le dans Clavier et son') : list.status === 'denied' || list.status === 'unavailable' ? tx('MIDI indisponible') : tx('Clavier d\'ordinateur actif');
  b.innerHTML = `<span class="ms-dot ${on ? 'on' : connected.length ? 'warn' : ''}"></span><span class="ms-text"><span>${esc(text)}</span><small>${esc(sub)}</small></span>`;
  b.title = tx`${text} — ${sub}. Cliquez pour le diagnostic du clavier et du son.`;
  document.body.classList.toggle('midi-on', on);
}

// ——— Fenêtre : plein écran, réduction, fermeture ———
// En plein écran, Windows masque les boutons de la barre de titre : PianoMaster affiche alors les siens
// (quitter le plein écran, réduire, fermer). Échap et F11 restent actifs à tout moment (traités par le processus principal).
function applyWindowState(state) {
  if (!state) return;
  const was = ctx.win?.fullscreen;
  ctx.win = state;
  document.body.classList.toggle('is-fullscreen', state.fullscreen);
  if (state.fullscreen && was === false) toast(tx('Plein écran : appuyez sur Échap ou F11 pour en sortir.'), { timeout: 3500 });
  ctx.emit('window', state);
}

function setupWindowControls() {
  const bar = document.getElementById('win-controls');
  bar.innerHTML = `<button class="wc-btn wc-exit" data-wc="exit" title="${tx`Quitter le plein écran (Échap ou F11)`}" aria-label="${tx`Quitter le plein écran (Échap ou F11)`}">${icon('minimize', 16)}<span>${tx`Quitter le plein écran`}</span><span class="kbd">${tx`Échap`}</span></button>
    <button class="wc-btn" data-wc="minimize" title="${tx`Réduire la fenêtre`}" aria-label="${tx`Réduire la fenêtre`}">${icon('minus', 16)}</button>
    <button class="wc-btn wc-close" data-wc="close" title="${tx`Fermer PianoMaster (la séance en cours est enregistrée)`}" aria-label="${tx`Fermer PianoMaster (la séance en cours est enregistrée)`}">${icon('x', 16)}</button>`;
  bar.onclick = (e) => {
    const b = e.target.closest('[data-wc]');
    if (!b) return;
    const run = { exit: () => ctx.setFullscreen(false), minimize: () => api('win:minimize'), close: () => api('win:close') }[b.dataset.wc];
    run?.().catch((err) => ctx.error(err));
  };
  window.pm.onWindowState?.(applyWindowState);
  api('win:state').then(applyWindowState).catch(() => {});
  // filet de sécurité : après tout redimensionnement, l'état réel de la fenêtre est relu
  let timer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => api('win:state').then(applyWindowState).catch(() => {}), 200);
  });
}

/** Barre du mode immersif : toujours un moyen visible d'en sortir ; la page Lecture y ajoute pause / reprise / arrêt. */
function setupImmersiveBar() {
  const bar = document.getElementById('immersive-bar');
  bar.innerHTML = `<button class="ib-btn ib-exit" data-ib="exit" title="${tx`Quitter le mode immersif (Échap)`}" aria-label="${tx`Quitter le mode immersif (Échap)`}">${icon('eye', 16)}<span>${tx`Quitter le mode immersif`}</span><span class="kbd">${tx`Échap`}</span></button><span class="ib-slot" data-ib-slot></span>`;
  bar.querySelector('[data-ib="exit"]').onclick = () => ctx.setLayout({ immersive: false });
  ctx.immersiveSlot = () => bar.querySelector('[data-ib-slot]');
}

// ——— Profils ———
async function renderProfile() {
  const { profiles, activeId } = await api('profiles:list');
  const p = profiles.find((x) => x.id === activeId) || profiles[0];
  ctx.profile = p;
  document.getElementById('profile-chip').innerHTML = `<span class="avatar" style="background:${esc(p.color)}33">${esc(p.avatar)}</span><span class="pc-text"><span>${esc(p.name)}</span>${tx`<small>Profil actif</small>`}</span>`;
}

const AVATARS = ['🎹', '🎵', '🎼', '🎶', '🌟', '🦊', '🐱', '🐼', '🚀', '🌈', '🎧', '👩‍🎓', '👨‍🎓', '🧒', '👵'];
async function profileDialog() {
  const { profiles, activeId } = await api('profiles:list');
  const byId = Object.fromEntries(profiles.map((p) => [p.id, p]));
  const body = el(`<div class="col">${profiles.map((p) => `<div class="piece-mini" data-id="${p.id}"><span class="avatar" style="background:${esc(p.color)}33">${esc(p.avatar)}</span><div class="grow"><div class="t">${esc(p.name)}${p.has_pin ? ` <span title="${tx`Protégé par un code`}">${icon('lock', 12)}</span>` : ''}</div><div class="s">${p.id === activeId ? tx('Profil actif') : tx('Cliquer pour utiliser ce profil')}</div></div>${p.id === activeId ? icon('check', 18) : ''}
      <button class="icon-btn sm" data-pin="${p.id}" title="${p.has_pin ? tx('Modifier ou retirer le code') : tx('Protéger par un code')}" aria-label="${p.has_pin ? tx('Modifier ou retirer le code') : tx('Protéger par un code')}">${icon(p.has_pin ? 'lock' : 'unlock', 15)}</button>${profiles.length > 1 ? `<button class="icon-btn sm" data-del="${p.id}" title="${tx`Supprimer`}" aria-label="${tx`Supprimer`}">${icon('trash', 15)}</button>` : ''}</div>`).join('')}
    <hr class="sep">${tx`<strong>Nouveau profil</strong>`}<div class="row"><input class="input" style="flex:1" placeholder="${tx`Prénom (ex. Léa, Professeur, Concert…)`}" data-name><select class="select" data-av>${AVATARS.map((a) => `<option>${a}</option>`).join('')}</select><button class="btn primary" data-create>${icon('plus', 16)}${tx`Créer`}</button></div>
    <p class="faint" style="font-size:.88em">${tx`Chaque profil a ses propres paramètres, statistiques, progression, récompenses, examens, défis et compositions. Le code facultatif évite d'ouvrir le profil de quelqu'un d'autre par erreur ; ce n'est pas un chiffrement : les données restent enregistrées sur cet ordinateur.`}</p></div>`);
  const m = modal({ title: tx('Profils'), icon: 'user', body });
  const askPin = (title, label = tx('Code du profil')) => new Promise((resolve) => modal({
    title, icon: 'lock', body: `<label class="field">${esc(label)}<input class="input" type="password" inputmode="numeric" autocomplete="off" maxlength="8" data-pin-input></label>`,
    actions: [{ label: tx('Annuler'), kind: 'ghost', value: null }, { label: tx('Valider'), kind: 'primary', run: (b) => b.querySelector('[data-pin-input]').value }],
    onClose: (v) => resolve(v),
  }));
  body.onclick = async (e) => {
    try {
      const pinBtn = e.target.closest('[data-pin]');
      if (pinBtn) {
        e.stopPropagation();
        const p = byId[Number(pinBtn.dataset.pin)];
        const current = p.has_pin ? await askPin(tx`Code actuel de « ${p.name} »`) : null;
        if (p.has_pin && current == null) return;
        const pin = await askPin(p.has_pin ? tx('Nouveau code') : tx`Protéger « ${p.name} »`, tx('4 à 8 chiffres (laisser vide pour retirer le code)'));
        if (pin == null) return;
        await api('profiles:setPin', p.id, { pin: pin.trim(), current });
        m.close();
        toast(pin.trim() ? tx('Code enregistré.') : tx('Code retiré.'), { kind: 'success' });
        return profileDialog();
      }
      const del = e.target.closest('[data-del]');
      if (del) {
        e.stopPropagation();
        const p = byId[Number(del.dataset.del)];
        if (!(await confirmDialog(tx('Supprimer le profil'), tx`Le profil « ${esc(p.name)} » et toutes ses données (statistiques, progression, récompenses, compositions) seront supprimés. Une sauvegarde de la base est conseillée avant (Paramètres › Sauvegardes).`, { okLabel: tx('Supprimer'), danger: true }))) return;
        const pin = p.has_pin ? await askPin(tx('Code du profil à supprimer')) : null;
        if (p.has_pin && pin == null) return;
        await api('profiles:delete', p.id, pin);
        m.close();
        await switchedProfile();
        return;
      }
      if (e.target.closest('[data-create]')) {
        const name = body.querySelector('[data-name]').value.trim();
        if (!name) return toast(tx('Indiquez un nom de profil.'), { kind: 'warning' });
        const id = await api('profiles:create', { name, avatar: body.querySelector('[data-av]').value, color: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#8b5cf6' });
        await api('profiles:select', id);
        m.close();
        await switchedProfile();
        toast(tx`Profil « ${name} » créé.`, { kind: 'success' });
        return;
      }
      const row = e.target.closest('[data-id]');
      if (row && Number(row.dataset.id) !== activeId) {
        const p = byId[Number(row.dataset.id)];
        const pin = p.has_pin ? await askPin(tx`Code de « ${p.name} »`) : null;
        if (p.has_pin && pin == null) return;
        await api('profiles:select', p.id, pin);
        m.close();
        await switchedProfile();
      }
    } catch (err) {
      ctx.error(err);
    }
  };
}

async function switchedProfile() {
  await ctx.loadSettings();
  await renderProfile();
  await ctx.refreshLibrary();
  // autre profil : l'historique de navigation du profil précédent n'a plus de sens
  navHistory.clear();
  navigate('home', {}, { back: true });
}

// ——— Glisser-déposer ———
function setupDrop() {
  const overlay = document.getElementById('drop-overlay');
  document.getElementById('drop-ic').innerHTML = icon('upload', 44);
  let depth = 0;
  window.addEventListener('dragenter', (e) => {
    if (![...e.dataTransfer.types].includes('Files')) return;
    depth++;
    overlay.classList.add('show');
  });
  window.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (!depth) overlay.classList.remove('show');
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    depth = 0;
    overlay.classList.remove('show');
    const paths = [...e.dataTransfer.files].map((f) => window.pm.pathForFile(f)).filter(Boolean);
    if (!paths.length) return;
    const report = await ctx.importWith('library:import', paths);
    if (report?.added.length === 1) navigate('library', { select: report.added[0] });
    else if (report?.added.length) navigate('library');
  });
}

// ——— Premier lancement ———
function welcome() {
  // accueil progressif et facultatif (questions passables, point de départ conseillé, aucun examen imposé)
  return onboardingDialog(ctx, {
    first: true,
    signature: PRODUCT.signature,
    onName: async (name) => { await api('profiles:update', ctx.profileId, { name }); await renderProfile(); },
  });
}


// ——— Démarrage ———
async function start() {
  window.addEventListener('resize', updateNavFade);
  document.getElementById('brand-logo').innerHTML = LOGO;
  document.getElementById('brand').onclick = () => aboutDialog(ctx);
  document.getElementById('search-ic').innerHTML = icon('search', 17);
  const collapse = document.getElementById('collapse-btn');
  collapse.innerHTML = icon('menu', 18);
  // menu masqué : le bouton le réaffiche ; sinon il le réduit / l'agrandit
  // 2.2 — petite fenêtre (≤ 1100 px) : menu réduit aux icônes automatiquement (styles.css) ; le bouton l'ouvre ou le
  // referme alors temporairement, sans modifier le réglage « menu réduit » de l'utilisateur
  const narrow = window.matchMedia(tx('(max-width: 1100px)'));
  narrow.addEventListener?.('change', () => { document.getElementById('app').classList.remove('force-expanded'); updateNavFade(); });
  collapse.onclick = () => {
    if (ctx.layout?.navHidden || ctx.layout?.immersive) return ctx.setLayout({ navHidden: false, immersive: false });
    if (narrow.matches) {
      const app = document.getElementById('app');
      const opening = !app.classList.contains('force-expanded');
      // ouverture en un clic, même si « menu réduit » est activé : force-expanded l'emporte aussi sur .collapsed
      // (styles.css), le réglage enregistré n'est donc pas modifié
      app.classList.toggle('force-expanded', opening);
      return updateNavFade();
    }
    return ctx.patchSettings({ 'interface.sidebarCollapsed': !ctx.settings.interface.sidebarCollapsed });
  };
  renderNav();
  setupWindowControls();
  setupImmersiveBar();
  // bouton « Retour » de la barre de titre (page réellement précédente), Alt+← et bouton « précédent » de la souris
  const backBtn = document.getElementById('nav-back');
  backBtn.innerHTML = icon('chevronLeft', 18);
  backBtn.onclick = () => ctx.back();
  window.addEventListener('mouseup', (e) => { if (e.button === 3 && !document.querySelector('.modal-back') && ctx.canGoBack()) { e.preventDefault(); ctx.back(); } });
  await ctx.loadSettings();
  // Knowledge Base facultative : sa présence décide seulement de l'affichage de son entrée dans le menu
  api('kb:status').then((st) => { ctx.kbAvailable = Boolean(st?.found); renderNav(); }).catch(() => { ctx.kbAvailable = false; renderNav(); });
  await renderProfile();
  await ctx.refreshLibrary();
  document.getElementById('profile-chip').onclick = profileDialog;
  document.getElementById('midi-status').onclick = () => navigate('devices');
  ctx.devices.on('devices', renderMidiStatus);
  ctx.devices.on('notice', (n) => toast(n.text, { kind: n.kind === 'connect' ? 'success' : 'warning' }));
  // Sur les pages sans gestion propre du MIDI (accueil, bibliothèque…), le clavier reste audible.
  ctx.devices.on('noteon', (e) => { if (!ctx.page?.handlesMidi && ctx.settings.midi.thru) ctx.sound.noteOn(e.pitch, ctx.settings.midi.velocitySensitive ? e.velocity : 96, null, 'user'); });
  ctx.devices.on('noteoff', (e) => { if (!ctx.page?.handlesMidi && ctx.settings.midi.thru) ctx.sound.noteOff(e.pitch, 'user'); });
  ctx.devices.on('pedal', (e) => { if (!ctx.page?.handlesMidi && ctx.settings.midi.thru) ctx.sound.setSustain(e.down, 'user'); });
  renderMidiStatus();
  ctx.devices.init().then(renderMidiStatus);
  setupDrop();
  window.pm.onNotice((n) => toast(n.text, { kind: 'success' }));

  const search = document.getElementById('global-search');
  search.addEventListener('input', () => {
    if (ctx.route !== 'library') navigate('library', { query: search.value });
    else ctx.page?.onSearch?.(search.value);
  });
  search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { search.value = ''; ctx.page?.onSearch?.(''); search.blur(); } });

  const fieldOf = (e) => (e.target instanceof Element ? e.target.closest('input, textarea, select') : null);
  const onKeyDown = (e) => {
    const field = fieldOf(e);
    if (field && field.type !== 'range' && field.type !== 'checkbox') return;
    if (document.querySelector('.modal-back')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      search.focus();
      return;
    }
    if (e.altKey && !e.ctrlKey && e.code === 'ArrowLeft' && ctx.canGoBack()) { e.preventDefault(); ctx.back(); return; }
    // présentation : disponible sur toutes les pages
    const sc = ctx.settings.shortcuts;
    if (e.code === 'Escape' && ctx.layout?.immersive) { e.preventDefault(); ctx.setLayout({ immersive: false }); return; }
    if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (e.code === sc.toggleNav) { e.preventDefault(); ctx.setLayout({ navHidden: !(ctx.layout.navHidden || ctx.layout.immersive), immersive: false }); return; }
      if (e.code === sc.immersive) { e.preventDefault(); ctx.toggleLayout('immersive'); return; }
      if (e.code === sc.mute) { e.preventDefault(); ctx.patchSettings({ 'audio.muted': !ctx.settings.audio.muted }).then(() => toast(ctx.settings.audio.muted ? tx('Son coupé') : tx('Son rétabli'), { timeout: 1500 })); return; }
    }
    ctx.page?.onKey?.(e, 'down');
  };
  const onKeyUp = (e) => {
    const field = fieldOf(e);
    if (field && field.type !== 'range') return;
    ctx.page?.onKey?.(e, 'up');
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  installA11y();
  // préférences de Windows modifiées pendant l'utilisation (mode sombre du thème automatique, moins d'animations)
  for (const q of [tx('(prefers-color-scheme: dark)'), tx('(prefers-reduced-motion: reduce)')]) window.matchMedia?.(q).addEventListener?.('change', () => ctx.applySettings());
  // second écran interactif : ses touches de clavier suivent exactement le même chemin que celles de cet écran ;
  // touches cliquées et commandes de lecture vont à la page en cours (le lecteur)
  window.pm.onMirrorInput?.((m) => {
    if (m.type === 'key') {
      const e = { ...m, target: null, preventDefault() {}, stopPropagation() {} };
      return m.phase === 'up' ? onKeyUp(e) : onKeyDown(e);
    }
    ctx.page?.onMirrorInput?.(m);
  });
  window.addEventListener('resize', () => ctx.page?.onResize?.());

  const info = await api('app:info');
  ctx.info = info;
  // 2.1 : une version candidate se distingue toujours de la version stable (données d'essai séparées)
  if (info.candidate) {
    const badge = document.createElement('div');
    badge.className = 'candidate-badge';
    badge.textContent = tx`Version d'essai ${info.version}`;
    const extra = document.createElement('span');
    extra.className = 'cb-extra';
    extra.textContent = tx(' · données séparées');
    badge.append(extra);
    badge.title = tx`Dossier des données de cette version d'essai : ${info.dataDir}`;
    // dans la barre de titre, avant la recherche (2.2 : superposé au centre de l'écran, il masquait le champ de recherche)
    const searchWrap = document.getElementById('global-search-wrap');
    if (searchWrap) searchWrap.before(badge); else document.body.appendChild(badge);
    document.title = tx`PianoMaster ${info.version} (version d'essai)`;
  }
  if (info.settingsRecovered) toast(tx('Vos paramètres étaient illisibles : les valeurs par défaut ont été rétablies (ancien fichier conservé).'), { kind: 'warning', timeout: 9000 });
  if (info.dbRecovered) toast(tx('La base de données était endommagée : une base neuve a été créée (ancienne conservée). Vous pouvez restaurer une sauvegarde dans Paramètres › Sauvegardes.'), { kind: 'warning', timeout: 12000 });
  if (info.restored) toast(tx('Sauvegarde restaurée avec succès.'), { kind: 'success' });

  await navigate('home');
  if (!ctx.settings.general.welcomeDone) welcome();
}

window.addEventListener('error', (e) => api('app:log', 'ERROR', 'Erreur de l\'interface', `${e.message} @ ${e.filename}:${e.lineno}`).catch(() => {}));
window.addEventListener('unhandledrejection', (e) => api('app:log', 'ERROR', 'Promesse rejetée (interface)', friendlyError(e.reason)).catch(() => {}));

// Double écran : la même page sert d'affichage élève (fenêtre secondaire), sans menus ni MIDI ni son.
if (new URLSearchParams(location.search).get('view') === 'student') {
  import('./student.js').then((m) => m.startStudent()).catch((e) => { document.body.textContent = tx`Affichage élève impossible : ${friendlyError(e)}`; });
} else {
  // Fermeture demandée (bouton, Alt+F4…) : la page en cours enregistre son travail (séance de lecture) avant.
  window.pm.onBeforeClose?.(async () => {
    try {
      await Promise.race([ctx.page?.flush?.(), new Promise((r) => setTimeout(r, 2000))]);
    } catch (e) {
      console.error(e);
    } finally {
      window.pm.closeReady();
    }
  });
  start().catch((e) => {
    document.getElementById('view').innerHTML = `<div class="page"><div class="empty"><h3>${tx`Démarrage impossible`}</h3><p>${esc(friendlyError(e))}</p></div></div>`;
  });
}

export { ctx, resolveTheme };
