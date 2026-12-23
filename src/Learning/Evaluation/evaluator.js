// PianoMaster — Moteur pédagogique › Évaluation
// Compare les notes jouées aux notes attendues. Modes :
//   listen : écoute (aucune évaluation) ;
//   wait   : le morceau attend la bonne note ou le bon accord ;
//   play   : le morceau défile, chaque note est jugée (justesse et rythme, avec tolérance).
// Types d'erreurs distingués (uniquement à partir de ce qui a réellement été joué) :
//   pitch     : fausse note jouée à la place d'une note attendue ;
//   extra     : note supplémentaire, alors qu'aucune note n'était attendue à ce moment ;
//   missing   : note attendue non jouée (mode Jeu) ;
//   chord     : accord incomplet (une partie seulement des notes jouées) ;
//   early / late : note juste mais nettement en avance / en retard (mode Jeu, au-delà de la moitié de la tolérance).
// Les tolérances sont exprimées en temps réel : à vitesse réduite, elles sont converties en temps du morceau.
// 2.1 — comportement « retry » (arrêt puis reprise), mode Jeu : une note ou un accord manqué ARRÊTE le défilement
// (la fonction `gate` retient le lecteur) ; il repart dès que les notes manquées sont jouées. La note reste comptée
// manquée (aucun résultat embelli) ; la reprise est comptée à part (`recovered`).

import { tx } from '../../Core/I18n/i18n.js';
import { Emitter } from '../../Core/Events/emitter.js';
import { onsetGroups } from '../../MIDI/Library/analysis.js';
import { measureIndexAt } from '../../MIDI/Parser/midi-parser.js';

export const ERROR_TYPES = {
  pitch: tx('Fausses notes'),
  extra: tx('Notes en trop'),
  missing: tx('Notes manquées'),
  chord: tx('Accords incomplets'),
  early: tx('Notes en avance'),
  late: tx('Notes en retard'),
};

export class Evaluator extends Emitter {
  constructor(song, { mode = 'wait', hands = ['R', 'L'], tolerance = { early: 0.15, late: 0.2 }, rewindAfter = 3, errorBehavior = 'wait', speed = 1 } = {}) {
    super();
    this.song = song;
    this.mode = mode;
    this.hands = new Set(hands);
    this.tolerance = tolerance;
    this.rewindAfter = rewindAfter;
    this.errorBehavior = errorBehavior;
    this.speed = speed;
    this.userNotes = song.notes.filter((n) => this.hands.has(n.hand));
    this.steps = onsetGroups(this.userNotes, 0.06).map((g) => ({
      time: g.time,
      notes: g.notes,
      pitches: new Set(g.notes.map((n) => n.pitch)),
      pressed: new Set(),
      done: false,
      errors: 0,
      measure: this.measureOf(g.time),
    }));
    this.groupOf = new Map();
    this.steps.forEach((s, i) => { for (const n of s.notes) this.groupOf.set(n.id, i); });
    this.judgments = new Map();
    this.resetStats();
    this.stepIndex = 0;
    this.missCursor = 0;
    this.waitingSince = null;
    this.holdStep = null; // mode Jeu, « arrêt puis reprise » : étape manquée qui retient le lecteur
  }

  measureOf(time) {
    return (this.song.measures[measureIndexAt(this.song.measures, time)]?.number) ?? 1;
  }

  setSpeed(speed) {
    this.speed = Math.max(0.05, speed || 1);
  }

  /** Tolérances converties en temps du morceau (temps réel × vitesse). */
  tol() {
    return { early: this.tolerance.early * this.speed, late: this.tolerance.late * this.speed };
  }

  resetStats() {
    this.stats = {
      hits: 0, wrong: 0, misses: 0, offsets: [], reactions: [], errorsByMeasure: {}, errorPitches: {},
      types: { pitch: 0, extra: 0, missing: 0, chord: 0, early: 0, late: 0 }, byMeasure: {}, recovered: 0,
      // réussites par note et par main, imprécisions rythmiques par mesure : base du calcul de maîtrise (1.2)
      hitPitches: {}, byHand: { R: { hits: 0, errors: 0 }, L: { hits: 0, errors: 0 } }, rhythmByMeasure: {},
      hitTimes: new Map(), // id de note → instant joué (synchronisation des mains, mode Jeu)
    };
  }

