// PianoMaster — Accords : explorateur (2.2, refonte R7) et parcours des accords et mélodies accompagnées (10 leçons :
// un accord, deux accords, enchaînements, mélodie sur basse, deux mains, mineurs, renversements, septièmes, diminués /
// augmentés / suspendus, accords brisés ; même moteur interactif que le cours, pages/lessons.js).
// Explorateur : choisir une note de base et une couleur, voir les touches, entendre, comprendre la construction en
// demi-tons, essayer les renversements, puis jouer l'accord (vérifié note par note).

import { tx, COLON } from '../../../Core/I18n/i18n.js';
import lessons from './lessons.js';
import { icon } from '../../Icons/icons.js';
import { esc, toast } from '../../Components/ui.js';
import { KeyboardView } from '../../Components/keyboard.js';
import { createPlayback } from '../../Components/playback.js';
import { createGuidedPractice } from '../../Components/guided-practice.js';
import { computerKeyToPitch } from '../../../MIDI/Devices/devices.js';
import { keyboardNotation, TEXT_NOTATION, textNotation } from '../../../Piano/Notes/notes.js';
import { EXPLORER_ROOTS, EXPLORER_TYPES, INVERSION_LABELS, chordTones, chordLabel, chordVoicing, inversionCount, chordRecipe, inversionText } from '../../../Piano/Chords/explorer.js';
import { spell } from '../../../Piano/Scales/theory.js';

const INTRO_KEY = 'pm.accords.intro-vue';
const introSeen = () => { try { return Boolean(localStorage.getItem(INTRO_KEY)); } catch { return false; } };
const ROLE = { 1: tx('fondamentale'), 2: tx('seconde'), 3: tx('tierce'), 4: tx('quarte'), 5: tx('quinte'), 7: tx('septième') };

export default {
  title: tx('Accords et mélodies'),
  handlesMidi: true,
  mount(view, ctx, params) {
    const tab = params.lesson || params.tab === 'lessons' ? 'lessons' : 'explorer';
    view.innerHTML = `<div class="page" style="padding-bottom:0"><div class="seg" role="tablist" aria-label="${tx`Accords`}" data-tabs>
        <button role="tab" data-tab="explorer" class="${tab === 'explorer' ? 'on' : ''}" aria-selected="${tab === 'explorer'}">${icon('chord', 15)}${tx`Explorer les accords`}</button>
        <button role="tab" data-tab="lessons" class="${tab === 'lessons' ? 'on' : ''}" aria-selected="${tab === 'lessons'}">${icon('book', 15)}${tx`Leçons pas à pas (10)`}</button></div></div><div data-sub></div>`;
    view.querySelector('[data-tabs]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]');
      if (b && b.dataset.tab !== tab) ctx.navigate('accords', { tab: b.dataset.tab }, { replace: true });
    });
    const sub = view.querySelector('[data-sub]');
    if (tab === 'lessons') return lessons.mount.call(this, sub, ctx, { ...params, course: 'accords' });
    return mountExplorer.call(this, sub, ctx, params);
  },
  unmount() {
    this.cleanup?.();
    this.cleanup = null;
    this.onKey = null;
  },
};

