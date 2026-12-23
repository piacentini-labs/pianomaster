// PianoMaster — Fiche d'un terme du lexique (cours guidés, page Lexique)
// Définition courte, explication simple, exemple, illustration (clavier ou portée), écoute, question de vérification,
// lien vers la leçon qui enseigne la notion. Affichée à la demande, sans quitter l'étape en cours.

import { tx } from '../../Core/I18n/i18n.js';
import { icon } from '../Icons/icons.js';
import { esc, toast } from './ui.js';
import { KeyboardView } from './keyboard.js';
import { createPlayback } from './playback.js';
import { staffSvg } from './staff.js';
import { termById, termCheck } from '../../Learning/Glossary/glossary.js';
import { findLesson } from '../../Learning/Course/registry.js';
import { keyboardNotation } from '../../Piano/Notes/notes.js';

/** Illustration commune (clavier ou portée) dans `host` ; retourne le clavier créé (à détruire) ou null. */
export function renderIllustration(host, ctx, spec, { height = 110 } = {}) {
  host.innerHTML = '';
  if (!spec) return null;
  if (spec.type === 'staff') {
    host.innerHTML = `<div class="staff-figure">${staffSvg({ clef: spec.clef, notes: spec.notes, time: spec.time || null, keySig: spec.keySig || 0, lineNumbers: Boolean(spec.lineNumbers) })}</div>`;
    return null;
  }
  const s = ctx.settings;
  const kb = new KeyboardView(host, {
    low: spec.low, high: spec.high, labels: 'none', lang: keyboardNotation(s), octaveStyle: s.general.octaveStyle, height,
    onPress: (p) => { ctx.sound.noteOn(p, 90, null, 'user'); kb.press(p); },
    onRelease: (p) => { ctx.sound.noteOff(p, 'user'); kb.release(p); },
  });
  kb.setMarks(spec.marks || {});
  kb.setTexts(spec.texts || {});
  return kb;
}

/**
 * Affiche la fiche du terme `id` dans `host`. `onClose` : retour à l'étape (bouton « Revenir à la leçon »).
 * `onLesson(course, lessonId)` : ouvrir la leçon complète. Retourne { destroy }.
 */
export function showTermCard(host, ctx, id, { onClose = null, onLesson = null, onRecord = null } = {}) {
  const t = termById(id);
  if (!t) return { destroy() {} };
  const playback = createPlayback(ctx);
  const lesson = t.lesson ? findLesson(t.lesson) : null;
  // chaque fiche se termine par une vérification (question écrite à la main, ou choix de la bonne définition)
  const check = termCheck(id, Date.now() % 1000 + 1);
  host.innerHTML = `<div class="term-card" role="dialog" aria-label="${tx`Définition : ${esc(t.term)}`}">
    <div class="row" style="align-items:flex-start;gap:10px"><h3 style="margin:0;flex:1">${icon('book', 18)} ${esc(t.term)}</h3>
      ${onClose ? `<button class="btn sm" data-tc="close">${icon('chevronLeft', 14)}${tx`Revenir à la leçon`}</button>` : ''}</div>
    <p class="tc-short"><strong>${esc(t.short)}</strong></p>
    <p>${esc(t.long)}</p>
    <p class="tc-example"><span class="faint">${tx`Exemple :`}</span> ${esc(t.example)}</p>
    ${t.illustration ? `<figure class="tc-figure"><div data-tc-ill></div>${t.illustration.caption ? `<figcaption>${esc(t.illustration.caption)}</figcaption>` : ''}</figure>` : ''}
    <div class="row wrap" style="gap:8px">
      ${t.demo ? `<button class="btn" data-tc="listen">${icon('volume', 15)}${tx`Écouter : ${esc(t.demo.label)}`}</button>` : ''}
      ${lesson && onLesson ? `<button class="btn ghost" data-tc="lesson">${icon('book', 15)}${tx`Leçon complète : ${esc(lesson.lesson.title)}`}</button>` : ''}
    </div>
    ${check ? `<div class="tc-check"><div>${tx`<strong>Vérifiez :</strong> ${esc(check.q)}`}</div><div class="col" style="gap:6px;margin-top:6px;align-items:flex-start">${check.choices.map((c) => `<button class="btn sm" data-tc-answer="${esc(c)}">${esc(c)}</button>`).join('')}</div><div class="step-feedback" data-tc-fb aria-live="polite"></div></div>` : ''}
  </div>`;
  let kb = null;
  const ill = host.querySelector('[data-tc-ill]');
  if (ill) kb = renderIllustration(ill, ctx, t.illustration);
  const onClick = (e) => {
    const b = e.target.closest('button');
    if (!b || !host.contains(b)) return;
    if (b.dataset.tc === 'close') return onClose?.();
    if (b.dataset.tc === 'lesson' && lesson) return onLesson?.(lesson.course, lesson.lesson.id);
    if (b.dataset.tc === 'listen') {
      const beat = 60 / (t.demo.bpm || 60);
      const r = playback.play(t.demo.notes.map(([pitch, at, dur, v]) => ({ pitch, at: at * beat, dur: dur * beat, velocity: v || 85 })), { button: b, onNote: (p, d) => kb?.flash(p, 'demo', Math.max(150, d * 950)) });
      if (!r.ok) toast(r.error, { kind: 'warning', timeout: 6000 });
      return;
    }
    if (b.dataset.tcAnswer != null) {
      const ok = b.dataset.tcAnswer === check.answer;
      const fb = host.querySelector('[data-tc-fb]');
      fb.textContent = ok ? tx('Exact !') : tx`Pas tout à fait : la bonne réponse est « ${check.answer} ». Relisez la définition ci-dessus.`;
      fb.className = `step-feedback ${ok ? 'ok' : 'bad'}`;
      host.querySelectorAll('[data-tc-answer]').forEach((x) => { x.disabled = true; });
      // la compréhension d'un terme n'est jamais supposée : chaque vérification est enregistrée (révisions)
      onRecord?.({ term: id, correct: ok });
    }
  };
  host.addEventListener('click', onClick);
  return { destroy() { host.removeEventListener('click', onClick); playback.stop(); kb?.destroy(); } };
}

/** Enregistrement d'une vérification de terme (résultat d'activité « lexique:<terme> »). */
export const recordTermCheck = (ctx) => ({ term, correct }) => ctx.api('activity:add', {
  skill: `lexique:${term}`, activity: 'lexique', outcome: correct ? 'immediate' : 'failed', correct, detail: { term, source: 'lexique' },
}).catch(() => {});
