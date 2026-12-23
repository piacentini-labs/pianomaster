// PianoMaster — Application (processus principal Electron)
// Démarrage, fenêtre, sécurité, accès MIDI, services (base, bibliothèque, sauvegardes, Knowledge Base) et canal IPC.

import { appRoot, pkg, portableDir, dataDir, personalDir, candidate, usesPersonalData, refused, languageFor } from './demarrage.js'; // en premier : fixe la langue
import { i18n, t, tx, selectableLanguages, REFERENCE } from '../I18n/i18n.js';
import { app, BrowserWindow, ipcMain, dialog, shell, session, Menu, nativeTheme, screen } from 'electron';
import fs from 'node:fs';
import crypto from 'node:crypto';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Logger } from '../Logging/logger.js';
import { SettingsStore } from '../Configuration/settings-store.js';
import { DEFAULT_PROFILE_NAME, PianoDatabase, RESOURCE_KINDS, resourceKind, SCHEMA_VERSION, isCorruptionError } from '../../Database/SQLite/database.js';
import { BackupService, applyPendingRestore, validateBackup } from '../../Database/Backup/backup.js';
import { shownPiece, shownCatalogEntry, storedFields } from '../Services/shown-piece.js';
import { LibraryService } from '../Services/library-service.js';
import { KnowledgeBaseService } from '../Services/kb-service.js';
import { enrichSummary, localDay } from '../../Learning/Statistics/stats.js';
import { LEVELS, FUTURE_LEVELS, levelById, levelStatus, judgePart, placementPlan, placementOutcome, remediationFor, examPartStates, examStartPlan, announcedLevel, partSpecForAttempt } from '../../Learning/Progression/levels.js';
import { sanitizeTheory } from '../../Learning/Progression/placement-theory.js';
import { challengeResult, challengeRemediation, weekOf, weeklyStepResult } from '../../Learning/Progression/challenges.js';
import { earnedRewards, exerciseFacts } from '../../Learning/Progression/rewards.js';
import { remediationPlan, bothVsSingle } from '../../Learning/Exercises/remediation.js';
import { fullCatalog } from '../../MIDI/Library/catalog.js';
import { pitchMastery, handMastery, measureMastery, exerciseMastery, errorTypeTotals, currentHardMeasures, recentPerformance, MASTERY_RULES, measureDifficulties } from '../../Learning/Statistics/mastery.js';
import { stageProgress } from '../../Learning/Progression/path.js';
import { RecordingFile, uniqueFile } from '../../Recording/wav-file.js';
import { sanitizeMirrorInput, pickStudentDisplay } from './mirror-input.js';
import { followPortableMove } from '../Services/portable-paths.js';
import { piperStatus, piperSynthesize } from '../Services/piper-voice.js';
import { revisionPlan } from '../../Learning/Progression/revision.js';
import { allCourseLessons } from '../../Learning/Course/registry.js';
import { skillsOverview, lessonSkillStates } from '../../Learning/Statistics/skills.js';
import { experienceLegacy, experienceV2, legacySnapshot, displayedExperience, awardedUnion, XP_RULES } from '../../Learning/Progression/experience.js';
import { competencyMap } from '../../Learning/Progression/competencies.js';
import { recommend } from '../../Learning/Progression/recommend.js';
import { MODULES, findLesson, prerequisitesOf } from '../../Learning/Course/registry.js';
import { allLessons } from '../../Learning/Progression/path.js';
import { buildLearnerProfile } from '../../Learning/Progression/learner-profile.js';
import { resolveOpenTarget, remoteDebugPort, isExecutableFile, windowsPathTooLong } from './guards.js';
import { adaptiveChallenge, adaptiveWeekly, challengeSuitable, gameChallengeResult, reviseWeekly, ENGINE_VERSION } from '../../Learning/Progression/daily-adaptive.js';
import { notionsProfile, phaseCounts, sessionSufficient, PHASES, HAND_LABELS } from '../../Learning/Progression/pedagogy.js';
import { chooseVariant, recentVariantKeys, variantNotice } from '../../Learning/Exercises/variants.js';
import { sessionEvidence, gameEvidence } from '../../Learning/Progression/evidence.js';
import { pendingKey, pendingFromProgress, isResumable } from '../../Learning/Games/pending-series.js';
import { pitchClassName, TEXT_NOTATION } from '../../Piano/Notes/notes.js';
import { anonymize } from '../Logging/anonymize.js';
import os from 'node:os';

if (refused) {
  // arrêt IMMÉDIAT (process.exit, synchrone) : app.exit laisserait s'exécuter les lignes suivantes (création du
  // journal et nettoyage des anciens journaux dans le dossier refusé) — défaut constaté dans la 2.1.0-beta.1
  if (!process.env.PIANOMASTER_TEST_APPDATA) dialog.showErrorBox(tx('PianoMaster — version candidate'), tx`Cette version d'essai (${pkg.version}) refuse d'utiliser le dossier de vos données personnelles :\n${personalDir}\n\nAucune donnée n'a été ouverte ni modifiée.`);
  process.exit(3);
}
// 2.2 — Windows : dans un dossier trop profond, Chromium ne charge pas l'interface (fenêtre vide, aucun message).
// Message clair et arrêt avant toute ouverture de données (guards.js, mesuré sous Windows 11).
if (process.platform === 'win32') {
  const walk = (rel) => fs.readdirSync(path.join(appRoot, rel), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(rel, e.name)) : [path.join(rel, e.name)]));
  let tooLong = null;
  try { tooLong = windowsPathTooLong(appRoot, walk('')); } catch { /* lecture impossible : le démarrage continue */ }
  if (tooLong) {
    dialog.showErrorBox(tx('PianoMaster — dossier trop profond'), tx`PianoMaster ne peut pas s'afficher depuis ce dossier : son chemin est trop long pour Windows (${tooLong.length} caractères pour 259 au plus).\n\nDossier actuel :\n${path.dirname(path.dirname(appRoot))}\n\nDéplacez le dossier de PianoMaster plus près de la racine du disque (par exemple dans Documents), puis relancez-le. Aucune donnée n'a été ouverte ni modifiée.`);
    process.exit(6);
  }
}
// 2.1.0-beta.3 — dossier de données inaccessible en écriture (support en lecture seule, dossier protégé, clé USB verrouillée) :
// message clair et arrêt AVANT toute ouverture de données, au lieu d'une erreur technique ou d'une fenêtre vide.
try {
  fs.mkdirSync(dataDir, { recursive: true });
  const probe = path.join(dataDir, `.ecriture-${process.pid}.tmp`);
  fs.writeFileSync(probe, 'ok');
  fs.rmSync(probe, { force: true });
} catch (err) {
  dialog.showErrorBox(tx('PianoMaster — dossier de données inaccessible'), tx`PianoMaster ne peut pas écrire dans son dossier de données :\n${dataDir}\n\n${portableDir ? tx('Le programme est probablement sur un support en lecture seule ou dans un dossier protégé. Copiez tout le dossier PianoMaster sur le disque (Documents, Bureau) ou sur une clé USB non verrouillée, puis relancez-le.') : tx('Vérifiez les droits du dossier.')}\n\nDétail : ${err.code || err.message}\nAucune donnée n'a été ouverte ni modifiée.`);
  process.exit(7);
}
app.setPath('userData', path.join(dataDir, 'Electron'));
// débogage distant : exige PIANOMASTER_ALLOW_REMOTE_DEBUG=1 en plus du port (guards.js)
const cdpPort = remoteDebugPort(process.env);
if (cdpPort) app.commandLine.appendSwitch('remote-debugging-port', String(cdpPort));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const primaryInstance = app.requestSingleInstanceLock();
if (!primaryInstance) app.exit(0);

const logger = new Logger(path.join(dataDir, 'Journaux'));
process.removeAllListeners('warning');
process.on('warning', (w) => { if (w.name !== 'ExperimentalWarning') logger.warn(w.message); });
process.on('uncaughtException', (e) => logger.critical('Exception non gérée', e));
process.on('unhandledRejection', (e) => logger.error('Promesse rejetée non gérée', e));

const settingsFile = path.join(dataDir, 'settings.json');
const dbFile = path.join(dataDir, 'pianomaster.db');
let restored = false;
let settings;
let db;
let library;
let backups;
let kb;
let win = null;
let dbRecovered = false;

function openDatabase() {
  try {
    return new PianoDatabase(dbFile);
  } catch (error) {
    // Schéma plus récent que l'application : la base n'est PAS touchée (ni mise de côté, ni remplacée) ; arrêt propre.
    if (error?.code === 'SCHEMA_TOO_NEW') {
      logger.critical('Base de données d\'une version plus récente, démarrage refusé', error);
      dialog.showErrorBox('PianoMaster', error.message);
      process.exit(4);
    }
    // Accès impossible (verrou, droits, dossier) : la base n'est pas corrompue ; on ne la déplace pas (sinon
    // l'application repartirait sur une base vide sans que l'utilisateur le sache). Arrêt avec message.
    if (!isCorruptionError(error)) {
      logger.critical('Base de données inaccessible, démarrage refusé', error);
      dialog.showErrorBox('PianoMaster', tx`La base de données ne peut pas être ouverte : ${error.message}\n\nAucune donnée n'a été modifiée. Fermez les autres copies de PianoMaster, vérifiez les droits du dossier de données, puis relancez.`);
      process.exit(5);
    }
    // Base corrompue : on la met de côté (jamais supprimée) et on repart d'une base neuve.
    logger.critical('Base de données corrompue, mise de côté', error);
    const aside = `${dbFile}.endommagee-${Date.now()}`;
    for (const ext of ['', '-wal', '-shm']) if (fs.existsSync(dbFile + ext)) fs.renameSync(dbFile + ext, aside + ext);
    dbRecovered = aside;
    return new PianoDatabase(dbFile);
  }
}