  /** Note attendue réussie (comptée par hauteur et par main). */
  addHit(note) {
    this.stats.hitPitches[note.pitch] = (this.stats.hitPitches[note.pitch] || 0) + 1;
    if (this.stats.byHand[note.hand]) this.stats.byHand[note.hand].hits++;
  }

  count(measure, key, n = 1) {
    const m = this.stats.byMeasure[measure] || (this.stats.byMeasure[measure] = { hits: 0, wrong: 0, misses: 0 });
    m[key] += n;
  }

  get active() {
    return this.mode !== 'listen' && this.userNotes.length > 0;
  }

  /** Repositionnement (recherche, boucle, retour intelligent) : les notes à partir de `time` redeviennent à jouer. */
  reset(time) {
    for (const s of this.steps) if (s.time >= time - 1e-6) {
      s.done = false;
      s.pressed.clear();
      s.errors = 0;
    }
    for (const n of this.userNotes) if (n.time >= time - 1e-6) this.judgments.delete(n.id);
    this.stepIndex = this.steps.findIndex((s) => !s.done && s.time >= time - 1e-6);
    if (this.stepIndex < 0) this.stepIndex = this.steps.length;
    this.missCursor = this.userNotes.findIndex((n) => n.time >= time - 1e-6);
    if (this.missCursor < 0) this.missCursor = this.userNotes.length;
    this.waitingSince = null;
    this.holdStep = null;
  }

  /** Étape attendue maintenant : en mode Attente, l'étape courante ; en mode Jeu, l'étape manquée qui retient la lecture. */
  awaitedStep() {
    return this.holdStep || this.currentStep();
  }

  currentStep() {
    return this.mode === 'wait' ? this.steps[this.stepIndex] || null : null;
  }

  /** Limite de temps imposée au lecteur en mode attente. */
  gate = (time, target) => {
    if (this.holdStep) return this.holdStep.time;
    if (this.mode !== 'wait') return null;
    const step = this.steps[this.stepIndex];
    if (!step) return null;
    if (step.time <= target) {
      if (this.waitingSince == null) {
        this.waitingSince = performance.now();
        this.emit('waiting', step);
      }
      return step.time;
    }
    return null;
  };

  addError(measure, pitches, type, hands = []) {
    for (const h of hands) if (this.stats.byHand[h]) this.stats.byHand[h].errors++;
    this.stats.errorsByMeasure[measure] = (this.stats.errorsByMeasure[measure] || 0) + 1;
    for (const p of pitches) this.stats.errorPitches[p] = (this.stats.errorPitches[p] || 0) + 1;
    if (type) this.stats.types[type]++;
    this.count(measure, type === 'missing' || (type === 'chord' && this.mode === 'play') ? 'misses' : 'wrong');
  }

  /** Note jouée par l'élève à l'instant `time` (temps du morceau). */
  noteOn(pitch, time) {
    if (!this.active) return null;
    if (this.mode === 'wait') return this.noteOnWait(pitch, time);
    return this.noteOnPlay(pitch, time);
  }

