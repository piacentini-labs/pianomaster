// PianoMaster — Thèmes
// Toutes les couleurs de l'interface sont des « jetons » CSS. Chaque thème en fournit un jeu complet ;
// l'utilisateur peut remplacer n'importe quel jeton (Paramètres › Apparence), exporter et importer son thème.

import { tx } from '../../Core/I18n/i18n.js';

export const TOKENS = [
  { id: '--accent', label: tx('Couleur principale'), group: tx('Interface') },
  { id: '--accent-2', label: tx('Couleur secondaire (dégradés)'), group: tx('Interface') },
  { id: '--bg', label: tx('Fond de l\'application'), group: tx('Interface') },
  { id: '--bg-elev', label: tx('Panneaux'), group: tx('Interface') },
  { id: '--bg-elev-2', label: tx('Panneaux surélevés'), group: tx('Interface') },
  { id: '--border', label: tx('Bordures'), group: tx('Interface') },
  { id: '--text', label: tx('Texte'), group: tx('Interface') },
  { id: '--text-muted', label: tx('Texte secondaire'), group: tx('Interface') },
  { id: '--right-hand', label: tx('Main droite'), group: tx('Piano') },
  { id: '--left-hand', label: tx('Main gauche'), group: tx('Piano') },
  { id: '--accomp', label: tx('Accompagnement'), group: tx('Piano') },
  { id: '--played', label: tx('Notes jouées (vos touches)'), group: tx('Piano') },
  { id: '--success', label: tx('Réussite'), group: tx('Piano') },
  { id: '--danger', label: tx('Erreur'), group: tx('Piano') },
  { id: '--warning', label: tx('Avertissement'), group: tx('Interface') },
  { id: '--waterfall-bg', label: tx('Fond des notes descendantes'), group: tx('Piano') },
  { id: '--key-white', label: tx('Touches blanches'), group: tx('Piano') },
  { id: '--key-black', label: tx('Touches noires'), group: tx('Piano') },
];

const dark = {
  '--bg-elev-3': '#232946',
  '--surface-hover': 'rgba(255,255,255,0.05)',
  '--text-faint': '#6b7396',
  '--grid-line': 'rgba(255,255,255,0.07)',
  '--lane': 'rgba(255,255,255,0.022)',
  '--shadow': tx('0 10px 30px rgba(0,0,0,0.35)'),
  '--accent-contrast': '#ffffff',
  '--key-white': '#f4f5fa',
  '--key-black': '#161925',
};