function initServices() {
  restored = applyPendingRestore(dataDir, dbFile, settingsFile, logger);
  settings = new SettingsStore(settingsFile, logger);
  db = openDatabase();
  if (db.migrationBackup) logger.info(`Base mise à jour (schéma ${db.schemaBefore} → ${SCHEMA_VERSION}) ; copie de l'ancienne base conservée`, db.migrationBackup);
  try { db.db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('last_app_version', ?)").run(pkg.version); } catch { /* base en lecture seule */ }
  // version portable déplacée : les morceaux rangés dans « Donnees » gardent un chemin valable
  if (portableDir && !process.env.PIANOMASTER_HOME) {
    try {
      const r = followPortableMove({ sqlite: db.db, settings, dataDir });
      if (r.moved) logger.info('Version portable déplacée : chemins mis à jour', r);
    } catch (error) { logger.error('Mise à jour des chemins de la version portable impossible', error); }
  }
  const profiles = db.listProfiles();
  if (!profiles.some((p) => p.id === settings.activeProfileId)) settings.activeProfileId = profiles[0].id;
  logger.verbose = settings.get().advanced.verboseLogs;
  const getSettings = () => settings.get();
  library = new LibraryService({ db, logger, dataDir, getSettings });
  backups = new BackupService({ db, settingsFile, dataDir, logger, getSettings, appVersion: pkg.version, schemaVersion: SCHEMA_VERSION });
  kb = new KnowledgeBaseService({ logger, appRoot, getSettings });
}

// thèmes clairs (UI/Themes/themes.js) ; « auto » suit le mode clair / sombre de Windows
const LIGHT_THEMES = new Set(['papier', 'creme', 'piano-blanc', 'pastel', 'enfant']);
const themeSourceOf = (theme) => (theme === 'auto' ? 'system' : LIGHT_THEMES.has(theme) ? 'light' : 'dark');
const isLightTheme = (theme) => (theme === 'auto' ? !nativeTheme.shouldUseDarkColors : LIGHT_THEMES.has(theme));

function themeColors() {
  const dark = !isLightTheme(settings.get().interface.theme);
  return dark ? { color: '#00000000', symbolColor: '#c9cde4' } : { color: '#00000000', symbolColor: '#3a3f55' };
}

function createWindow() {
  const s = settings.get();
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 980,
    minHeight: 640,
    show: false,
    backgroundColor: isLightTheme(s.interface.theme) ? '#f6f5f2' : '#0b0d17',
    title: 'PianoMaster',
    icon: path.join(appRoot, 'UI', 'Icons', 'pianomaster.png'),
    // Windows : barre de titre intégrée (boutons du système en surimpression, à droite). macOS : boutons natifs à
    // gauche, en retrait (l'interface réserve leur place). Linux : cadre natif du gestionnaire de fenêtres, plus sûr
    // d'un environnement de bureau à l'autre (1.5).
    ...(process.platform === 'win32' ? { titleBarStyle: 'hidden', titleBarOverlay: { ...themeColors(), height: 44 } }
      : process.platform === 'darwin' ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 18 } } : {}),
    webPreferences: {
      preload: path.join(appRoot, 'Core', 'Application', 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });
  win.once('ready-to-show', () => {
    win.show();
    if (process.env.PIANOMASTER_MAXIMIZE !== '0') win.maximize();
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.control && input.shift && input.key.toLowerCase() === 'i' && settings.get().advanced.devMode) win.webContents.toggleDevTools();
    if (fullscreenKeys(win, input)) e.preventDefault();
  });
  win.webContents.on('render-process-gone', (e, d) => logger.critical('Processus d\'affichage arrêté', d));
  // Fermeture (bouton, Alt+F4, commande de l'interface) : l'interface enregistre d'abord la séance en cours ;
  // sans réponse sous 2,5 s (interface bloquée), la fenêtre se ferme quand même.
  let closeAllowed = false;
  win.on('close', (e) => {
    if (closeAllowed) return;
    e.preventDefault();
    closeAllowed = true;
    const finish = () => { if (win && !win.isDestroyed()) win.close(); };
    const timer = setTimeout(finish, 2500);
    ipcMain.once('app:closeReady', () => { clearTimeout(timer); finish(); });
    win.webContents.send('app:beforeClose');
  });
  // fenêtre principale fermée : les fenêtres annexes (partition PDF, affichage élève) se ferment aussi
  win.on('closed', () => { for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.close(); win = null; });
  win.on('enter-full-screen', () => win.webContents.send('app:fullscreen', true));
  win.on('leave-full-screen', () => win.webContents.send('app:fullscreen', false));
  // état de la fenêtre transmis à l'interface : elle affiche ses propres commandes quand celles de Windows sont masquées
  // (sous Windows, d'autres événements de taille suivent l'entrée en plein écran : état relu après un court délai)
  const pushState = (override = {}) => send('app:window', { ...windowState(), ...override });
  win.on('enter-full-screen', () => pushState({ fullscreen: true }));
  win.on('leave-full-screen', () => pushState({ fullscreen: false }));
  for (const ev of ['maximize', 'unmaximize', 'minimize', 'restore']) win.on(ev, () => setTimeout(() => pushState(), 80));
  win.loadFile(path.join(appRoot, 'UI', 'MainWindow', 'index.html'), { query: langQuery() });
}

/**
 * Raccourcis de secours du plein écran, traités avant l'interface (ils fonctionnent même si la page ne répond plus) :
 * F11 bascule le plein écran, Échap en sort toujours. Retourne true si la touche a été consommée.
 */
function fullscreenKeys(w, input) {
  if (input.type !== 'keyDown' || input.control || input.alt || input.meta) return false;
  if (input.key === 'F11') { w.setFullScreen(!w.isFullScreen()); return true; }
  if (input.key === 'Escape' && w.isFullScreen()) { w.setFullScreen(false); return true; }
  return false;
}

function windowState() {
  if (!win || win.isDestroyed()) return { fullscreen: false, maximized: false, minimized: false };
  return { fullscreen: win.isFullScreen(), maximized: win.isMaximized(), minimized: win.isMinimized() };
}

// ——— Canal IPC : chaque réponse est { ok, data } ou { ok:false, error } (messages compréhensibles) ———
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return { ok: true, data: await fn(...args) };
    } catch (error) {
      logger.error(`Échec de ${channel}`, error);
      return { ok: false, error: error?.message || String(error) };
    }
  });
}

/** Morceaux du profil, tels qu'ils s'affichent (titres et genres fournis traduits). */
const listPieces = (pid) => db.listPieces(pid).map(shownPiece);
const langQuery = () => (i18n.language === 'fr' ? {} : { lang: i18n.language });
const profileId = () => settings.activeProfileId;
const send = (channel, payload) => win?.webContents.send(channel, payload);

async function pick(kind, options = {}) {
  const props = kind === 'folder' ? ['openDirectory'] : kind === 'files' ? ['openFile', 'multiSelections'] : ['openFile'];
  const r = await dialog.showOpenDialog(win, { properties: props, ...options });
  return r.canceled ? null : r.filePaths;
}

function statsBundle() {
  const pid = profileId();
  const summary = enrichSummary(db.summary(pid));
  const lessonProgress = db.getLessonProgress(pid);
  const stages = stageProgress(lessonProgress);
  summary.stagesCompleted = Object.values(stages).filter((s) => s.done === s.total).length;
  // mesures difficiles recalculées à partir de la maîtrise récente (corrige aussi les listes figées des versions antérieures)
  const progress = db.getProgress(pid);
  const sessions = db.listSessions(pid, { limit: 3000 });
  const byPiece = new Map();
  for (const s of sessions) if (s.piece_id && progress[s.piece_id]) (byPiece.get(s.piece_id) || byPiece.set(s.piece_id, []).get(s.piece_id)).push(s);
  for (const [pieceId, list] of byPiece) {
    // séances trop anciennes (avant la 1.1) sans détail par mesure : la liste enregistrée est conservée
    if (list.some((s) => s.measure_stats || Array.isArray(s.played_measures))) progress[pieceId].hard_measures = currentHardMeasures(list);
  }
  summary.performance = recentPerformance(sessions);
  const challengesDone = db.listChallenges(pid, 100000).filter((c) => c.completed).length;
  const weeklyDone = db.listWeekly(pid, 100000).filter((w) => w.completed).length;
  return { summary, progress, lessonProgress, stages, badges: db.listBadges(pid), challengesDone, weeklyDone };
}

// ——— Examens, positionnement, défi du jour, récompenses (logique pédagogique dans Learning/Progression) ———

/** Épreuves d'un passage : examen d'un niveau, ou plan du test de positionnement vers le niveau visé. */
function examPlan(run) {
  if (run.kind === 'placement') return placementPlan(run.target_level);
  return (levelById(run.level_id)?.exam || []).map((p) => ({ ...p, levelId: run.level_id }));
}

/** Dernière tentative enregistrée de chaque épreuve d'un passage. */
function latestParts(parts) {
  const map = new Map();
  for (const p of parts) map.set(p.part_index, p);
  return map;
}

function remediationForRun(run) {
  const plan = examPlan(run);
  const latest = latestParts(run.parts);
  const failed = plan.filter((_, i) => !latest.get(i)?.passed);
  return remediationFor(run.kind === 'placement' ? (failed[0]?.levelId || run.level_id) : run.level_id, failed.slice(0, run.kind === 'placement' ? 1 : 3));
}

/** Nombre de tentatives déjà enregistrées d'une épreuve (tous passages) : sert à varier ses notes d'un passage à l'autre. */
function partAttempts(pid, partId) {
  return db.listExamParts(pid).filter((p) => p.part_id === partId).length;
}

/** Épreuve prête à jouer : spécification variée selon le nombre d'essais (mêmes critères, autres notes si tirées). */
function playablePart(pid, part) {
  return { ...part, spec: partSpecForAttempt(part.spec, partAttempts(pid, part.id)) };
}

/**
 * Séance d'une épreuve : jugée selon les critères fixes du programme, puis épreuve suivante ou bilan (2.0) : un
 * passage d'examen ne contient que les épreuves qui restent à réussir (ordre enregistré au départ) ; une épreuve déjà
 * réussie reste réussie même si un nouvel essai échoue ; le niveau est validé quand toutes ses épreuves sont réussies,
 * même lors de passages différents.
 */
function recordExamSession(s, sessionId) {
  const pid = profileId();
  const run = db.getExamRun(s.exam.runId);
  if (!run || run.profile_id !== pid || run.finished_at) return null;
  const plan = examPlan(run);
  const idx = s.exam.partIndex;
  const part = plan[idx];
  if (!part) return null;
  // épreuve interrompue avant la fin : non comptée, elle peut être recommencée
  if (!s.completed) return { runId: run.id, kind: run.kind, partIndex: idx, counted: false };
  const verdict = judgePart(part, s);
  db.recordExamPart(run.id, { partIndex: idx, partId: part.id, levelId: part.levelId, sessionId, passed: verdict.passed, accuracy: s.accuracy, reasons: verdict.reasons });
  const fresh = db.getExamRun(run.id);
  const latest = latestParts(fresh.parts);
  const out = { runId: run.id, kind: run.kind, partIndex: idx, counted: true, passed: verdict.passed, reasons: verdict.reasons, total: plan.length, next: null, finished: false, runPassed: false, outcome: null };
  if (run.kind === 'placement') {
    if (verdict.passed && idx < plan.length - 1) out.next = idx + 1;
    else {
      out.outcome = placementOutcome(run.target_level, plan.map((_, i) => latest.get(i) || null));
      out.finished = true;
      out.runPassed = out.outcome.recommended === run.target_level;
      // le passage de positionnement garde son résultat ; chaque niveau inférieur réussi est ouvert « par le test »
      // (2.0 : « positionné », pas « validé » : seules ses épreuves réussies comptent pour la validation)
      db.finishExamRun(run.id, false, { ...out.outcome, theory: run.result?.theory || null });
      for (const levelId of out.outcome.validated) db.finishExamRun(db.startExamRun(pid, levelId, 'placement', run.target_level), true, { via: run.id });
    }
  } else {
    const order = run.result?.order || plan.map((_, i) => i);
    const attempted = new Set(fresh.parts.map((p) => p.part_index));
    const runs = db.listExamRuns(pid);
    const states = examPartStates(levelById(run.level_id), db.listExamParts(pid), runs);
    const next = order.find((i) => !attempted.has(i) && (run.result?.retake || states[i]?.state !== 'passed'));
    out.states = states;
    out.order = order;
    if (next != null) out.next = next;
    else {
      out.finished = true;
      out.runPassed = states.every((x) => x.state === 'passed');
      out.levelValidated = out.runPassed;
      db.finishExamRun(run.id, out.runPassed, {
        order, retake: Boolean(run.result?.retake), skipped: run.result?.skipped || [],
        failed: plan.filter((_, i) => attempted.has(i) && !latest.get(i)?.passed).map((p) => p.id),
        remaining: states.filter((x) => x.state !== 'passed').map((x) => x.partId),
      });
    }
    out.passedTotal = states.filter((x) => x.state === 'passed').length;
  }
  if (out.next != null) out.nextPart = playablePart(pid, plan[out.next]);
  return out;
}