  noteOnWait(pitch, time) {
    const step = this.steps[this.stepIndex];
    if (!step) return null;
    const ahead = step.time - time;
    if (ahead > 1.5) return null; // l'élève joue librement avant le prochain passage : ni bon ni faux
    if (step.pitches.has(pitch) && ahead <= 0.6) {
      step.pressed.add(pitch);
      for (const n of step.notes) if (n.pitch === pitch) this.judgments.set(n.id, 'hit');
      if (step.pressed.size === step.pitches.size) {
        step.done = true;
        this.stats.hits += step.notes.length;
        for (const n of step.notes) this.addHit(n);
        this.count(step.measure, 'hits', step.notes.length); // comme en mode Jeu : une réussite par note
        if (this.waitingSince != null) this.stats.reactions.push(performance.now() - this.waitingSince);
        this.waitingSince = null;
        this.stepIndex++;
        this.emit('step', step);
      }
      return 'hit';
    }
    if (step.pitches.has(pitch)) return null;
    this.stats.wrong++;
    step.errors++;
    const missing = [...step.pitches].filter((p) => !step.pressed.has(p));
    // accord commencé puis complété par une mauvaise note : accord incomplet ; sinon fausse note
    const type = step.pitches.size > 1 && step.pressed.size > 0 ? 'chord' : 'pitch';
    this.addError(step.measure, missing, type, [...new Set(step.notes.filter((n) => !step.pressed.has(n.pitch)).map((n) => n.hand))]);
    this.emit('wrong', { pitch, step, type, expected: missing });
    if (this.errorBehavior === 'rewind' && step.errors >= this.rewindAfter) {
      step.errors = 0;
      this.emit('stuck', step);
    }
    return 'wrong';
  }

  /** Arrêt puis reprise : seules les notes de l'étape manquée font repartir la lecture. */
  noteOnHold(pitch) {
    const step = this.holdStep;
    if (step.pitches.has(pitch)) {
      step.pressed.add(pitch);
      if (step.pressed.size === step.pitches.size) {
        this.holdStep = null;
        this.stats.recovered++;
        this.emit('resume', step);
      }
      return 'hit';
    }
    this.stats.wrong++;
    const missing = [...step.pitches].filter((p) => !step.pressed.has(p));
    this.addError(step.measure, missing, 'pitch', [...new Set(step.notes.filter((n) => !step.pressed.has(n.pitch)).map((n) => n.hand))]);
    this.emit('wrong', { pitch, step, type: 'pitch', expected: missing });
    return 'wrong';
  }

  noteOnPlay(pitch, time) {
    if (this.holdStep) return this.noteOnHold(pitch);
    const { early, late } = this.tol();
    let best = null;
    let nearest = null; // note attendue (autre hauteur) la plus proche : sert à distinguer fausse note / note en trop
    for (let i = Math.max(0, this.missCursor - 8); i < this.userNotes.length; i++) {
      const n = this.userNotes[i];
      if (n.time > time + early) break;
      if (this.judgments.has(n.id)) continue;
      const d = time - n.time;
      if (d < -early || d > late) continue;
      if (n.pitch !== pitch) {
        if (!nearest || Math.abs(d) < Math.abs(time - nearest.time)) nearest = n;
        continue;
      }
      if (!best || Math.abs(d) < Math.abs(time - best.time)) best = n;
    }
    if (best) {
      this.judgments.set(best.id, 'hit');
      this.stats.hits++;
      this.addHit(best);
      this.stats.hitTimes.set(best.id, time);
      const offsetMs = ((time - best.time) / this.speed) * 1000;
      this.stats.offsets.push(offsetMs);
      const m = this.measureOf(best.time);
      this.count(m, 'hits');
      let timing = null;
      if (offsetMs < -this.tolerance.early * 500) timing = 'early';
      else if (offsetMs > this.tolerance.late * 500) timing = 'late';
      if (timing) {
        this.stats.types[timing]++;
        this.stats.rhythmByMeasure[m] = (this.stats.rhythmByMeasure[m] || 0) + 1;
      }
      this.emit('hit', best);
      return 'hit';
    }
    this.stats.wrong++;
    const type = nearest ? 'pitch' : 'extra';
    const m = this.measureOf(nearest ? nearest.time : time);
    this.addError(m, [nearest ? nearest.pitch : pitch], type, nearest ? [nearest.hand] : []);
    this.emit('wrong', { pitch, type, expected: nearest ? [nearest.pitch] : [] });
    return 'wrong';
  }