export const THEMES = {
  nuit: {
    label: tx('Nuit'), mode: 'dark',
    tokens: {
      ...dark, '--bg': '#0b0d17', '--bg-elev': '#121626', '--bg-elev-2': '#181d31', '--border': '#252b45', '--text': '#e9ebf8', '--text-muted': '#9aa2c6',
      '--accent': '#8b5cf6', '--accent-2': '#22d3ee', '--success': '#34d399', '--warning': '#fbbf24', '--danger': '#fb7185',
      '--right-hand': '#38bdf8', '--left-hand': '#f472b6', '--accomp': '#64748b', '--waterfall-bg': '#090b14',
    },
  },
  aurore: {
    label: tx('Aurore'), mode: 'dark',
    tokens: {
      ...dark, '--bg': '#120d14', '--bg-elev': '#1b1420', '--bg-elev-2': '#231a29', '--bg-elev-3': '#2d2134', '--border': '#352840', '--text': '#f6ecf2', '--text-muted': '#b9a3b8',
      '--accent': '#ff6b6b', '--accent-2': '#ffb347', '--success': '#5eead4', '--warning': '#fcd34d', '--danger': '#f43f5e',
      '--right-hand': '#ffb347', '--left-hand': '#c084fc', '--accomp': '#7c6a80', '--waterfall-bg': '#0f0a11',
    },
  },
  ocean: {
    label: tx('Océan'), mode: 'dark',
    tokens: {
      ...dark, '--bg': '#06141c', '--bg-elev': '#0b1d28', '--bg-elev-2': '#102633', '--bg-elev-3': '#163243', '--border': '#1b3647', '--text': '#e3f4f8', '--text-muted': '#8fb3c2',
      '--accent': '#14b8a6', '--accent-2': '#38bdf8', '--success': '#a3e635', '--warning': '#facc15', '--danger': '#fb7185',
      '--right-hand': '#38bdf8', '--left-hand': '#a3e635', '--accomp': '#4b6878', '--waterfall-bg': '#04101a',
    },
  },
  foret: {
    label: tx('Forêt'), mode: 'dark',
    tokens: {
      ...dark, '--bg': '#0c120d', '--bg-elev': '#131c15', '--bg-elev-2': '#19251c', '--bg-elev-3': '#213125', '--border': '#28392b', '--text': '#eaf3e9', '--text-muted': '#9db39f',
      '--accent': '#22c55e', '--accent-2': '#eab308', '--success': '#4ade80', '--warning': '#fbbf24', '--danger': '#f87171',
      '--right-hand': '#facc15', '--left-hand': '#4ade80', '--accomp': '#5b6d5d', '--waterfall-bg': '#090e0a',
    },
  },
  papier: {
    label: tx('Papier (clair)'), mode: 'light',
    tokens: {
      '--bg': '#f5f4f0', '--bg-elev': '#ffffff', '--bg-elev-2': '#f8f7f4', '--bg-elev-3': '#efede7', '--border': '#e3e0d8', '--text': '#1e2130', '--text-muted': '#5e6377',
      '--text-faint': '#9095a6', '--surface-hover': 'rgba(20,20,40,0.045)', '--accent': '#5b5bd6', '--accent-2': '#0ea5e9', '--accent-contrast': '#ffffff',
      '--success': '#059669', '--warning': '#d97706', '--danger': '#e11d48', '--right-hand': '#0ea5e9', '--left-hand': '#e11d74', '--accomp': '#94a3b8',
      '--waterfall-bg': '#1b1e2c', '--grid-line': 'rgba(255,255,255,0.08)', '--lane': 'rgba(255,255,255,0.025)', '--shadow': tx('0 8px 24px rgba(30,30,60,0.08)'),
      '--key-white': '#fbfbfd', '--key-black': '#1b1d27',
    },
  },
  creme: {
    label: tx('Crème (clair)'), mode: 'light',
    tokens: {
      '--bg': '#faf5ec', '--bg-elev': '#fffdf8', '--bg-elev-2': '#fbf6ee', '--bg-elev-3': '#f2eadc', '--border': '#e9dfcd', '--text': '#2b2420', '--text-muted': '#6f6359',
      '--text-faint': '#a0948a', '--surface-hover': 'rgba(60,40,20,0.05)', '--accent': '#c2410c', '--accent-2': '#d97706', '--accent-contrast': '#ffffff',
      '--success': '#15803d', '--warning': '#b45309', '--danger': '#be123c', '--right-hand': '#d97706', '--left-hand': '#7c3aed', '--accomp': '#a8a29e',
      '--waterfall-bg': '#231c18', '--grid-line': 'rgba(255,240,220,0.08)', '--lane': 'rgba(255,240,220,0.025)', '--shadow': tx('0 8px 24px rgba(60,40,20,0.08)'),
      '--key-white': '#fffdf7', '--key-black': '#211b17',
    },
  },
  contraste: {
    label: tx('Contraste élevé'), mode: 'dark',
    tokens: {
      ...dark, '--bg': '#000000', '--bg-elev': '#0a0a0a', '--bg-elev-2': '#141414', '--bg-elev-3': '#1f1f1f', '--border': '#ffffff', '--text': '#ffffff', '--text-muted': '#e6e6e6',
      '--text-faint': '#cccccc', '--accent': '#ffd400', '--accent-2': '#00e5ff', '--accent-contrast': '#000000', '--success': '#00ff7f', '--warning': '#ffd400', '--danger': '#ff3b3b',
      '--right-hand': '#00e5ff', '--left-hand': '#ff4dff', '--accomp': '#bdbdbd', '--waterfall-bg': '#000000', '--grid-line': 'rgba(255,255,255,0.25)', '--key-white': '#ffffff', '--key-black': '#000000',
    },
  },
  daltonien: {
    label: tx('Adapté daltonisme'), mode: 'dark',
    tokens: {
      ...dark, '--bg': '#0d0f16', '--bg-elev': '#141824', '--bg-elev-2': '#1a1f2e', '--border': '#2a3044', '--text': '#eef0f6', '--text-muted': '#a3a9bd',
      '--accent': '#0072b2', '--accent-2': '#56b4e9', '--success': '#009e73', '--warning': '#f0e442', '--danger': '#d55e00',
      '--right-hand': '#56b4e9', '--left-hand': '#e69f00', '--accomp': '#7a7f8c', '--waterfall-bg': '#0a0c12',
    },
  },
  classique: {
    label: tx('Classique (bois et bordeaux)'), mode: 'dark',
    tokens: {
      ...dark, '--bg': '#160f0c', '--bg-elev': '#1f1612', '--bg-elev-2': '#281d17', '--bg-elev-3': '#33251d', '--border': '#3d2c22', '--text': '#f4ebe1', '--text-muted': '#c2ab97',
      '--accent': '#b4233c', '--accent-2': '#d4a24c', '--success': '#7fbf6a', '--warning': '#e0a83a', '--danger': '#e2554f',
      '--right-hand': '#d4a24c', '--left-hand': '#c06c84', '--accomp': '#7d6a5c', '--waterfall-bg': '#110b09', '--key-white': '#f6efe1', '--key-black': '#140e0b',
    },
  },
  'piano-noir': {
    label: tx('Piano noir'), mode: 'dark',
    tokens: {
      ...dark, '--bg': '#050505', '--bg-elev': '#0e0e0f', '--bg-elev-2': '#161618', '--bg-elev-3': '#202023', '--border': '#2a2a2e', '--text': '#f5f5f5', '--text-muted': '#a8a8ad',
      '--accent': '#d4af37', '--accent-2': '#f3e5ab', '--accent-contrast': '#141414', '--success': '#5ed39b', '--warning': '#e9c46a', '--danger': '#ef5b5b',
      '--right-hand': '#e7c565', '--left-hand': '#9db4ff', '--accomp': '#6b6b70', '--waterfall-bg': '#030303', '--key-white': '#fafafa', '--key-black': '#0b0b0b',
    },
  },
  'piano-blanc': {
    label: tx('Piano blanc (clair)'), mode: 'light',
    tokens: {
      '--bg': '#ffffff', '--bg-elev': '#ffffff', '--bg-elev-2': '#f7f7f8', '--bg-elev-3': '#eeeef1', '--border': '#e4e4e9', '--text': '#111216', '--text-muted': '#55586a',
      '--text-faint': '#8e91a3', '--surface-hover': 'rgba(10,10,30,0.045)', '--accent': '#111216', '--accent-2': '#6b7280', '--accent-contrast': '#ffffff',
      '--success': '#0f9d58', '--warning': '#c77700', '--danger': '#d93025', '--right-hand': '#1a73e8', '--left-hand': '#c2185b', '--accomp': '#9aa0a6',
      '--waterfall-bg': '#f2f3f6', '--grid-line': 'rgba(0,0,0,0.08)', '--lane': 'rgba(0,0,0,0.025)', '--shadow': tx('0 8px 24px rgba(20,20,40,0.07)'),
      '--key-white': '#ffffff', '--key-black': '#15161a',
    },
  },
  pastel: {
    label: tx('Pastel (clair)'), mode: 'light',
    tokens: {
      '--bg': '#f7f3fb', '--bg-elev': '#fffdff', '--bg-elev-2': '#faf6fd', '--bg-elev-3': '#efe8f6', '--border': '#e6dcef', '--text': '#2a2433', '--text-muted': '#6c6280',
      '--text-faint': '#a198b3', '--surface-hover': 'rgba(80,40,120,0.05)', '--accent': '#9b7fd1', '--accent-2': '#7cc6c2', '--accent-contrast': '#ffffff',
      '--success': '#3fa37b', '--warning': '#d8973c', '--danger': '#d9627a', '--right-hand': '#6fa8dc', '--left-hand': '#e28fb7', '--accomp': '#b4adc2',
      '--waterfall-bg': '#2b2638', '--grid-line': 'rgba(255,255,255,0.08)', '--lane': 'rgba(255,255,255,0.025)', '--shadow': tx('0 8px 24px rgba(60,40,90,0.08)'),
      '--key-white': '#fffdff', '--key-black': '#2b2638',
    },
  },
  enfant: {
    label: tx('Enfant (coloré)'), mode: 'light',
    tokens: {
      '--bg': '#fff8e7', '--bg-elev': '#ffffff', '--bg-elev-2': '#fffaf0', '--bg-elev-3': '#ffeccc', '--border': '#ffd98a', '--text': '#2b2440', '--text-muted': '#5d5378',
      '--text-faint': '#9a90b5', '--surface-hover': 'rgba(255,170,0,0.10)', '--accent': '#ff6b35', '--accent-2': '#4cc9f0', '--accent-contrast': '#ffffff',
      '--success': '#2ec27e', '--warning': '#f5a623', '--danger': '#e63946', '--right-hand': '#4cc9f0', '--left-hand': '#f72585', '--accomp': '#a3a3c2',
      '--waterfall-bg': '#1f1a3a', '--grid-line': 'rgba(255,255,255,0.10)', '--lane': 'rgba(255,255,255,0.03)', '--shadow': tx('0 8px 24px rgba(255,140,0,0.12)'),
      '--key-white': '#ffffff', '--key-black': '#1f1a3a',
    },
  },
};