/** Épreuves et passages du profil, et état des niveaux (2.0 : épreuve par épreuve). */
function levelsOf(pid) {
  const runs = db.listExamRuns(pid, 1000);
  const parts = db.listExamParts(pid);
  const lessons = db.getLessonProgress(pid);
  const status = levelStatus(runs, lessons, parts);
  return { runs, parts, lessons, status, announced: announcedLevel(status) };
}

/** Niveau de l'élève (rang du niveau en cours) et leçons suivies : bases du choix des défis. */
function learnerContext(pid) {
  const { lessons, announced } = levelsOf(pid);
  return { rank: announced.rank, taught: new Set(Object.entries(lessons).filter(([, l]) => l.completed).map(([id]) => id)) };
}

/** Leçons du programme dans l'ordre des modules, avec leurs prérequis conseillés (leçons de découverte des défis). */
let programCache = null;
function programLessons() {
  if (programCache) return programCache;
  programCache = MODULES.flatMap((m) => m.items).map(([course, id]) => {
    const f = findLesson(id);
    return f ? { id, course, title: f.lesson.title, minutes: f.lesson.minutes, level: f.lesson.level, prereqs: prerequisitesOf(id) } : null;
  }).filter(Boolean);
  return programCache;
}

/** Titre d'une leçon (parcours ou programme), pour les explications des défis. */
const lessonTitle = (id) => allLessons().find((l) => l.id === id)?.title || findLesson(id)?.lesson.title || id;

/** Matériel déclaré par la fenêtre (clavier MIDI branché, clavier d'ordinateur activé) : notes simultanées possibles ? */
let lastHardware = { midi: false, computerKeyboard: true };

/**
 * Profil pédagogique réel du profil actif (1.5) : niveau, leçons, compétences (leçons, jeux, exercices, examens),
 * exercices et morceaux joués en entier, jeux, aides, défis récents, matériel. Lecture seule.
 */
function learnerProfile(pid, hardware = lastHardware) {
  const { rank } = learnerContext(pid);
  const activities = db.listActivityResults(pid, { limit: 50000 });
  return buildLearnerProfile({
    rank, lessonProgress: db.getLessonProgress(pid), competencyMap: competencyMap(activities, localDay()),
    sessions: db.listSessions(pid, { limit: 3000 }), pieces: listPieces(pid), activities, challenges: db.listChallenges(pid, 14),
    hardware: { midi: Boolean(hardware?.midi), computerKeyboard: hardware?.computerKeyboard ?? settings.get().midi?.computerKeyboard !== false }, today: localDay(),
    examParts: db.listExamParts(pid),
  });
}

/** Notions enseignées, mains travaillées et phases des compétences du profil (modèle central, pedagogy.js). */
function notionsOf(pid) {
  const activities = db.listActivityResults(pid, { limit: 50000 });
  return notionsProfile({ lessonProgress: db.getLessonProgress(pid), competencyMap: competencyMap(activities, localDay()), examParts: db.listExamParts(pid), sessions: db.listSessions(pid, { limit: 3000 }) });
}

/** Un défi est enregistré avec ses textes ; hors du français, la langue employée est notée (`lang`). */
const inLanguage = (c) => (i18n.language === REFERENCE ? c : { ...c, lang: i18n.language });
const sameLanguage = (c) => (c.lang || REFERENCE) === i18n.language;

/**
 * Défi du jour du profil : figé dès sa première consultation (le premier enregistré fait foi). Exception : un défi
 * produit par une version antérieure du moteur et non réussi est recalculé s'il n'a pas encore été tenté, ou s'il ne
 * convient pas (notion jamais enseignée, morceau trop difficile, deux mains sans coordination apprise…) ; le
 * remplacement est signalé avec sa raison. Un défi réussi n'est jamais remplacé.
 */
function todayChallenge(hardware) {
  if (hardware) lastHardware = { ...lastHardware, ...hardware };
  const pid = profileId();
  const day = localDay();
  const existing = db.getChallenge(pid, day);
  if (existing && (existing.completed || ((existing.engine ?? 1) >= ENGINE_VERSION && (sameLanguage(existing) || existing.attempts > 0)))) return existing;
  const profile = learnerProfile(pid);
  // langue changée dans la journée, défi pas encore tenté : le même défi, réécrit dans la nouvelle langue
  if (existing && (existing.engine ?? 1) >= ENGINE_VERSION) return db.replaceChallenge(pid, day, inLanguage(adaptiveChallenge({ profile, profileId: pid, day, lessonTitle, program: programLessons() })));
  if (existing) {
    const fit = challengeSuitable(existing, profile, [], lessonTitle);
    if (existing.attempts > 0 && fit.ok) return existing;
    const next = adaptiveChallenge({ profile, profileId: pid, day, lessonTitle, program: programLessons() });
    next.replaced = { title: existing.title, description: existing.description || '', reason: fit.ok ? tx('défi d\'une version antérieure, pas encore tenté') : fit.reason };
    logger.info(`Défi du jour recalculé (${existing.title} → ${next.title}) : ${next.replaced.reason}`);
    return db.replaceChallenge(pid, day, inLanguage(next));
  }
  return db.ensureChallenge(pid, day, inLanguage(adaptiveChallenge({ profile, profileId: pid, day, lessonTitle, program: programLessons() })));
}

/**
 * Défi de la semaine du profil : figé dès sa première consultation dans la semaine. Défi d'une version antérieure :
 * recalculé si aucune étape n'est faite ; sinon (2.0) ses étapes restantes qui ne conviennent plus sont remplacées,
 * les étapes réussies restant réussies.
 */
function weekChallenge() {
  const pid = profileId();
  const week = weekOf(localDay());
  const existing = db.getWeekly(pid, week);
  const begun = Object.keys(existing?.done || {}).length > 0;
  if (existing && (existing.engine ?? 1) >= ENGINE_VERSION && (existing.completed || begun || sameLanguage(existing))) return existing;
  if (existing && begun) {
    if (existing.completed) return existing;
    const r = reviseWeekly(existing, { profile: learnerProfile(pid), lessonTitle, program: programLessons() });
    if (!r.changed) return existing;
    logger.info(`Défi de la semaine révisé : ${r.weekly.steps.filter((s) => s.replaced).map((s) => `${s.replaced.title} → ${s.title} (${s.replaced.reason})`).join(' ; ')}`);
    return db.reviseWeekly(pid, week, r.weekly);
  }
  const next = inLanguage(adaptiveWeekly({ profile: learnerProfile(pid), profileId: pid, week, lessonTitle, program: programLessons() }));
  return existing ? db.replaceWeekly(pid, week, next) : db.ensureWeekly(pid, week, next);
}

/** Leçon validée : défi du jour « découverte » et étape « leçon » du défi de la semaine (2.0). */
function checkLessonChallenge(lessonId, completed) {
  if (!completed) return null;
  const pid = profileId();
  let out = null;
  const ch = db.getChallenge(pid, localDay());
  if (ch && !ch.completed && ch.kind === 'lesson' && ch.lesson?.id === lessonId && db.completeChallenge(pid, ch.day, 100)) out = { completed: true, title: ch.title };
  const wk = db.getWeekly(pid, weekOf(localDay()));
  const step = wk?.steps?.find((s) => s.kind === 'lesson' && s.lesson?.id === lessonId);
  if (step) {
    const done = db.completeWeeklyStep(pid, wk.week, step.id, 100);
    if (done.step) out = { ...(out || {}), weekly: { step: step.title, passed: true, completed: done.completed, stepDone: true } };
  }
  return out;
}

/** Partie de jeu enregistrée : défi du jour (jeu) et étape de jeu du défi de la semaine. */
function checkGameChallenge(result) {
  const pid = profileId();
  let out = null;
  const ch = db.getChallenge(pid, localDay());
  if (ch && !ch.completed && ch.kind === 'game') {
    const r = gameChallengeResult(ch, result);
    if (r.matches) {
      db.recordChallengeAttempt(pid, ch.day, r.accuracy);
      out = r.passed && db.completeChallenge(pid, ch.day, r.accuracy)
        ? { completed: true, title: ch.title, special: Boolean(ch.special) }
        : { completed: false, failed: true, title: ch.title, goal: ch.goal, goalCount: ch.game.goalCount, rounds: ch.game.rounds, attempts: (ch.attempts || 0) + 1 };
    }
  }
  const wk = db.getWeekly(pid, weekOf(localDay()));
  const step = wk?.steps?.find((s) => s.game && s.game.challengeTag === result.challengeTag);
  if (step) {
    const r = gameChallengeResult(step, result);
    if (r.matches) {
      const done = r.passed ? db.completeWeeklyStep(pid, wk.week, step.id, r.accuracy) : { step: false, completed: false };
      out = { ...(out || {}), weekly: { step: step.title, passed: r.passed, goal: step.goal, completed: done.completed, stepDone: done.step } };
    }
  }
  return out;
}

function checkChallenge(s) {
  const pid = profileId();
  let out = null;
  // 2.0 : une tentative trop courte (moins de 5 notes, moins de la moitié de l'exercice, ou exercice sans note pour
  // les mains choisies) n'est ni une réussite ni un échec : elle n'est pas comptée, et l'élève sait ce qui manque
  const enough = sessionSufficient(s);
  const ch = db.getChallenge(pid, localDay());
  if (ch && !ch.completed) {
    const r = challengeResult(ch, s);
    if (r.matches && !enough.ok) out = { insufficient: enough.reason, title: ch.title };
    // une tentative = un passage réel (terminé, ou au moins la moitié) ; le meilleur résultat ne retient que les
    // passages complets (avant la 1.5, quelques mesures jouées pouvaient donner un « meilleur résultat » trompeur)
    else if (r.matches && (s.completed || (s.coverage ?? 0) >= 0.5)) {
      db.recordChallengeAttempt(pid, ch.day, (s.coverage ?? 0) >= 0.95 ? s.accuracy : null);
      out = r.passed && db.completeChallenge(pid, ch.day, s.accuracy)
        ? { completed: true, title: ch.title, special: Boolean(ch.special) }
        : { completed: false, failed: true, title: ch.title, goal: ch.goal, attempts: (ch.attempts || 0) + 1 };
    }
  }
  const wk = db.getWeekly(pid, weekOf(localDay()));
  const w = wk && weeklyStepResult(wk, s);
  if (w && !enough.ok) out = { ...(out || {}), weekly: { step: w.step.title, insufficient: enough.reason } };
  else if (w) {
    const done = w.passed ? db.completeWeeklyStep(pid, wk.week, w.step.id, s.accuracy) : { step: false, completed: false };
    out = { ...(out || {}), weekly: { step: w.step.title, passed: w.passed, goal: w.step.goal, completed: done.completed, stepDone: done.step } };
  }
  return out;
}

// ——— Expérience (engagement) et diagnostic pédagogique (2.0) ———

