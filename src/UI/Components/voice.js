// PianoMaster — Voix du professeur (narration des cours guidés)
//
// Architecture modulaire : un « moteur de voix » est un objet { id, label, available(), voices(), speak(), cancel() }.
// PianoMaster n'est lié à aucun fournisseur : le moteur « system » utilise la synthèse vocale du système d'exploitation
// (Web Speech API de Chromium/Electron ; sous Windows, les voix installées, par exemple Microsoft Hortense ou Julie).
// Un moteur plus naturel (voix IA locale ou service externe) pourra être ajouté par registerVoiceProvider sans
// modifier les leçons : elles ne fournissent que du texte, découpé en phrases.
//
// Aucune voix IA n'est intégrée aujourd'hui. Si aucune voix n'est disponible, la narration l'indique et le texte reste
// affiché (sous-titres) : la leçon fonctionne entièrement sans son.
//
// Lecture phrase par phrase : la pause s'arrête à la phrase en cours et la reprise la relit depuis son début (fiable
// sur tous les systèmes, contrairement à la pause native de certaines voix) ; chaque phrase peut être surlignée.

import { i18n, REFERENCE, tx } from '../../Core/I18n/i18n.js';

const providers = new Map();

/** Ajoute un moteur de voix (ex. voix IA). Le dernier enregistré sous un même identifiant remplace le précédent. */
export function registerVoiceProvider(p) {
  if (!p?.id || typeof p.speak !== 'function') throw new Error(tx('Moteur de voix invalide.'));
  providers.set(p.id, p);
}
export const voiceProviders = () => [...providers.values()];

/** Voix parlant la langue de l'interface. */
const OWN_LANG = new RegExp(`^${i18n.language}\\b`, 'i');
/** Une voix Piper d'une autre langue lirait mal les textes : hors du français, elle doit être celle de l'interface (« en_US-… »). */
const ownVoice = (p) => (!p.available || i18n.language === REFERENCE || String(p.voice || '').toLowerCase().startsWith(i18n.language) ? p : { ...p, available: false, reason: tx('La voix Piper installée ne parle pas la langue de l\'interface.') });

// ——— Moteur « system » : synthèse vocale du système ———
const synth = () => (typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null);

registerVoiceProvider({
  id: 'system',
  label: tx('Voix du système (synthèse vocale)'),
  available: () => Boolean(synth()),
  /** Voix de la langue de l'interface d'abord ; la liste se remplit parfois après un court délai (événement voiceschanged). */
  async voices() {
    const ss = synth();
    if (!ss) return [];
    let list = ss.getVoices();
    if (!list.length) {
      list = await new Promise((resolve) => {
        // 2.1.0 : écouteur retiré dans tous les cas (sans voix installée, l'événement n'arrive jamais et ils s'accumulaient)
        const done = () => { clearTimeout(t); ss.removeEventListener?.('voiceschanged', done); resolve(ss.getVoices()); };
        const t = setTimeout(done, 1200);
        ss.addEventListener?.('voiceschanged', done);
      });
    }
    const fr = list.filter((v) => OWN_LANG.test(v.lang));
    return (fr.length ? fr : list).map((v) => ({ id: v.voiceURI || v.name, name: v.name, lang: v.lang, local: v.localService !== false, french: OWN_LANG.test(v.lang), raw: v }));
  },
  speak(text, { voice = null, rate = 1, onend, onerror } = {}) {
    const ss = synth();
    const u = new window.SpeechSynthesisUtterance(text);
    u.lang = voice?.lang || i18n.locale;
    if (voice?.raw) u.voice = voice.raw;
    u.rate = rate;
    u.onend = () => onend?.();
    u.onerror = (e) => (e.error === 'interrupted' || e.error === 'canceled' ? onend?.({ interrupted: true }) : onerror?.(e.error || tx('erreur')));
    ss.speak(u);
    return u;
  },
  cancel() { synth()?.cancel(); },
});

