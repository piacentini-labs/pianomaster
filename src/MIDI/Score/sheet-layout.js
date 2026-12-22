// PianoMaster — Mise en page horizontale d'une partition (2.1, fonctions pures, testées)
// Une seule ligne continue (lecture défilante) : chaque mesure reçoit une largeur calculée d'après ses attaques
// (espacement musical : une valeur longue prend plus de place qu'une courte, sans proportionnalité stricte) ; chaque
// colonne d'attaques reçoit une abscisse ; une table temps → abscisse, linéaire ENTRE deux attaques, permet au
// lecteur de faire défiler la partition au rythme réel du lecteur, de s'arrêter exactement sur l'accord attendu
// (mode Attente) et de suivre les changements de tempo. Indépendant du dessin : le moteur de gravure peut changer.

/** Position verticale sur la portée (0 = 1re ligne en bas, 8 = 5e ligne) d'une note orthographiée. */
export function staffStep(letter, octave, clef = 'treble') {
  return letter + 7 * octave - (clef === 'bass' ? 18 : 30);
}

const HEADER = (zoom) => 30 * zoom; // place de la clé et de l'armure dans chaque mesure où elles changent

/**
 * Calcule les positions. Retourne { width, measures: [{ index, x, w }], eventX: Map(id → x), anchors: [{ time, x }] }.
 * `zoom` : 1 = taille normale.
 */
export function layoutSheet(doc, { zoom = 1 } = {}) {
  const measures = [];
  const eventX = new Map();
  const anchors = [];
  let x = 0;
  const space = (ticks) => (20 + 30 * Math.sqrt(Math.max(1, ticks) / 480)) * zoom;
  doc.measures.forEach((m, i) => {
    const prev = doc.measures[i - 1];
    let pad = 14 * zoom;
    if (!prev || prev.sf !== m.sf) pad += Math.abs(m.sf) * 9 * zoom;
    if (!prev || prev.numerator !== m.numerator || prev.denominator !== m.denominator) pad += 24 * zoom;
    if (!prev) pad += HEADER(zoom) * 0.2;
    const events = doc.events.filter((e) => e.measure === m.index);
    const cols = [...new Set(events.map((e) => e.tick))].sort((a, b) => a - b);
    const colX = new Map();
    let cx = x + pad;
    cols.forEach((t, k) => {
      // place pour une altération écrite devant l'une des notes de la colonne
      const hasAcc = events.some((e) => e.tick === t && e.notes.some((n) => n.alter !== 0));
      if (hasAcc) cx += 7 * zoom;
      colX.set(t, cx);
      cx += space((cols[k + 1] ?? m.endTick) - t);
    });
    const w = Math.max(cx - x + 6 * zoom, 60 * zoom);
    for (const e of events) eventX.set(e.id, colX.get(e.tick));
    // ancrages temps → abscisse : chaque colonne (une voix remplit toujours sa mesure : le premier temps a toujours
    // une colonne, note ou silence), puis la fin du morceau
    for (const t of cols) {
      const at = events.filter((e) => e.tick === t);
      const attack = at.find((e) => e.attack);
      anchors.push({ time: attack ? attack.time : at[0].time, x: colX.get(t) });
    }
    measures.push({ index: m.index, x, w, pad });
    x += w;
  });
  if (doc.measures.length) anchors.push({ time: doc.measures[doc.measures.length - 1].endTime, x });
  anchors.sort((a, b) => a.time - b.time || a.x - b.x);
  // abscisses croissantes (sécurité : une attaque ne recule jamais)
  for (let i = 1; i < anchors.length; i++) if (anchors[i].x < anchors[i - 1].x) anchors[i].x = anchors[i - 1].x;
  return { width: x, measures, eventX, anchors, zoom };
}

/** Abscisse de lecture à l'instant `time` (secondes du lecteur), linéaire entre deux ancrages. */
export function xAtTime(layout, time) {
  const a = layout.anchors;
  if (!a.length) return 0;
  if (time <= a[0].time) return a[0].x;
  if (time >= a[a.length - 1].time) return a[a.length - 1].x;
  let lo = 0;
  let hi = a.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid].time <= time) lo = mid; else hi = mid; }
  const span = a[hi].time - a[lo].time;
  return span <= 1e-9 ? a[hi].x : a[lo].x + ((time - a[lo].time) / span) * (a[hi].x - a[lo].x);
}
