// PianoMaster — Variantes contrôlées des exercices (2.0, fonctions pures, testées)
//
// Pourquoi : les leçons du parcours avaient une graine FIXE (« Do, Ré, Mi » = graine 11 : toujours la même série),
// « Réessayer » un défi rejouait exactement le même exercice, et la « nouvelle variante » d'une gamme changeait de
// TONALITÉ (Do → Sol), ce qui introduisait une notion non apprise (fa dièse).
//
// Principe : chaque exercice appartient à une FAMILLE (même type, mêmes notes possibles, même main, même tonalité, même
// niveau). Une famille possède une BANQUE finie de variantes qui ne changent que l'ordre, le motif, le sens ou la série
// tirée (graine) — jamais les notes autorisées, la main, la tonalité ni le niveau. Le choix d'une variante :
//   - évite les variantes faites récemment (historique réel des séances, VARIANT_RULES.avoidRecent) ;
//   - n'est jamais la même deux fois de suite si une autre existe ;
//   - quand toute la banque a été faite récemment, reprend la variante la plus ancienne et le signale (« renouvellement ») ;
//   - est reproductible avec une graine fournie (tests, comparaison), variée sinon.
// La banque n'est pas « infinie » : elle est finie, extensible (ajouter des motifs, des formes) et renouvelée.

import { tx } from '../../Core/I18n/i18n.js';
import { normalizeSpec, FIVE_PATTERNS, SCALE_SHAPES, ARPEGGIO_SHAPES, readingPool } from './generator.js';

export const VARIANT_RULES = Object.freeze({
  avoidRecent: 6, // variantes récentes de la même famille à éviter
  seedBank: 24, // séries tirées (graine) par famille d'exercice « aléatoire »
  motifBank: 12, // séries « par motifs » (lecture)
});

/** Champs qui définissent la variante (tout le reste définit la famille). */
const VARIANT_FIELDS = ['seed', 'pattern', 'shape', 'motifs', 'variantKey', 'variantLabel', 'title', 'challengeTag'];
const SEEDED = new Set(['reading', 'rhythm', 'sight', 'intervals', 'accompanied']);

function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h || 1;
}
function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Identité de la famille d'un exercice (sans les champs de variante ni le tempo). */
export function familyOf(spec) {
  const s = normalizeSpec(spec || {});
  const pool = s.type === 'reading' ? readingPool(s).join('.') : '';
  return [s.type, s.key, s.scale || '', s.minor ? 'm' : '', s.hands, s.level ?? '', s.octaves ?? '', s.length ?? '', s.prog || '', s.span || '', s.fingerSet || '', pool].join('|');
}

/** Clé d'une variante (sert à l'historique) ; reconstituée pour les séances antérieures à la 2.0. */
export function variantKeyOf(spec) {
  const s = normalizeSpec(spec || {});
  if (s.variantKey) return s.variantKey;
  if (s.type === 'fiveFinger') return `motif:${FIVE_PATTERNS[s.pattern] ? s.pattern : 'monte-descend'}`;
  if (s.type === 'scale') return `forme:${SCALE_SHAPES[s.shape] ? s.shape : 'montee-descente'}`;
  if (s.type === 'arpeggio') return `forme:${ARPEGGIO_SHAPES[s.shape] ? s.shape : 'montee-descente'}`;
  if (SEEDED.has(s.type)) return `${s.motifs ? 'motifs' : 'serie'}:${s.seed ?? 1}`;
  return 'unique';
}

/**
 * Banque de variantes d'une famille : [{ key, label, fields }]. `fields` est fusionné dans la spécification.
 * Lecture : séries tirées au hasard + séries « par motifs » (à partir de trois notes). Positions de cinq doigts : les
 * motifs de FIVE_PATTERNS. Gammes (une octave) : les formes de SCALE_SHAPES. Autres exercices : une seule forme.
 */