// ——— Moteur « piper » : voix neuronale locale, synthétisée par le processus principal (Core/Services/piper-voice.js) ———
// Hors ligne, sans clé ni coût ; disponible seulement si l'utilisateur a installé Piper et une voix dans <données>/voix.
let piperState = { checked: false, available: false, reason: '' };
let piperCtx = null;
let piperSource = null;
let piperGen = 0; // incrémenté à chaque arrêt : une phrase encore en préparation ne démarre plus
const piperCache = new Map();
export async function refreshPiper() {
  try { piperState = ownVoice({ checked: true, ...(await window.pm.call('voice:piperStatus')) }); } catch (e) { piperState = { checked: true, available: false, reason: e.message }; }
  return piperState;
}
function piperAudio(text, rate) {
  const key = `${rate}|${text}`;
  if (!piperCache.has(key)) {
    piperCtx ||= new AudioContext();
    const pending = window.pm.call('voice:piperSpeak', { text, rate }).then((b64) => {
      const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      return piperCtx.decodeAudioData(bin.buffer);
    });
    pending.catch(() => piperCache.delete(key));
    piperCache.set(key, pending);
    if (piperCache.size > 40) piperCache.delete(piperCache.keys().next().value);
  }
  return piperCache.get(key);
}
registerVoiceProvider({
  id: 'piper',
  label: tx('Voix neuronale locale (Piper, hors ligne)'),
  ready: () => (piperState.checked ? piperState : refreshPiper()),
  available: () => piperState.available,
  status: () => piperState,
  async voices() { if (!piperState.checked) await refreshPiper(); return piperState.available ? [{ id: `piper:${piperState.voice}`, name: piperState.voice, lang: i18n.locale, french: true, local: true }] : []; },
  prefetch(text, { rate = 1 } = {}) { if (text && piperState.available) piperAudio(text, rate).catch(() => {}); },
  speak(text, { rate = 1, onend, onerror } = {}) {
    let cancelled = false;
    const gen = piperGen;
    piperAudio(text, rate).then((buf) => {
      if (cancelled || gen !== piperGen) return;
      if (piperCtx.state === 'suspended') piperCtx.resume();
      const src = piperCtx.createBufferSource();
      src.buffer = buf;
      src.connect(piperCtx.destination);
      src.onended = () => { if (piperSource === src) piperSource = null; if (!cancelled) onend?.(); };
      piperSource = src;
      src.start();
    }).catch((e) => {
      // Piper en échec (programme ou voix abîmés) : marqué indisponible, la prochaine lecture passe à la voix du système
      piperState = { ...piperState, available: false, reason: e.message || tx('erreur') };
      if (!cancelled) onerror?.(tx`${e.message || tx('erreur')} — la voix du système sera utilisée`);
    });
    return { cancel() { cancelled = true; } };
  },
  cancel() { piperGen++; try { piperSource?.stop(); } catch { /* déjà arrêtée */ } piperSource = null; },
});

registerVoiceProvider({ id: 'none', label: tx('Aucune voix (texte seulement)'), available: () => true, voices: async () => [], speak: (t, { onend } = {}) => { setTimeout(() => onend?.(), 0); }, cancel() {} });

/**
 * Narrateur d'un écran : lit une liste de phrases, avec pause, reprise, relecture et arrêt.
 * `getSettings()` → réglages courants ({ learning: { narrator, voice, voiceRate } }).
 * Événements : onState({ state, index, total }), onSentence(index), onEnd(), onError(message).
 */
