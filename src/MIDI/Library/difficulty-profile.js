// PianoMaster — Profil de difficulté d'un morceau en plusieurs dimensions
// Chaque dimension (0 à 5) est CALCULÉE à partir du fichier, avec la valeur mesurée qui la fonde. Contrairement au
// score global de l'analyse (sensible au tempo écrit : un même morceau joué lentement paraît plus difficile s'il est
// noté rapide), les densités sont mesurées PAR TEMPS, donc indépendantes du tempo choisi pour travailler.
// Le niveau pédagogique affiché reste une décision documentée (registre du catalogue) : ce profil l'éclaire.

import { tx } from '../../Core/I18n/i18n.js';
import { interpolate } from './analysis.js';

const STAFF_TREBLE = [64, 77]; // Mi4 – Fa5 : notes sur la portée de sol sans ligne supplémentaire
const STAFF_BASS = [43, 57]; // Sol2 – La3 : idem en clé de fa
const isBlack = (p) => [1, 3, 6, 8, 10].includes(((p % 12) + 12) % 12);

/** Hors portée (lignes supplémentaires), selon la portée de la main : main droite en sol, main gauche en fa. */
const ledger = (n) => (n.hand === 'L' ? n.pitch < STAFF_BASS[0] - 1 || n.pitch > STAFF_BASS[1] + 3 : n.pitch < STAFF_TREBLE[0] - 4 || n.pitch > STAFF_TREBLE[1] + 1);

/**
 * `song` : morceau lu par parseMidi, mains déjà attribuées (applyHands). Retourne
 * { dimensions: { lecture, rythme, technique, coordination, etendue, voix, deplacements }, measures, tempo, origin }.
 */