function mountExplorer(view, ctx, params) {
  const s = () => ctx.settings;
  const lang = () => (s().general.noteNames === 'both' ? TEXT_NOTATION : textNotation(s().general.noteNames));
  let rootIdx = Number.isInteger(params.root) ? params.root : 0;
  let typeId = params.type || 'maj';
  let inversion = 0;
  let kb = null;
  let guided = null;
  const playback = createPlayback(ctx);

  view.innerHTML = `<div class="page chord-explorer"><div class="col" style="gap:18px">
    <section class="card intro-card ${introSeen() ? 'hidden' : ''}" data-intro><div class="intro-ico">${icon('chord', 24)}</div>
      <h2>${tx`Qu'est-ce qu'un accord ?`}</h2>
      <p class="lead">${tx`Un <b>accord</b>, ce sont plusieurs notes jouées <b>en même temps</b>. Le plus simple en compte trois : on prend une touche, on en saute une, on prend la suivante, on en saute une, on prend la suivante (sur les touches blanches : Do – Mi – Sol).
      Choisissez une <b>note de base</b> et une <b>couleur</b>, écoutez, puis cliquez sur <b>Jouez-le</b>.`}</p>
      <div class="row wrap"><button class="btn sm ghost" data-intro-ok>${icon('check', 14)}${tx`J'ai compris`}</button></div></section>
    <section class="card">
      <div class="col" style="gap:12px">
        <div><div class="faint field-label">${tx`Note de base`}</div><div class="row wrap" style="gap:6px" data-roots></div></div>
        <div><div class="faint field-label">${tx`Couleur de l'accord`}</div><div class="row wrap" style="gap:6px" data-types></div></div>
        <div><div class="faint field-label">${tx`Position`}</div><div class="seg" data-invs></div></div>
      </div>
    </section>
    <section class="card" data-main></section>
  </div></div>`;
  const $ = (q) => view.querySelector(q);

  function renderPickers() {
    $('[data-roots]').innerHTML = EXPLORER_ROOTS.map(([l, a], i) => `<button class="btn sm ${i === rootIdx ? 'primary' : ''}" data-root="${i}" aria-pressed="${i === rootIdx}">${esc(spell(l, a, lang()))}</button>`).join('');
    $('[data-types]').innerHTML = EXPLORER_TYPES.map((t) => `<button class="btn sm ${t.id === typeId ? 'primary' : ''}" data-type="${t.id}" aria-pressed="${t.id === typeId}" title="${tx`Niveau ${t.level}`}">${esc(t.label)}</button>`).join('');
    const n = inversionCount(typeId);
    if (inversion > n) inversion = 0;
    $('[data-invs]').innerHTML = INVERSION_LABELS.slice(0, n + 1).map((l, i) => `<button data-inv="${i}" class="${i === inversion ? 'on' : ''}">${esc(l)}</button>`).join('');
  }

  function stopGuided() { guided?.destroy(); guided = null; }

  function renderMain() {
    stopGuided();
    kb?.destroy();
    const tones = chordTones(rootIdx, typeId);
    const name = chordLabel(rootIdx, typeId);
    const pitches = chordVoicing(rootIdx, typeId, inversion);
    const recipe = chordRecipe(rootIdx, typeId);
    const nameOf = (t) => (lang() === 'en' ? t.en : t.fr);
    $('[data-main]').innerHTML = `
      <div class="card-head"><h2>${icon('chord', 20)}${esc(name.fr)} <span class="muted" style="font-weight:400">${tx`— symbole ${esc(name.symbol)}`}</span></h2></div>
      <div class="scale-notes" style="margin-bottom:12px">${tones.map((t) => `<span>${esc(nameOf(t))}<small>${esc(ROLE[t.degree])}</small></span>`).join('')}</div>
      <div data-stage>
        <div class="row wrap" style="margin-bottom:12px;align-items:center">
          <button class="btn" data-play="block">${icon('volume', 15)}${tx`Écouter ensemble`}</button>
          <button class="btn ghost" data-play="arp">${icon('volume', 15)}${tx`Note par note`}</button>
          <button class="btn ghost" data-play="compare" title="${tx`Le même accord en majeur puis en mineur`}">${icon('volume', 15)}${tx`Comparer majeur / mineur`}</button>
          <span class="spacer"></span>
          <button class="btn" data-try="positions">${icon('layers', 15)}${tx`Les ${inversionCount(typeId) + 1} positions`}</button>
          <button class="btn primary" data-try="one">${icon('target', 15)}${tx`Jouez-le`}</button>
        </div>
        <div class="kv-host" data-kb></div>
      </div>
      <div data-guided class="hidden"></div>
      <div class="grid-2" style="margin-top:14px;gap:18px">
        <div><h3 style="margin:0 0 6px">${tx`Comment le construire`}</h3><ol style="margin:0;padding-left:20px;line-height:1.6">${recipe.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p class="muted">${esc(recipe.mood)}</p></div>
        <div><h3 style="margin:0 0 6px">${esc(INVERSION_LABELS[inversion])}</h3><p style="margin:0;line-height:1.6">${esc(inversionText(rootIdx, typeId, inversion))}</p>
          <p class="faint" style="font-size:.88em">${tx`Doigté conseillé main droite : ${tones.length === 3 ? tx('1 – 3 – 5 (pouce, majeur, auriculaire)') : '1 – 2 – 3 – 5'} ; main gauche : ${tones.length === 3 ? '5 – 3 – 1' : '5 – 3 – 2 – 1'}. Un professeur peut en conseiller un autre selon votre main.`}</p></div>
      </div>`;
    kb = new KeyboardView($('[data-kb]'), {
      low: Math.min(...pitches) - 5, high: Math.max(...pitches) + 5, labels: 'c', lang: keyboardNotation(s()), octaveStyle: s().general.octaveStyle, height: 130,
      onPress: (p) => { ctx.sound.noteOn(p, 90, null, 'user'); kb.press(p); },
      onRelease: (p) => { ctx.sound.noteOff(p, 'user'); kb.release(p); },
    });
    const ordered = [...tones.slice(inversion), ...tones.slice(0, inversion)];
    kb.setMarks(Object.fromEntries(pitches.map((p, i) => [p, ordered[i].degree === 1 ? 'mark-root' : 'mark-scale'])));
    kb.setTexts(Object.fromEntries(pitches.map((p, i) => [p, nameOf(ordered[i])])));
  }

  function render() { renderPickers(); renderMain(); }

  function play(kind, button) {
    const p = chordVoicing(rootIdx, typeId, inversion);
    let events;
    if (kind === 'block') events = p.map((pitch) => ({ pitch, at: 0, dur: 1.6 }));
    else if (kind === 'arp') events = [...p.map((pitch, i) => ({ pitch, at: i * 0.45, dur: 0.42 })), ...p.map((pitch) => ({ pitch, at: p.length * 0.45 + 0.2, dur: 1.4 }))];
    else {
      const maj = chordVoicing(rootIdx, 'maj', 0);
      const min = chordVoicing(rootIdx, 'min', 0);
      events = [...maj.map((pitch) => ({ pitch, at: 0, dur: 1.2 })), ...min.map((pitch) => ({ pitch, at: 1.6, dur: 1.2 }))];
    }
    const r = playback.play(events, { button, onNote: (x, d) => kb?.flash(x, 'demo', Math.max(150, d * 950)) });
    if (!r.ok) toast(r.error, { kind: 'warning', timeout: 6000 });
    else if (kind === 'compare') toast(tx`D'abord ${chordLabel(rootIdx, 'maj').fr} (clair), puis ${chordLabel(rootIdx, 'min').fr} (plus sombre) : seule la tierce change, d'un demi-ton.`, { timeout: 6000 });
  }

  function startGuided(kind) {
    stopGuided();
    const tones = chordTones(rootIdx, typeId);
    const n = kind === 'positions' ? inversionCount(typeId) + 1 : 1;
    const steps = Array.from({ length: n }, (_, k) => {
      const inv = kind === 'positions' ? k : inversion;
      const order = [...tones.slice(inv), ...tones.slice(0, inv)];
      return { pitches: chordVoicing(rootIdx, typeId, inv), bass: kind === 'positions' || inversion ? order[0].pc : null, label: `${INVERSION_LABELS[inv]}${COLON}${order.map((t) => (lang() === 'en' ? t.en : t.fr)).join(' – ')}` };
    });
    const all = steps.flatMap((x) => x.pitches);
    $('[data-stage]').classList.add('hidden');
    const host = $('[data-guided]');
    host.classList.remove('hidden');
    host.innerHTML = `<div class="row wrap" style="margin-bottom:10px;align-items:center"><strong>${kind === 'positions' ? tx('Les positions') : tx('Jouez l\'accord')} — ${esc(chordLabel(rootIdx, typeId).fr)}</strong><span class="spacer"></span><button class="btn sm ghost" data-guided-stop>${icon('x', 14)}${tx`Fermer`}</button></div>
      <p class="muted" style="margin-top:0">${tx`Enfoncez toutes les touches jaunes <b>en même temps</b>. Dans n'importe quelle octave${kind === 'positions' || inversion ? tx(', mais avec la bonne note la plus grave') : ''}.`}</p><div data-guided-body></div>`;
    guided = createGuidedPractice(host.querySelector('[data-guided-body]'), ctx, {
      steps, low: Math.min(...all) - 5, high: Math.max(...all) + 5, anyOctave: true, bpm: 40,
      instruction: (st, i) => (n > 1 ? tx`Position ${i + 1} sur ${n} — ${st.label}` : tx`Jouez ensemble : ${st.label.replace(/^[^:]*: /, '')}`),
      onDone: (sum) => {
        const competency = ['maj', 'min'].includes(typeId) && kind !== 'positions' && !inversion ? 'accords-jouer' : 'accords-avances-jouer';
        ctx.api('activity:add', { skill: competency, activity: 'accords:explorateur', outcome: sum.outcome, correct: sum.outcome !== 'failed', detail: { competency, root: chordTones(rootIdx, typeId)[0].pc, type: typeId, positions: n, errors: sum.errors, hints: sum.hints, accuracy: sum.accuracy } }).catch(() => {});
      },
    });
  }

  view.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-intro-ok]')) { try { localStorage.setItem(INTRO_KEY, '1'); } catch { /* stockage indisponible */ } $('[data-intro]').classList.add('hidden'); return; }
    if (b.dataset.root) { rootIdx = Number(b.dataset.root); return render(); }
    if (b.dataset.type) { typeId = b.dataset.type; return render(); }
    if (b.dataset.inv) { inversion = Number(b.dataset.inv); return render(); }
    if (b.dataset.play) return play(b.dataset.play, b);
    if (b.dataset.try) return startGuided(b.dataset.try);
    if (b.matches('[data-guided-stop]')) { stopGuided(); $('[data-guided]').classList.add('hidden'); $('[data-stage]').classList.remove('hidden'); }
  });

  // clavier MIDI et clavier d'ordinateur : jeu libre, ou vérifié pendant « Jouez-le »
  const offs = [
    ctx.devices.on('noteon', (e) => { if (guided) guided.press(e.pitch); else kb?.press(e.pitch); if (s().midi.thru) ctx.sound.noteOn(e.pitch, e.velocity, null, 'user'); }),
    ctx.devices.on('noteoff', (e) => { if (guided) guided.release(e.pitch); else kb?.release(e.pitch); if (s().midi.thru) ctx.sound.noteOff(e.pitch, 'user'); }),
  ];
  const heldKeys = new Map();
  this.onKey = (e, phase) => {
    if (!s().midi.computerKeyboard || e.ctrlKey || e.altKey || e.metaKey) return;
    if (phase === 'down' && !e.repeat) {
      const p = computerKeyToPitch(e.code, s().midi.computerOctave);
      if (p == null || heldKeys.has(e.code)) return;
      e.preventDefault();
      heldKeys.set(e.code, p);
      if (guided) guided.press(p); else kb?.press(p);
      ctx.sound.noteOn(p, 90, null, 'user');
    } else if (phase === 'up' && heldKeys.has(e.code)) {
      const p = heldKeys.get(e.code);
      heldKeys.delete(e.code);
      if (guided) guided.release(p); else kb?.release(p);
      ctx.sound.noteOff(p, 'user');
    }
  };
  this.cleanup = () => { stopGuided(); playback.stop(); kb?.destroy(); offs.forEach((o) => o()); ctx.sound.allOff(); };
  render();
}