export function createNarrator(getSettings, { onState = null, onSentence = null, onEnd = null, onError = null } = {}) {
  let list = [];
  let index = 0;
  let state = 'idle'; // idle | speaking | paused | unavailable
  let token = 0;
  let voiceCache = null;

  // moteur choisi ; s'il n'est pas installé (Piper), repli annoncé une fois sur la voix du système
  let fallbackNoticed = false;
  const chosen = () => providers.get(getSettings()?.learning?.narrator || 'system') || providers.get('system');
  const provider = () => {
    const c = chosen();
    if (c.id !== 'system' && c.id !== 'none' && !c.available()) return providers.get('system');
    return c;
  };
  const emit = () => onState?.({ state, index, total: list.length });

  async function pickVoice() {
    const wanted = getSettings()?.learning?.voice || '';
    if (!voiceCache) voiceCache = await provider().voices?.().catch(() => []) || [];
    return voiceCache.find((v) => v.id === wanted) || voiceCache.find((v) => v.french) || voiceCache[0] || null;
  }

  async function speakFrom(i) {
    const my = ++token;
    const c = chosen();
    await c.ready?.();
    if (my !== token) return;
    if (c !== provider() && !fallbackNoticed) {
      fallbackNoticed = true;
      onError?.(tx`${c.label} : non installée (${c.status?.().reason || tx('indisponible')}). La voix du système est utilisée.`);
    }
    const p = provider();
    // son coupé (bouton « son » ou touche M) : la voix se tait aussi, avec un message
    if (getSettings()?.audio?.muted && p.id !== 'none') {
      state = 'idle';
      emit();
      onError?.(tx('Le son est coupé (bouton « son » ou touche M) : rétablissez-le pour entendre le professeur. Le texte reste affiché.'));
      return;
    }
    if (p.id !== 'none' && !p.available()) {
      state = 'unavailable';
      emit();
      onError?.(tx('La synthèse vocale n\'est pas disponible sur ce poste : le texte reste affiché à l\'écran.'));
      return;
    }
    const voice = p.id === 'none' ? null : await pickVoice();
    if (my !== token) return;
    if (p.id !== 'none' && !voice) {
      state = 'unavailable';
      emit();
      onError?.(tx('Aucune voix de synthèse n\'est installée sur ce poste (sous Windows : Paramètres › Heure et langue › Voix). Le texte reste affiché à l\'écran.'));
      return;
    }
    index = i;
    if (index >= list.length) { state = 'idle'; emit(); onEnd?.(); return; }
    state = 'speaking';
    emit();
    onSentence?.(index);
    const rate = Math.min(1.6, Math.max(0.6, Number(getSettings()?.learning?.voiceRate) || 1));
    try {
      p.speak(list[index], {
        voice, rate,
        onend: (info) => { if (my !== token || info?.interrupted) return; speakFrom(index + 1); },
        onerror: (err) => { if (my !== token) return; state = 'idle'; emit(); onError?.(tx`La voix s'est interrompue (${err}).`); },
      });
      // phrase suivante préparée pendant la lecture (moteurs à synthèse différée : pas de silence entre deux phrases)
      p.prefetch?.(list[index + 1], { rate });
    } catch (e) {
      state = 'idle';
      emit();
      onError?.(tx`La voix ne démarre pas : ${e.message}`);
    }
  }

  function cancel() { token++; try { provider().cancel?.(); } catch { /* moteur déjà arrêté */ } }

  return {
    get state() { return state; },
    get index() { return index; },
    /** Lit `sentences` depuis le début (ou `from`). Remplace toute lecture en cours. */
    play(sentences, from = 0) { cancel(); list = [...sentences]; speakFrom(from); },
    pause() { if (state !== 'speaking') return; cancel(); state = 'paused'; emit(); },
    resume() { if (state !== 'paused') return; speakFrom(index); },
    replay() { cancel(); speakFrom(0); },
    stop() { cancel(); state = 'idle'; index = 0; emit(); },
    /** Liste des voix du moteur courant (réglages). */
    async voices() { voiceCache = null; return (await provider().voices?.().catch(() => [])) || []; },
    available() { const p = provider(); return p.id === 'none' || p.available(); },
    get providerLabel() { return provider().label; },
  };
}
