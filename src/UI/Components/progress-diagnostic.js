// PianoMaster — « Comprendre ma progression » (2.0) : diagnostic pédagogique lisible par l'élève.
// Explique, à partir des données enregistrées uniquement, pourquoi l'expérience (engagement), le niveau annoncé
// (épreuves réussies) et les compétences démontrées peuvent différer.

import { tx, COLON } from '../../Core/I18n/i18n.js';
import { icon } from '../Icons/icons.js';
import { esc, modal } from './ui.js';

const PART_LABEL = { passed: tx('réussie'), failed: tx('non réussie'), 'in-progress': tx('en cours'), 'not-started': tx('non commencée'), revalidate: tx('à revalider') };

export async function diagnosticDialog(ctx) {
  let d;
  try { d = await ctx.api('progress:diagnostic'); } catch (e) { ctx.error(e); return null; }
  const phases = Object.entries(d.competencies.phases).filter(([k]) => k !== 'decouverte');
  const levels = d.levels.filter((l, i) => i <= Math.max(1, d.levels.findIndex((x) => !x.validated) + 1));
  const body = `<div class="col" style="gap:14px" data-progress-diagnostic>
    <div class="grid g-3">
      <div class="card flat" style="padding:12px">${tx`<strong>${icon('star', 15)} Expérience : ${d.xp.total} XP</strong>`}
        <p class="muted" style="margin:6px 0 0">${tx`Elle récompense l'<strong>engagement</strong> : temps de pratique, leçons terminées, efforts, défis, régularité. Palier : « ${esc(d.xp.tier)} ».${d.xp.before ? ` ${tx`Dont ${d.xp.before} XP gagnés avant la version 2.0 (conservés).`}` : ''}`}</p></div>
      <div class="card flat" style="padding:12px">${tx`<strong>${icon('stairs', 15)} Niveau</strong>`}
        <p class="muted" style="margin:6px 0 0">${tx`${esc(d.level.text)}. Il ne dépend <strong>que</strong> des épreuves d'examen réussies, jamais des XP.`}</p></div>
      <div class="card flat" style="padding:12px">${tx`<strong>${icon('target', 15)} Compétences</strong>`}
        <p class="muted" style="margin:6px 0 0">${tx`${phases.map(([k, n]) => `${esc(d.competencies.phaseLabels[k])}${COLON}${n}`).join(' · ')}. Une compétence n'est « consolidée » qu'après des réussites sur plusieurs jours.`}</p></div>
    </div>
    <div>${tx`<strong>Pourquoi ces écarts</strong>`}<ul class="muted" style="margin:6px 0">${d.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>
    <div>${tx`<strong>Épreuves des niveaux</strong>`}${levels.map((l) => `<div class="track-row" style="flex-wrap:wrap"><span class="name" style="min-width:150px"><strong>${esc(l.title)}</strong> <span class="faint">${l.validated ? tx('validé') : l.placed ? tx('positionné, à confirmer') : `${l.partsPassed} / ${l.partsTotal}`}</span></span>
      <span class="part-states" style="margin:0">${l.parts.map((p, i) => `<span class="chip state-${p.state}" title="${esc(p.title)}">${i + 1}. ${esc(PART_LABEL[p.state] || p.label)}${p.best != null ? ` ${tx`(meilleur ${Math.round(p.best)} %)`}` : ''}</span>`).join('')}</span></div>`).join('')}</div>
    <div>${tx`<strong>Mains travaillées</strong>`}<p class="muted" style="margin:6px 0 0">${tx`${['R', 'L', 'both'].map((h) => `${esc(d.hands[h].label)}${COLON}${d.hands[h].introduced ? tx('apprise') : tx('pas encore apprise')}`).join(' · ')}. Les défis et les conseils ne demandent jamais une main ou le jeu à deux mains avant qu'ils aient été appris.`}</p></div>
    ${d.xp.legacyParts && d.xp.before ? `<details><summary class="faint" style="cursor:pointer">${tx`Détail des XP antérieurs à la 2.0 (ancien calcul)`}</summary><p class="faint" style="margin:6px 0 0">${Object.entries(d.xp.legacyParts).filter(([, v]) => v).map(([k, v]) => `${esc(k)}${COLON}${v}`).join(' · ')}</p></details>` : ''}
    <details><summary class="faint" style="cursor:pointer">${tx`Détail des XP selon les règles 2.0`}</summary><p class="faint" style="margin:6px 0 0">${tx`${Object.entries(d.xp.parts).filter(([, v]) => v).map(([k, v]) => `${esc(k)}${COLON}${v}`).join(' · ') || '—'}. Rendements décroissants : une série de jeu rejouée à l'identique ne rapporte rien, et chaque jeu ne rapporte qu'en partie au-delà de la première partie du jour.`}</p></details>
  </div>`;
  return modal({ title: tx('Comprendre ma progression'), icon: 'info', wide: true, body, actions: [{ label: tx('Niveaux et examens'), icon: 'stairs', run: () => ctx.navigate('levels') }, { label: tx('Fermer'), kind: 'primary' }] });
}
