// PianoMaster — Entraîneur « pas à pas » (fonctions pures, testées)
// Une suite d'étapes à jouer dans l'ordre : une note, ou plusieurs notes ensemble (accord). Sert aux gammes guidées,
// à l'explorateur d'accords et aux missions du mode enfant. Aucune dépendance à l'interface : l'écran transmet les
// touches enfoncées (press) et relâchées (release) et affiche ce que l'entraîneur répond.
//
// Règles :
//   - une note juste fait avancer ; une note fausse est comptée comme erreur et n'avance pas ;
//   - un accord est réussi quand toutes ses notes sont tenues ensemble ; une note étrangère pendant l'accord est une
//     erreur ; `anyOctave` accepte la bonne note dans n'importe quelle octave (exercices de découverte) ;
//   - `bass` (accord renversé) : la note la plus grave tenue doit être celle demandée ;
//   - après `hintAfter` erreurs sur la même étape, l'entraîneur signale qu'un indice est utile (l'écran montre la touche) ;
//   - le bilan distingue réussite du premier coup, avec indice, après correction : jamais de note « punitive ».

const pcOf = (p) => ((p % 12) + 12) % 12;

/**
 * @param {Array<number|number[]|{pitches:number[], bass?:number, label?:string}>} steps
 * @param {{ anyOctave?: boolean, hintAfter?: number }} options
 */
export function createSequenceTrainer(steps, { anyOctave = false, hintAfter = 2 } = {}) {
  const list = steps.map((s) => {
    if (typeof s === 'number') return { pitches: [s] };
    if (Array.isArray(s)) return { pitches: [...s] };
    return { pitches: [...s.pitches], bass: s.bass ?? null, label: s.label ?? null };
  }).filter((s) => s.pitches.length);
  let index = 0;
  let errors = 0;
  let hints = 0;
  let stepErrors = 0;
  let firstTry = 0;
  const held = new Set();

  const same = (a, b) => (anyOctave ? pcOf(a) === pcOf(b) : a === b);
  const current = () => list[index] || null;
  const done = () => index >= list.length;

  function advance() {
    if (stepErrors === 0) firstTry++;
    index++;
    stepErrors = 0;
    return done() ? 'done' : 'hit';
  }

  function wrong(played) {
    errors++;
    stepErrors++;
    return { result: 'wrong', played, expected: current().pitches, needHint: stepErrors >= hintAfter, stepErrors, index };
  }

  return {
    get steps() { return list; },
    get index() { return index; },
    get done() { return done(); },
    current,
    /** Hauteurs encore attendues dans l'étape (accord : celles qui ne sont pas encore tenues). */
    pending() {
      const st = current();
      if (!st) return [];
      return st.pitches.filter((p) => ![...held].some((h) => same(h, p)));
    },
    press(pitch) {
      if (done()) return { result: 'ignored', index };
      const st = current();
      held.add(pitch);
      if (!st.pitches.some((p) => same(p, pitch))) {
        held.delete(pitch);
        return wrong(pitch);
      }
      if (st.pitches.length === 1) {
        held.delete(pitch);
        const r = advance();
        return { result: r, played: pitch, expected: st.pitches, index };
      }
      // accord : toutes les notes tenues ensemble ?
      const complete = st.pitches.every((p) => [...held].some((h) => same(h, p)));
      if (!complete) return { result: 'partial', played: pitch, expected: st.pitches, index };
      if (st.bass != null) {
        const lowest = Math.min(...held);
        if (pcOf(lowest) !== pcOf(st.bass)) {
          held.clear();
          return { ...wrong(lowest), reason: 'bass' };
        }
      }
      held.clear();
      const r = advance();
      return { result: r, played: pitch, expected: st.pitches, index };
    },
    release(pitch) { held.delete(pitch); },
    /** L'élève demande de voir la touche : compté comme indice (l'étape n'est plus « du premier coup »). */
    hint() {
      if (done()) return [];
      hints++;
      stepErrors = Math.max(stepErrors, 1);
      return current().pitches;
    },
    reset() { index = 0; errors = 0; hints = 0; stepErrors = 0; firstTry = 0; held.clear(); },
    summary() {
      const total = list.length;
      const accuracy = total ? Math.round((total / (total + errors)) * 100) : 0;
      const outcome = !done() ? 'failed' : errors === 0 && hints === 0 ? 'immediate' : hints > 0 ? 'hint' : 'corrected';
      return { total, played: index, errors, hints, firstTry, accuracy, outcome, completed: done() };
    },
  };
}

/** Nombre d'étoiles (1 à 3) d'une réussite : jamais zéro pour un essai terminé (mode enfant, missions). */
export function starsFor({ completed, errors = 0, hints = 0, total = 1 }) {
  if (!completed) return 0;
  if (errors === 0 && hints === 0) return 3;
  return errors + hints <= Math.max(1, Math.round(total / 4)) ? 2 : 1;
}
