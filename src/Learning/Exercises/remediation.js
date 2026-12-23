// PianoMaster — Moteur pédagogique › Exercices de rattrapage
// Plan construit uniquement à partir des difficultés réellement mesurées (maîtrise actuelle, nature des erreurs,
// passages difficiles, comparaison des mains). Chaque proposition indique sa raison. Une fois l'exercice réussi lors de
// plusieurs séances, la maîtrise est réévaluée automatiquement (mastery.js) et la proposition disparaît du plan.

import { tx } from '../../Core/I18n/i18n.js';

/**
 * @param {object} d { pitches: maîtrise par note, hands: maîtrise par main, errorTypes: { recent }, passages: [{ pieceId, title, a, b }],
 *                    bothVsSingle: { both, single } (précision récente à deux mains / une main) }
 * @returns {Array<{ kind, title, reason, spec?, mode?, speed?, pieceId?, loop?, pitch? }>} par ordre de priorité
 */
export function remediationPlan(d) {
  const out = [];
  const weakNotes = (d.pitches || []).filter((m) => m.status === 'struggling').slice(0, 3);
  for (const m of weakNotes) {
    const p = m.pitch;
    out.push({
      kind: 'note', pitch: p, title: tx('Répéter une note'), reason: tx`Réussite récente ${Math.round((m.recent ?? 0) * 100)} %`,
      spec: { type: 'reading', pool: [p, p, p + 2, p - 1, p + 4, p - 3].filter((x) => x >= 21 && x <= 108), hands: p < 60 ? 'L' : 'R', length: 12, bpm: 56, seed: p, title: tx('Rattrapage — note') }, mode: 'wait',
    });
  }
  for (const ps of (d.passages || []).slice(0, 2)) {
    out.push({ kind: 'measure', pieceId: ps.pieceId, loop: [ps.a, ps.b], title: tx`Répéter ${ps.a === ps.b ? tx`la mesure ${ps.a}` : tx`les mesures ${ps.a} à ${ps.b}`}`, reason: tx`« ${ps.title} » : passage encore fragile`, mode: 'wait', speed: 0.6 });
    out.push({ kind: 'slow', pieceId: ps.pieceId, loop: [ps.a, ps.b], title: tx('Exercice lent, en mesure'), reason: tx`« ${ps.title} » : même passage à 60 % de la vitesse, en mesure`, mode: 'play', speed: 0.6 });
  }
  const t = d.errorTypes?.recent || {};
  const total = Object.values(t).reduce((s, v) => s + (v || 0), 0);
  if (total >= 6) {
    if (((t.early || 0) + (t.late || 0) + (t.missing || 0)) / total >= 0.4) {
      out.push({ kind: 'rhythm', title: tx('Exercice rythmique'), reason: tx`${(t.early || 0) + (t.late || 0)} notes en avance ou en retard, ${t.missing || 0} manquées récemment`, spec: { type: 'rhythm', key: 0, hands: 'R', level: 1, bpm: 66, seed: 7, title: tx('Rattrapage — rythme') }, mode: 'play' });
    }
    if ((t.chord || 0) / total >= 0.25) {
      out.push({ kind: 'chords', title: tx('Accords plaqués'), reason: tx`${t.chord} accords incomplets récemment`, spec: { type: 'chords', key: 0, hands: 'R', bpm: 56, title: tx('Rattrapage — accords') }, mode: 'wait' });
    }
    if (((t.pitch || 0) + (t.extra || 0)) / total >= 0.5) {
      out.push({ kind: 'recognition', title: tx('Reconnaissance des intervalles'), reason: tx('La plupart des erreurs récentes sont des fausses notes'), spec: { type: 'intervals', key: 0, hands: 'R', level: 1, bpm: 60, seed: 3, title: tx('Rattrapage — reconnaissance') }, mode: 'wait' });
    }
  }
  const h = d.hands || {};
  for (const [hand, other, label] of [['L', 'R', tx('gauche')], ['R', 'L', tx('droite')]]) {
    if (h[hand]?.status === 'struggling' && h[other]?.recent != null && h[other].recent - (h[hand].recent ?? 0) >= 0.15) {
      out.push({ kind: 'hand', title: tx`Une seule main : la main ${label}`, reason: tx`Main ${label} à ${Math.round((h[hand].recent ?? 0) * 100)} % contre ${Math.round(h[other].recent * 100)} % pour l'autre`, spec: { type: 'fiveFinger', key: 0, hands: hand, bpm: 56, level: 0, title: tx`Rattrapage — main ${label}` }, mode: 'wait' });
      out.push({ kind: 'fingering', title: tx('Exercice de doigté'), reason: tx`Doigts 1 à 5 de la main ${label}, numéros affichés sur chaque note`, spec: { type: 'scale', key: 0, scale: 'major', hands: hand, bpm: 52, title: tx`Rattrapage — doigté main ${label}` }, mode: 'wait' });
    }
  }
  if (d.bothVsSingle?.both != null && d.bothVsSingle?.single != null && d.bothVsSingle.single - d.bothVsSingle.both >= 15) {
    out.push({ kind: 'coordination', title: tx('Coordination des deux mains'), reason: tx`${Math.round(d.bothVsSingle.both)} % à deux mains contre ${Math.round(d.bothVsSingle.single)} % à une main`, spec: { type: 'contrary', key: 0, hands: 'both', bpm: 52, title: tx('Rattrapage — coordination') }, mode: 'wait' });
  }
  return out;
}

/** Précision récente moyenne à deux mains et à une main (10 dernières séances de chaque). */
export function bothVsSingle(sessions) {
  const evaluated = sessions.filter((s) => s.mode !== 'listen' && (s.expected || 0) >= 10);
  const mean = (list) => (list.length ? list.slice(0, 10).reduce((x, s) => x + (s.accuracy || 0), 0) / Math.min(10, list.length) : null);
  return { both: mean(evaluated.filter((s) => s.hands === 'both')), single: mean(evaluated.filter((s) => s.hands === 'R' || s.hands === 'L')) };
}
