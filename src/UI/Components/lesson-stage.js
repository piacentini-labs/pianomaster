// PianoMaster — Cours guidé : une leçon présentée étape par étape, comme avec un professeur (refonte R8 et R9)
// Étapes (Learning/Course/slides.js) : présentation, explications illustrées, démonstration, erreurs fréquentes,
// « à vous de jouer » (l'exercice interactif de la page), récapitulatif.
// Deux présentations : « cours » (texte et illustration côte à côte) et « illustration » (illustration en grand, texte
// en dessous). Le professeur peut lire chaque étape à voix haute (voice.js) : lecture, pause, reprise, réécoute,
// sous-titres de la phrase lue ; en lecture automatique, il enchaîne les étapes et joue les démonstrations, puis
// s'arrête à l'exercice. La position dans la leçon est mémorisée sur ce poste, par profil : on reprend où on s'était arrêté.

import { tx, txc } from '../../Core/I18n/i18n.js';
import { icon } from '../Icons/icons.js';
import { esc, toast } from './ui.js';
import { KeyboardView } from './keyboard.js';
import { createPlayback } from './playback.js';
import { createNarrator } from './voice.js';
import { sentences } from '../../Learning/Course/slides.js';
import { linkTerms, termsIn, termReminder, termById } from '../../Learning/Glossary/glossary.js';
import { showTermCard, renderIllustration, recordTermCheck } from './term-card.js';
import { pageOf } from '../../Learning/Course/registry.js';
import { noteName, keyboardNotation, LETTER_NOTATION, TEXT_NOTATION, textNotation } from '../../Piano/Notes/notes.js';

const KIND_ICON = { intro: 'info', explain: 'book', demo: 'volume', mistakes: 'alert', practice: 'target', recap: 'check' };
const POS_KEY = 'pm.cours.position';

/** Positions mémorisées (par profil) : { [profilId]: { lessons: { [leçon]: étape }, last: { lesson, course, slide, title, total } } }. */
export function readLessonPositions() {
  try { return JSON.parse(localStorage.getItem(POS_KEY) || '{}') || {}; } catch { return {}; }
}
function savePosition(profileId, entry) {
  try {
    const all = readLessonPositions();
    const mine = all[profileId] || { lessons: {} };
    mine.lessons = { ...(mine.lessons || {}), [entry.lesson]: entry.slide };
    mine.last = entry;
    all[profileId] = mine;
    localStorage.setItem(POS_KEY, JSON.stringify(all));
  } catch { /* stockage indisponible : la position n'est pas mémorisée */ }
}

/**
 * @param {HTMLElement} host
 * @param {object} ctx
 * @param {{ lesson: object, course: string, slides: object[], onPractice?: Function }} o
 */