export function variantBank(spec, rules = VARIANT_RULES) {
  const s = normalizeSpec(spec || {});
  const fam = familyOf(s);
  if (s.type === 'fiveFinger' && (s.span || 5) === 5) return Object.entries(FIVE_PATTERNS).map(([id, p]) => ({ key: `motif:${id}`, label: p.label, fields: { pattern: id } }));
  if (s.type === 'scale') {
    const shapes = (s.octaves || 1) > 1 || s.scale === 'chromatic' ? ['montee-descente', 'descente-montee'] : Object.keys(SCALE_SHAPES);
    return shapes.map((id) => ({ key: `forme:${id}`, label: SCALE_SHAPES[id], fields: { shape: id } }));
  }
  if (s.type === 'arpeggio') return Object.keys(ARPEGGIO_SHAPES).map((id) => ({ key: `forme:${id}`, label: ARPEGGIO_SHAPES[id], fields: { shape: id } }));
  if (SEEDED.has(s.type)) {
    const base = hash(fam);
    const seeds = Array.from({ length: rules.seedBank }, (_, k) => ((base + k * 7919) % 99991) + 1);
    const out = seeds.map((seed, k) => ({ key: `serie:${seed}`, label: tx`série ${k + 1}`, fields: { seed, motifs: false } }));
    if (s.type === 'reading' && new Set(readingPool(s)).size >= 3) {
      for (let k = 0; k < rules.motifBank; k++) {
        const seed = ((base + 104729 + k * 6113) % 99991) + 1;
        out.push({ key: `motifs:${seed}`, label: tx`motifs mélodiques ${k + 1}`, fields: { seed, motifs: true } });
      }
    }
    return out;
  }
  return [{ key: 'unique', label: tx('forme unique'), fields: {} }];
}

/** Variantes déjà faites d'une famille, des plus récentes aux plus anciennes (séances : récentes d'abord). */
export function recentVariantKeys(sessions, spec) {
  const fam = familyOf(spec);
  const out = [];
  for (const s of sessions) {
    const ex = typeof s.exercise === 'string' ? safeParse(s.exercise) : s.exercise;
    if (!ex?.type || s.mode === 'listen') continue;
    if (familyOf(ex) !== fam) continue;
    out.push(variantKeyOf(ex));
  }
  return out;
}
function safeParse(v) { try { return JSON.parse(v); } catch { return null; } }

/**
 * Choisit une variante pour un nouvel essai. `recent` : clés récentes (récentes d'abord) ; `seed` : graine du choix
 * (reproductible) ; `exclude` : clés à ne jamais reprendre maintenant (ex. la variante qui vient d'échouer).
 * Retourne { spec, key, label, renewal, limited, bankSize, fresh }.
 */
export function chooseVariant(spec, recent = [], { seed = 1, exclude = [], rules = VARIANT_RULES } = {}) {
  const s = normalizeSpec(spec || {});
  const bank = variantBank(s, rules);
  const recentSet = new Set(recent.slice(0, rules.avoidRecent));
  const last = recent[0] ?? null;
  const avoid = new Set([...exclude]);
  let pool = bank.filter((v) => !recentSet.has(v.key) && !avoid.has(v.key));
  let renewal = false;
  if (!pool.length) {
    // banque épuisée récemment : la variante la moins récente, jamais la dernière (si une autre existe)
    renewal = bank.length > 1;
    const order = [...bank].filter((v) => !avoid.has(v.key)).sort((a, b) => rank(recent, b.key) - rank(recent, a.key));
    pool = order.filter((v) => v.key !== last).slice(0, 1);
    if (!pool.length) pool = bank.slice(0, 1);
  }
  const r = rng(seed);
  const pick = pool[Math.floor(r() * pool.length)];
  const clean = Object.fromEntries(Object.entries(spec || {}).filter(([k]) => !['seed', 'pattern', 'shape', 'motifs', 'variantKey', 'variantLabel'].includes(k)));
  const next = { ...clean, ...pick.fields, variantKey: pick.key, variantLabel: pick.label };
  return { spec: next, key: pick.key, label: pick.label, renewal, limited: bank.length === 1, bankSize: bank.length, fresh: pool.length };
}
function rank(recent, key) { const i = recent.indexOf(key); return i < 0 ? Infinity : i; }

/** Texte affiché quand la banque de variantes est limitée ou renouvelée (jamais de répétition sans avertissement). */
export function variantNotice(choice) {
  if (!choice) return '';
  if (choice.limited) return tx('Cet exercice n\'existe que sous une forme : il est identique à la fois précédente.');
  if (choice.renewal) return tx`Vous avez déjà fait récemment les ${choice.bankSize} variantes de cet exercice : la plus ancienne revient.`;
  return '';
}

export { VARIANT_FIELDS };
