// PianoMaster — Missions (mode enfant, 2.2 refonte R10) : défis très courts, consigne en une phrase, étoiles, mascotte.
// La touche à jouer s'allume ; après deux erreurs elle clignote, après trois la mascotte la fait entendre. Les étoiles
// ne sont jamais retirées ; une mission terminée en rapporte au moins une. Les résultats nourrissent la carte des
// compétences (comme les leçons) et se gardent par profil. Accessible aussi en mode classique (menu « Jouer »).

import { tx } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc } from '../../Components/ui.js';
import { createGuidedPractice } from '../../Components/guided-practice.js';
import { computerKeyToPitch } from '../../../MIDI/Devices/devices.js';
import { MISSIONS, missionStars, nextMission, totalStars, encouragement } from '../../../Learning/Child/missions.js';

/** Mascotte « Noti » : une note de musique souriante (illustration, aucune animation si les mouvements sont réduits). */
export const MASCOT = `<svg class="mascot" viewBox="0 0 120 140" aria-hidden="true">
  <path d="M84 18 v74" stroke="currentColor" stroke-width="8" stroke-linecap="round"/>
  <path d="M84 18 q26 8 22 34 q-6 -14 -22 -14" fill="currentColor"/>
  <ellipse cx="56" cy="98" rx="34" ry="27" fill="currentColor"/>
  <circle cx="45" cy="92" r="6" fill="#fff"/><circle cx="67" cy="92" r="6" fill="#fff"/>
  <circle cx="46" cy="93" r="3" fill="#1f2333"/><circle cx="68" cy="93" r="3" fill="#1f2333"/>
  <path d="M44 106 q12 10 24 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>
  <circle cx="34" cy="104" r="4" fill="#ff8fab" opacity=".7"/><circle cx="78" cy="104" r="4" fill="#ff8fab" opacity=".7"/>
</svg>`;

const starRow = (n) => `<span class="m-stars" aria-label="${tx`${n} étoile${n > 1 ? 's' : ''} sur 3`}">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</span>`;