// Contraste WCAG AA (texte normal : 4,5:1). Le texte atténué et le texte des boutons principaux étaient sous ce seuil
// dans la plupart des thèmes (2.2). Seule la valeur par défaut d'un jeton insuffisant est relevée ; une couleur
// personnalisée par l'utilisateur reste prioritaire (appliquée après ces valeurs).
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminance = (hex) => {
  const c = channels(hex).map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
/** Rapport de contraste WCAG entre deux couleurs hexadécimales. */
export const contrastRatio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
/** Éclaircit (fond sombre) ou assombrit (fond clair) `fg` jusqu'à `min` sur tous les fonds donnés. */
export function readableOn(fg, backgrounds, min = 4.5) {
  if (!isHex(fg) || !backgrounds.every(isHex)) return fg;
  const ok = (c) => backgrounds.every((b) => contrastRatio(c, b) >= min);
  if (ok(fg)) return fg;
  const target = luminance(backgrounds[0]) < 0.18 ? '#ffffff' : '#000000';
  const from = channels(fg);
  const to = channels(target);
  for (let t = 0.02; t <= 1; t += 0.02) {
    const c = '#' + from.map((x, i) => Math.round(x + (to[i] - x) * t).toString(16).padStart(2, '0')).join('');
    if (ok(c)) return c;
  }
  return target;
}
for (const theme of Object.values(THEMES)) {
  const t = theme.tokens;
  if (isHex(t['--text-faint'])) t['--text-faint'] = readableOn(t['--text-faint'], [t['--bg'], t['--bg-elev'], t['--bg-elev-2']].filter(Boolean));
  if (t['--accent'] && t['--accent-contrast']) t['--accent-contrast'] = readableOn(t['--accent-contrast'], [t['--accent']]);
}

/** Thème « Automatique » : suit le mode clair / sombre de Windows (Papier ou Nuit). */
export const AUTO_THEME = { id: 'auto', label: tx('Automatique (comme le système)') };
const systemDark = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(tx('(prefers-color-scheme: dark)')).matches : true);

