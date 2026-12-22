// Faux module « electron » : permet d'exécuter le vrai processus principal de PianoMaster dans Node, sans fenêtre.
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';

export const bus = new EventEmitter();
export const handlers = new Map();
export const listeners = new Map();
const base = process.env.PIANOMASTER_PREVIEW_DIR || os.tmpdir();
const paths = {
  appData: path.join(base, 'AppData'), userData: path.join(base, 'userData'), music: path.join(base, 'Musique'),
  documents: path.join(base, 'Documents'), desktop: path.join(base, 'Bureau'), downloads: path.join(base, 'Telechargements'),
  temp: os.tmpdir(), home: base, exe: path.join(base, 'electron'),
};
class FakeWebContents extends EventEmitter {
  send(channel, payload) { bus.emit('send', channel, payload); }
  setWindowOpenHandler() {}
  toggleDevTools() {}
  isDestroyed() { return false; }
}
export class BrowserWindow extends EventEmitter {
  static all = [];
  static getAllWindows() { return BrowserWindow.all; }
  static getFocusedWindow() { return BrowserWindow.all[0] || null; }
  constructor(opts = {}) {
    super();
    this.opts = opts; this.webContents = new FakeWebContents();
    this.full = false; this.max = false; this.min = false;
    BrowserWindow.all.push(this);
  }
  loadFile() { return Promise.resolve(); }
  loadURL() { return Promise.resolve(); }
  show() {} focus() {} destroy() {} setTitleBarOverlay() {} setMenuBarVisibility() {} setBounds() {} setTitle() {}
  close() { this.emit('closed'); }
  isDestroyed() { return false; }
  isFullScreen() { return this.full; } setFullScreen(v) { this.full = Boolean(v); }
  minimize() { this.min = true; } maximize() { this.max = true; } unmaximize() { this.max = false; } restore() { this.min = false; }
  isMinimized() { return this.min; } isMaximized() { return this.max; }
  getBounds() { return { x: 0, y: 0, width: 1440, height: 900 }; }
}
export const ipcMain = {
  handle(channel, fn) { handlers.set(channel, fn); },
  on(channel, fn) { listeners.set(channel, fn); },
  once(channel, fn) { listeners.set(channel, fn); },
  removeHandler(channel) { handlers.delete(channel); },
};
export const app = Object.assign(new EventEmitter(), {
  isPackaged: false,
  commandLine: { appendSwitch() {} },
  getPath: (name) => paths[name] || path.join(base, name),
  setPath: (name, p) => { paths[name] = p; },
  setName() {}, setAppUserModelId() {},
  requestSingleInstanceLock: () => true,
  whenReady: () => Promise.resolve(),
  getLocale: () => 'fr-FR', getVersion: () => '0.0.0',
  quit() { bus.emit('quit'); }, exit(code) { bus.emit('exit', code); }, relaunch() {},
});
export const dialog = {
  showSaveDialog: async () => ({ canceled: true }),
  showOpenDialog: async () => ({ canceled: true, filePaths: [] }),
  showErrorBox: (title, message) => console.error('[dialogue]', title, message),
  showMessageBox: async () => ({ response: 0 }),
};
export const shell = { openPath: async () => '', openExternal: async () => {}, showItemInFolder() {}, trashItem: async () => {} };
export const session = { defaultSession: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {} } };
export const Menu = { buildFromTemplate: (template) => ({ template }), setApplicationMenu() {} };
export const nativeTheme = Object.assign(new EventEmitter(), { themeSource: 'system', shouldUseDarkColors: true });
const display = { id: 1, bounds: { x: 0, y: 0, width: 1920, height: 1080 }, workArea: { x: 0, y: 0, width: 1920, height: 1040 }, scaleFactor: 1 };
export const screen = { getPrimaryDisplay: () => display, getAllDisplays: () => [display], getDisplayMatching: () => display };
export default { app, BrowserWindow, ipcMain, dialog, shell, session, Menu, nativeTheme, screen };
