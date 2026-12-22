// PianoMaster — « Comprendre ma progression » (2.0) : diagnostic pédagogique lisible par l'élève.
// Explique, à partir des données enregistrées uniquement, pourquoi l'expérience (engagement), le niveau annoncé
// (épreuves réussies) et les compétences démontrées peuvent différer.

import { icon } from '../Icons/icons.js';
import { esc, modal } from './ui.js';

const PART_LABEL = { passed: 'réussie', failed: 'non réussie', 'in-progress': 'en cours', 'not-started': 'non commencée', revalidate: 'à revalider' };

export async function diagnosticDialog(ctx) {
  let d;
  try { d = await ctx.api('progress:diagnostic'); } catch (e) { ctx.error(e); return null; }
  const phases = Object.entries(d.competencies.phases).filter(([k]) => k !== 'decouverte');
  const levels = d.levels.filter((l, i) => i <= Math.max(1, d.levels.findIndex((x) => !x.validated) + 1));
  const body = `<div class="col" style="gap:14px" data-progress-diagnostic>
    <div class="grid g-3">
      <div class="card flat" style="padding:12px"><strong>${icon('star', 15)} Expérience : ${d.xp.total} XP</strong>
        <p class="muted" style="margin:6px 0 0">Elle récompense l'<strong>engagement</strong> : temps de pratique, leçons terminées, efforts, défis, régularité. Palier : « ${esc(d.xp.tier)} ».${d.xp.before ? ` Dont ${d.xp.before} XP gagnés avant la version 2.0 (conservés).` : ''}</p></div>
      <div class="card flat" style="padding:12px"><strong>${icon('stairs', 15)} Niveau</strong>
        <p class="muted" style="margin:6px 0 0">${esc(d.level.text)}. Il ne dépend <strong>que</strong> des épreuves d'examen réussies, jamais des XP.</p></div>
      <div class="card flat" style="padding:12px"><strong>${icon('target', 15)} Compétences</strong>
        <p class="muted" style="margin:6px 0 0">${phases.map(([k, n]) => `${esc(d.competencies.phaseLabels[k])} : ${n}`).join(' · ')}. Une compétence n'est « consolidée » qu'après des réussites sur plusieurs jours.</p></div>
    </div>
    <div><strong>Pourquoi ces écarts</strong><ul class="muted" style="margin:6px 0">${d.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>
    <div><strong>Épreuves des niveaux</strong>${levels.map((l) => `<div class="track-row" style="flex-wrap:wrap"><span class="name" style="min-width:150px"><strong>${esc(l.title)}</strong> <span class="faint">${l.validated ? 'validé' : l.placed ? 'positionné, à confirmer' : `${l.partsPassed} / ${l.partsTotal}`}</span></span>
      <span class="part-states" style="margin:0">${l.parts.map((p, i) => `<span class="chip state-${p.state}" title="${esc(p.title)}">${i + 1}. ${esc(PART_LABEL[p.state] || p.label)}${p.best != null ? ` (meilleur ${Math.round(p.best)} %)` : ''}</span>`).join('')}</span></div>`).join('')}</div>
    <div><strong>Mains travaillées</strong><p class="muted" style="margin:6px 0 0">${['R', 'L', 'both'].map((h) => `${esc(d.hands[h].label)} : ${d.hands[h].introduced ? 'apprise' : 'pas encore apprise'}`).join(' · ')}. Les défis et les conseils ne demandent jamais une main ou le jeu à deux mains avant qu'ils aient été appris.</p></div>
    ${d.xp.legacyParts && d.xp.before ? `<details><summary class="faint" style="cursor:pointer">Détail des XP antérieurs à la 2.0 (ancien calcul)</summary><p class="faint" style="margin:6px 0 0">${Object.entries(d.xp.legacyParts).filter(([, v]) => v).map(([k, v]) => `${esc(k)} : ${v}`).join(' · ')}</p></details>` : ''}
    <details><summary class="faint" style="cursor:pointer">Détail des XP selon les règles 2.0</summary><p class="faint" style="margin:6px 0 0">${Object.entries(d.xp.parts).filter(([, v]) => v).map(([k, v]) => `${esc(k)} : ${v}`).join(' · ') || '—'}. Rendements décroissants : une série de jeu rejouée à l'identique ne rapporte rien, et chaque jeu ne rapporte qu'en partie au-delà de la première partie du jour.</p></details>
  </div>`;
  return modal({ title: 'Comprendre ma progression', icon: 'info', wide: true, body, actions: [{ label: 'Niveaux et examens', icon: 'stairs', run: () => ctx.navigate('levels') }, { label: 'Fermer', kind: 'primary' }] });
}