export function difficultyProfile(song) {
  const ppq = song.ppq || 480;
  const notes = song.notes.filter((n) => n.hand === 'R' || n.hand === 'L' || n.hand === 'A');
  if (!notes.length) return null;
  const beats = (n) => n.tick / ppq;
  const endBeat = Math.max(...notes.map((n) => (n.tick + n.durationTicks) / ppq));
  const lengthBeats = Math.max(1, endBeat - beats(notes[0]));

  // lecture : étendue, lignes supplémentaires, altérations
  const span = Math.max(...notes.map((n) => n.pitch)) - Math.min(...notes.map((n) => n.pitch));
  const ledgerRatio = notes.filter(ledger).length / notes.length;
  const blackRatio = notes.filter((n) => isBlack(n.pitch)).length / notes.length;

  // rythme : plus petite subdivision réellement attaquée, part des attaques hors temps, variété des durées
  const onsets = [...new Set(notes.map((n) => n.tick))].sort((a, b) => a - b);
  // valeur la plus fine RÉGULIÈREMENT jouée : 5e centile des écarts entre attaques (les ornements très brefs,
  // appogiatures ou trilles, ne doivent pas faire passer une pièce en croches pour une pièce en quadruples croches)
  const iois = onsets.slice(1).map((t, i) => (t - onsets[i]) / ppq).sort((a, b) => a - b);
  const minIoi = iois.length ? iois[Math.floor(iois.length * 0.05)] : Infinity;
  const offBeat = onsets.filter((t) => Math.abs(t / ppq - Math.round(t / ppq)) > 0.01).length / onsets.length;
  const durations = new Set(notes.map((n) => Math.round((n.durationTicks / ppq) * 8) / 8));

  // technique : notes par temps (moyenne et pointe sur une fenêtre de 4 temps), indépendant du tempo
  const perBeat = notes.length / lengthBeats;
  let peak = 0;
  for (let i = 0, j = 0; i < notes.length; i++) {
    while (beats(notes[i]) - beats(notes[j]) > 4) j++;
    peak = Math.max(peak, (i - j + 1) / 4);
  }

  // coordination : attaques par temps de la main la MOINS active (une basse tenue par mesure ≈ 0,25 : facile ;
  // deux mains en mouvement continu ≈ 1 ou plus : exigeant)
  const byOnset = new Map();
  for (const n of notes) { const g = byOnset.get(n.tick) || []; g.push(n); byOnset.set(n.tick, g); }
  const rate = (hand) => new Set(notes.filter((n) => n.hand === hand).map((n) => n.tick)).size / lengthBeats;
  const coordRate = Math.min(rate('R'), rate('L'));

  // voix : polyphonie maximale ; déplacements : saut moyen de la note aiguë (main droite) et grave (main gauche)
  const leaps = (hand, pick) => {
    const g = [...byOnset.entries()].sort((a, b) => a[0] - b[0]).map(([, x]) => x.filter((n) => n.hand === hand)).filter((x) => x.length).map((x) => pick(...x.map((n) => n.pitch)));
    let s = 0;
    for (let i = 1; i < g.length; i++) s += Math.abs(g[i] - g[i - 1]);
    return g.length > 1 ? s / (g.length - 1) : 0;
  };
  const avgLeap = (leaps('R', Math.max) + leaps('L', Math.min)) / 2;
  let poly = 0;
  const edges = [];
  for (const n of notes) edges.push([n.tick, 1], [n.tick + n.durationTicks - 1, -1]);
  edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let cur = 0;
  for (const [, d] of edges) { cur += d; poly = Math.max(poly, cur); }

  const r1 = (x) => Math.round(x * 10) / 10;
  const dim = (score, measured) => ({ score: r1(Math.max(0, Math.min(5, score))), measured, origin: tx('calculé (fichier)') });
  return {
    dimensions: {
      lecture: dim((interpolate(span, [[7, 0], [12, 1], [19, 2], [28, 3], [38, 4], [50, 5]]) + interpolate(ledgerRatio, [[0, 0], [0.05, 1], [0.15, 2], [0.3, 3], [0.45, 4], [0.6, 5]]) + interpolate(blackRatio, [[0, 0], [0.08, 1], [0.18, 2], [0.3, 3], [0.4, 4], [0.5, 5]])) / 3,
        tx`étendue ${span} demi-tons, ${Math.round(ledgerRatio * 100)} % hors portée, ${Math.round(blackRatio * 100)} % d'altérations`),
      // subdivision la plus fine (attaques par temps) : 1 = noires, 2 = croches, 4 = doubles croches
      rythme: dim((interpolate(1 / minIoi, [[0.5, 0], [1, 1], [2, 2], [3, 3], [4, 3.5], [8, 5]]) + interpolate(offBeat, [[0, 0], [0.2, 1], [0.4, 2], [0.55, 3], [0.7, 4], [0.85, 5]]) + interpolate(durations.size, [[1, 0], [2, 1], [4, 2], [6, 3], [8, 4], [10, 5]])) / 3,
        tx`plus petite valeur ${r1(minIoi)} temps, ${Math.round(offBeat * 100)} % d'attaques hors temps, ${durations.size} durées`),
      technique: dim((interpolate(perBeat, [[0.8, 0], [1.5, 1], [2.5, 2], [3.5, 3], [5, 4], [7, 5]]) + interpolate(peak, [[1, 0], [2, 1], [3, 2], [4.5, 3], [6, 4], [8, 5]])) / 2,
        tx`${r1(perBeat)} notes par temps en moyenne, pointe ${r1(peak)}`),
      coordination: dim(interpolate(coordRate, [[0.2, 0], [0.5, 1], [1, 2], [1.5, 3], [2.5, 4], [4, 5]]), tx`main la moins active : ${r1(coordRate)} attaque(s) par temps`),
      etendue: dim(interpolate(span, [[7, 0], [12, 1], [19, 2], [28, 3], [38, 4], [50, 5]]), `${span} demi-tons`),
      voix: dim(interpolate(poly, [[1, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 5]]), tx`jusqu'à ${poly} notes simultanées`),
      deplacements: dim(interpolate(avgLeap, [[1.5, 0], [2.5, 1], [4, 2], [6, 3], [8, 4], [11, 5]]), `saut moyen ${r1(avgLeap)} demi-tons`),
    },
    raw: { subdivision: Number.isFinite(minIoi) ? Math.round(1 / minIoi) : 0, ledgerRatio, blackRatio, perBeat, coordRate, span, poly },
    measures: song.measures.filter((m) => m.time < song.duration).length,
    tempo: { value: Math.round(song.tempos[0]?.bpm || 120), origin: tx('écrit dans le fichier') },
    interpretation: { score: null, origin: tx('non évaluée automatiquement') },
  };
}

/**
 * Compétences travaillées, DÉDUITES PAR RÈGLES des mesures du profil (aucune n'est inventée) : tonalité et mesure
 * écrites, valeur rythmique la plus fine, agilité, coordination, accords, lecture hors portée, altérations.
 */
export function skillsFromProfile(p, { key, timeSignature }) {
  const out = [];
  if (key) out.push(tx`Tonalité de ${key}`);
  if (timeSignature) out.push(tx`Mesure à ${timeSignature}`);
  const sub = p.raw.subdivision;
  if (sub >= 4) out.push(tx('Doubles croches ou valeurs plus brèves'));
  else if (sub === 3) out.push(tx('Triolets'));
  else if (sub >= 2) out.push(tx('Croches'));
  if (p.dimensions.technique.score >= 3.5) out.push(tx('Agilité des doigts'));
  if (p.dimensions.coordination.score >= 2.5) out.push(tx('Coordination des deux mains'));
  else out.push(tx('Deux mains'));
  if (p.raw.poly >= 4) out.push(tx('Accords et plusieurs voix'));
  if (p.raw.ledgerRatio >= 0.15) out.push(tx('Lecture hors portée (lignes supplémentaires)'));
  if (p.raw.blackRatio >= 0.12) out.push(tx('Touches noires fréquentes'));
  return out;
}

/** Synthèse indicative : moyenne de lecture, rythme, technique et coordination (estimation, pas une vérité). */
export function profileSummary(p) {
  if (!p) return null;
  const d = p.dimensions;
  return Math.round(((d.lecture.score + d.rythme.score + d.technique.score + d.coordination.score) / 4) * 10) / 10;
}
