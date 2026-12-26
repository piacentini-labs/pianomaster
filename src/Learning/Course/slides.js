// PianoMaster — Cours guidé : découpage d'une leçon en étapes (fonctions pures, testées)
// Chaque leçon existante (objectif, explication, démonstrations, erreurs fréquentes, exercices) devient un cours en
// étapes, comme avec un professeur : présentation → explications illustrées (un paragraphe à la fois) → démonstration
// à écouter et à regarder → erreurs à éviter → à vous de jouer → récapitulatif et suite.
// Chaque étape porte le texte à lire à voix haute (narration) : le même que celui affiché (sous-titres), rien d'inventé.
// Les illustrations écrites à la main (illustrations.js) remplacent l'illustration par défaut quand elles existent.

import { i18n, REFERENCE, tx } from '../../Core/I18n/i18n.js';
import { ILLUSTRATIONS } from './illustrations.js';

const BLOCK = /<(p|table|ul|ol|div|h3|h4|blockquote)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi;
const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&rsquo;': '’' };

/** Texte brut d'un fragment HTML (cellules de tableau séparées, lignes terminées par un point). */
export function plainText(html = '') {
  return String(html)
    .replace(/<\/(td|th)>/gi, ', ')
    .replace(/<\/(tr|li|p|h3|h4)>/gi, '. ')
    .replace(/<br\s*\/?>/gi, '. ')
    .replace(/<[^>]+>/g, '')
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m] ?? ' ')
    .replace(/([,:;])\s*\./g, '$1')
    .replace(/\.\s*\./g, '.')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/,$/, '.');
}

/** Texte prononçable hors du français : mêmes symboles, mots du catalogue ; les règles propres au français ne s'appliquent pas. */
function spokenElsewhere(text) {
  const say = (word) => () => ` ${word} `;
  return String(text)
    .replace(/𝄪/g, say(tx('double dièse'))).replace(/𝄫/g, say(tx('double bémol')))
    .replace(/♯/g, say(tx('dièse'))).replace(/♭/g, say(tx('bémol'))).replace(/♮/g, say(tx('bécarre')))
    .replace(/\bbpm\b/gi, say(tx('battements par minute'))).replace(/\bD\.C\./g, 'da capo').replace(/\bD\.S\./g, 'dal segno')
    .replace(/½/g, say(tx('un demi'))).replace(/¼/g, say(tx('un quart'))).replace(/≈/g, say(tx('environ')))
    .replace(/[<>]/g, '').replace(/\s*→\s*/g, `, ${tx('puis')} `).replace(/\s+–\s+/g, ', ').replace(/–/g, ' ')
    .replace(/\s+/g, ' ').replace(/ ([.,;:!?)])/g, '$1').trim();
}

