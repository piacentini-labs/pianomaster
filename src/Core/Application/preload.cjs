// PianoMaster — Pont sécurisé entre l'interface et le processus principal.
// L'interface n'a aucun accès direct au système : uniquement aux fonctions listées ici.

const { contextBridge, ipcRenderer, webUtils } = require('electron');

async function call(channel, ...args) {
  const r = await ipcRenderer.invoke(channel, ...args);
  if (!r || !r.ok) throw new Error(r?.error || 'Opération impossible.');
  return r.data;
}

const on = (channel) => (callback) => {
  const listener = (event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld('pm', {
  call,
  // système (win32, darwin, linux) : adapte la barre de titre (boutons de fenêtre macOS à gauche, 1.5)
  platform: process.platform,
  pathForFile: (file) => webUtils.getPathForFile(file),
  onLibraryProgress: on('library:progress'),
  onNotice: on('app:notice'),
  onFullscreen: on('app:fullscreen'),
  // état de la fenêtre (plein écran, agrandie, réduite) et fermeture : la séance en cours est enregistrée avant
  onWindowState: on('app:window'),
  onBeforeClose: on('app:beforeClose'),
  closeReady: () => ipcRenderer.send('app:closeReady'),
  // double écran : la fenêtre principale publie l'état de jeu, la fenêtre élève l'affiche
  mirrorSend: (payload) => ipcRenderer.send('mirror:send', payload),
  mirrorReady: () => ipcRenderer.send('mirror:ready'),
  onMirror: on('mirror:data'),
  onMirrorReady: on('mirror:ready'),
  onMirrorClosed: on('mirror:closed'),
  // second écran interactif : touches, clavier d'ordinateur et commandes de lecture de la fenêtre élève sont
  // transmis à la séance de la fenêtre principale (une seule séance, un seul moteur de son)
  mirrorInput: (payload) => ipcRenderer.send('mirror:input', payload),
  onMirrorInput: on('mirror:input'),
});
