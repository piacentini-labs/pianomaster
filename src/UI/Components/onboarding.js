// PianoMaster — Accueil progressif (premier lancement, ou Paramètres › Profil d'apprentissage)
// Une question à la fois ; « Passer » à chaque étape ; « Retour » possible ; rien n'est obligatoire. Les réponses sont
// enregistrées dans les paramètres du profil et modifiables ensuite. Fin : point de départ conseillé, expliqué, et
// toujours la possibilité de commencer au niveau Découverte.

import { tx } from '../../Core/I18n/i18n.js';
import { icon } from '../Icons/icons.js';
import { esc, modal } from './ui.js';
import { ONBOARDING_QUESTIONS, onboardingRecommendation } from '../../Learning/Progression/onboarding.js';

export function onboardingDialog(ctx, { first = false, signature = '', onName = null } = {}) {
  const answers = { ...(ctx.settings.onboarding || {}) };
  const steps = [...(first ? ['name'] : []), ...ONBOARDING_QUESTIONS.map((q) => q.key), 'result'];
  let i = 0;
  let name = '';
  const m = modal({ title: first ? tx('Bienvenue !') : tx('Profil d\'apprentissage'), icon: 'sparkles', wide: true, body: '<div data-ob></div>', onClose: () => finish(false) });
  const box = m.body.querySelector('[data-ob]');
  let finished = false;
  async function finish(navigateTo) {
    if (finished) return;
    finished = true;
    const patch = { 'general.welcomeDone': true };
    for (const q of ONBOARDING_QUESTIONS) if (answers[q.key] != null) patch[`onboarding.${q.key}`] = String(answers[q.key]);
    patch['onboarding.done'] = true;
    if (Number(answers.minutes)) patch['stats.dailyGoalMinutes'] = Number(answers.minutes);
    await ctx.patchSettings(patch);
    if (name && onName) await onName(name);
    if (navigateTo) ctx.navigate(navigateTo.route, navigateTo.params || {});
  }
  const dots = () => `<div class="steps-dots" style="justify-content:center;margin-bottom:12px">${steps.map((_, k) => `<i class="${k === i ? 'cur' : k < i ? 'ok' : ''}"></i>`).join('')}</div>`;
  function render() {
    const step = steps[i];
    box.onclick = null; // gestionnaire propre à l'écran final

    if (step === 'name') {
      box.innerHTML = `${dots()}<p>${tx`Bienvenue dans <strong>PianoMaster</strong>, votre professeur de piano personnel.<br>`}<span class="faint">${esc(signature)}</span></p>
        <p class="muted">${tx`Quelques questions facultatives permettent de vous proposer un point de départ adapté. Vous pouvez passer chaque question et tout modifier plus tard (Paramètres › Profil d'apprentissage). Aucun examen n'est imposé.`}</p>
        <label class="field">${tx`Votre prénom (facultatif)`}<input class="input" data-name placeholder="${tx`Moi`}" value="${esc(name)}"></label>
        <div class="row" style="margin-top:14px"><button class="btn ghost" data-skipall>${tx`Passer l'accueil`}</button><span class="spacer"></span><button class="btn primary" data-next>${tx`Continuer`}${icon('chevronRight', 15)}</button></div>`;
      box.querySelector('[data-name]').focus();
      return;
    }
    if (step === 'result') {
      const rec = onboardingRecommendation(answers, { midiConnected: ctx.devices.list().listening.length > 0 });
      box.innerHTML = `${dots()}<h3 style="margin:0 0 6px;display:flex;align-items:center;gap:8px">${icon('target', 18)}${esc(rec.title)}</h3>
        ${rec.reasons.map((r) => `<p>${esc(r)}</p>`).join('')}
        ${rec.notes.length ? `<ul class="muted">${rec.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        ${rec.dailyGoal ? `<p class="faint">${tx`Objectif quotidien enregistré : ${rec.dailyGoal} minutes (modifiable dans Paramètres › Statistiques).`}</p>` : ''}
        <div class="row wrap" style="margin-top:14px;gap:8px"><button class="btn primary" data-go="primary">${icon('play', 15)}${esc(rec.primary.label)}</button>
        ${rec.others.map((o, k) => `<button class="btn" data-go="${k}">${esc(o.label)}</button>`).join('')}
        <span class="spacer"></span><button class="btn ghost" data-back>${icon('chevronLeft', 15)}${tx`Retour`}</button></div>`;
      box.onclick = (e) => {
        if (e.target.closest('[data-back]')) { i--; return render(); }
        const g = e.target.closest('[data-go]');
        if (!g) return;
        const target = g.dataset.go === 'primary' ? rec.primary : rec.others[Number(g.dataset.go)];
        finish(target).then(() => m.close(true));
      };
      return;
    }
    const q = ONBOARDING_QUESTIONS.find((x) => x.key === step);
    const cur = String(answers[q.key] ?? '');
    const selected = q.multi ? new Set(cur.split(',').filter(Boolean)) : new Set([cur]);
    box.innerHTML = `${dots()}<h3 style="margin:0 0 10px">${esc(q.title)}</h3>
      <div class="col" style="gap:8px">${q.options.map(([k, l]) => `<button class="btn ob-opt ${selected.has(k) ? 'on' : ''}" data-opt="${k}" style="justify-content:flex-start">${q.multi ? icon(selected.has(k) ? 'check' : 'plus', 15) : ''}${esc(l)}</button>`).join('')}</div>
      ${step === 'midi' ? `<p class="faint" style="margin-top:8px">${ctx.devices.list().listening.length ? `${icon('usb', 13)} ${tx`Clavier détecté : ${esc(ctx.devices.list().listening.map((d) => d.name).join(', '))}.`}` : tx('Aucun clavier MIDI détecté pour l\'instant.')}</p>` : ''}
      <div class="row" style="margin-top:14px"><button class="btn ghost" data-back ${i === 0 ? 'disabled' : ''}>${icon('chevronLeft', 15)}${tx`Retour`}</button><span class="spacer"></span>
        <button class="btn ghost" data-skip>${tx`Passer`}</button>${q.multi ? `<button class="btn primary" data-next>${tx`Continuer`}${icon('chevronRight', 15)}</button>` : ''}</div>`;
  }
  box.addEventListener('click', (e) => {
    if (steps[i] === 'result') return;
    if (e.target.closest('[data-skipall]')) { finish({ route: 'home' }).then(() => m.close(true)); return; }
    if (steps[i] === 'name' && e.target.closest('[data-next]')) { name = box.querySelector('[data-name]').value.trim(); i++; return render(); }
    if (e.target.closest('[data-back]')) { if (i > 0) i--; return render(); }
    if (e.target.closest('[data-skip]')) { delete answers[steps[i]]; i++; return render(); }
    if (e.target.closest('[data-next]')) { i++; return render(); }
    const o = e.target.closest('[data-opt]');
    if (!o) return;
    const q = ONBOARDING_QUESTIONS.find((x) => x.key === steps[i]);
    if (q.multi) {
      const set = new Set(String(answers[q.key] || '').split(',').filter(Boolean));
      if (set.has(o.dataset.opt)) set.delete(o.dataset.opt); else set.add(o.dataset.opt);
      answers[q.key] = [...set].join(',');
      return render();
    }
    answers[q.key] = o.dataset.opt;
    i++;
    render();
  });
  render();
  return m;
}