/** Texte prononçable : symboles musicaux et abréviations dits en mots (la voix ne lit pas « ♯ » ou « ≈ »). */
export function speechText(text = '') {
  if (i18n.language !== REFERENCE) return spokenElsewhere(text);
  return String(text)
    .replace(/𝄪/g, ' double dièse').replace(/𝄫/g, ' double bémol')
    .replace(/♯/g, ' dièse').replace(/♭/g, ' bémol').replace(/♮/g, ' bécarre')
    .replace(/\b(\d+)\s*bpm\b/gi, '$1 battements par minute').replace(/\bbpm\b/gi, 'battements par minute')
    .replace(/\b1er\b/g, 'premier').replace(/\b1re\b/g, 'première').replace(/\b([2-9]|1[0-2])e\b/g, (m, n) => ['', '', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième', 'dixième', 'onzième', 'douzième'][Number(n)])
    .replace(/\bD\.C\./g, 'da capo').replace(/\bD\.S\./g, 'dal segno').replace(/\b(\d+)\/(\d+)\b/g, '$1 sur $2')
    .replace(/\bT\s*–\s*/g, 'ton, ').replace(/(ton, |^|: )½\s*–?\s*/g, '$1demi-ton, ').replace(/demi-ton, ([.;]|$)/g, 'demi-ton$1').replace(/\bex\./gi, 'par exemple')
    .replace(/[<>]/g, '').replace(/≈/g, 'environ ').replace(/½/g, 'un demi').replace(/¼/g, 'un quart')
    .replace(/\s+–\s+/g, ', ').replace(/–/g, ' ').replace(/→/g, ', puis ')
    .replace(/\be\.g\./gi, 'par exemple').replace(/\bcf\./gi, 'voir')
    .replace(/\s+/g, ' ')
    .trim();
}

// Allemand : « die 7. Note », « z. B. C » — un point après un nombre ou une abréviation ne finit pas la phrase
// Espagnol : une phrase peut commencer par « ¿ » ou « ¡ » ; « J. S. Bach » n'est pas coupé
const SENTENCE_END = i18n.language === 'pt' ? /(?<=[.!?…])(?<!(?<!\p{L})(?:[JSKW]|ex|n|op|pág)\.)\s+(?=[A-ZÀ-ÖØ-Ý«(0-9])/u : i18n.language === 'it' ? /(?<=[.!?…])(?<!(?<!\p{L})(?:[JSKW]|es|n|op|pag|cfr)\.)\s+(?=[A-ZÀ-ÖØ-Ý«(0-9])/u : i18n.language === 'es' ? /(?<=[.!?…])(?<!(?<!\p{L})[JS]\.)\s+(?=[A-ZÀ-ÖØ-Ý«¿¡(0-9])/u : i18n.language === 'de' ? /(?<=[.!?…]|[.!?…]“)(?<!(?:\d|(?<!\p{L})(?:z|B|bzw|ca|Nr|d|h|Min))\.)\s+(?=[A-ZÀ-ÖØ-Ý„(0-9])/u : /(?<=[.!?…])\s+(?=[A-ZÀ-ÖØ-Ý«(0-9])/u;

/** Phrases d'un texte (narration phrase par phrase : pause, reprise et surlignage précis). */
export function sentences(text = '') {
  return String(text).split(SENTENCE_END).map((x) => x.trim()).filter(Boolean);
}

/** Blocs d'une explication : paragraphes, tableaux, listes. Un bloc très court qui annonce la suite (« : ») y est joint. */
export function lessonBlocks(html = '') {
  const raw = String(html).match(BLOCK) || (plainText(html) ? [String(html)] : []);
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    let h = raw[i];
    while (i + 1 < raw.length && /:\s*$/.test(plainText(h)) && plainText(h).length < 120) h += raw[++i];
    out.push({ html: h, text: plainText(h) });
  }
  return out.filter((b) => b.text);
}

/** Phrases clés (celles qui contiennent un terme mis en valeur) : base du récapitulatif, au plus `max`. */
export function keySentences(html = '', max = 4) {
  const out = [];
  for (const b of lessonBlocks(html)) {
    const strongs = [...b.html.matchAll(/<strong>([\s\S]*?)<\/strong>/gi)].map((m) => plainText(m[1]));
    if (!strongs.length) continue;
    for (const s of sentences(b.text)) if (strongs.some((t) => t && s.includes(t)) && !out.includes(s)) out.push(s);
  }
  return out.slice(0, max);
}

/** Notes d'une démonstration (sans les silences). */
const demoPitches = (d) => (d?.notes || []).map((n) => n[0]).filter((p) => p != null);

/** Illustration par défaut : le clavier de la leçon, notes de la première démonstration repérées et nommées (null sans notes). */
export function defaultIllustration(lesson) {
  const [low, high] = lesson.range || [48, 84];
  const pitches = [...new Set(demoPitches(lesson.demo?.[0]))].filter((p) => p >= low && p <= high);
  // sans notes à montrer, un clavier vide n'expliquerait rien : pas d'illustration (le texte prend toute la largeur)
  if (!pitches.length) return null;
  return { type: 'keyboard', low, high, marks: Object.fromEntries(pitches.map((p) => [p, 'mark-scale'])), names: pitches, caption: '' };
}

/**
 * Étapes du cours d'une leçon.
 * @returns {{ id: string, kind: 'intro'|'explain'|'demo'|'mistakes'|'practice'|'recap', title: string, html: string,
 *   speech: string, illustration: object|null, demo?: number }[]}
 */
export function lessonSlides(lesson, { mistakes = [], illustrations = ILLUSTRATIONS } = {}) {
  const custom = illustrations[lesson.id] || {};
  const base = defaultIllustration(lesson);
  const blocks = lessonBlocks(lesson.explain);
  const slides = [];
  slides.push({
    id: 'intro', kind: 'intro', title: tx('Présentation'),
    html: `<p class="lead">${escText(lesson.objective || '')}</p>`,
    speech: speechText(tx`Leçon : ${lesson.title}. Ce que vous allez apprendre : ${lesson.objective || ''}`),
    illustration: custom.intro || base,
  });
  blocks.forEach((b, i) => slides.push({
    id: `explain-${i}`, kind: 'explain', title: blocks.length > 1 ? tx`Explication ${i + 1} / ${blocks.length}` : tx('Explication'),
    html: b.html, speech: speechText(b.text), illustration: custom.explain?.[i] || base,
  }));
  (lesson.demo || []).forEach((d, i) => slides.push({
    id: `demo-${i}`, kind: 'demo', title: (lesson.demo.length > 1 ? tx`Démonstration ${i + 1} / ${lesson.demo.length}` : tx('Démonstration')),
    html: `<p class="lead">${tx`Écoutez et regardez : <strong>${escText(d.label)}</strong>. Les touches s'allument au moment où elles sonnent. Réécoutez autant de fois que vous voulez, plus lentement si besoin.`}</p>`,
    speech: speechText(tx`Écoutez bien l'exemple : ${d.label}. Regardez les touches : elles s'allument au moment où elles sonnent.`),
    illustration: { ...(base || { low: (lesson.range || [48, 84])[0], high: (lesson.range || [48, 84])[1] }), ...(custom.demo?.[i] || {}), type: 'keyboard', marks: {}, names: [] }, demo: i,
  }));
  if (mistakes.length) {
    slides.push({
      id: 'mistakes', kind: 'mistakes', title: tx('Attention'),
      html: `<p>${tx`Les erreurs les plus fréquentes sur cette notion :`}</p><ul>${mistakes.map((m) => `<li>${escText(m)}</li>`).join('')}</ul>`,
      speech: speechText(tx`Attention aux erreurs les plus fréquentes. ${mistakes.join(' ')}`),
      illustration: custom.mistakes || null,
    });
  }
  slides.push({
    id: 'practice', kind: 'practice', title: tx('À vous de jouer'),
    html: `<p class="lead">${tx`C'est à vous ! L'exercice est juste en dessous : répondez ou jouez chaque étape. Chaque erreur est expliquée, et vous pouvez demander un indice.`}</p>`,
    speech: tx('C\'est à vous ! Faites l\'exercice juste en dessous. Chaque erreur est expliquée, et vous pouvez demander un indice.'),
    illustration: null,
  });
  const keys = keySentences(lesson.explain);
  slides.push({
    id: 'recap', kind: 'recap', title: tx('Récapitulatif'),
    html: `<p>${tx`<strong>Ce qu'il faut retenir :</strong>`}</p><ul>${(keys.length ? keys : [plainText(lesson.objective || '')]).map((k) => `<li>${escText(k)}</li>`).join('')}</ul>`,
    speech: speechText(tx`Pour résumer. ${(keys.length ? keys : [lesson.objective || '']).join(' ')}`),
    illustration: custom.recap || base,
  });
  // textes écrits pour l'oral (leçon.oral[étape]) : le professeur reformule au lieu de lire l'écran mot à mot
  for (const sl of slides) if (lesson.oral?.[sl.id]) sl.speech = speechText(lesson.oral[sl.id]);
  return slides;
}

function escText(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
