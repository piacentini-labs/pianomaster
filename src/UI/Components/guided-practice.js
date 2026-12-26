// PianoMaster — Pratique guidée « pas à pas » (gammes, accords, missions du mode enfant)
// La prochaine touche clignote en jaune ; une bonne note s'allume en vert et fait avancer ; une fausse note s'allume en
// rouge, avec l'explication de l'écart. Après deux erreurs sur la même étape, la bonne touche est montrée.
// Entrées : clic ou toucher sur le petit clavier, clavier MIDI et clavier d'ordinateur (transmis par l'écran : press).
// Les touches simplement « montrées » (jaune) ne sont jamais confondues avec les notes jouées (vert / rouge).

import { tx } from '../../Core/I18n/i18n.js';
import { icon } from '../Icons/icons.js';
import { esc } from './ui.js';
import { KeyboardView } from './keyboard.js';
import { createPlayback } from './playback.js';
import { createSequenceTrainer, starsFor } from '../../Learning/Exercises/sequence-trainer.js';
import { explainNote, LANDMARKS } from '../../Learning/Course/course.js';
import { noteName, keyboardNotation, textNotation, spelledName } from '../../Piano/Notes/notes.js';
import { chordSpelling } from '../../Piano/Chords/explorer.js';

export const TEMPO_MIN = 40;
export const TEMPO_MAX = 160;

/**
 * @param {HTMLElement} host
 * @param {object} ctx contexte de l'application
 * @param {{ steps: Array, low: number, high: number, texts?: object, title?: string, instruction?: Function,
 *   anyOctave?: boolean, bpm?: number, child?: boolean, onDone?: Function, onTempo?: Function, doneActions?: string }} o
 */