/** Faits de l'ancien calcul (1.0 à 1.5), pour l'instantané des XP déjà gagnés et le diagnostic. */
function legacyXpFacts(pid) {
  const facts = rewardFacts();
  const acts = db.listActivityResults(pid, { limit: 50000 });
  const summary = enrichSummary(db.summary(pid));
  return {
    minutesByDay: Object.fromEntries(summary.days.map((d) => [d.day, (d.seconds || 0) / 60])),
    lessonsValidated: Object.values(db.getLessonProgress(pid)).filter((l) => l.completed).length,
    activities: acts, masteredSkills: facts.masteredNotes + skillsOverview(acts).filter((s) => s.status === 'mastered').length,
    overcame: facts.overcame, challenges: facts.challengesCompleted, weeklies: facts.weeklyCompleted, exams: facts.examsPassed,
    gamePoints: db.listGameResults(pid, { limit: 50000 }).reduce((s, g) => s + (g.detail?.points || 0), 0), streak: summary.streak,
  };
}

const metaGet = (key) => { try { const r = db.db.prepare('SELECT value FROM meta WHERE key = ?').get(key); return r ? JSON.parse(r.value) : null; } catch { return null; } };
const metaSet = (key, value) => db.db.prepare('INSERT OR IGNORE INTO meta (key, value) VALUES (?, ?)').run(key, JSON.stringify(value));

/**
 * Identifiants déjà récompensés (compétences consolidées, niveaux validés) : liste qui ne fait que grandir, gardée
 * dans `meta`, pour que ces XP ne soient jamais retirés si l'état redescend ensuite (voir `awardedUnion`).
 */
function awarded(key, current) {
  const before = metaGet(key) || [];
  const all = awardedUnion(before, current);
  if (all.length !== before.length) {
    try { db.db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(key, JSON.stringify(all)); } catch { /* base en lecture seule */ }
  }
  return all;
}

/** Faits des règles 2.0 (engagement, rendements décroissants). Aucun de ces faits ne peut diminuer. */
function xpFactsV2(pid) {
  const summary = enrichSummary(db.summary(pid));
  const acts = db.listActivityResults(pid, { limit: 50000 });
  const { status } = levelsOf(pid);
  const passedParts = new Set(db.listExamParts(pid).filter((p) => p.passed).map((p) => p.part_id));
  return {
    minutesByDay: Object.fromEntries(summary.days.map((d) => [d.day, (d.seconds || 0) / 60])),
    lessonsValidated: Object.values(db.getLessonProgress(pid)).filter((l) => l.completed).length,
    activities: acts, games: db.listGameResults(pid, { limit: 50000 }),
    challenges: db.listChallenges(pid, 100000).filter((c) => c.completed).length, weeklies: db.listWeekly(pid, 100000).filter((w) => w.completed).length,
    examParts: passedParts.size,
    levels: awarded(`xp-niveaux-2.0:${pid}`, status.levels.filter((l) => l.validated).map((l) => l.id)).length,
    consolidated: awarded(`xp-consolidees-2.0:${pid}`, competencyMap(acts, localDay()).filter((c) => c.state === 'consolidated').map((c) => c.id)).length,
  };
}

/**
 * XP affichés : les XP gagnés avant la 2.0 sont figés une fois pour toutes (instantané par profil, jamais retirés) ;
 * seules les activités suivantes suivent les règles 2.0. Un profil créé en 2.0 n'a pas d'XP antérieurs.
 */
function experienceOf(pid) {
  const v2 = experienceV2(xpFactsV2(pid));
  const key = `xp-instantane-2.0:${pid}`;
  let snap = metaGet(key);
  if (!snap) {
    const legacy = experienceLegacy(legacyXpFacts(pid));
    metaSet(key, legacySnapshot({ legacy, v2, at: new Date().toISOString() }));
    snap = metaGet(key);
    logger.info('Expérience : XP antérieurs à la 2.0 conservés', { profil: pid, xp: snap?.legacyTotal });
  }
  return { ...displayedExperience(v2, snap), rules: XP_RULES };
}

/**
 * Diagnostic pédagogique (2.0) : pourquoi les XP, le niveau annoncé et les compétences démontrées peuvent différer.
 * Lecture seule ; chaque affirmation est tirée des données enregistrées.
 */
function diagnosticOf(pid) {
  const xp = experienceOf(pid);
  const { status, announced, parts } = levelsOf(pid);
  const notions = notionsOf(pid);
  const phases = phaseCounts(notions);
  const legacyNow = experienceLegacy(legacyXpFacts(pid));
  const introduced = [...notions.competencies.values()].filter((c) => c.introduced);
  const hands = Object.fromEntries(Object.entries(notions.hands).map(([h, v]) => [h, { introduced: v.introduced, by: v.by, label: HAND_LABELS[h], missing: v.missing || null }]));
  const levelParts = status.levels.map((l) => ({ id: l.id, title: l.title, validated: l.validated, placed: l.placed, partsPassed: l.partsPassed, partsTotal: l.partsTotal, parts: l.parts.map((p) => ({ title: p.title, state: p.state, label: p.label, best: p.best, attempts: p.attempts })) }));
  const notes = [];
  if (xp.before) notes.push(tx`Vos ${xp.before} XP gagnés avant la version 2.0 sont conservés. Ils mesurent votre engagement (temps, leçons, parties de jeux), pas votre niveau de jeu : l'ancien calcul comptait sans limite les points de jeux (${legacyNow.parts.jeux} XP aujourd'hui selon l'ancien calcul).`);
  notes.push(tx`Le niveau annoncé ne dépend que des épreuves d'examen réussies : ${announced.text}.`);
  const placedLevel = status.levels.find((l) => l.placed);
  if (placedLevel) notes.push(tx`« ${placedLevel.title} » a été ouvert par l'évaluation de départ, qui ne teste qu'une épreuve par niveau : il reste ${placedLevel.partsTotal - placedLevel.partsPassed} épreuve(s) à réussir pour le valider.`);
  if (!hands.L.introduced) notes.push(tx('Main gauche : pas encore travaillée dans une leçon dédiée ; les défis ne la demandent pas.'));
  if (!hands.both.introduced) notes.push(tx('Deux mains ensemble : pas encore apprises (leçons « Alterner les mains » et « Mains ensemble ») ; les défis restent à une main.'));
  return {
    xp: { total: xp.total, before: xp.before, since: xp.since, parts: xp.parts, tier: xp.rank.title, next: xp.next, legacyParts: xp.snapshot?.legacyParts || null },
    level: announced, levels: levelParts,
    competencies: { phases, phaseLabels: Object.fromEntries(Object.entries(PHASES).map(([k, v]) => [k, v.label])), introduced: introduced.map((c) => ({ id: c.id, title: c.title, phase: c.phase, phaseLabel: c.phaseLabel, by: c.by })) },
    hands, examParts: parts.length, notes,
  };
}

/** Faits vérifiables servant aux récompenses (rewards.js). */
function rewardFacts() {
  const pid = profileId();
  const b = statsBundle();
  const sessions = db.listSessions(pid, { limit: 5000 });
  const runs = db.listExamRuns(pid, 1000);
  const st = levelStatus(runs, b.lessonProgress, db.listExamParts(pid));
  const pitches = pitchMastery(sessions);
  let overcame = pitches.filter((m) => m.overcame).length;
  const byPiece = new Map();
  for (const s of sessions) if (s.piece_id) (byPiece.get(s.piece_id) || byPiece.set(s.piece_id, []).get(s.piece_id)).push(s);
  for (const list of byPiece.values()) overcame += measureMastery(list).filter((m) => m.overcame).length;
  const challenges = db.listChallenges(pid, 100000);
  const weeklies = db.listWeekly(pid, 100000);
  return {
    weeklyCompleted: weeklies.filter((w) => w.completed).length,
    ...b.summary, ...exerciseFacts(sessions),
    lessonsCompleted: Object.values(b.lessonProgress).filter((l) => l.completed).length,
    validatedRanks: new Set(st.levels.filter((l) => l.validated).map((l) => l.rank)),
    masteredNotes: pitches.filter((m) => m.status === 'mastered').length,
    examsPassed: runs.filter((r) => r.kind === 'exam' && r.passed).length,
    challengesCompleted: challenges.filter((c) => c.completed).length,
    specialChallenges: challenges.filter((c) => c.completed && c.special).length,
    overcame,
  };
}

// ——— Code facultatif des profils (empreinte scrypt salée ; le code lui-même n'est jamais enregistré) ———
const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');
function checkPin(id, pin) {
  const auth = db.getProfileAuth(id);
  if (!auth?.pin_hash) return;
  const ok = pin != null && crypto.timingSafeEqual(Buffer.from(hashPin(pin, auth.pin_salt), 'hex'), Buffer.from(auth.pin_hash, 'hex'));
  if (!ok) throw new Error(tx('Code incorrect.'));
}

