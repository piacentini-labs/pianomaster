// PianoMaster — Écoutes et réécoutes (2.0) : un seul composant pour tous les écrans (jeux, leçons, gammes…)
//
// Défauts constatés avant la 2.0 (reproduits dans l'application réelle) :
//   - leçons, « Écouter le modèle » d'un rythme : la lecture précédente n'était pas arrêtée et ses notes n'étaient pas
//     annulables : deux clics superposaient deux lectures, et le modèle continuait pendant l'essai de l'élève ;
//   - page Gammes : « Écouter la gamme » relancé pendant la lecture superposait deux gammes ;
//   - aucun écran n'indiquait qu'une lecture était en cours ; son coupé, volume nul ou sortie MIDI absente : le
//     bouton ne produisait rien, sans explication.
// Règles 2.0 :
//   - une nouvelle écoute ARRÊTE la précédente (notes, clics de métronome, minuteries) puis rejoue depuis le début :
//     des clics rapides donnent toujours une seule lecture, complète ;
//   - le bouton qui a lancé l'écoute est marqué « en cours » (classe `playing`, aria-pressed) jusqu'à la fin ;
//   - si l'écoute est impossible, un message explicite est renvoyé (et affiché par l'écran) ;
//   - stop() (fin d'activité, page quittée) nettoie tout.

import { tx } from '../../Core/I18n/i18n.js';

/** L'écoute peut-elle produire du son ? { ok, reason } (réglages et sortie audio). */
export function audioCheck(ctx) {
  const a = ctx.settings?.audio || {};
  if (a.muted) return { ok: false, reason: tx('Le son est coupé (bouton « son » ou touche M) : rétablissez-le pour entendre l\'écoute.') };
  if ((a.volume ?? 1) <= 0.001) return { ok: false, reason: tx('Le volume général est à zéro (Paramètres › Audio).') };
  if ((a.musicVolume ?? 1) <= 0.001) return { ok: false, reason: tx('Le volume de la musique est à zéro (Paramètres › Audio).') };
  if (a.output === 'midi') {
    let out = null;
    try { out = ctx.devices?.output?.() || null; } catch { out = null; }
    if (!out) return { ok: false, reason: tx('La sortie audio choisie est un instrument MIDI externe, mais aucun n\'est connecté : choisissez le synthétiseur intégré dans « Clavier et son ».') };
  }
  return { ok: true };
}

/** Durée totale d'une écoute (secondes) : dernière note ou dernier clic. */
export function playbackDuration(events = [], clicks = []) {
  return Math.max(0, ...events.map((e) => e.at + (e.dur || 0)), ...clicks.map((c) => c.at + 0.1));
}

/**
 * Lecteur d'écoutes d'un écran. `ctx` : contexte de l'application (synth, sound, settings, devices).
 * play(events, { clicks, onNote, button }) : events [{ pitch, at (s), dur (s), velocity }], clicks [{ accent, at }].
 * Retourne { ok, error, duration }.
 */
export function createPlayback(ctx, { onState = null } = {}) {
  let timers = [];
  let endTimer = 0;
  let token = 0;
  let button = null;
  let playing = false;
  const mark = (b, on) => {
    if (!b) return;
    b.classList.toggle('playing', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy');
  };
  const setState = (on) => { playing = on; onState?.({ playing: on }); };

  function stop() {
    token++;
    for (const t of timers) clearTimeout(t);
    timers = [];
    clearTimeout(endTimer);
    try { ctx.synth.stopClicks?.(); } catch { /* moteur audio pas encore créé */ }
    for (const v of [...(ctx.synth.voices || [])]) if (v.source === 'music') { try { ctx.synth.release?.(v, 0.03); } catch { /* voix terminée */ } }
    mark(button, false);
    button = null;
    if (playing) setState(false);
  }

  function play(events = [], { clicks = [], onNote = null, button: b = null } = {}) {
    stop();
    const check = audioCheck(ctx);
    if (!check.ok) return { ok: false, error: check.reason };
    try { ctx.synth.ensure(); } catch (e) { return { ok: false, error: tx`Le son ne démarre pas : ${e.message}` }; }
    const my = ++token;
    for (const c of clicks) ctx.synth.click(Boolean(c.accent), c.at);
    for (const ev of events) {
      timers.push(setTimeout(() => {
        if (my !== token) return;
        ctx.sound.noteOn(ev.pitch, ev.velocity || 85, ev.dur, 'music');
        onNote?.(ev.pitch, ev.dur);
      }, Math.max(0, ev.at * 1000)));
    }
    const duration = playbackDuration(events, clicks);
    button = b;
    mark(b, true);
    setState(true);
    endTimer = setTimeout(() => { if (my === token) { mark(button, false); button = null; setState(false); } }, duration * 1000 + 200);
    return { ok: true, duration };
  }

  return { play, stop, get playing() { return playing; }, get pending() { return timers.length; } };
}

/** Notes d'une écoute de question : mélodie (une note après l'autre, `gap` : pause après n notes) ou accord. */
export function listenEvents(pitches, { melodic = true, step = 0.6, dur = 0.55, chordDur = 1.5, gap = null, gapSeconds = 0.9 } = {}) {
  const list = (pitches || []).filter((p) => p != null);
  if (!melodic) return list.map((pitch) => ({ pitch, at: 0, dur: chordDur }));
  return list.map((pitch, i) => ({ pitch, at: i * step + (gap && i >= gap ? gapSeconds : 0), dur }));
}