export function createLessonStage(host, ctx, o) {
  const s = () => ctx.settings;
  const { lesson, slides } = o;
  const profileId = ctx.profile?.id ?? 0;
  const saved = readLessonPositions()[profileId]?.lessons?.[lesson.id];
  let index = Number.isInteger(saved) && saved >= 0 && saved < slides.length ? saved : 0;
  let kb = null;
  let autoTimer = 0;
  let recapResult = null;
  const playback = createPlayback(ctx);
  const auto = () => Boolean(s().learning.autoNarrate);
  const view = () => (s().learning.lessonView === 'immersive' ? 'immersive' : 'split');

  host.innerHTML = `<div class="ls" data-ls>
    <ol class="ls-steps" data-ls-steps aria-label="${tx`Étapes de la leçon`}"></ol>
    <div class="ls-body" data-ls-body>
      <div class="ls-text"><h3 class="ls-title" data-ls-title></h3><div class="ls-content explain" data-ls-content></div><div class="ls-extra" data-ls-extra></div></div>
      <figure class="ls-figure" data-ls-figure><div class="kv-host" data-ls-kb></div><figcaption data-ls-caption></figcaption><div class="row wrap ls-demo hidden" data-ls-demo></div></figure>
    </div>
    <div class="ls-term hidden" data-ls-term></div>
    <div class="ls-sub hidden" data-ls-sub aria-live="polite"></div>
    <div class="ls-controls">
      <button class="btn" data-ls="prev">${icon('chevronLeft', 15)}${tx`Précédent`}</button>
      <div class="ls-voice">
        <button class="btn" data-ls="voice" aria-pressed="false">${icon('volume', 15)}<span data-ls-voice-label>${tx`Écouter le professeur`}</span></button>
        <button class="icon-btn" data-ls="replay" title="${tx`Réécouter cette étape depuis le début`}" aria-label="${tx`Réécouter cette étape`}">${icon('restart', 16)}</button>
        <label class="ls-auto" title="${tx`Le professeur lit chaque étape, joue les démonstrations et passe à la suivante, jusqu'à l'exercice`}"><input type="checkbox" data-ls-auto ${auto() ? 'checked' : ''}> ${tx`Lecture continue`}</label>
      </div>
      <span class="spacer"></span>
      <div class="seg" data-ls-views aria-label="${tx`Présentation`}"><button data-view="split">${txc('une leçon', 'Cours')}</button><button data-view="immersive">${tx`Illustration`}</button></div>
      <button class="btn primary" data-ls="next">${tx`Suivant`}${icon('chevronRight', 15)}</button>
    </div>
  </div>`;
  const $ = (q) => host.querySelector(q);

  const narrator = createNarrator(() => ctx.settings, {
    onState: ({ state }) => {
      const b = $('[data-ls="voice"]');
      if (!b) return;
      b.setAttribute('aria-pressed', state === 'speaking' ? 'true' : 'false');
      b.classList.toggle('playing', state === 'speaking');
      $('[data-ls-voice-label]').textContent = state === 'speaking' ? tx('Pause') : state === 'paused' ? tx('Reprendre') : tx('Écouter le professeur');
      b.querySelector('svg')?.replaceWith(document.createRange().createContextualFragment(icon(state === 'speaking' ? 'pause' : 'volume', 15)));
      if (state !== 'speaking' && state !== 'paused') $('[data-ls-sub]').classList.add('hidden');
    },
    onSentence: (i) => {
      const sub = $('[data-ls-sub]');
      sub.classList.remove('hidden');
      sub.textContent = currentSentences[i] || '';
    },
    onEnd: () => afterNarration(),
    onError: (msg) => { toast(msg, { kind: 'warning', timeout: 7000 }); },
  });
  let currentSentences = [];

  function names(spec) {
    const lang = s().general.noteNames === 'both' ? TEXT_NOTATION : textNotation(s().general.noteNames);
    const out = { ...(spec.texts || {}) };
    for (const p of spec.names || []) out[p] ??= noteName(p, { lang, octave: false });
    for (const p of spec.octaveNames || []) out[p] ??= noteName(p, { lang, octave: true, octaveStyle: s().general.octaveStyle });
    for (const p of spec.bilingual || []) out[p] ??= `${noteName(p, { lang: 'fr', octave: false })}/${noteName(p, { lang: LETTER_NOTATION, octave: false })}`;
    return out;
  }

  function renderFigure(slide) {
    const fig = $('[data-ls-figure]');
    kb?.destroy();
    kb = null;
    const spec = slide.illustration;
    $('[data-ls-demo]').classList.toggle('hidden', slide.kind !== 'demo');
    if (!spec) { fig.classList.add('hidden'); return; }
    fig.classList.remove('hidden');
    if (spec.type === 'staff') {
      renderIllustration($('[data-ls-kb]'), ctx, spec);
      $('[data-ls-caption]').textContent = spec.caption || '';
      return;
    }
    kb = new KeyboardView($('[data-ls-kb]'), {
      low: spec.low, high: spec.high, labels: 'none', lang: keyboardNotation(s()), octaveStyle: s().general.octaveStyle,
      height: view() === 'immersive' ? 150 : 120,
      onPress: (p) => { ctx.sound.noteOn(p, 90, null, 'user'); kb.press(p); },
      onRelease: (p) => { ctx.sound.noteOff(p, 'user'); kb.release(p); },
    });
    kb.setMarks(spec.marks || {});
    kb.setTexts(names(spec));
    $('[data-ls-caption]').textContent = spec.caption || (slide.kind === 'demo' ? '' : tx('Cliquez sur les touches pour les entendre.'));
    if (slide.kind === 'demo') {
      $('[data-ls-demo]').innerHTML = `<button class="btn primary" data-demo-play="1">${icon('play', 15)}${tx`Écouter`}</button><button class="btn" data-demo-play="0.6">${icon('play', 15)}${tx`Plus lentement`}</button>`;
    }
  }

  function playDemo(speed = 1, button = null) {
    const d = lesson.demo?.[slides[index].demo];
    if (!d) return 0;
    const beat = 60 / ((d.bpm || 80) * speed);
    const r = playback.play(d.notes.filter(([p]) => p != null).map(([pitch, b, dur, v]) => ({ pitch, at: b * beat, dur: dur * beat * 0.95, velocity: v || 85 })), {
      button, onNote: (p, dur) => kb?.flash(p, 'demo', Math.max(150, dur * 950)),
    });
    if (!r.ok) { toast(r.error, { kind: 'warning', timeout: 6000 }); return 0; }
    return r.duration;
  }

  function renderSteps() {
    $('[data-ls-steps]').innerHTML = slides.map((sl, i) => `<li><button class="ls-step ${i === index ? 'cur' : i < index ? 'seen' : ''}" data-ls-go="${i}" ${i === index ? 'aria-current="step"' : ''} title="${esc(sl.title)}">${icon(KIND_ICON[sl.kind] || 'info', 14)}<span>${esc(sl.title.replace(/ \d+ \/ \d+$/, ''))}</span></button></li>`).join('');
  }

  function render({ speak = auto() } = {}) {
    clearTimeout(autoTimer);
    playback.stop();
    narrator.stop();
    const slide = slides[index];
    $('[data-ls]').dataset.kind = slide.kind;
    $('[data-ls-body]').className = `ls-body ls-${view()}`;
    host.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === view()));
    $('[data-ls-title]').textContent = slide.title;
    // contenu des leçons : HTML écrit dans le code source de PianoMaster (jamais une donnée externe)
    // termes du lexique : chaque terme technique ouvre sa définition sans quitter l'étape
    $('[data-ls-content]').innerHTML = linkTerms(slide.html);
    closeTerm();
    $('[data-ls-extra]').innerHTML = slide.kind === 'practice'
      ? `<button class="btn primary" data-ls="practice">${icon('target', 15)}${tx`Aller à l'exercice`}</button>`
      : slide.kind === 'recap' && recapResult
        ? `<p class="${recapResult.passed ? 'ok-text' : 'muted'}">${tx`<strong>${recapResult.passed ? tx('Leçon validée') : tx('Leçon pas encore validée')}</strong> — ${recapResult.score} % d'étapes réussies du premier coup.`}</p>
           <div class="row wrap">${recapResult.passed && recapResult.hasNext ? `<button class="btn primary" data-a="nextlesson">${tx`Leçon suivante`}${icon('chevronRight', 15)}</button>` : ''}<button class="btn ${recapResult.passed ? '' : 'primary'}" data-ls="practice">${icon('restart', 15)}${recapResult.passed ? tx('Refaire l\'exercice') : tx('Retenter l\'exercice')}</button></div>`
        : slide.kind === 'recap' ? `<p class="muted">${tx`Faites l'exercice « À vous de jouer » pour valider la leçon.`}</p>` : '';
    renderFigure(slide);
    renderSteps();
    $('[data-ls="prev"]').disabled = index === 0;
    $('[data-ls="next"]').disabled = index === slides.length - 1;
    currentSentences = [...sentences(slide.speech), ...reminders(slide)];
    savePosition(profileId, { lesson: lesson.id, course: o.course || 'lessons', slide: index, title: lesson.title, total: slides.length, at: Date.now() });
    if (speak && slide.speech) narrator.play(currentSentences);
  }

  // narration : un terme enseigné dans une autre leçon est rappelé en une phrase, une seule fois par leçon
  const reminded = new Set();
  function reminders(slide) {
    if (slide.kind !== 'explain' && slide.kind !== 'intro') return [];
    const out = [];
    for (const id of termsIn(`${slide.speech}`)) {
      if (out.length >= 2 || reminded.has(id) || termById(id).lesson === lesson.id) continue;
      reminded.add(id);
      out.push(tx`Petit rappel. ${termReminder(id)}`);
    }
    return out;
  }

  let termCard = null;
  function closeTerm() {
    termCard?.destroy();
    termCard = null;
    $('[data-ls-term]').classList.add('hidden');
    $('[data-ls-body]').classList.remove('hidden');
  }
  function openTerm(id) {
    if (narrator.state === 'speaking') narrator.pause();
    playback.stop();
    clearTimeout(autoTimer);
    termCard?.destroy();
    const panel = $('[data-ls-term]');
    $('[data-ls-body]').classList.add('hidden');
    panel.classList.remove('hidden');
    termCard = showTermCard(panel, ctx, id, {
      onClose: () => { closeTerm(); $('[data-ls-content] [data-term="' + id + '"]')?.focus(); },
      onLesson: (course, lessonId) => ctx.navigate(pageOf(course), { course: course === 'lessons' ? undefined : course, lesson: lessonId }),
      onRecord: recordTermCheck(ctx),
    });
    panel.querySelector('[data-tc="close"]')?.focus();
  }

  function afterNarration() {
    if (!auto()) return;
    const slide = slides[index];
    if (slide.kind === 'practice' || slide.kind === 'recap') return;
    const wait = slide.kind === 'demo' ? playDemo(1) * 1000 + 900 : 900;
    autoTimer = setTimeout(() => { if (index < slides.length - 1) { index++; render({ speak: true }); } }, wait);
  }

  function go(i, opts) {
    index = Math.max(0, Math.min(slides.length - 1, i));
    render(opts);
    if (slides[index].kind === 'practice' && !auto()) o.onPractice?.({ scroll: false });
  }

  host.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !host.contains(b)) return;
    if (b.dataset.lsGo != null) return go(Number(b.dataset.lsGo));
    if (b.dataset.view) {
      ctx.patchSettings({ 'learning.lessonView': b.dataset.view }).then(() => render({ speak: false })).catch(() => {});
      return;
    }
    if (b.dataset.term) return openTerm(b.dataset.term);
    if (b.dataset.demoPlay) { narrator.pause(); playDemo(Number(b.dataset.demoPlay), b); return; }
    switch (b.dataset.ls) {
      case 'prev': return go(index - 1);
      case 'next': return go(index + 1);
      case 'practice': narrator.stop(); return o.onPractice?.({ scroll: true });
      case 'replay': return narrator.play(currentSentences);
      case 'voice':
        if (narrator.state === 'speaking') return narrator.pause();
        if (narrator.state === 'paused') return narrator.resume();
        return narrator.play(currentSentences);
      default:
    }
  });
  host.addEventListener('change', (e) => {
    if (e.target.matches('[data-ls-auto]')) ctx.patchSettings({ 'learning.autoNarrate': e.target.checked }).then(() => { if (e.target.checked && narrator.state !== 'speaking') narrator.play(currentSentences); }).catch(() => {});
  });

  render({ speak: false });
  return {
    get index() { return index; },
    get narrator() { return narrator; },
    go,
    openTerm,
    /** Fin de l'exercice : bilan dans le récapitulatif, qui devient l'étape affichée. */
    showRecap(result) { recapResult = result; go(slides.length - 1, { speak: auto() }); },
    destroy() { clearTimeout(autoTimer); narrator.stop(); playback.stop(); kb?.destroy(); termCard?.destroy(); },
  };
}