function registerIpc() {
  handle('app:info', () => ({
    version: pkg.version, candidate, schema: SCHEMA_VERSION, dataDir, electron: process.versions.electron, node: process.versions.node, chrome: process.versions.chrome,
    platform: process.platform, settingsRecovered: settings.recovered || null, dbRecovered, restored, packaged: app.isPackaged,
  }));
  // seuls les dossiers de l'application sont ouverts (guards.js) : jamais un fichier ni un programme
  handle('app:openPath', async (p) => {
    const folder = resolveOpenTarget(p, { data: dataDir, logs: path.join(dataDir, 'Journaux'), backups: backups.folder(), recordings: recordingFolder() });
    if (!folder) throw new Error(tx("Ce dossier ne peut pas être ouvert depuis PianoMaster."));
    return shell.openPath(folder);
  });
  handle('app:fullscreen', (value) => { win.setFullScreen(value ?? !win.isFullScreen()); return win.isFullScreen(); });
  // Commandes de fenêtre de l'interface (indispensables en plein écran, où Windows masque les siennes)
  handle('win:state', () => windowState());
  handle('win:minimize', () => {
    if (!win.isFullScreen()) return win.minimize();
    // réduire depuis le plein écran : retour au mode fenêtré, puis réduction (la restauration rend une fenêtre normale)
    win.once('leave-full-screen', () => setTimeout(() => { if (win && !win.isDestroyed()) win.minimize(); }, 150));
    win.setFullScreen(false);
  });
  handle('win:toggleMaximize', () => {
    if (win.isFullScreen()) win.setFullScreen(false);
    else if (win.isMaximized()) win.unmaximize();
    else win.maximize();
    return windowState();
  });
  handle('win:close', () => { win.close(); });
  handle('app:titlebar', (colors) => { if (process.platform === 'win32') win.setTitleBarOverlay({ color: '#00000000', symbolColor: colors.symbolColor, height: 44 }); });
  handle('app:logs', () => logger.tail(300));
  handle('app:openExternal', (url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
  handle('app:log', (level, message, detail) => logger.write(['DEBUG', 'INFO', 'WARNING', 'ERROR'].includes(level) ? level : 'INFO', `[interface] ${message}`, detail));

  handle('settings:get', () => ({ settings: settings.get(), profileId: profileId() }));
  handle('settings:patch', (patch) => {
    const s = settings.patch(patch);
    logger.verbose = s.advanced.verboseLogs;
    nativeTheme.themeSource = themeSourceOf(s.interface.theme);
    return s;
  });
  // langue : fixée au démarrage ; en changer redémarre l'application
  handle('app:language', () => ({ current: i18n.language, wanted: languageFor(settings.get().general.language), languages: selectableLanguages(pkg.version) }));
  handle('app:restart', () => { setTimeout(() => { app.relaunch(); app.quit(); }, 300); return true; });
  handle('settings:reset', (category) => settings.reset(category));
  handle('settings:export', async () => {
    const r = await dialog.showSaveDialog(win, { defaultPath: 'pianomaster-parametres.json', filters: [{ name: tx('Paramètres'), extensions: ['json'] }] });
    if (r.canceled) return null;
    await fsp.writeFile(r.filePath, JSON.stringify({ application: 'PianoMaster', version: pkg.version, settings: settings.get() }, null, 2), 'utf8');
    return r.filePath;
  });
  handle('settings:import', async () => {
    const files = await pick('file', { filters: [{ name: tx('Paramètres'), extensions: ['json'] }] });
    if (!files) return null;
    const raw = JSON.parse(await fsp.readFile(files[0], 'utf8'));
    return settings.replace(raw.settings || raw);
  });

  // le code d'un profil n'est jamais transmis à l'interface (seulement « protégé : oui / non »)
  handle('profiles:list', () => ({ profiles: db.listProfiles().map(({ pin_hash: h, pin_salt: s, ...p }) => ({ ...p, name: p.name === DEFAULT_PROFILE_NAME ? tx('Moi') : p.name, has_pin: Boolean(h) })), activeId: profileId() }));
  handle('profiles:create', (p) => {
    const id = db.createProfile(p);
    settings.copyProfile(profileId(), id);
    return id;
  });
  handle('profiles:update', (id, p) => db.updateProfile(id, p));
  handle('profiles:delete', (id, pin) => {
    checkPin(id, pin);
    db.deleteProfile(id);
    settings.removeProfile(id);
    if (profileId() === id) settings.activeProfileId = db.listProfiles()[0].id;
  });
  handle('profiles:select', (id, pin) => {
    if (!db.listProfiles().some((p) => p.id === id)) throw new Error(tx('Profil introuvable.'));
    if (id !== profileId()) checkPin(id, pin);
    settings.activeProfileId = id;
    return settings.get();
  });
  // code facultatif (4 à 8 chiffres) : protection légère entre utilisateurs d'un même ordinateur, pas un chiffrement
  handle('profiles:setPin', (id, { pin = null, current = null } = {}) => {
    checkPin(id, current);
    if (pin == null || pin === '') return db.setProfilePin(id, null, null);
    if (!/^\d{4,8}$/.test(String(pin))) throw new Error(tx('Le code doit comporter de 4 à 8 chiffres.'));
    const salt = crypto.randomBytes(16).toString('hex');
    db.setProfilePin(id, hashPin(pin, salt), salt);
  });

  handle('library:list', () => listPieces(profileId()));
  handle('library:get', (id) => shownPiece(db.getPiece(id)));
  handle('library:import', (paths) => library.importPaths(paths, { onProgress: (p) => send('library:progress', p) }));
  handle('library:pick', async (kind) => {
    const files = await pick(kind, kind === 'folder' ? {} : { filters: [{ name: tx('Fichiers MIDI'), extensions: ['mid', 'midi', 'kar', 'rmi'] }] });
    if (!files) return null;
    return library.importPaths(files, { onProgress: (p) => send('library:progress', p) });
  });
  handle('library:read', (id) => library.readPieceFile(id));
  handle('library:seedDemo', () => library.seedDemo());
  // Catalogue libre de droits : liste (avec présence dans la bibliothèque) et ajout
  handle('catalog:list', () => {
    const sources = new Set(listPieces(profileId()).map((p) => p.source));
    return fullCatalog().map(({ build, ...p }) => ({ ...shownCatalogEntry(p), inLibrary: sources.has(p.demo ? `demo:${p.id}` : `catalogue:${p.id}`) }));
  });
  handle('library:seedCatalog', (ids) => library.seedCatalog(ids || null));
  handle('library:update', (id, fields) => shownPiece(db.updatePiece(id, storedFields(fields, db.getPiece(id)))));
  handle('library:remove', (ids) => db.softDelete(ids));
  handle('library:undoRemove', (ids) => db.undelete(ids));
  handle('library:trash', async (id) => {
    const p = db.getPiece(id);
    if (p && fs.existsSync(p.path)) await shell.trashItem(p.path);
    db.softDelete([id]);
  });
  handle('library:reanalyze', (id) => library.reanalyze(id));
  // Tonalité estimée et notes réellement utilisées de chaque morceau (analyse complétée si elle date d'une version antérieure)
  handle('library:keyData', async () => {
    const out = [];
    for (const p of listPieces(profileId())) {
      let a = db.getPiece(p.id).analysis || {};
      if (!Array.isArray(a.histogram) && !p.missing) {
        try { a = (await library.reanalyze(p.id)).analysis || {}; } catch { /* fichier illisible : ignoré */ }
      }
      out.push({ id: p.id, title: p.title, composer: p.composer, level: p.level, key_name: p.key_name, keyPc: a.keyPc ?? null, keyMinor: a.keyMinor ?? null, keyConfidence: a.keyConfidence ?? null, histogram: a.histogram || null, missing: p.missing });
    }
    return out;
  });
  handle('library:rename', (id) => library.smartRename(id));
  handle('library:relocate', async (id) => {
    const files = await pick('file', { filters: [{ name: tx('Fichiers MIDI'), extensions: ['mid', 'midi', 'kar', 'rmi'] }] });
    return files ? library.relocate(id, files[0]) : null;
  });
  handle('library:reveal', (id) => { const p = db.getPiece(id); if (p) shell.showItemInFolder(p.path); });
  handle('library:duplicates', () => db.duplicateGroups());
  handle('library:checkMissing', () => library.checkMissing());
  handle('library:exportCsv', async (ids) => {
    const all = listPieces(profileId());
    const list = ids?.length ? all.filter((p) => ids.includes(p.id)) : all;
    const r = await dialog.showSaveDialog(win, { defaultPath: 'bibliotheque-pianomaster.csv', filters: [{ name: 'CSV', extensions: ['csv'] }] });
    if (r.canceled) return null;
    await fsp.writeFile(r.filePath, library.exportCsv(list), 'utf8');
    return r.filePath;
  });
  handle('library:importBytes', async ({ bytes, name }) => {
    const dir = path.join(dataDir, 'Exercices');
    await fsp.mkdir(dir, { recursive: true });
    const safe = String(name || tx('Exercice')).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 120);
    const file = path.join(dir, `${safe}.mid`);
    await fsp.writeFile(file, Buffer.from(bytes));
    return library.importPaths([file], { source: 'exercise', metaFor: () => ({ title: safe, genre: 'Exercices' }) }); // genre enregistré en français, traduit à l'affichage
  });
  handle('midi:saveFile', async ({ bytes, name }) => {
    const r = await dialog.showSaveDialog(win, { defaultPath: `${String(name || 'exercice').replace(/[\\/:*?"<>|]+/g, ' ')}.mid`, filters: [{ name: tx('Fichier MIDI'), extensions: ['mid'] }] });
    if (r.canceled) return null;
    await fsp.writeFile(r.filePath, Buffer.from(bytes));
    return r.filePath;
  });

  handle('collections:list', () => db.listCollections());
  handle('collections:create', (name, color) => db.createCollection(name, color));
  handle('collections:rename', (id, name) => db.renameCollection(id, name));
  handle('collections:delete', (id) => db.deleteCollection(id));
  handle('collections:add', (id, pieceIds) => db.addToCollection(id, pieceIds));
  handle('collections:remove', (id, pieceIds) => db.removeFromCollection(id, pieceIds));

  handle('sessions:save', (s) => {
    // les épreuves d'examen sont toujours enregistrées (même si l'historique des séances est désactivé)
    if (!settings.get().stats.history && !s.exam) return { id: null, badges: [] };
    const id = db.saveSession({ ...s, profile_id: profileId() });
    // mesures encore difficiles : maîtrise calculée sur les séances récentes du morceau (et non plus « pour toujours »)
    if (s.piece_id) db.setHardMeasures(profileId(), s.piece_id, currentHardMeasures(db.listSessions(profileId(), { pieceId: s.piece_id, limit: 60 })));
    const exam = s.exam ? recordExamSession(s, id) : null;
    // 1.5 : un exercice joué jusqu'au bout (défi, examen, pratique) est une preuve pour la carte des compétences
    try {
      const verdict = exam?.counted ? { passed: exam.passed } : null;
      for (const ev of sessionEvidence(s, { verdict })) db.addActivityResult(profileId(), ev);
    } catch (e) { logger.warn(`Preuve de compétence non enregistrée : ${e?.message || e}`); }
    const challenge = checkChallenge(s);
    let badges = [];
    if (settings.get().stats.gamification) badges = db.awardBadges(profileId(), earnedRewards(rewardFacts()));
    return { id, badges, exam, challenge };
  });
  // ——— Niveaux, examens, test de positionnement, défi du jour ———
  handle('levels:status', () => {
    const pid = profileId();
    const { runs, status, announced } = levelsOf(pid);
    return {
      status, announced,
      levels: LEVELS.map(({ id, rank, title, goal, stages, exam }) => ({ id, rank, title, goal, stages, exam })),
      future: FUTURE_LEVELS,
      runs: runs.slice(0, 30).map((r) => ({ ...r, parts: db.getExamRun(r.id).parts })),
    };
  });
  // 2.0 : un passage ne propose que les épreuves qui restent à réussir (sauf choix explicite de tout repasser) ;
  // chaque épreuve a d'autres notes qu'au passage précédent quand elle est tirée d'une graine (mêmes critères)
  handle('exams:start', (levelId, opts = {}) => {
    const pid = profileId();
    const level = levelById(levelId);
    if (!level) throw new Error(tx('Niveau inconnu.'));
    const { runs, parts, status } = levelsOf(pid);
    const st = status.levels.find((l) => l.id === levelId);
    if (!st.unlocked) throw new Error(tx('Ce niveau n\'est pas encore ouvert : validez d\'abord le niveau précédent (examen ou évaluation de départ).'));
    const plan = examStartPlan(levelId, parts, runs, { retake: Boolean(opts?.retake) });
    const runId = db.startExamRun(pid, levelId, 'exam');
    db.setExamRunResult(runId, { order: plan.order, retake: plan.retake, skipped: plan.skipped });
    return { runId, kind: 'exam', levelId, parts: level.exam.map((p) => playablePart(pid, p)), order: plan.order, startIndex: plan.startIndex, states: plan.states, retake: plan.retake, skipped: plan.skipped };
  });
  handle('placement:start', (targetId, theory = null) => {
    const parts = placementPlan(targetId);
    if (!parts.length) return { runId: null, kind: 'placement', parts: [], recommended: targetId };
    const runId = db.startExamRun(profileId(), targetId, 'placement', targetId);
    if (theory) db.setExamRunResult(runId, { theory: sanitizeTheory(theory) });
    return { runId, kind: 'placement', targetId, parts };
  });
  handle('exams:get', (runId) => {
    const run = db.getExamRun(runId);
    if (!run || run.profile_id !== profileId()) throw new Error(tx('Passage introuvable.'));
    return { ...run, plan: examPlan(run), remediation: run.finished_at && !run.passed ? remediationForRun(run) : [] };
  });
  // Plan de rattrapage : propositions fondées sur les difficultés mesurées (réévaluées après chaque séance)
  handle('remediation:plan', () => {
    const pid = profileId();
    const sessions = db.listSessions(pid, { limit: 400 });
    const bundle = statsBundle();
    const passages = [];
    for (const [pieceId, pr] of Object.entries(bundle.progress)) {
      const piece = shownPiece(db.getPiece(Number(pieceId)));
      if (!piece || piece.deleted_at || piece.missing || !pr.hard_measures?.length) continue;
      // mesures consécutives regroupées en passages
      for (const m of [...pr.hard_measures].sort((a, b) => a - b)) {
        const last = passages[passages.length - 1];
        if (last && last.pieceId === piece.id && m === last.b + 1) last.b = m; else passages.push({ pieceId: piece.id, title: piece.title, a: m, b: m });
      }
    }
    return remediationPlan({ pitches: pitchMastery(sessions), hands: handMastery(sessions), errorTypes: { recent: errorTypeTotals(sessions.slice(0, 20)) }, passages, bothVsSingle: bothVsSingle(sessions) });
  });
  // ——— Mode libre et composition (par profil) ———
  handle('compositions:list', () => db.listCompositions(profileId()));
  handle('compositions:get', (id) => db.getComposition(id, profileId()));
  handle('compositions:save', (c) => db.saveComposition(profileId(), c));
  handle('compositions:delete', (id) => db.deleteComposition(id, profileId()));
  handle('compositions:pickMidi', async () => {
    const files = await pick('file', { filters: [{ name: tx('Fichiers MIDI'), extensions: ['mid', 'midi', 'kar', 'rmi'] }] });
    if (!files) return null;
    const buf = await fsp.readFile(files[0]);
    if (buf.length > 5 * 1024 * 1024) throw new Error(tx('Fichier trop volumineux pour l\'éditeur (5 Mo maximum).'));
    return { name: path.basename(files[0]).replace(/\.(mid|midi|kar|rmi)$/i, ''), bytes: new Uint8Array(buf) };
  });
  // partition MusicXML à importer dans le Mode libre : lecture seule du fichier d'origine (jamais modifié)
  handle('compositions:pickScore', async () => {
    const files = await pick('file', { filters: [{ name: tx('Partitions MusicXML'), extensions: ['musicxml', 'xml', 'mxl'] }] });
    if (!files) return null;
    const buf = await fsp.readFile(files[0]);
    if (buf.length > 20 * 1024 * 1024) throw new Error(tx('Partition trop volumineuse (20 Mo maximum).'));
    return { name: path.basename(files[0]).replace(/\.(musicxml|xml|mxl)$/i, ''), path: files[0], bytes: new Uint8Array(buf) };
  });
  handle('challenge:today', (hardware) => todayChallenge(hardware && typeof hardware === 'object' ? { midi: Boolean(hardware.midi), computerKeyboard: hardware.computerKeyboard !== false } : null));
  handle('challenge:history', () => db.listChallenges(profileId()));
  handle('challenge:week', () => weekChallenge());
  handle('challenge:weekHistory', () => db.listWeekly(profileId()));
  handle('challenge:remediation', () => {
    const ch = todayChallenge();
    const hard = ch.kind === 'improve' ? (db.getProgress(profileId())[ch.pieceId]?.hard_measures || []) : [];
    return challengeRemediation(ch, { hardMeasures: hard, attempt: Math.max(1, ch.attempts || 1) });
  });
  // séance de révision personnalisée (répétition espacée) et maîtrise des compétences des leçons
  handle('revision:plan', (options = {}) => {
    const pid = profileId();
    const { rank, taught } = learnerContext(pid);
    const progress = db.getProgress(pid);
    const pieces = listPieces(pid);
    const hardPieces = Object.entries(progress).filter(([, p]) => p.hard_measures?.length).map(([id, p]) => ({ id: Number(id), title: pieces.find((x) => x.id === Number(id))?.title, hardMeasures: p.hard_measures })).filter((p) => p.title);
    return revisionPlan({
      lessons: allCourseLessons(), progress: db.getLessonProgress(pid), activities: db.listActivityResults(pid, { limit: 20000 }),
      rank, taught, hardPieces, options, today: localDay(), seed: Number(options.seed) || 1,
    });
  });
  // expérience (engagement) : règles 2.0 + XP déjà gagnés conservés (Learning/Progression/experience.js)
  handle('progress:experience', () => experienceOf(profileId()));
  // diagnostic pédagogique : écarts entre XP, niveau annoncé et compétences démontrées, expliqués
  handle('progress:diagnostic', () => diagnosticOf(profileId()));
  // résumé des notions (mains apprises, compétences introduites) pour l'interface : conseils, accueil, lecteur
  handle('notions:summary', () => {
    const n = notionsOf(profileId());
    return {
      hands: { R: n.hands.R.introduced, L: n.hands.L.introduced, both: n.hands.both.introduced },
      introduced: [...n.competencies.values()].filter((c) => c.introduced).map((c) => ({ id: c.id, phase: c.phase })),
      phases: phaseCounts(n),
    };
  });
  // variante d'un exercice pour un nouvel essai (2.0) : évite les variantes récentes, graine reproductible si fournie
  handle('exercises:variant', (spec, opts = {}) => {
    const pid = profileId();
    const recent = recentVariantKeys(db.listSessions(pid, { limit: 400 }), spec);
    const seed = Number.isFinite(Number(opts?.seed)) && opts?.seed != null ? Number(opts.seed) : crypto.randomInt(1, 2 ** 31 - 1);
    const choice = chooseVariant(spec, recent, { seed, exclude: Array.isArray(opts?.exclude) ? opts.exclude : [] });
    return { spec: choice.spec, key: choice.key, label: choice.label, renewal: choice.renewal, limited: choice.limited, bankSize: choice.bankSize, notice: variantNotice(choice), recent: recent.slice(0, 6) };
  });
  // carte des compétences (capacités distinctes) et recommandations explicables (Learning/Progression/recommend.js)
  handle('competencies:map', () => {
    const pid = profileId();
    const lessonProgress = db.getLessonProgress(pid);
    const activities = db.listActivityResults(pid, { limit: 50000 });
    const map = competencyMap(activities, localDay());
    // point de départ du programme : première leçon non validée, dans l'ordre des modules
    const order = MODULES.flatMap((m) => m.items);
    const [course, id] = order.find(([, x]) => !lessonProgress[x]?.completed) || order[0];
    const start = findLesson(id);
    const firstLesson = { course, lesson: id, title: start.lesson.title, level: start.lesson.level };
    const catalog = fullCatalog().map(({ build, ...p }) => shownCatalogEntry(p));
    const lang = settings.get().general?.noteNames || TEXT_NOTATION;
    return { map, recommendations: recommend({ map, lessonProgress, catalog, firstLesson, activities, noteName: (pc) => pitchClassName(pc, { lang }) }), lessonProgress };
  });
  handle('skills:overview', () => {
    const acts = db.listActivityResults(profileId(), { limit: 20000 });
    return { skills: skillsOverview(acts), lessons: lessonSkillStates(acts) };
  });
  // résultats détaillés des activités (leçons, révisions) et des jeux musicaux
  handle('activity:add', (r) => db.addActivityResult(profileId(), r || {}));
  handle('activity:list', (opts) => db.listActivityResults(profileId(), opts || {}));
  // 2.2 : voix neuronale locale (Piper), installée par l'utilisateur dans <données>/voix ; WAV renvoyé en base64
  handle('voice:piperStatus', () => piperStatus(dataDir));
  handle('voice:piperSpeak', async ({ text, rate } = {}) => (await piperSynthesize(dataDir, text, { rate })).toString('base64'));
  // partie de jeu : total de la partie (game_results) + une ligne par manche reliée à sa compétence (activity_results),
  // puis vérification du défi du jour ou de la semaine s'il s'agit d'une partie de défi
  // 2.1 : chaque manche est enregistrée DÈS SA RÉPONSE (une partie interrompue ne perd plus ses réponses) et l'état de
  // la série est conservé pour pouvoir la reprendre (Learning/Games/pending-series.js ; table meta, aucune migration)
  handle('games:round', (r = {}) => {
    const pid = profileId();
    if (!r.game || !r.round) return { saved: 0 };
    let saved = 0;
    for (const ev of gameEvidence(String(r.game), Number(r.level) || 1, [r.round], { mode: r.mode, seed: r.seed })) {
      db.addActivityResult(pid, { ...ev, detail: { ...ev.detail, partId: String(r.partId || '').slice(0, 40) || null, savedAt: 'manche' } });
      saved++;
    }
    const pending = r.progress ? pendingFromProgress(r.progress) : null;
    try {
      if (pending) db.db.prepare('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)').run(pendingKey(pid, pending.game), JSON.stringify(pending));
    } catch (e) { logger.warn('État de la série non enregistré', e); }
    return { saved };
  });
  handle('games:pending', () => {
    const pid = profileId();
    try {
      return db.db.prepare('SELECT value FROM meta WHERE key LIKE ?').all(`${pendingKey(pid, '')}%`).map((x) => JSON.parse(x.value)).filter(isResumable);
    } catch { return []; }
  });
  handle('games:pending:clear', (gameId) => {
    try { db.db.prepare('DELETE FROM meta WHERE key = ?').run(pendingKey(profileId(), String(gameId || ''))); } catch { /* base en lecture seule */ }
    return true;
  });
  handle('games:add', (r = {}) => {
    const pid = profileId();
    const rounds = Array.isArray(r.rounds) ? r.rounds.slice(0, 200) : [];
    // « questions à revoir » : entraînement sans valeur de partie (pas de total, pas de niveau débloqué) ; manches enregistrées
    const id = r.replay ? null : db.addGameResult(pid, { game: r.game, level: r.level, score: r.score, total: r.total, accuracy: r.accuracy, seconds: r.seconds, detail: { ...(r.detail || {}), mode: r.mode || 'partie', challengeTag: r.challengeTag || null } });
    // manches déjà enregistrées une à une (2.1) : jamais deux fois ; les autres le sont maintenant
    const already = new Set(Array.isArray(r.savedRounds) ? r.savedRounds.map(Number) : []);
    if (r.game) for (const ev of gameEvidence(String(r.game), Number(r.level) || 1, rounds.filter((x) => !already.has(Number(x.k))), { mode: r.mode, seed: r.seed })) db.addActivityResult(pid, ev);
    if (r.game) try { db.db.prepare('DELETE FROM meta WHERE key = ?').run(pendingKey(pid, String(r.game))); } catch { /* base en lecture seule */ }
    const challenge = r.challengeTag ? checkGameChallenge({ game: r.game, level: r.level, challengeTag: r.challengeTag, rounds: rounds.length, firstCount: rounds.filter((x) => x.firstOk && (x.attempts ?? 1) <= 1).length }) : null;
    let badges = [];
    if (settings.get().stats.gamification) badges = db.awardBadges(pid, earnedRewards(rewardFacts()));
    return { id, challenge, badges };
  });
  handle('games:list', (opts) => db.listGameResults(profileId(), opts || {}));
  handle('sessions:list', (opts) => db.listSessions(profileId(), opts || {}));
  handle('sessions:delete', (id) => db.deleteSession(id));
  handle('stats:bundle', () => statsBundle());
  // Maîtrise actuelle (dernières séances) distincte de l'historique complet
  handle('stats:mastery', ({ pieceId = null } = {}) => {
    const sessions = db.listSessions(profileId(), { limit: 400, pieceId });
    const recent = sessions.slice(0, 20);
    return {
      pitches: pitchMastery(sessions),
      hands: handMastery(sessions),
      exercises: exerciseMastery(sessions),
      performance: recentPerformance(sessions),
      errorTypes: { recent: errorTypeTotals(recent), lifetime: errorTypeTotals(sessions) },
      measures: pieceId ? measureMastery(sessions) : null,
      rules: MASTERY_RULES,
    };
  });
  handle('lessons:record', ({ lessonId, accuracy, completed }) => {
    db.recordLesson(profileId(), lessonId, accuracy, completed);
    // 2.0 : défi de découverte (leçon) du jour ou étape « leçon » du défi de la semaine
    let challenge = null;
    try { challenge = checkLessonChallenge(String(lessonId), completed); } catch (e) { logger.warn(`Défi de leçon non vérifié : ${e?.message || e}`); }
    return { ...db.getLessonProgress(profileId())[lessonId], challenge };
  });
  handle('lessons:progress', () => db.getLessonProgress(profileId()));

  handle('backup:list', async () => (await backups.list()).map((b) => ({ ...b, check: validateBackup(b.path) })));
  handle('backup:restoreFrom', async () => {
    const f = await pick('folder', { title: tx('Choisir un dossier de sauvegarde PianoMaster (sauvegarde-…)') });
    if (!f) return null;
    await backups.scheduleRestore(f[0]);
    setTimeout(() => { app.relaunch(); app.exit(0); }, 400);
    return true;
  });
  handle('backup:create', () => backups.create('manuelle'));
  handle('backup:restore', async (p) => {
    await backups.scheduleRestore(p);
    setTimeout(() => { app.relaunch(); app.exit(0); }, 400);
    return true;
  });
  handle('backup:chooseFolder', async () => {
    const f = await pick('folder');
    if (!f) return null;
    settings.patch({ 'backup.folder': f[0] });
    return f[0];
  });
  // Diagnostic (lecture seule) : base, sauvegardes, données — complété par l'interface pour le MIDI et l'audio
  handle('diag:run', async () => {
    const count = (sql, ...a) => db.db.prepare(sql).get(...a).n;
    const list = await backups.list();
    const last = list[0] || null;
    return {
      version: pkg.version, electron: process.versions.electron, platform: `${process.platform} ${process.arch}`,
      database: {
        file: dbFile, integrity: db.integrityCheck(), schema: db.db.prepare('PRAGMA user_version').get().user_version, expected: SCHEMA_VERSION,
        size: fs.existsSync(dbFile) ? fs.statSync(dbFile).size : 0,
        pieces: count('SELECT COUNT(*) AS n FROM pieces WHERE deleted_at IS NULL'), missing: count('SELECT COUNT(*) AS n FROM pieces WHERE deleted_at IS NULL AND missing = 1'),
        profiles: count('SELECT COUNT(*) AS n FROM profiles'), sessions: count('SELECT COUNT(*) AS n FROM sessions'), compositions: count('SELECT COUNT(*) AS n FROM compositions'),
        examRuns: count('SELECT COUNT(*) AS n FROM exam_runs'),
      },
      backups: { folder: backups.folder(), count: list.length, auto: settings.get().backup.auto, last: last ? { name: last.name, created_at: last.created_at, check: validateBackup(last.path) } : null },
      dataDir,
    };
  });
  // Fichier de diagnostic pour un testeur (1.5) : informations techniques + fin du journal, ANONYMISÉS (dossier
  // personnel, nom d'utilisateur, courriels). Écrit uniquement là où la personne le choisit ; rien n'est envoyé.
  handle('diag:export', async (client = '') => {
    const home = app.getPath('home');
    const user = os.userInfo().username;
    const logs = fs.existsSync(logger.dir) ? fs.readdirSync(logger.dir).filter((f) => f.endsWith('.log')).sort().slice(-2) : [];
    const lines = logs.flatMap((f) => fs.readFileSync(path.join(logger.dir, f), 'utf8').split('\n')).filter(Boolean).slice(-400);
    const report = [
      tx`Diagnostic PianoMaster ${pkg.version} — ${new Date().toISOString()}`,
      tx`Système : ${process.platform} ${process.arch} (${os.release()}) · Electron ${process.versions.electron} · Chrome ${process.versions.chrome} · Node ${process.versions.node}`,
      tx`Mémoire : ${Math.round(os.totalmem() / 1048576)} Mo · écrans : ${screen.getAllDisplays().map((d) => `${d.size.width}×${d.size.height} (×${d.scaleFactor})`).join(', ')}`,
      tx`Langue : ${app.getLocale()} · empaqueté : ${app.isPackaged ? tx('oui') : tx('non')}`,
      '', tx('— Interface (MIDI, audio, base) —'), String(client).slice(0, 8000),
      '', tx`— Journal (${lines.length} dernières lignes) —`, ...lines,
    ].join('\n');
    const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('desktop'), `diagnostic-pianomaster-${localDay()}.txt`), filters: [{ name: tx('Texte'), extensions: ['txt'] }] });
    if (r.canceled) return null;
    await fsp.writeFile(r.filePath, anonymize(report, { home, user }), 'utf8');
    return r.filePath;
  });
  handle('db:maintenance', async () => {
    const integrity = db.integrityCheck();
    const purged = db.purgeDeleted(30);
    db.optimize();
    const missing = await library.checkMissing();
    return { integrity, purged, missing };
  });

  handle('kb:status', () => kb.status());
  handle('kb:choose', async () => {
    const f = await pick('folder');
    if (!f) return null;
    settings.patch({ 'kb.path': f[0] });
    return kb.status();
  });
  handle('kb:importAll', () => kb.importAll(library, (p) => send('library:progress', p)));
  handle('kb:send', (id) => kb.sendToInbox(db.getPiece(id)));
  handle('kb:open', async () => { const r = kb.root(); if (r) await shell.openPath(r); });

  // ——— Enregistrements (audio WAV, vidéo) : écrits au fil de l'eau, jamais en secret ———
  handle('rec:folder', () => recordingFolder());
  handle('rec:chooseFolder', async () => {
    const f = await pick('folder', { defaultPath: recordingFolder() });
    if (!f) return null;
    settings.patch({ 'recording.folder': f[0] });
    return f[0];
  });
  handle('rec:open', ({ kind, name, ext, sampleRate, channels }) => {
    const folder = recordingFolder();
    fs.mkdirSync(folder, { recursive: true });
    const file = uniqueFile(folder, name, kind === 'wav' ? '.wav' : (['.mp4', '.webm'].includes(ext) ? ext : '.webm'));
    const id = ++recordingSeq;
    recordings.set(id, new RecordingFile(file, { kind: kind === 'wav' ? 'wav' : 'raw', sampleRate, channels }));
    logger.info('Enregistrement commencé', file);
    return { id, path: file };
  });
  handle('rec:write', (id, bytes) => {
    const r = recordings.get(id);
    if (!r) throw new Error(tx('Enregistrement introuvable.'));
    return r.append(bytes);
  });
  handle('rec:close', async (id, meta) => {
    const r = recordings.get(id);
    if (!r) throw new Error(tx('Enregistrement introuvable.'));
    recordings.delete(id);
    const result = r.close();
    if (!result.empty && settings.get().recording.writeMeta && meta) {
      await fsp.writeFile(`${result.file}.json`, JSON.stringify({ application: 'PianoMaster', version: pkg.version, fichier: path.basename(result.file), octets: result.bytes, ...meta }, null, 2), 'utf8');
    }
    logger.info('Enregistrement terminé', { file: result.file, bytes: result.bytes, empty: result.empty });
    return result;
  });
  handle('rec:reveal', (p) => { if (p && fs.existsSync(p)) shell.showItemInFolder(p); });
  handle('progress:get', (pieceId) => db.getProgress(profileId())[pieceId] || null);
  handle('mirror:open', (opts) => openStudentWindow(opts || {}));
  handle('mirror:close', () => { if (studentWin && !studentWin.isDestroyed()) studentWin.close(); return true; });
  handle('mirror:isOpen', () => Boolean(studentWin && !studentWin.isDestroyed()));
  // relais à haute fréquence (images) : sans réponse, la fenêtre principale n'attend jamais l'élève
  ipcMain.on('mirror:send', (event, payload) => {
    if (studentWin && !studentWin.isDestroyed() && event.sender === win?.webContents) studentWin.webContents.send('mirror:data', payload);
  });
  ipcMain.on('mirror:ready', (event) => { if (studentWin && event.sender === studentWin.webContents) send('mirror:ready', true); });
  // commandes venant du second écran : seuls des messages simples et connus sont relayés vers la fenêtre principale
  ipcMain.on('mirror:input', (event, payload) => {
    if (!studentWin || studentWin.isDestroyed() || event.sender !== studentWin.webContents || !win || win.isDestroyed()) return;
    const msg = sanitizeMirrorInput(payload);
    if (msg) win.webContents.send('mirror:input', msg);
  });
  handle('mirror:toggleFullscreen', () => {
    if (!studentWin || studentWin.isDestroyed()) return false;
    studentWin.setFullScreen(!studentWin.isFullScreen());
    return studentWin.isFullScreen();
  });

  // ——— Œuvres, versions, ressources, annotations, marqueurs ———
  handle('works:get', (pieceId) => db.getWork(pieceId));
  handle('works:set', (pieceId, w) => db.setWork(pieceId, w || {}));
  handle('works:list', () => db.listWorks());
  handle('resources:list', (pieceId) => {
    const list = db.listResources(pieceId);
    for (const r of list) {
      const exists = fs.existsSync(r.path);
      if (exists === r.missing) db.updateResource(r.id, { missing: !exists });
      r.missing = !exists;
    }
    return list;
  });
  handle('resources:add', async (pieceId, kind = null) => {
    const exts = kind ? RESOURCE_KINDS[kind]?.ext : null;
    const files = await pick('files', exts?.length ? { filters: [{ name: RESOURCE_KINDS[kind].label, extensions: exts }, { name: tx('Tous les fichiers'), extensions: ['*'] }] } : {});
    if (!files) return null;
    const ids = [];
    for (const f of files) ids.push(await library.addResource(pieceId, f, kind || resourceKind(f)));
    return ids;
  });
  handle('resources:addPaths', async (pieceId, paths) => {
    const ids = [];
    for (const f of paths || []) if (fs.existsSync(f)) ids.push(await library.addResource(pieceId, f, resourceKind(f)));
    return ids;
  });
  handle('resources:remove', (id) => db.removeResource(id));
  handle('resources:rename', (id, label) => db.updateResource(id, { label }));
  handle('resources:relink', async (id) => {
    const files = await pick('file');
    if (!files) return null;
    db.updateResource(id, { path: files[0], missing: false });
    return db.getResource(id);
  });
  handle('resources:open', async (id, how = 'auto') => {
    const r = db.getResource(id);
    if (!r || !fs.existsSync(r.path)) throw new Error(tx('Fichier introuvable : il a peut-être été déplacé. Utilisez « Rechercher les fichiers déplacés » ou « Relier ».'));
    if (how === 'auto' && r.kind === 'pdf') return openPdfWindow(r.path, r.label);
    // un programme ou un script n'est jamais lancé depuis PianoMaster (guards.js) ; il reste visible dans l'Explorateur
    if (isExecutableFile(r.path)) throw new Error(tx('Ce fichier est un programme : PianoMaster ne le lance pas. Utilisez « Explorateur » pour le voir dans son dossier.'));
    const err = await shell.openPath(r.path);
    if (err) throw new Error(tx`Windows n'a pas pu ouvrir ce fichier : ${err}`);
    return true;
  });
  handle('resources:read', async (id) => {
    const r = db.getResource(id);
    if (!r) throw new Error(tx('Ressource introuvable.'));
    const buf = await fsp.readFile(r.path);
    if (buf.length > 50 * 1024 * 1024) throw new Error(tx('Fichier trop volumineux pour être affiché.'));
    return { resource: r, bytes: new Uint8Array(buf) };
  });
  handle('resources:reveal', (id) => { const r = db.getResource(id); if (r) shell.showItemInFolder(r.path); });
  handle('annotations:list', (pieceId) => db.listAnnotations(pieceId, profileId()));
  handle('annotations:add', (pieceId, a) => db.addAnnotation(pieceId, profileId(), a));
  handle('annotations:update', (id, text) => db.updateAnnotation(id, text));
  handle('annotations:delete', (id) => db.deleteAnnotation(id));
  handle('markers:list', (pieceId) => db.listMarkers(pieceId));
  handle('markers:add', (pieceId, m) => db.addMarker(pieceId, m));
  handle('markers:delete', (id) => db.deleteMarker(id));
  handle('library:locateMissing', async (chooseFolder = false) => {
    let extra = [];
    if (chooseFolder) {
      const f = await pick('folder');
      if (!f) return null;
      extra = f;
    }
    return library.locateMissing(extra, { onProgress: (p) => send('library:progress', p) });
  });
  handle('library:exportJson', async () => {
    const r = await dialog.showSaveDialog(win, { defaultPath: `bibliotheque-pianomaster-${new Date().toISOString().slice(0, 10)}.json`, filters: [{ name: tx('Bibliothèque PianoMaster'), extensions: ['json'] }] });
    if (r.canceled) return null;
    await fsp.writeFile(r.filePath, JSON.stringify({ application: 'PianoMaster', version: pkg.version, ...db.exportLibrary() }, null, 1), 'utf8');
    return r.filePath;
  });
  handle('library:importJson', async () => {
    const files = await pick('file', { filters: [{ name: tx('Bibliothèque PianoMaster'), extensions: ['json'] }] });
    if (!files) return null;
    await backups.create(tx('avant import de bibliothèque'));
    return library.importLibrary(JSON.parse(await fsp.readFile(files[0], 'utf8')));
  });
}