export function createGuidedPractice(host, ctx, o) {
  const s = () => ctx.settings;
  const nn = (p, octave = false) => noteName(p, { lang: textNotation(s().general.noteNames), octave, octaveStyle: s().general.octaveStyle });
  const trainer = createSequenceTrainer(o.steps, { anyOctave: Boolean(o.anyOctave), hintAfter: o.hintAfter ?? 2 });
  const playback = createPlayback(ctx);
  let bpm = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, o.bpm || 72));
  const flashes = new Set();
  let lastWrong = null;
  let hits = 0;
  // écoute puis rejoue (mémoire) : la cible reste cachée tant que l'élève n'a pas demandé d'aide ou fait deux erreurs
  let revealed = -1;
  const later = (fn, ms) => { const t = setTimeout(() => { flashes.delete(t); fn(); }, ms); flashes.add(t); };

  const stepLabel = (st) => st.label || st.pitches.map((p) => nn(p)).join(' + ');
  const instruction = (st) => (o.instruction ? o.instruction(st, trainer.index) : st.pitches.length > 1
    ? tx`Jouez ensemble : ${stepLabel(st)}`
    : tx`Jouez la touche jaune : ${stepLabel(st)}`);

  host.innerHTML = `<div class="guided ${o.child ? 'guided-child' : ''}">
      <div class="guided-head"><div class="guided-instr" data-instr aria-live="polite"></div>
        <div class="guided-pips" data-pips aria-hidden="true"></div></div>
      <div class="kv-host" data-gkb></div>
      <div class="step-feedback" data-fb aria-live="polite"></div>
      <div class="row wrap guided-actions">
        <button class="btn" data-g="listen">${icon('volume', 15)}${tx`Écouter le modèle`}</button>
        <label class="guided-tempo ${o.child ? 'hidden' : ''}" title="${tx`Vitesse de l'écoute du modèle`}">${icon('metronome', 15)}<span>${tx`Vitesse`}</span>
          <input type="range" min="${TEMPO_MIN}" max="${TEMPO_MAX}" step="4" value="${bpm}" data-g-tempo aria-label="${tx`Vitesse de l'écoute, en notes par minute`}">
          <output data-g-bpm>${bpm}</output></label>
        <span class="spacer"></span>
        <button class="btn ghost" data-g="hint">${icon('eye', 15)}${o.child ? tx('Aide') : tx('Montrer la touche')}</button>
        <button class="btn ghost" data-g="restart">${icon('refresh', 15)}${tx`Recommencer`}</button>
      </div>
      <div class="guided-done hidden" data-done></div>
    </div>`;
  const $ = (q) => host.querySelector(q);

  const kb = new KeyboardView($('[data-gkb]'), {
    low: o.low, high: o.high, labels: o.labels || 'c', lang: keyboardNotation(s()), octaveStyle: s().general.octaveStyle,
    height: o.child ? 150 : 130,
    onPress: (p) => { ctx.sound.noteOn(p, 90, null, 'user'); press(p); },
    onRelease: (p) => { ctx.sound.noteOff(p, 'user'); release(p); },
  });
  if (o.texts) kb.setTexts(o.texts);

  function feedback(text, kind = '') {
    const f = $('[data-fb]');
    f.textContent = text;
    f.className = `step-feedback ${kind}`;
  }

  function renderMarks() {
    const marks = {};
    if (o.marks) Object.assign(marks, o.marks);
    if (!trainer.done && (!o.hideTargets || revealed === trainer.index)) for (const p of trainer.pending()) marks[p] = 'mark-target';
    kb.setMarks(marks);
  }

  function renderPips() {
    // mémoire (cibles cachées) : les notes à venir ne sont pas écrites, seule leur place est montrée
    const shown = (i) => !o.hideTargets || i < trainer.index;
    $('[data-pips]').innerHTML = trainer.steps.map((st, i) => `<i class="${i < trainer.index ? 'ok' : i === trainer.index ? 'cur' : ''}" ${shown(i) ? `title="${esc(stepLabel(st))}"` : ''}>${shown(i) ? esc(st.pitches.length > 1 ? '♪♪' : nn(st.pitches[0])) : '?'}</i>`).join('');
  }

  function render() {
    renderPips();
    renderMarks();
    const st = trainer.current();
    $('[data-instr]').textContent = st ? instruction(st) : tx('Terminé !');
  }

  function finish() {
    const sum = trainer.summary();
    const stars = starsFor(sum);
    const msg = o.messages?.done ? o.messages.done(stars, sum) : sum.errors === 0 && sum.hints === 0
      ? (o.child ? tx('Super ! Tout juste du premier coup !') : tx('Parfait : tout est juste du premier coup.'))
      : sum.hints > 0
        ? tx`Terminé avec ${sum.hints} indice${sum.hints > 1 ? 's' : ''}. Recommencez sans indice pour valider.`
        : tx`Terminé avec ${sum.errors} fausse${sum.errors > 1 ? 's' : ''} note${sum.errors > 1 ? 's' : ''}. Encore un essai pour le faire sans faute ?`;
    const d = $('[data-done]');
    d.classList.remove('hidden');
    d.innerHTML = `<div class="guided-stars" aria-label="${tx`${stars} étoile${stars > 1 ? 's' : ''} sur 3`}">${[1, 2, 3].map((i) => `<span class="${i <= stars ? 'on' : ''}">★</span>`).join('')}</div>
      <div><strong>${esc(msg)}</strong><div class="muted">${tx`${sum.total} étape${sum.total > 1 ? 's' : ''} · précision ${sum.accuracy} %`}</div></div>
      <span class="spacer"></span><button class="btn primary" data-g="restart">${icon('refresh', 15)}${tx`Rejouer`}</button>${o.doneActions || ''}`;
    feedback('', '');
    o.onDone?.(sum, stars);
  }

  function press(p) {
    const r = trainer.press(p);
    if (r.result === 'ignored') { kb.press(p); return r; }
    if (r.result === 'wrong') {
      kb.press(p, 'wrong');
      lastWrong = p;
      const exp = r.expected;
      const spelled = chordSpelling(trainer.current().pitches); // Do mineur : Mi♭, pas Ré♯
      const chordName = (x) => { const n = spelled?.get(((x % 12) + 12) % 12); return n ? spelledName(n, textNotation(s().general.noteNames)) : nn(x); };
      const text = r.reason === 'bass'
        ? tx`Les bonnes notes, mais la plus grave doit être ${chordName(trainer.current().bass)} : c'est elle qui donne le renversement.`
        : exp.length === 1 ? explainNote(exp[0], p, { exact: !o.anyOctave }) : tx`${nn(p)} ne fait pas partie de l'accord (${exp.map((x) => chordName(x)).join(' – ')}).`;
      feedback(o.messages?.wrong ? o.messages.wrong(r.stepErrors, text) : r.needHint ? tx`${text} Regardez la touche qui clignote.` : text, 'bad');
      if (r.needHint) { revealed = trainer.index; renderMarks(); for (const x of trainer.pending()) later(() => kb.flash(x, 'demo', 500), 200); }
      // mode enfant : après trois erreurs sur la même note, on la fait entendre (aide, jamais une sanction)
      if (o.child && r.stepErrors >= 3) for (const x of trainer.pending()) later(() => { ctx.sound.noteOn(x, 80, 0.6, 'music'); kb.flash(x, 'demo', 600); }, 450);
      return r;
    }
    kb.press(p, 'hit');
    if (r.result === 'partial') { feedback(tx`Bien : gardez ${nn(p)} enfoncée et ajoutez les autres notes.`, 'ok'); renderMarks(); return r; }
    hits++;
    feedback(r.result === 'done' ? '' : (o.messages?.hit ? o.messages.hit(hits) : o.child ? tx('Bravo !') : tx('Juste.')), 'ok');
    render();
    if (r.result === 'done') finish();
    return r;
  }

  function release(p) {
    trainer.release(p);
    // une fausse note reste rouge un instant après le relâchement, pour que l'élève voie où il a joué
    if (p === lastWrong) { lastWrong = null; kb.flash(p, 'wrong', 450); return; }
    kb.release(p);
  }

  function listen(button) {
    const beat = 60 / bpm;
    const events = trainer.steps.flatMap((st, i) => st.pitches.map((pitch) => ({ pitch, at: i * beat * (st.pitches.length > 1 ? 2 : 1), dur: beat * (st.pitches.length > 1 ? 1.8 : 0.9) })));
    const r = playback.play(events, { button, onNote: (p, d) => kb.flash(p, 'demo', Math.max(150, d * 950)) });
    if (!r.ok) feedback(r.error, 'bad');
  }

  function restart() {
    playback.stop();
    trainer.reset();
    revealed = -1;
    hits = 0;
    kb.releaseAll();
    $('[data-done]').classList.add('hidden');
    feedback('', '');
    render();
  }

  host.addEventListener('click', (e) => {
    const b = e.target.closest('[data-g]');
    if (!b) return;
    if (b.dataset.g === 'listen') listen(b);
    else if (b.dataset.g === 'restart') restart();
    else if (b.dataset.g === 'hint') {
      const ps = trainer.hint();
      revealed = trainer.index;
      renderMarks();
      ps.forEach((x, i) => later(() => kb.flash(x, 'demo', 700), i * 120));
      if (ps.length) feedback(tx`Indice : ${ps.map((x) => nn(x)).join(' + ')} (en bleu sur le clavier).${ps.length === 1 ? ` ${LANDMARKS[((ps[0] % 12) + 12) % 12]}` : ''}`, '');
    }
  });
  host.addEventListener('input', (e) => {
    if (!e.target.matches('[data-g-tempo]')) return;
    bpm = Number(e.target.value);
    $('[data-g-bpm]').textContent = String(bpm);
    o.onTempo?.(bpm);
  });

  render();
  return {
    press, release, restart, trainer, keyboard: kb,
    get bpm() { return bpm; },
    destroy() { for (const t of flashes) clearTimeout(t); flashes.clear(); playback.stop(); kb.destroy(); },
  };
}