export function resolveTheme(settings) {
  let id = settings.accessibility?.highContrast ? 'contraste' : settings.interface.theme;
  if (id === 'auto') id = systemDark() ? 'nuit' : 'papier';
  const theme = THEMES[id] || THEMES.nuit;
  // notes jouées : couleur dédiée (par défaut, celle de l'accent du thème)
  return { id, mode: theme.mode, tokens: { '--played': theme.tokens['--accent'], ...theme.tokens, ...(settings.interface.customColors || {}) } };
}

/** Windows demande-t-il moins d'animations (Paramètres › Accessibilité › Effets visuels › Effets d'animation) ? */
export const systemReducedMotion = () => Boolean(globalThis.matchMedia?.(tx('(prefers-reduced-motion: reduce)')).matches);
/** Animations permises : réglage « Animations », réglage « Réduire les animations » et préférence du système. */
export const motionAllowed = (settings) => Boolean(settings.interface.animations) && !settings.accessibility?.reduceMotion && !systemReducedMotion();

export function applyTheme(settings, root = document.documentElement) {
  const t = resolveTheme(settings);
  for (const [k, v] of Object.entries(t.tokens)) root.style.setProperty(k, v);
  root.dataset.mode = t.mode;
  root.dataset.theme = t.id;
  root.style.setProperty('--radius', `${settings.interface.radius}px`);
  root.style.setProperty('--font-scale', String(settings.interface.fontScale));
  root.style.zoom = String(settings.accessibility.zoom);
  root.classList.toggle('reduce-motion', !motionAllowed(settings));
  root.classList.toggle('compact', settings.interface.density === 'compact');
  return t;
}