export default {
  title: tx('Missions'),
  handlesMidi: true,
  async mount(view, ctx, params) {
    const s = () => ctx.settings;
    let stars = missionStars(await ctx.api('activity:list', { limit: 5000 }).catch(() => []));
    let current = null;
    let guided = null;

    const stop = () => { guided?.destroy(); guided = null; };

    function renderList() {
      stop();
      current = null;
      const next = nextMission(stars);
      view.innerHTML = `<div class="page missions">
        <section class="m-hero">${MASCOT}<div class="m-bubble">${tx`<strong>Salut, je suis Noti !</strong>`}<span>${tx`Choisis une mission. La touche jaune te montre où jouer.`}</span></div>
          <div class="m-total" title="${tx`Étoiles gagnées`}">${icon('starFill', 22)}<b data-total>${totalStars(stars)}</b><span>/ ${MISSIONS.length * 3}</span></div></section>
        <div class="m-grid">${MISSIONS.map((m, i) => `<button class="m-card ${m.id === next.id ? 'next' : ''} ${stars[m.id] ? 'done' : ''}" data-mission="${m.id}">
          <span class="m-num">${i + 1}</span><span class="m-emoji" aria-hidden="true">${m.emoji}</span><strong>${esc(m.title)}</strong>${starRow(stars[m.id] || 0)}
          ${m.id === next.id ? `<span class="chip on">${tx`À toi !`}</span>` : ''}</button>`).join('')}</div>
        <label class="m-cues"><input type="checkbox" data-cues ${s().interface.childCues !== false ? 'checked' : ''}> ${tx`Petite musique quand une mission est réussie`}</label>
      </div>`;
    }

    function renderMission(m) {
      stop();
      current = m;
      view.innerHTML = `<div class="page missions">
        <div class="row" style="margin-bottom:12px"><button class="btn" data-back>${icon('chevronLeft', 16)}${tx`Toutes les missions`}</button><span class="spacer"></span>${starRow(stars[m.id] || 0)}</div>
        <section class="m-hero small">${MASCOT}<div class="m-bubble"><strong>${m.emoji} ${esc(m.say)}</strong><span>${esc(m.help)}</span></div></section>
        ${m.byEar ? `<div class="row" style="justify-content:center;margin:6px 0 14px"><button class="btn primary lg" data-g-listen>${icon('volume', 20)}${tx`Écouter`}</button></div>` : ''}
        <section class="card" data-host></section>
        <div class="m-party hidden" data-party aria-hidden="true"></div>
      </div>`;
      const steps = m.steps;
      guided = createGuidedPractice(view.querySelector('[data-host]'), ctx, {
        steps, low: m.range[0], high: m.range[1], anyOctave: Boolean(m.anyOctave), child: true, hideTargets: Boolean(m.byEar),
        labels: m.names ? 'all' : 'c', bpm: 76,
        instruction: (st, i) => (m.byEar ? tx`Note ${i + 1} sur ${steps.length} : rejoue ce que tu as entendu.` : steps.length > 1 ? tx`${i + 1} / ${steps.length} — joue la touche jaune` : tx('Appuie sur les touches jaunes ensemble')),
        messages: {
          hit: (n) => encouragement('hit', n),
          wrong: (n) => encouragement('wrong', n),
          done: (st) => encouragement('done', st),
        },
        onDone: (sum, st) => {
          ctx.api('activity:add', { skill: m.competency, activity: `mission:${m.id}`, outcome: sum.outcome, correct: sum.outcome !== 'failed', detail: { competency: m.competency, source: 'mission', stars: st, errors: sum.errors, hints: sum.hints } }).catch(() => {});
          const before = stars[m.id] || 0;
          stars = { ...stars, [m.id]: Math.max(before, st) };
          celebrate(st);
          const nx = MISSIONS[MISSIONS.indexOf(m) + 1];
          const done = view.querySelector('[data-done]');
          if (done && nx) done.insertAdjacentHTML('beforeend', `<button class="btn primary" data-mission="${nx.id}">${tx`Mission suivante`}${icon('chevronRight', 15)}</button>`);
        },
      });
    }

    // fête courte : étoiles qui tombent (aucune si les animations sont réduites) et petite musique (désactivable)
    function celebrate(st) {
      if (s().interface.childCues !== false) { try { ctx.synth.cue(st >= 2 ? 'fanfare' : 'success'); } catch { /* son indisponible */ } }
      if (document.documentElement.classList.contains('reduce-motion')) return;
      const party = view.querySelector('[data-party]');
      if (!party) return;
      party.innerHTML = Array.from({ length: 14 + st * 6 }, (_, i) => `<i style="left:${(i * 37) % 100}%;animation-delay:${(i % 7) * 0.08}s">${i % 3 ? '★' : '♪'}</i>`).join('');
      party.classList.remove('hidden');
      setTimeout(() => party.classList.add('hidden'), 1800);
    }

    view.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.mission) return renderMission(MISSIONS.find((m) => m.id === b.dataset.mission));
      if (b.matches('[data-back]')) return renderList();
      if (b.matches('[data-g-listen]')) return view.querySelector('[data-g="listen"]')?.click();
    });
    view.addEventListener('change', (e) => {
      if (e.target.matches('[data-cues]')) ctx.patchSettings({ 'interface.childCues': e.target.checked }).catch(() => {});
    });

    const offs = [
      ctx.devices.on('noteon', (e) => { if (guided) guided.press(e.pitch); if (s().midi.thru) ctx.sound.noteOn(e.pitch, e.velocity, null, 'user'); }),
      ctx.devices.on('noteoff', (e) => { if (guided) guided.release(e.pitch); if (s().midi.thru) ctx.sound.noteOff(e.pitch, 'user'); }),
    ];
    const heldKeys = new Map();
    this.onKey = (e, phase) => {
      if (!guided || !s().midi.computerKeyboard || e.ctrlKey || e.altKey || e.metaKey) return;
      if (phase === 'down' && !e.repeat) {
        const p = computerKeyToPitch(e.code, s().midi.computerOctave);
        if (p == null || heldKeys.has(e.code)) return;
        e.preventDefault();
        heldKeys.set(e.code, p);
        guided.press(p);
        ctx.sound.noteOn(p, 90, null, 'user');
      } else if (phase === 'up' && heldKeys.has(e.code)) {
        const p = heldKeys.get(e.code);
        heldKeys.delete(e.code);
        guided?.release(p);
        ctx.sound.noteOff(p, 'user');
      }
    };
    this.cleanup = () => { stop(); offs.forEach((o) => o()); ctx.sound.allOff(); };
    if (params.mission && MISSIONS.some((m) => m.id === params.mission)) renderMission(MISSIONS.find((m) => m.id === params.mission));
    else renderList();
  },
  unmount() {
    this.cleanup?.();
    this.cleanup = null;
    this.onKey = null;
  },
};
