// PianoMaster — Moteur des leçons : tous les parcours (registry.js), interactifs et validés automatiquement, avec
// correction pédagogique (correction.js).
// Entrées acceptées : clavier MIDI, clavier d'ordinateur, souris / toucher sur le petit clavier.

import { tx } from '../../../Core/I18n/i18n.js';
import { shownCatalogEntry } from '../../../Core/Services/shown-piece.js';
import { icon } from '../../Icons/icons.js';
import { esc, toast } from '../../Components/ui.js';
import { KeyboardView } from '../../Components/keyboard.js';
import { lessonSteps, lessonScore, checkNote, checkSeq, checkChord, checkRhythm, checkFree, rhythmOnsets, rhythmStaff, practiceId, clickPlan } from '../../../Learning/Course/course.js';
import { computerKeyToPitch } from '../../../MIDI/Devices/devices.js';
import { noteName, keyboardNotation } from '../../../Piano/Notes/notes.js';
import { courseOf, pageOf, findLesson, prerequisitesOf, remediationLessons } from '../../../Learning/Course/registry.js';
import { mistakesOf } from '../../../Learning/Course/mistakes.js';
import { repertoireFor } from '../../../Learning/Course/repertoire.js';
import { fullCatalog } from '../../../MIDI/Library/catalog.js';
import { stepCapacity } from '../../../Learning/Progression/competencies.js';

/** Catalogue (métadonnées seulement), calculé une fois : sert aux propositions de répertoire des leçons. */
let catalogCache = null;
const catalogList = () => (catalogCache ||= (() => { try { return fullCatalog().map(({ build, ...p }) => shownCatalogEntry(p)); } catch { return []; } })());
import { staffSvg } from '../../Components/staff.js';
import { createPlayback } from '../../Components/playback.js';
import { createLessonStage } from '../../Components/lesson-stage.js';
import { lessonSlides } from '../../../Learning/Course/slides.js';
import { termsIn, termById, GLOSSARY } from '../../../Learning/Glossary/glossary.js';
import { variantStep, hintFor, isKnowledgeStep, outcomeOf, summarizeOutcomes, OUTCOMES } from '../../../Learning/Course/correction.js';

const VALUE_GLYPH = { 4: '𝅝', 3: '𝅗𝅥.', 2: '𝅗𝅥', 1.5: '♩.', 1: '♩', 0.75: '♪.', 0.5: '♪', 0.25: '𝅘𝅥𝅯', [1 / 3]: '♪³' };
/** Portée de l'étape : celle de la leçon, sinon, pour un rythme à taper, sa notation (lecture rythmique). */
const stepStaff = (st) => st.staff || (st.type === 'rhythm' && !st.hideStaff && !st.byEar ? rhythmStaff(st.pattern, rhythmLayout(st)) : null);
/**
 * Barres de mesure et chiffrage d'un rythme : `barBeats` explicite, ou d'après la mesure (`timeSignature`) de l'étape.
 * `anacrusis` : les silences qui précèdent la levée ne sont pas écrits (mesure incomplète au début).
 */
const rhythmLayout = (st) => ({
  ...(st.timeSignature ? { barBeats: (st.timeSignature[0] * 4) / st.timeSignature[1], time: st.timeSignature } : { barBeats: st.barBeats || 0 }),
  hideLeadingRests: Boolean(st.anacrusis),
});

