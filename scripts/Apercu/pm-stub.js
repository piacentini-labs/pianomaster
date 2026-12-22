// Pont window.pm du navigateur (même API que Core/Application/preload.cjs), relié au serveur d'aperçu.
(() => {
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const toWire = (v) => JSON.stringify(v, (k, x) => (x instanceof Uint8Array ? { __bytes: b64(x) } : x instanceof ArrayBuffer ? { __bytes: b64(new Uint8Array(x)) } : x));
  const revive = (k, v) => (v && typeof v === 'object' && typeof v.__bytes === 'string' ? Uint8Array.from(atob(v.__bytes), (c) => c.charCodeAt(0)) : v);
  const call = async (channel, ...args) => {
    const r = await fetch('/ipc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: toWire({ channel, args }) });
    const res = JSON.parse(await r.text(), revive);
    if (!res || !res.ok) throw new Error(res?.error || 'Opération impossible.');
    return res.data;
  };
  const send = (channel, payload) => { fetch('/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: toWire({ channel, payload }) }); };
  const subs = new Map();
  const es = new EventSource('/events');
  es.onmessage = (m) => { const { channel, payload } = JSON.parse(m.data, revive); for (const f of subs.get(channel) || []) f(payload); };
  const on = (channel) => (cb) => { if (!subs.has(channel)) subs.set(channel, new Set()); subs.get(channel).add(cb); return () => subs.get(channel).delete(cb); };
  window.pm = {
    call, platform: 'win32', pathForFile: () => '',
    onLibraryProgress: on('library:progress'), onNotice: on('app:notice'), onFullscreen: on('app:fullscreen'),
    onWindowState: on('app:window'), onBeforeClose: on('app:beforeClose'), closeReady: () => send('app:closeReady'),
    mirrorSend: (p) => send('mirror:send', p), mirrorReady: () => send('mirror:ready'), onMirror: on('mirror:data'),
    onMirrorReady: on('mirror:ready'), onMirrorClosed: on('mirror:closed'), mirrorInput: (p) => send('mirror:input', p), onMirrorInput: on('mirror:input'),
  };
})();