  /** Avance du temps : en mode jeu, les notes dépassées sans avoir été jouées sont manquées. */
  update(time) {
    if (this.mode !== 'play') return;
    const late = this.tol().late;
    while (this.missCursor < this.userNotes.length && this.userNotes[this.missCursor].time + late < time) {
      const n = this.userNotes[this.missCursor++];
      if (!this.judgments.has(n.id)) {
        this.judgments.set(n.id, 'miss');
        this.stats.misses++;
        const step = this.steps[this.groupOf.get(n.id)];
        const partial = step && step.notes.length > 1 && step.notes.some((x) => this.judgments.get(x.id) === 'hit');
        this.addError(this.measureOf(n.time), [n.pitch], partial ? 'chord' : 'missing', [n.hand]);
        this.emit('miss', n);
        if (this.errorBehavior === 'retry' && !this.holdStep && step) {
          step.pressed.clear();
          this.holdStep = step;
          this.emit('hold', step);
        }
      }
    }
  }

  judgment(note) {
    return this.judgments.get(note.id);
  }

  /**
   * Bilan. Les mesures où l'élève n'a rien joué du tout (aucune note juste ni fausse, seulement des notes manquées :
   * clavier débranché, pause de l'élève, musique laissée défiler) ne sont comptées ni comme réussites ni comme échecs.
   */
  summary() {
    const s = this.stats;
    const idle = Object.entries(s.byMeasure).filter(([, c]) => c.hits === 0 && c.wrong === 0 && c.misses > 0).map(([m]) => Number(m));
    let misses = s.misses;
    const errorsByMeasure = { ...s.errorsByMeasure };
    const types = { ...s.types };
    for (const m of idle) {
      misses -= s.byMeasure[m].misses;
      types.missing = Math.max(0, types.missing - s.byMeasure[m].misses);
      delete errorsByMeasure[m];
    }
    misses = Math.max(0, misses);
    const total = s.hits + s.wrong + misses;
    const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
    const offsets = s.offsets;
    // régularité : dispersion des écarts rythmiques (écart-type) ; synchronisation : écart entre les deux mains
    // sur les notes prévues ensemble (accords à deux mains), uniquement en mode Jeu
    const mean = avg(offsets);
    const timingSd = offsets.length >= 4 ? Math.sqrt(offsets.reduce((x, o) => x + (o - mean) ** 2, 0) / offsets.length) : null;
    const syncs = [];
    for (const st of this.steps) {
      const r = st.notes.filter((n) => n.hand === 'R' && s.hitTimes.has(n.id));
      const l = st.notes.filter((n) => n.hand === 'L' && s.hitTimes.has(n.id));
      if (r.length && l.length) syncs.push((Math.abs(avg(r.map((n) => s.hitTimes.get(n.id))) - avg(l.map((n) => s.hitTimes.get(n.id)))) / this.speed) * 1000);
    }
    return {
      expected: s.hits + misses,
      hits: s.hits,
      wrong: s.wrong,
      misses,
      accuracy: total ? (s.hits / total) * 100 : 0,
      timing_ms: offsets.length ? avg(offsets.map(Math.abs)) : null,
      timing_bias_ms: avg(offsets),
      timing_sd_ms: timingSd,
      hands_sync_ms: syncs.length ? avg(syncs) : null,
      reaction_ms: avg(s.reactions),
      errors_by_measure: errorsByMeasure,
      error_pitches: { ...s.errorPitches },
      error_types: types,
      played_measures: Object.entries(s.byMeasure).filter(([, c]) => c.hits + c.wrong > 0).map(([m]) => Number(m)).sort((a, b) => a - b),
      idle_measures: idle.sort((a, b) => a - b),
      hit_pitches: { ...s.hitPitches },
      hand_stats: { R: { ...s.byHand.R }, L: { ...s.byHand.L } },
      // réussites / erreurs de chaque mesure réellement jouée (les mesures non jouées sont exclues)
      measure_stats: Object.fromEntries(Object.entries(s.byMeasure).filter(([m]) => !idle.includes(Number(m))).map(([m, c]) => [m, { hits: c.hits, errors: c.wrong + c.misses }])),
      rhythm_by_measure: { ...s.rhythmByMeasure },
      recovered: s.recovered,
    };
  }
}