// ——— Double écran : fenêtre « élève » (affichage épuré) pilotée par la fenêtre principale (professeur) ———
let studentWin = null;
function openStudentWindow({ fullscreen = false } = {}) {
  if (studentWin && !studentWin.isDestroyed()) { studentWin.focus(); return true; }
  const displays = screen.getAllDisplays();
  // l'autre écran que celui de la fenêtre principale (pas forcément le second écran de Windows)
  const mainDisplay = win && !win.isDestroyed() ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();
  const picked = pickStudentDisplay(displays, mainDisplay.id);
  const other = picked.secondary ? picked.display : null;
  const area = picked.display.workArea;
  studentWin = new BrowserWindow({
    x: area.x + (other ? 0 : 60), y: area.y + (other ? 0 : 60), width: other ? area.width : Math.round(area.width * 0.6), height: other ? area.height : Math.round(area.height * 0.6),
    title: tx('PianoMaster — affichage élève'), backgroundColor: '#0b0d17', icon: path.join(appRoot, 'UI', 'Icons', 'pianomaster.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(appRoot, 'Core', 'Application', 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  studentWin.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  studentWin.webContents.on('will-navigate', (e) => e.preventDefault());
  studentWin.webContents.on('before-input-event', (e, input) => { if (fullscreenKeys(studentWin, input)) e.preventDefault(); });
  studentWin.loadFile(path.join(appRoot, 'UI', 'MainWindow', 'index.html'), { query: { view: 'student', ...langQuery() } });
  if (fullscreen || other) studentWin.once('ready-to-show', () => studentWin.setFullScreen(Boolean(other || fullscreen)));
  studentWin.on('closed', () => { studentWin = null; send('mirror:closed', true); });
  logger.info('Affichage élève ouvert', { ecran: other ? 'secondaire' : 'principal' });
  return { secondary: Boolean(other), displays: displays.length };
}

/** Visionneuse PDF intégrée (moteur PDF de Chromium, hors ligne), dans une fenêtre séparée. */
function openPdfWindow(file, title) {
  // sur l'écran de la fenêtre principale, centrée, et toujours devant elle (même en plein écran)
  const area = win && !win.isDestroyed() ? screen.getDisplayMatching(win.getBounds()).workArea : screen.getPrimaryDisplay().workArea;
  const width = Math.min(1000, area.width - 40);
  const height = Math.min(1100, area.height - 40);
  const w = new BrowserWindow({
    x: Math.round(area.x + (area.width - width) / 2), y: Math.round(area.y + (area.height - height) / 2), width, height,
    parent: win && !win.isDestroyed() ? win : undefined,
    title: tx`${title || path.basename(file)} — PianoMaster`, icon: path.join(appRoot, 'UI', 'Icons', 'pianomaster.png'), autoHideMenuBar: true,
    webPreferences: { plugins: true, sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // 2.2 : un lien du PDF ne remplace plus le document par une page quelconque dans cette fenêtre ; un lien https
  // s'ouvre dans le navigateur, comme depuis la fenêtre principale
  w.webContents.on('will-navigate', (e, legacyUrl) => {
    e.preventDefault();
    const url = e.url ?? legacyUrl;
    if (/^https:\/\//.test(url)) shell.openExternal(url);
  });
  w.loadURL(pathToFileURL(file).href);
  return true;
}

/** Menu de l'application sous macOS (rôles standard : libellés et raccourcis fournis par le système). */
function macMenuTemplate() {
  return [
    { label: 'PianoMaster', submenu: [{ role: 'about', label: t('macMenu.about') }, { type: 'separator' }, { role: 'hide', label: t('macMenu.hide') }, { role: 'hideOthers', label: t('macMenu.hideOthers') }, { role: 'unhide', label: t('macMenu.unhide') }, { type: 'separator' }, { role: 'quit', label: t('macMenu.quit') }] },
    { label: t('macMenu.edit'), submenu: [{ role: 'undo', label: t('macMenu.undo') }, { role: 'redo', label: t('macMenu.redo') }, { type: 'separator' }, { role: 'cut', label: t('macMenu.cut') }, { role: 'copy', label: t('macMenu.copy') }, { role: 'paste', label: t('macMenu.paste') }, { role: 'selectAll', label: t('macMenu.selectAll') }] },
    { label: t('macMenu.view'), submenu: [{ role: 'togglefullscreen', label: t('macMenu.togglefullscreen') }, { role: 'resetZoom', label: t('macMenu.resetZoom') }, { role: 'zoomIn', label: t('macMenu.zoomIn') }, { role: 'zoomOut', label: t('macMenu.zoomOut') }] },
    { label: t('macMenu.window'), role: 'windowMenu' },
  ];
}

const recordings = new Map();
let recordingSeq = 0;
function recordingFolder() {
  const chosen = settings.get().recording.folder;
  if (chosen) return chosen;
  // essais isolés et version portable : dans le dossier des données, jamais dans les dossiers personnels réels
  return process.env.PIANOMASTER_HOME || portableDir ? path.join(dataDir, 'Enregistrements') : path.join(app.getPath('music'), 'PianoMaster');
}

app.whenReady().then(async () => {
  if (!primaryInstance) return;
  // Windows et Linux : pas de barre de menus (les raccourcis d'édition des champs restent assurés par Chromium).
  // macOS : un menu natif minimal est indispensable — sans lui, Cmd+Q, Cmd+C / Cmd+V / Cmd+X / Cmd+A et Cmd+W ne
  // fonctionnent pas (1.5).
  initServices();
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate(macMenuTemplate()) : null);
  nativeTheme.themeSource = themeSourceOf(settings.get().interface.theme);
  const allowed = new Set(['midi', 'midiSysex', 'fullscreen', 'clipboard-sanitized-write']);
  // Micro : uniquement l'audio (jamais la caméra ni l'écran), et uniquement quand l'utilisateur coche
  // « Inclure le micro » au lancement d'un enregistrement (l'interface ne le demande jamais autrement).
  const audioOnly = (details) => {
    const types = details?.mediaTypes || (details?.mediaType ? [details.mediaType] : []);
    return types.length > 0 && types.every((t) => t === 'audio');
  };
  // 2.2 : réservé aux fenêtres de l'application (principale, élève). Toute page affichée ailleurs (fenêtre PDF d'une
  // ressource) obtenait sans demande MIDI SysEx et micro : mesuré sous Windows avec navigator.permissions.query.
  const fromApp = (wc) => Boolean(wc) && [win, studentWin].some((w) => w && !w.isDestroyed() && w.webContents === wc);
  session.defaultSession.setPermissionRequestHandler((wc, permission, cb, details) => cb(fromApp(wc) && (allowed.has(permission) || (permission === 'media' && audioOnly(details)))));
  session.defaultSession.setPermissionCheckHandler((wc, permission, origin, details) => fromApp(wc) && (allowed.has(permission) || (permission === 'media' && details?.mediaType === 'audio')));
  registerIpc();
  logger.info(`Démarrage de PianoMaster ${pkg.version}`, { dataDir, candidate, personalData: usesPersonalData, electron: process.versions.electron, exe: process.execPath });
  if (db.db.prepare("SELECT value FROM meta WHERE key = 'demo_seeded'").get() == null) {
    try {
      await library.seedDemo();
      db.db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('demo_seeded', ?)").run(new Date().toISOString());
    } catch (error) {
      logger.error('Bibliothèque de démonstration non créée', error);
    }
  }
  createWindow();
  setTimeout(async () => {
    try { db.purgeDeleted(30); } catch (e) { logger.warn('Purge impossible', e); }
    try { await library.checkMissing(); } catch (e) { logger.warn('Contrôle des fichiers impossible', e); }
    try {
      const b = await backups.autoBackup();
      if (b) send('app:notice', { kind: 'backup', text: tx('Sauvegarde automatique effectuée.') });
    } catch (e) { logger.error('Sauvegarde automatique impossible', e); }
  }, 4000);
});

app.on('second-instance', () => {
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

app.on('window-all-closed', () => {
  // enregistrements interrompus par la fermeture : fichiers terminés proprement (lisibles jusqu'au dernier bloc)
  for (const r of recordings.values()) { try { r.close(); } catch (e) { logger.error('Fermeture d\'un enregistrement', e); } }
  recordings.clear();
  db?.close();
  app.quit();
});
