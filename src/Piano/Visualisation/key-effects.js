// PianoMaster — Effets visuels des touches tenues (2.0) : un seul module pour les deux claviers
//
// Constat (13/10/2026) : l'effet « flamme » existait, mais uniquement dans le clavier de l'écran Lecture (canevas des
// notes qui tombent). Les leçons, les jeux, les gammes et le mode libre utilisent un autre clavier (SVG) qui n'avait
// AUCUN effet : l'élève, qui travaille surtout dans ces écrans, ne le voyait jamais.
// 2.0 : cinq effets au choix (Paramètres › Affichage), reliés aux vrais appuis de l'élève (note-on / note-off, souris,
// clavier d'ordinateur, clavier MIDI) dans TOUS les claviers ; jamais pour les touches jouées par le logiciel
// (démonstration) ; jamais sur une fausse note ; arrêt immédiat au relâchement ; aucun effet si les animations sont
// réduites. Dessin léger (quelques dégradés par touche tenue), boucle d'animation seulement tant qu'une touche est tenue.

import { tx } from '../../Core/I18n/i18n.js';

export const KEY_EFFECTS = {
  flame: { label: tx('Flamme'), text: tx('Une flamme grandit au-dessus de la touche tant qu\'elle est tenue.') },
  glow: { label: tx('Halo lumineux'), text: tx('Une lueur douce s\'intensifie, sans mouvement (le plus sobre).') },
  pulse: { label: tx('Impulsion'), text: tx('Un anneau bat doucement au rythme de l\'appui.') },
  particles: { label: tx('Particules'), text: tx('De petites étincelles montent de la touche.') },
  wave: { label: tx('Onde'), text: tx('Des ondes concentriques partent de la touche.') },
};
export const EFFECT_IDS = Object.keys(KEY_EFFECTS);

/** Intensité d'un effet selon la durée d'appui (0 → 1 en 1,5 s). */
export function effectIntensity(heldSeconds, full = 1.5) {
  return Math.max(0, Math.min(1, heldSeconds / full));
}

/** Les effets s'appliquent-ils à cet état de touche ? (appui de l'élève, juste ou neutre ; jamais démo ni fausse note) */
export function effectApplies(state) {
  return state === 'user' || state === 'hit' || state === 'neutral';
}

const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a))})`;
const mix = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t));
// pseudo-hasard déterministe (particules) : même touche, même instant → même dessin
const hash = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

/**
 * Dessine l'effet d'une touche tenue, au-dessus de la ligne `baseY` (le haut de la touche) dans un contexte 2D.
 * `cx` : centre horizontal ; `width` : largeur de la touche ; `held` : secondes d'appui ; `now` : instant (ms) ;
 * `color` : [r, g, b] ; `space` : hauteur disponible au-dessus ; `seed` : identifiant de la touche.
 */
export function drawKeyEffect(ctx, effect, { cx, baseY, width, held = 0, now = 0, color = [139, 92, 246], space = 60, seed = 0 }) {
  const k = effectIntensity(held);
  const w = Math.max(6, width);
  if (effect === 'glow') {
    const r = Math.max(w, 14) * (0.9 + 0.5 * k);
    const g = ctx.createRadialGradient(cx, baseY, 1, cx, baseY, r);
    g.addColorStop(0, rgba(color, 0.35 + 0.35 * k));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, baseY, r, Math.PI, 2 * Math.PI);
    ctx.fill();
    return;
  }
  if (effect === 'pulse') {
    const beat = (Math.sin(now / 160 + seed) + 1) / 2;
    const r = w * (0.55 + 0.25 * beat) + 6 * k;
    ctx.lineWidth = 2 + 2 * k;
    ctx.strokeStyle = rgba(color, 0.45 + 0.4 * k * (0.6 + 0.4 * beat));
    ctx.beginPath();
    ctx.arc(cx, baseY - r * 0.55, r * 0.6, 0, 2 * Math.PI);
    ctx.stroke();
    return;
  }
  if (effect === 'wave') {
    for (let i = 0; i < 3; i++) {
      const t = ((now / 900 + i / 3 + seed * 0.13) % 1);
      const r = w * 0.4 + t * (space * 0.9);
      ctx.lineWidth = 2;
      ctx.strokeStyle = rgba(color, (1 - t) * (0.25 + 0.45 * k));
      ctx.beginPath();
      ctx.arc(cx, baseY, r, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    return;
  }
  if (effect === 'particles') {
    const n = 4 + Math.round(6 * k);
    for (let i = 0; i < n; i++) {
      const life = 900 + 500 * hash(seed * 31 + i);
      const t = ((now + hash(seed * 7 + i) * life) % life) / life;
      const x = cx + (hash(seed * 13 + i) - 0.5) * w * 0.9 + Math.sin(now / 200 + i) * 2;
      const y = baseY - t * space * (0.5 + 0.5 * k);
      ctx.fillStyle = rgba(mix(color, [255, 255, 255], 0.35), (1 - t) * (0.5 + 0.5 * k));
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + 2 * (1 - t), 0, 2 * Math.PI);
      ctx.fill();
    }
    return;
  }
  // flamme (par défaut) : petite au début, plus haute et plus vive à mesure que la note est tenue
  const flicker = 0.88 + 0.12 * Math.sin(now / 70 + seed);
  const h = Math.min(space, (12 + 46 * k)) * flicker;
  const fw = Math.max(6, w * (0.55 + 0.25 * k));
  const g = ctx.createLinearGradient(0, baseY, 0, baseY - h);
  g.addColorStop(0, rgba(mix(color, [255, 255, 255], 0.55), 0.35 + 0.4 * k));
  g.addColorStop(0.55, rgba(color, 0.22 + 0.3 * k));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - fw / 2, baseY);
  ctx.quadraticCurveTo(cx - fw / 2, baseY - h * 0.55, cx, baseY - h);
  ctx.quadraticCurveTo(cx + fw / 2, baseY - h * 0.55, cx + fw / 2, baseY);
  ctx.closePath();
  ctx.fill();
}

// ——— Réglage global des effets du petit clavier (appliqué par la coquille de l'application) ———
const config = { enabled: true, style: 'flame', animations: true, color: [139, 92, 246], hit: [52, 211, 153] };
const listeners = new Set();
/** Réglages des effets : { enabled, style, animations, color, hit } (couleurs [r, g, b]). */
export function setKeyEffects(patch) {
  Object.assign(config, patch);
  for (const l of listeners) l(config);
}
export function keyEffects() { return config; }
export function onKeyEffects(fn) { listeners.add(fn); return () => listeners.delete(fn); }
/** Les effets sont-ils visibles ? (activés et animations permises) */
export const effectsActive = (c = config) => Boolean(c.enabled && c.animations && EFFECT_IDS.includes(c.style));