export default {
  title: tx('Cours'),
  handlesMidi: true,
  async mount(view, ctx, params) {
    const s = () => ctx.settings;
    // même moteur pour tous les parcours (cours, solfège, accords, doigtés, oreille, rythme, symboles, gammes, bases, improvisation)
    const LIST = courseOf(params.course).list;
    const home = pageOf(params.course);
    if (params.course) document.getElementById('page-title').textContent = courseOf(params.course).title;
    let progress = await ctx.api('lessons:progress').catch(() => ({}));
    let current = LIST.find((l) => l.id === params.lesson) || LIST.find((l) => !progress[l.id]?.completed) || LIST[0];
    let seed = Math.floor(Math.random() * 100000);
    let steps = [];
    let results = [];
    let index = 0;
    let stepState = {};
    let kb = null;
    let stage = null;
    const held = new Set();
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
    const clearTimers = () => { for (const t of timers) clearTimeout(t); timers.clear(); };

    view.innerHTML = `<div class="page"><div class="lesson-layout"><nav class="lesson-list" data-list></nav><div class="col lesson-body" style="gap:18px" data-body></div></div></div>`;
    const $ = (q) => view.querySelector(q);

    const renderList = () => {
      $('[data-list]').innerHTML = `<div class="muted" style="padding:4px 10px 8px;font-size:.88em">${tx`${LIST.filter((l) => progress[l.id]?.completed).length} / ${LIST.length} leçons validées`}</div>${LIST.map((l, i) => {
        const p = progress[l.id];
        return `<div class="lesson ${p?.completed ? 'done' : ''} ${l.id === current.id ? 'next' : ''}" data-lesson="${l.id}"><span class="num">${p?.completed ? '✓' : i + 1}</span><div class="grow"><div style="font-weight:600;font-size:.94em">${esc(l.title)}</div><div class="faint" style="font-size:.8em">${tx`Niveau ${l.level} · ${l.minutes} min${p ? ` ${tx`· meilleur ${Math.round(p.best_accuracy)} %`}` : ''}`}</div></div></div>`;
      }).join('')}`;
    };

    const nn = (p, octave = true) => noteName(p, { lang: s().general.noteNames, octaveStyle: s().general.octaveStyle, octave });

    /** Morceaux du catalogue qui travaillent la compétence de la leçon (raison affichée ; ajout à la demande). */
    const repertoireSection = (lesson) => {
      const list = repertoireFor(lesson, catalogList());
      if (!list.length) return '';
      const inLib = (p) => (ctx.pieces || []).find((x) => x.source === (p.demo ? `demo:${p.id}` : `catalogue:${p.id}`));
      return `<section class="card" data-repertoire><h2>${icon('library', 20)}${tx`Mettre en pratique dans le répertoire`}</h2>
        <p class="muted" style="margin-top:0">${tx`Des morceaux du catalogue qui font travailler la même compétence, à un niveau proche. Ils sont facultatifs : la leçon ne dépend d'aucun d'eux.`}</p>
        <div class="col" style="gap:8px">${list.map(({ piece, reason }) => `<div class="track-row" style="align-items:center"><span class="name" style="white-space:normal"><strong>${esc(piece.title)}</strong> — ${esc(piece.composer.replace(/\s*[—(].*$/, ''))} <span class="chip" style="font-size:.75em">${tx`Niveau ${piece.level}`}</span><br><span class="faint" style="font-size:.86em">${esc(reason)}</span></span>
          <button class="btn sm" data-reppiece="${esc(piece.id)}">${icon(inLib(piece) ? 'play' : 'plus', 14)}${inLib(piece) ? tx('Ouvrir') : tx('Ajouter et ouvrir')}</button></div>`).join('')}</div></section>`;
    };

    /** Prérequis conseillés (jamais bloquants) : validés ✓ ou à faire, chacun ouvre sa leçon. */
    const prereqLine = (id) => {
      const list = prerequisitesOf(id).map((x) => findLesson(x)?.lesson).filter(Boolean);
      if (!list.length) return '';
      return `<div class="row wrap prereq" style="gap:6px;margin:0 0 12px;align-items:center" data-prereqs><span class="muted" style="font-size:.9em">${tx`Avant cette leçon, conseillé :`}</span>${list.map((l) => {
        const ok = Boolean(progress[l.id]?.completed);
        return `<button class="btn sm ${ok ? 'ghost' : ''}" data-prereq="${l.id}" title="${ok ? tx('Déjà validée') : tx('Pas encore validée : vous pouvez tout de même continuer')}">${ok ? '✓ ' : ''}${esc(l.title)}</button>`;
      }).join('')}</div>`;
    };

    // ——— Démonstrations sonores (2.0 : composant commun Components/playback.js) ———
    // une nouvelle écoute arrête la précédente (notes, clics, minuteries) ; le bouton indique la lecture en cours ;
    // une écoute impossible (son coupé, sortie absente) est expliquée au lieu de rester silencieuse
    // une écoute de l'exercice (modèle, rythme, dictée) interrompt la voix du professeur : jamais deux sons superposés
    const playback = createPlayback(ctx, { onState: ({ playing }) => { if (playing) stage?.narrator?.pause(); } });
    let autoListen = 0;
    function stopPlayback() {
      clearTimeout(autoListen);
      playback.stop();
    }
    function playNotes(notes, bpm = 80, { show = true, button = null } = {}) {
      clearTimeout(autoListen);
      const beat = 60 / bpm;
      const r = playback.play(notes.filter(([p]) => p != null).map(([pitch, b, d, v]) => ({ pitch, at: b * beat, dur: d * beat * 0.95, velocity: v || 85 })), {
        button, onNote: show ? (p, dur) => kb?.flash(p, 'demo', Math.max(150, dur * 950)) : null,
      });
      if (!r.ok) feedback(r.error, 'bad');
      return r;
    }

    // ——— Leçon ———
    function renderLesson() {
      clearTimers();
      held.clear();
      steps = lessonSteps(current, seed);
      results = steps.map(() => null);
      index = 0;
      stepState = {};
      const p = progress[current.id];
      $('[data-body]').innerHTML = `
        <section class="card">
          <div class="row wrap" style="margin-bottom:8px"><span class="chip">${tx`Leçon ${LIST.indexOf(current) + 1} / ${LIST.length}`}</span><span class="chip">${tx`Niveau ${current.level}`}</span><span class="chip">${tx`≈ ${current.minutes} min`}</span>${p?.completed ? `<span class="chip on">${tx`✓ Validée`}</span>` : ''}<span class="spacer"></span>
            <button class="btn sm ghost" data-a="prevlesson" ${LIST.indexOf(current) === 0 ? 'disabled' : ''}>${icon('chevronLeft', 14)}${tx`Précédente`}</button><button class="btn sm ghost" data-a="nextlesson" ${LIST.indexOf(current) === LIST.length - 1 ? 'disabled' : ''}>${tx`Suivante`}${icon('chevronRight', 14)}</button></div>
          <h2 style="margin:0 0 6px">${esc(current.title)}</h2>
          ${prereqLine(current.id)}
          <div data-stage-host></div>
          ${mistakesOf(current).length ? `<details class="mistakes" data-mistakes style="margin-top:10px"><summary style="cursor:pointer;font-weight:600">${icon('alert', 15)} ${tx`Erreurs fréquentes`}</summary><ul style="margin:6px 0 0">${mistakesOf(current).map((m) => `<li>${esc(m)}</li>`).join('')}</ul></details>` : ''}
        </section>
        <section class="card" data-exercise>
          <div class="card-head"><h2>${icon('target', 20)}${tx`À vous de jouer`}</h2><span class="spacer"></span><div class="steps-dots" data-dots></div></div>
          ${params.course
            ? '<div class="step-box" data-step style="margin-bottom:14px"></div><div class="kv-host" data-kb></div>'
            : '<div class="kv-host" data-kb></div><div class="step-box" data-step style="margin-top:14px"></div>'}
        </section>
        ${current.practice.length ? `<section class="card"><h2>${icon('dumbbell', 20)}${tx`Mettre en pratique dans le lecteur`}</h2><p class="muted" style="margin-top:0">${tx`Exercices complets avec notes descendantes, mode Attente ou Jeu, et bilan. Chacun est validé lorsque l'objectif de précision est atteint sur tout l'exercice.`}</p>
          <div class="col" style="gap:8px">${current.practice.map((x, i) => {
            const pp = progress[practiceId(current, i)];
            return `<div class="track-row"><span class="dot" style="background:${pp?.completed ? 'var(--success)' : 'var(--text-faint)'}"></span><span class="name">${esc(x.title)}${x.route ? '' : ` <span class="faint">${tx`· objectif ${x.goal} %${pp ? ` ${tx`· meilleur ${Math.round(pp.best_accuracy)} %`}` : ''}`}</span>`}</span><button class="btn sm primary" data-practice="${i}">${icon(x.route ? 'chevronRight' : 'play', 14)}${x.library ? tx('Choisir un morceau') : x.route ? tx('Ouvrir') : tx('Commencer')}</button></div>`;
          }).join('')}</div></section>` : ''}
        ${repertoireSection(current)}`;
      const [lo, hi] = current.range || [48, 84];
      kb = new KeyboardView($('[data-kb]'), {
        low: lo, high: hi, labels: 'c', lang: keyboardNotation(s()), octaveStyle: s().general.octaveStyle, height: 130,
        onPress: (pitch) => input(pitch, 90, 'souris'),
        onRelease: (pitch) => release(pitch),
      });
      if (current.fingers) kb.setTexts(current.fingers);
      // 2.2 (refonte R8) : cours guidé en étapes, avec la voix du professeur ; l'exercice reste l'étape « À vous de jouer »
      stage?.destroy();
      stage = createLessonStage($('[data-stage-host]'), ctx, {
        lesson: current, course: params.course || 'lessons', slides: lessonSlides(current, { mistakes: mistakesOf(current) }),
        onPractice: ({ scroll }) => {
          const card = $('[data-exercise]');
          card.classList.add('focus-ring');
          later(() => card.classList.remove('focus-ring'), 1600);
          if (scroll) card.scrollIntoView({ behavior: document.documentElement.classList.contains('reduce-motion') ? 'auto' : 'smooth', block: 'start' });
        },
      });
      renderList();
      renderStep();
    }

    function renderDots() {
      $('[data-dots]').innerHTML = steps.map((st, i) => `<i class="${i === index ? 'cur' : results[i] ? (results[i].firstTry || results[i].skipped ? 'ok' : 'bad') : ''}" title="${tx`Étape ${i + 1}`}"></i>`).join('');
    }

    function feedback(text, kind = '') {
      const f = $('[data-feedback]');
      if (!f) return;
      f.textContent = text;
      f.className = `step-feedback ${kind}`;
      // 2.2 : après une erreur, aide pour comprendre (et non seulement recommencer) : les notions de l'étape s'ouvrent
      // dans le lexique, ou l'explication de la leçon est revue, sans perdre l'exercice en cours
      f.nextElementSibling?.matches?.('[data-help]') && f.nextElementSibling.remove();
      if (kind !== 'bad' || !stage) return;
      const st = steps[index] || {};
      // notions de l'étape, en priorité celles que cette leçon enseigne ; sinon, la notion principale de la leçon
      const taught = GLOSSARY.filter((t) => t.lesson === current.id).map((t) => t.id);
      const found = termsIn(`${st.prompt || ''} ${st.explain || ''}`.replace(/♯/g, tx(' dièse')).replace(/♭/g, tx(' bémol')));
      const ids = [...new Set([...found.filter((id) => taught.includes(id)), ...found, ...(found.length ? [] : taught)])].slice(0, 2);
      // erreur fréquente de la leçon (rédigée pour chaque leçon) dont les mots rejoignent la consigne, sinon la première
      const words = new Set(`${st.prompt || ''}`.toLowerCase().match(/[\p{L}♯♭]{4,}/gu) || []);
      const ms = mistakesOf(current);
      const mistake = ms.map((m) => [m, (m.toLowerCase().match(/[\p{L}♯♭]{4,}/gu) || []).filter((w) => words.has(w)).length]).sort((a, b) => b[1] - a[1])[0];
      // conseil concret selon le type d'exercice : comment corriger et quoi essayer ensuite
      const TIP = {
        note: tx('Repérez d\'abord le groupe de touches noires le plus proche, puis la touche blanche ou noire autour de lui. Ne comptez pas depuis le bord.'),
        seq: tx('Rejouez la suite très lentement, une note à la fois, en regardant la touche suivante avant de jouer.'),
        chord: tx('Posez d\'abord les doigts sur les touches sans appuyer, vérifiez-les, puis enfoncez-les toutes ensemble.'),
        rhythm: tx('Comptez les temps à voix basse avec le décompte et tapez au tout début de chaque note ; une note longue ne se tape qu\'une fois.'),
        choice: tx('Relisez la question, puis l\'explication ci-dessus : elle donne la règle à appliquer.'),
        free: tx('Restez dans le cadre proposé (les touches indiquées) et jouez lentement.'),
      };
      // conseil précisé par le contenu de l'étape : partition, altération, main gauche, écoute
      const tip = st.listen ? tx('Réécoutez autant de fois que nécessaire et chantez tout bas avant de jouer.')
        : st.staff && st.type !== 'choice' ? tx('Regardez d\'abord la clé (sol ou fa), puis comptez lignes et interlignes à partir du repère le plus proche (Sol en clé de sol, Fa en clé de fa, Do central sur sa petite ligne).')
        : /[♯♭]/.test(st.prompt || '') ? tx('Trouvez d\'abord la note sans altération ; un dièse (♯), c\'est la touche juste à droite, un bémol (♭), la touche juste à gauche.')
        : (st.prompt || '').toLowerCase().includes(tx('main gauche')) ? tx`${TIP[st.type] || ''} Main gauche : le petit doigt (5) est à gauche, le pouce (1) à droite.`.trim()
        : TIP[st.type];
      f.insertAdjacentHTML('afterend', `<div class="row wrap step-help" data-help style="gap:6px;align-items:center">${tip ? `<span class="muted" style="flex-basis:100%">${icon('info', 13)} ${tx`Conseil : ${esc(tip)}`}</span>` : ''}${mistake && mistake[1] > 0 ? `<span class="muted" style="flex-basis:100%">${icon('alert', 13)} ${tx`Erreur fréquente dans cette leçon : ${esc(mistake[0])}`}</span>` : ''}<span class="faint">${tx`Pour comprendre :`}</span>${ids.map((id) => `<button class="btn sm ghost" data-help-term="${id}">${icon('book', 13)}${esc(termById(id).term)}</button>`).join('')}<button class="btn sm ghost" data-help-explain>${icon('restart', 13)}${tx`Revoir l'explication`}</button></div>`);
    }

    // Résultat de chaque étape : réussite immédiate, avec indice, après correction (variante réussie), non réussie.
    // Il est enregistré par profil (activity_results) pour le suivi de la maîtrise des compétences.
    const skillOf = (st) => `${current.id}:${st.skill || st.type}`;
    function record(st, r) {
      const outcome = outcomeOf(r);
      if (!outcome || outcome === 'skipped') return;
      // capacité exercée (comprendre, lire, jouer, entendre, reproduire d'oreille) : sert à la carte des compétences
      ctx.api('activity:add', { skill: skillOf(st), activity: `lecon:${current.id}`, outcome, correct: outcome !== 'failed', detail: { prompt: st.prompt, errors: r.errors || 0, capacity: stepCapacity(st) } }).catch(() => {});
    }
    function stepDone(ok) {
      const st = steps[index];
      // improvisation : quelques notes hors cadre (une sur quatre) ne remettent pas en cause la réussite
      const tolerated = st.type === 'free' ? Math.floor(st.count / 4) : 0;
      if (!results[index]) results[index] = { firstTry: ok && (stepState.errors || 0) <= tolerated, errors: stepState.errors || 0, hinted: Boolean(stepState.hinted), variant: Boolean(st.variant) };
      if (st.type === 'velocity' && stepState.skipped) results[index] = { skipped: true };
      // variante réussie : l'étape d'origine est « réussie après correction »
      if (st.variant && st.originIndex != null && ok) {
        const o = results[st.originIndex];
        if (o) { o.corrected = true; o.failed = false; record(steps[st.originIndex], o); }
      } else if (!st.variant) record(st, results[index]);
      later(() => { index++; stepState = {}; held.clear(); renderStep(); }, ok ? 900 : 1600);
    }

    function stepError(msg) {
      stepState.errors = (stepState.errors || 0) + 1;
      feedback(msg, 'bad');
      ctx.synth.cue('error');
    }

    /**
     * Erreur à une question de connaissance : la correction est montrée (réponse donnée, réponse attendue, explication,
     * touche correcte sur le clavier), la question est close, puis une NOUVELLE question sur la même notion est posée.
     */
    function knowledgeError(msg, given, expected) {
      stepError(msg);
      const st = steps[index];
      const originIndex = st.variant ? st.originIndex : index;
      const attempt = st.variant ? (st.attempt || 1) + 1 : 1;
      stepState.locked = true;
      if (!st.variant) results[index] = { firstTry: false, errors: stepState.errors, hinted: Boolean(stepState.hinted), failed: true };
      else results[index] = { variant: true, firstTry: false };
      const fb = $('[data-feedback]');
      if (fb) fb.innerHTML = `<div class="correction"><div><span class="faint">${tx`Votre réponse :`}</span> <strong class="bad-text">${esc(given)}</strong></div><div><span class="faint">${tx`Réponse attendue :`}</span> <strong class="ok-text">${esc(expected)}</strong></div><div>${esc(msg)}</div></div>`;
      // nouvelle question (variante de la même notion), jamais la même ; deux nouvelles tentatives au plus
      const origin = steps[originIndex];
      const v = attempt <= 2 ? variantStep(current, seed, originIndex, attempt, origin, steps) : null;
      const box = $('[data-step]');
      const actions = document.createElement('div');
      actions.className = 'row wrap';
      actions.style.marginTop = '8px';
      if (v) {
        actions.innerHTML = `<button class="btn primary" data-a="variant">${icon('refresh', 15)}${v.transfer ? tx('Question de vérification') : v.guided ? tx('Nouvel essai guidé') : tx('Nouvelle question sur la même notion')}</button>`;
        stepState.nextVariant = { ...v, originIndex };
      } else {
        actions.innerHTML = `<span class="faint">${tx`Cette question reviendra lors d'une prochaine séance (« à revoir »).`}</span><span class="spacer"></span><button class="btn" data-a="continue">${tx`Continuer`}${icon('chevronRight', 15)}</button>`;
        record(origin, results[originIndex]);
      }
      box.querySelector('[data-actions]')?.remove();
      actions.dataset.actions = '';
      box.insertBefore(actions, box.querySelector('[data-feedback]').nextSibling);
    }

    // 2.2 : sous chaque consigne, comment jouer et comment savoir qu'on a réussi (même critère que la validation)
    function goalLine(st) {
      const how = st.listen ? tx('Écoutez d\'abord (bouton « Réécouter »), puis répondez ou jouez sans regarder la partition. ')
        : st.staff && st.type !== 'choice' ? tx('Lisez la note écrite, puis jouez-la à la même hauteur sur le clavier. ') : '';
      const goal = {
        note: tx('Réussi quand la bonne touche est jouée.'),
        seq: tx('Réussi quand toutes les notes sont jouées dans l\'ordre ; après une erreur, rejouez simplement la note attendue.'),
        chord: tx('Réussi quand toutes les notes sont tenues en même temps (à la souris, cliquez-les une par une).'),
        rhythm: tx('Réussi quand vos frappes tombent au début de chaque note, en suivant le décompte ; tapez une touche ou la barre d\'espace.'),
        choice: tx('Choisissez une réponse : l\'explication s\'affiche ensuite.'),
        free: tx('Réussi quand vous avez joué le nombre de notes demandé dans le cadre indiqué.'),
        velocity: tx('Réussi quand la force de frappe correspond à la nuance demandée (clavier MIDI sensible à la force).'),
      }[st.type];
      return goal ? `<div class="faint step-goal" style="font-size:.88em">${esc(how + goal)}</div>` : '';
    }

    function renderStep() {
      // nouvelle étape : l'écoute de l'étape précédente s'arrête (notes, clics, minuteries)
      stopPlayback();
      renderDots();
      const box = $('[data-step]');
      kb.setMarks({});
      if (index >= steps.length) { kb.setTexts(current.fingers || {}); return renderResult(); }
      const st = steps[index];
      // doigtés affichés sur les touches : ceux de l'étape (suite à jouer) sinon ceux de la leçon
      kb.setTexts(st.fingers || current.fingers || {});
      const marks = {};
      for (const p of st.show || []) marks[p] = 'mark-target';
      kb.setMarks(marks);
      let extra = '';
      if (st.type === 'choice') {
        extra = `${st.listen || st.listenRhythm ? `<button class="btn" data-a="listen">${icon('volume', 15)}${tx`Réécouter`}</button>` : ''}<div class="choice-row">${st.choices.map((c) => `<button class="btn" data-choice="${esc(c)}">${esc(c)}</button>`).join('')}</div>`;
      } else if (st.type === 'free') {
        extra = `<div class="muted">${tx`Jouez librement, à votre rythme : ${st.count} notes dans le cadre proposé${st.show?.length ? tx(' (touches marquées)') : ''}.`}</div><div class="muted" data-seqp>0 / ${st.count}</div>`;
      } else if (st.type === 'seq') {
        // 1.5 : progression visible (✓ jouées, ✗ fausse, note attendue encadrée) et règle annoncée
        extra = `${st.listen ? `<button class="btn" data-a="listen">${icon('volume', 15)}${tx`Réécouter`}</button>` : ''}<div class="muted" data-seqp></div>
          <div class="row wrap" style="gap:6px;align-items:center"><span class="faint" style="font-size:.86em" data-seqrule>${tx`Après une note fausse, les notes déjà jouées restent validées : rejouez la note attendue pour continuer, ou recommencez toute la suite.`}</span><button class="btn sm ghost" data-a="restartseq">${icon('restart', 13)}${tx`Recommencer la suite`}</button></div>`;
      } else if (st.type === 'chord') {
        extra = `${st.listen ? `<button class="btn" data-a="listen">${icon('volume', 15)}${tx`Réécouter`}</button>` : ''}<div class="muted">${tx`Tenez toutes les notes en même temps (à la souris, cliquez-les une par une : elles restent sélectionnées 1,5 s).`}</div>`;
      } else if (st.type === 'rhythm') {
        const { onsets } = rhythmOnsets(st.pattern);
        // `byEar` : rythme à reproduire d'oreille (aucune notation affichée) ; `notationOnly` : à lire sur la portée
        extra = `${st.byEar ? `<div class="muted">${tx`<strong>À l'oreille :</strong> écoutez le modèle (autant de fois que nécessaire), puis reproduisez-le.`}</div>` : st.notationOnly && stepStaff(st) ? '' : `<div class="row wrap" style="gap:6px;font-size:1.6em" title="${tx`Rythme à taper`}">${st.pattern.map((d) => `<span class="chip" style="font-size:.7em">${d < 0 ? tx`silence ${Math.abs(d)}` : VALUE_GLYPH[d] || d}</span>`).join('')}</div>`}
          <div class="muted">${tx`${st.byEar ? '' : `${tx`${onsets.length} frappes ·`} `}${st.bpm} bpm. Un décompte de ${clickPlan({ barBeats: rhythmLayout(st).barBeats, clickEvery: st.clickEvery }).countIn} clics précède le rythme ; le métronome continue pendant l'exercice (clic aigu : premier temps de la mesure).`}</div>
          <div class="row"><button class="btn primary" data-a="rhythm">${icon('metronome', 15)}${tx`Commencer`}</button><button class="btn ghost" data-a="rhythmdemo">${icon('volume', 15)}${tx`Écouter le modèle`}</button></div>`;
      } else if (st.type === 'velocity') {
        const midi = ctx.devices.list().listening.length > 0;
        extra = midi ? `<div class="muted">${tx`La force de frappe (vélocité) est mesurée par votre clavier MIDI.`}</div>` : `<div class="warn-line">${tx`Cette étape nécessite un clavier MIDI sensible à la vélocité : le clavier d'ordinateur et la souris jouent toujours à la même force. Elle ne sera pas comptée si vous la passez.`}</div>`;
      }
      const hint = hintFor(st);
      box.innerHTML = `<div class="faint" style="font-size:.85em">${tx`Étape ${index + 1} / ${steps.length}`}${st.variant ? ` · <span class="chip" style="font-size:.95em">${st.transfer ? tx('Question de vérification') : st.guided ? tx('Essai guidé') : tx('Nouvelle question, même notion')}</span>` : ''}</div>${stepStaff(st) ? `<div class="staff-host">${staffSvg(stepStaff(st))}</div>` : ''}<div class="step-q">${esc(st.prompt)}</div>${goalLine(st)}${extra}<div class="step-feedback" data-feedback role="status" aria-live="polite"></div>
        <div class="row">${hint ? `<button class="btn sm ghost" data-a="hint" title="${tx`Un indice : l'étape comptera comme « réussie avec indice »`}">${icon('info', 14)}${tx`Indice`}</button>` : ''}<span class="spacer"></span><button class="btn sm ghost" data-a="skip">${icon('forward', 14)}${tx`Passer`}</button><button class="btn sm ghost" data-a="restart">${icon('restart', 14)}${tx`Recommencer la leçon`}</button></div>`;
      if (st.type === 'seq') updateSeq();
      // première écoute automatique, différée : annulée si l'élève demande « Réécouter » avant qu'elle ne parte
      if (st.listen || st.listenRhythm) autoListen = later(() => playListen(st), 300);
    }

    /** Suite de notes : ✓ notes jouées (nommées), ✗ note fausse, note attendue encadrée, notes à venir numérotées. */
    function updateSeq() {
      const st = steps[index];
      const el = $('[data-seqp]');
      if (!el || st?.type !== 'seq') return;
      const idx = stepState.index || 0;
      const hidden = Boolean(st.listen); // à l'oreille : les notes à venir ne sont pas dévoilées
      el.innerHTML = `<span class="seq-chips" role="list" aria-label="${tx`Progression dans la suite`}">${st.notes.map((p, i) => {
        const done = i < idx;
        const bad = stepState.errorAt === i;
        const cur = i === idx && !bad;
        const label = done || !hidden ? esc(nn(p, !st.anyOctave)) : String(i + 1);
        return `<span role="listitem" class="chip ${done ? 'on' : bad ? 'bad' : ''}" style="${cur ? 'outline:2px solid var(--accent);' : ''}" title="${done ? tx('Note réussie') : bad ? tx('Note fausse : à rejouer') : cur ? tx('Note attendue') : tx('À venir')}">${done ? '✓ ' : bad ? '✗ ' : ''}${label}</span>`;
      }).join(' ')}</span> <span>${idx} / ${st.notes.length}</span>`;
    }

    /**
     * Écoute d'une question, sans rien montrer : notes ensemble (accord) ou l'une après l'autre (`melodic`) ; ou un
     * RYTHME (`listenRhythm` : { pattern, bpm }) joué sur une seule note, avec un décompte de 4 clics.
     */
    function playListen(st, button = null) {
      const btn = button || $('[data-step] [data-a="listen"]');
      if (st.listenRhythm) {
        const { pattern, bpm, withClicks = false } = st.listenRhythm;
        const beat = 60 / bpm;
        const { onsets, beats } = rhythmOnsets(pattern);
        const clicks = Array.from({ length: 4 }, (_, i) => ({ accent: i === 0, at: 0.1 + i * beat }));
        // `withClicks` : le métronome continue (premier temps accentué), pour situer les notes dans la mesure
        if (withClicks) for (let i = 0; i < Math.ceil(beats); i++) clicks.push({ accent: i % 4 === 0, at: 0.1 + (4 + i) * beat });
        clearTimeout(autoListen);
        const r = playback.play(onsets.map((o) => ({ pitch: 72, velocity: 90, at: 4 * beat + o * beat + 0.1, dur: beat * 0.4 })), { clicks, button: btn });
        if (!r.ok) feedback(r.error, 'bad');
        return;
      }
      // mélodie : une note par 0,9 temps ; `null` = silence d'une note (séparation entre deux phrases)
      const notes = st.melodic ? st.listen.map((p, i) => [p, i * 0.9, 0.85]).filter(([p]) => p != null) : st.listen.map((p) => [p, 0, 2]);
      playNotes(notes, 60, { show: false, button: btn });
    }

    function renderResult() {
      const score = lessonScore(results);
      const passed = score >= current.pass;
      const failed = steps.map((st, i) => ({ st, r: results[i] })).filter((x) => x.r && !x.r.variant && !x.r.skipped && (!x.r.firstTry || x.r.hinted));
      const sum = summarizeOutcomes(results);
      ctx.api('lessons:record', { lessonId: current.id, accuracy: Math.round(score * 100), completed: passed }).then((p) => {
        const { challenge, ...lp } = p || {};
        progress[current.id] = lp;
        renderList();
        // 2.0 : défi de découverte (leçon) ou étape « leçon » du défi de la semaine
        if (challenge?.completed) toast(tx`🎯 Défi du jour réussi : ${challenge.title} !`, { kind: 'success', timeout: 7000 });
        if (challenge?.weekly?.stepDone) toast(challenge.weekly.completed ? tx('🧩 Défi de la semaine accompli !') : tx`Défi de la semaine : étape « ${String(challenge.weekly.step).replace(/^\d+\. /, '')} » réussie.`, { kind: 'success', timeout: 7000 });
      }).catch((e) => ctx.error(e));
      if (passed) ctx.synth.cue('success');
      stage?.showRecap({ passed, score: Math.round(score * 100), hasNext: LIST.indexOf(current) < LIST.length - 1 });
      $('[data-step]').innerHTML = `<div class="row" style="gap:14px"><span class="stat-ic">${icon(passed ? 'trophy' : 'refresh', 22)}</span><div class="grow"><div class="step-q">${passed ? tx('Leçon validée !') : tx('Pas encore tout à fait…')}</div>
        <div class="muted">${tx`${Math.round(score * 100)} % d'étapes réussies du premier coup, sans indice (objectif ${Math.round(current.pass * 100)} %).`}</div></div></div>
        <div class="row wrap" style="gap:6px">${Object.entries(sum).filter(([, n]) => n).map(([k, n]) => `<span class="chip ${k === 'immediate' ? 'on' : k === 'failed' ? 'bad' : k === 'skipped' ? '' : 'warn'}">${n} ${esc(OUTCOMES[k].short)}</span>`).join('')}</div>
        ${failed.length ? `<div>${tx`<strong>À revoir :</strong>`}<ul class="muted" style="margin:6px 0">${failed.map((x) => `<li>${esc(x.st.prompt)} — ${esc(OUTCOMES[outcomeOf(x.r)].label.toLowerCase())}${x.r.errors ? ` ${tx`(${x.r.errors} erreur${x.r.errors > 1 ? 's' : ''})`}` : ''}</li>`).join('')}</ul></div>` : ''}
        ${!passed && remediationLessons(current.id, progress).length ? `<div data-remediate>${tx`<strong>Pour consolider :</strong>`} <span class="muted">${tx`ces leçons préparent celle-ci et ne sont pas encore validées.`}</span><div class="row wrap" style="gap:6px;margin-top:6px">${remediationLessons(current.id, progress).map((pid) => `<button class="btn sm" data-prereq="${pid}">${icon('book', 13)}${esc(findLesson(pid)?.lesson.title || pid)}</button>`).join('')}</div></div>` : ''}
        <div class="row wrap"><button class="btn ${passed ? '' : 'primary'}" data-a="restart">${icon('restart', 15)}${tx`Recommencer (nouvelles questions)`}</button>
        ${current.practice.length ? `<button class="btn ${passed ? 'primary' : ''}" data-practice="0">${icon('dumbbell', 15)}${tx`Exercice pratique`}</button>` : ''}
        ${LIST.indexOf(current) < LIST.length - 1 ? `<button class="btn ${passed && !current.practice.length ? 'primary' : ''}" data-a="nextlesson">${tx`Leçon suivante`}${icon('chevronRight', 15)}</button>` : ''}</div>`;
      renderDots();
    }

    // ——— Entrées ———
    function input(pitch, velocity = 90, source = 'midi') {
      kb.press(pitch);
      if (source !== 'midi' || s().midi.thru) ctx.sound.noteOn(pitch, s().midi.velocitySensitive ? velocity : 96, null, 'user');
      held.add(pitch);
      const st = steps[index];
      if (!st || results[index] || stepState.locked) return;
      if (st.type === 'rhythm') return tap();
      if (st.type === 'note') {
        const r = checkNote(st, pitch);
        if (r.ok) { kb.press(pitch, 'hit'); feedback(`${r.message} (${nn(pitch)})`, 'ok'); stepState.locked = true; stepDone(true); return; }
        kb.press(pitch, 'wrong');
        // critère ouvert (« une touche noire »…) : plusieurs réponses justes, on peut réessayer
        if (st.accept) return stepError(r.message);
        // correction visuelle : la touche attendue est marquée sur le clavier (à l'octave jouée si toute octave convient)
        const d = (((pitch - st.pc) % 12) + 12) % 12; // distance à la touche attendue la plus proche
        const target = st.pitch != null ? st.pitch : pitch - d + (d > 6 ? 12 : 0);
        kb.setMarks({ [target]: 'mark-target' });
        knowledgeError(r.message, nn(pitch, st.pitch != null), st.pitch != null ? nn(st.pitch) : nn(st.pc, false));
      } else if (st.type === 'seq') {
        const r = checkSeq(st, stepState, pitch);
        if (r.ok) {
          kb.press(pitch, 'hit');
          stepState.index = r.index;
          stepState.errorAt = null;
          updateSeq();
          if (r.done) { feedback(r.message, 'ok'); stepState.locked = true; stepDone(true); } else feedback('', '');
        } else {
          kb.press(pitch, 'wrong');
          stepState.errorAt = stepState.index || 0;
          updateSeq();
          const n = stepState.index || 0;
          stepError(tx`${String(r.message).replace(/\.+$/, '')}. ${n ? tx`${n === 1 ? tx('La première note reste validée') : tx`Les ${n} premières notes restent validées`} : rejouez la note ${n + 1}` : tx('Rejouez la première note')}, ou « Recommencer la suite ».`);
        }
      } else if (st.type === 'free') {
        const r = checkFree(st, stepState, pitch);
        if (r.ok) {
          kb.press(pitch, 'hit');
          stepState.count = r.count;
          $('[data-seqp]').textContent = `${r.count} / ${st.count}`;
          if (r.done) { feedback(r.message, 'ok'); stepState.locked = true; stepDone(true); } else feedback('', '');
        } else { kb.press(pitch, 'wrong'); stepError(r.message); }
      } else if (st.type === 'chord') {
        if (source === 'souris') later(() => { held.delete(pitch); kb.release(pitch); }, 1500);
        // on juge quand le nombre de notes tenues atteint celui de l'accord
        if (held.size >= st.notes.length) {
          const r = checkChord(st, held);
          if (r.ok) { feedback(r.message, 'ok'); for (const p of held) kb.press(p, 'hit'); stepState.locked = true; stepDone(true); } else stepError(r.message);
        }
      } else if (st.type === 'velocity') {
        if (pitch !== st.pitch) return stepError(tx`Jouez ${nn(st.pitch)} (la note demandée).`);
        if (source !== 'midi') return stepError(tx('Le clavier d\'ordinateur et la souris jouent toujours à la même force : utilisez un clavier MIDI, ou passez cette étape.'));
        const ok = (st.max == null || velocity <= st.max) && (st.min == null || velocity >= st.min);
        if (ok) { feedback(tx`Vélocité ${velocity} : bravo !`, 'ok'); stepState.locked = true; stepDone(true); } else stepError(tx`Vélocité ${velocity} : ${st.max != null ? tx`trop fort, visez moins de ${st.max}` : tx`pas assez fort, visez plus de ${st.min}`}.`);
      }
    }
    function release(pitch) {
      held.delete(pitch);
      kb.release(pitch);
      ctx.sound.noteOff(pitch, 'user');
    }

    // ——— Rythme ———
    function startRhythm(listenOnly = false, button = null) {
      const st = steps[index];
      if (!st || st.type !== 'rhythm') return;
      // essai déjà en cours : ni nouvelle écoute ni nouvel essai par-dessus (les frappes de l'élève sont mesurées)
      if (stepState.rhythm) return feedback(tx('Essai en cours : tapez le rythme, l\'écoute sera possible ensuite.'));
      // 2.0 : avant, « Écouter le modèle » ne coupait pas l'écoute précédente et ses notes n'étaient pas annulables :
      // deux clics superposaient deux lectures, et le modèle continuait pendant l'essai de l'élève
      stopPlayback();
      const beat = 60 / st.bpm;
      const { onsets, beats } = rhythmOnsets(st.pattern);
      // le clic bat la noire, ou un autre temps (`clickEvery` : 1,5 = noire pointée en 6/8) ; le premier temps de
      // CHAQUE MESURE est accentué selon le chiffrage (3/4 : un clic aigu tous les trois), décompte d'une mesure
      const plan = clickPlan({ barBeats: rhythmLayout(st).barBeats, clickEvery: st.clickEvery });
      const { every, lead } = plan;
      const clicks = [];
      for (let i = 0; i < plan.countIn; i++) clicks.push({ accent: plan.accent(i), at: 0.15 + i * every * beat });
      for (let i = 0; i < Math.ceil(beats / every - 1e-9); i++) clicks.push({ accent: plan.accent(i), at: 0.15 + (lead + i * every) * beat });
      if (listenOnly) {
        const r = playback.play(onsets.map((o) => ({ pitch: 60, velocity: 90, at: lead * beat + o * beat + 0.15, dur: beat * 0.4 })), { clicks, button });
        if (!r.ok) feedback(r.error, 'bad');
        return;
      }
      let actx;
      try { actx = ctx.synth.ensure(); } catch (e) { feedback(tx`Le son ne démarre pas : ${e.message}`, 'bad'); return; }
      // bouton activé au clavier : on lui retire le focus, sinon Espace le réactiverait au lieu de taper le rythme
      document.activeElement?.blur?.();
      const lat = (actx.baseLatency || 0) + (actx.outputLatency || 0);
      const t0 = performance.now() + lead * beat * 1000 + 150; // après le décompte
      for (const c of clicks) ctx.synth.click(c.accent, c.at);
      stepState.rhythm = { t0, beat, lat, taps: [] };
      feedback(tx('Écoutez le décompte… puis tapez !'));
      later(() => {
        const r = checkRhythm(onsets, stepState.rhythm.taps, Math.min(0.3, 0.16 / beat));
        stepState.rhythm = null;
        if (r.score >= 0.75) { feedback(tx`${r.message}. Bien joué !`, 'ok'); stepState.locked = true; stepDone(true); } else stepError(tx`${r.message}. Réessayez : appuyez sur « Commencer ».`);
      }, (lead * beat + beats * beat) * 1000 + 600);
    }
    function tap() {
      const r = stepState.rhythm;
      if (!r) return feedback(tx('Cliquez d\'abord sur « Commencer ».'));
      r.taps.push((performance.now() - r.lat * 1000 - r.t0) / 1000 / r.beat);
    }

    // ——— Événements ———
    const offs = [
      ctx.devices.on('noteon', (e) => input(e.pitch, e.velocity, 'midi')),
      ctx.devices.on('noteoff', (e) => { release(e.pitch); }),
    ];
    const heldKeys = new Map();
    this.onKey = (e, phase) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (phase === 'down') {
        if (e.repeat) return;
        if (e.code === 'Space' && steps[index]?.type === 'rhythm') { e.preventDefault(); return tap(); }
        if (!s().midi.computerKeyboard) return;
        const p = computerKeyToPitch(e.code, s().midi.computerOctave);
        if (p == null || heldKeys.has(e.code)) return;
        e.preventDefault();
        heldKeys.set(e.code, p);
        input(p, 90, 'clavier');
      } else if (heldKeys.has(e.code)) {
        release(heldKeys.get(e.code));
        heldKeys.delete(e.code);
      }
    };

    /** Ouvre un morceau proposé : déjà dans la bibliothèque, ou ajouté depuis le catalogue (refus éventuel expliqué). */
    async function openRepertoire(b) {
      const p = catalogList().find((x) => x.id === b.dataset.reppiece);
      if (!p) return;
      const source = p.demo ? `demo:${p.id}` : `catalogue:${p.id}`;
      let piece = (ctx.pieces || []).find((x) => x.source === source);
      if (!piece) {
        b.disabled = true;
        const r = p.demo ? await ctx.api('library:seedDemo') : await ctx.api('library:seedCatalog', [p.id]);
        await ctx.refreshLibrary();
        piece = (ctx.pieces || []).find((x) => x.source === source);
        b.disabled = false;
        if (!piece) return toast(r?.corrupted?.[0]?.reason ? tx`Morceau indisponible : ${r.corrupted[0].reason}.` : tx('Morceau indisponible.'), { kind: 'warning' });
      }
      return ctx.navigate('player', { pieceId: piece.id });
    }

    view.addEventListener('click', (e) => {
      const help = e.target.closest('[data-help-term], [data-help-explain]');
      if (help && stage) {
        const top = $('[data-stage-host]');
        if (help.dataset.helpTerm) stage.openTerm(help.dataset.helpTerm); else stage.go(1);
        top.scrollIntoView({ behavior: document.documentElement.classList.contains('reduce-motion') ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      const l = e.target.closest('[data-lesson]');
      if (l) { current = LIST.find((x) => x.id === l.dataset.lesson); seed = Math.floor(Math.random() * 100000); renderLesson(); view.querySelector('.view')?.scrollTo?.(0, 0); return; }
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.demo != null) { const d = current.demo[Number(b.dataset.demo)]; return playNotes(d.notes, d.bpm, { button: b }); }
      if (b.dataset.choice != null) {
        const st = steps[index];
        if (results[index] || stepState.locked) return;
        if (b.dataset.choice === st.answer) {
          b.classList.add('ok');
          feedback(tx`Exact ! ${st.explain || ''}`, 'ok');
          stepState.locked = true;
          return stepDone(true);
        }
        b.classList.add('bad');
        view.querySelectorAll('[data-choice]').forEach((x) => { if (x.dataset.choice === st.answer) x.classList.add('ok'); x.disabled = true; });
        return knowledgeError(st.explain || tx('Ce n\'est pas la bonne réponse.'), b.dataset.choice, st.answer);
      }
      if (b.dataset.reppiece) return openRepertoire(b).catch((err) => { b.disabled = false; ctx.error(err); });
      if (b.dataset.prereq) {
        const found = findLesson(b.dataset.prereq);
        if (found) return ctx.navigate(pageOf(found.course), { course: found.course, lesson: found.lesson.id });
      }
      if (b.dataset.practice != null) {
        const x = current.practice[Number(b.dataset.practice)];
        if (x.library) return ctx.navigate('library');
        if (x.route) return ctx.navigate(x.route, x.params || {});
        const lesson = { id: practiceId(current, Number(b.dataset.practice)), kind: x.demoId ? 'piece' : 'exercise', title: `${current.title} — ${x.title}`, spec: x.spec, demoId: x.demoId, hands: x.hands, goal: x.goal, returnTo: home, returnParams: { lesson: current.id, course: params.course } };
        return ctx.navigate('player', { lesson, mode: x.mode || (x.demoId ? 'wait' : undefined), metronome: x.metronome });
      }
      switch (b.dataset.a) {
        case 'hint': {
          const st = steps[index];
          const h = hintFor(st);
          if (!h || stepState.locked) return;
          stepState.hinted = true;
          b.disabled = true;
          feedback(tx`Indice : ${h.text}`);
          for (const c of h.remove || []) { const x = [...view.querySelectorAll('[data-choice]')].find((y) => y.dataset.choice === c); if (x) { x.disabled = true; x.classList.add('removed'); } }
          if (h.show) kb.setMarks(Object.fromEntries(h.show.map((p) => [p, 'mark-target'])));
          return;
        }
        case 'variant': {
          const v = stepState.nextVariant;
          if (!v) return;
          clearTimers();
          steps.splice(index + 1, 0, v);
          results.splice(index + 1, 0, null);
          index++;
          stepState = {};
          held.clear();
          return renderStep();
        }
        case 'continue':
          clearTimers();
          index++;
          stepState = {};
          held.clear();
          return renderStep();
        case 'listen': return playListen(steps[index], b);
        case 'restartseq': {
          if (steps[index]?.type !== 'seq' || stepState.locked) return;
          stepState.index = 0;
          stepState.errorAt = null;
          updateSeq();
          return feedback(tx('Suite recommencée : jouez la première note.'));
        }
        case 'rhythm': return startRhythm(false);
        case 'rhythmdemo': return startRhythm(true, b);
        case 'skip': {
          const st = steps[index];
          const noMidi = st?.type === 'velocity' && !ctx.devices.list().listening.length;
          if (results[index] && !results[index].variant) { /* déjà corrigée : on poursuit */ } else if (st?.variant) results[index] = { variant: true, firstTry: false };
          else {
            results[index] = noMidi ? { skipped: true } : { firstTry: false, failed: true, errors: (stepState.errors || 0) + 1, hinted: Boolean(stepState.hinted) };
            if (!noMidi) { toast(tx('Étape passée : elle compte comme « à revoir ».'), { timeout: 2000 }); record(st, results[index]); }
          }
          clearTimers();
          index++;
          stepState = {};
          return renderStep();
        }
        case 'restart': seed = Math.floor(Math.random() * 100000); return renderLesson();
        case 'prevlesson': current = LIST[Math.max(0, LIST.indexOf(current) - 1)]; seed++; return renderLesson();
        case 'nextlesson': current = LIST[Math.min(LIST.length - 1, LIST.indexOf(current) + 1)]; seed++; return renderLesson();
        default:
      }
    });

    this.cleanup = () => { stage?.destroy(); clearTimers(); stopPlayback(); offs.forEach((o) => o()); ctx.sound.allOff(); };
    // état courant en lecture seule (essais automatisés de l'application réelle)
    this.state = { get steps() { return steps; }, get index() { return index; }, get results() { return results; }, get lesson() { return current.id; }, get rhythmTaps() { return stepState.rhythm ? stepState.rhythm.taps.length : null; } };
    renderLesson();
  },
  unmount() {
    this.cleanup?.();
    this.cleanup = null;
    this.onKey = null;
  },
};
