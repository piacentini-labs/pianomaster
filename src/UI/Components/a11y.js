// PianoMaster — Accessibilité commune à toutes les pages (navigation au clavier, lecteurs d'écran), sans modifier
// chaque page : les éléments cliquables qui ne sont pas des boutons (lignes de la bibliothèque, leçons, morceaux…)
// deviennent atteignables avec Tab et activables avec Entrée / Espace ; les boutons réduits à une icône et les champs
// sans étiquette reçoivent un nom lisible (info-bulle, libellé de la ligne) ; Entrée / Espace sur un élément atteint AU CLAVIER l'active sans déclencher en
// plus les raccourcis de la page (lecture, rythme tapé, notes du clavier d'ordinateur). Un clic de souris ne change
// rien aux raccourcis (le focus laissé par la souris n'est pas « visible »).

import { tx } from '../../Core/I18n/i18n.js';

/** Éléments cliquables rendus accessibles au clavier (jamais les boutons, liens et champs, déjà accessibles). */
export const CLICKABLE = [
  '.lesson[data-lesson]', '.lesson[data-go]', '[data-piece]:not(button)', '.trow[data-id]', '.pcard[data-id]',
  '.piece-mini', 'span[data-open]', '.track-row[data-piece]', '.coach-card[data-card]', '.coach-card[data-prog]',
].join(', ');
const NATIVE = tx('button, a[href], input, select, textarea, summary');
const ACTIVABLE = `${NATIVE}, [role="button"], [role="tab"], [role="switch"], [role="option"]`;
const FIELDS = tx('input:not([type="hidden"]), select, textarea');

/**
 * Nom lisible d'un champ que rien n'étiquette (2.2 : 30 champs sans nom relevés dans l'arbre d'accessibilité de
 * Chromium) : son info-bulle, le libellé de sa ligne de réglage, l'info-bulle de son groupe, ou la première option
 * « Tous les… » d'une liste de filtres. Chaîne vide si aucun texte fiable : le gabarit doit alors porter aria-label.
 */
export function fieldName(el) {
  const own = el.getAttribute('title') || el.dataset?.tip;
  if (own) return own;
  const row = el.closest('.set-row')?.querySelector('.lbl strong')?.textContent.trim();
  if (row) return row;
  const group = el.parentElement?.getAttribute('title');
  if (group) return group.split(/ \(|\. /)[0].trim();
  const first = el.tagName === 'SELECT' ? el.options[0] : null;
  if (first && first.value === '' && new RegExp(`^(${tx('Tous|Toutes|Toute|Tout')})\\b`).test(first.textContent.trim())) return first.textContent.trim();
  return '';
}

/** Rend accessibles les éléments de `root` (et `root` lui-même). Idempotent. */
export function enhance(root) {
  if (!(root instanceof Element)) return;
  const list = [...(root.matches(CLICKABLE) ? [root] : []), ...root.querySelectorAll(CLICKABLE)];
  for (const el of list) {
    if (el.matches(NATIVE) || el.dataset.a11y) continue;
    el.dataset.a11y = 'click';
    if (!el.hasAttribute('tabindex')) el.tabIndex = el.hasAttribute('data-locked') ? -1 : 0;
    if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
    if (el.hasAttribute('data-locked')) el.setAttribute('aria-disabled', 'true');
  }
  const buttons = [...(root.matches('button') ? [root] : []), ...root.querySelectorAll('button')];
  for (const b of buttons) {
    if (b.hasAttribute('aria-label') || b.textContent.trim()) continue;
    const name = b.getAttribute('title') || b.dataset.tip;
    if (name) b.setAttribute('aria-label', name);
  }
  // champs : une étiquette vide (interrupteur <label class="switch">) ne compte pas
  const fields = [...(root.matches(FIELDS) ? [root] : []), ...root.querySelectorAll(FIELDS)];
  for (const f of fields) {
    if (f.hasAttribute('aria-label') || f.hasAttribute('aria-labelledby') || [...(f.labels || [])].some((l) => l.textContent.trim())) continue;
    const name = fieldName(f);
    if (name) f.setAttribute('aria-label', name);
  }
}

/** La touche vise-t-elle un élément atteint au clavier (et non laissé en focus par un clic de souris) ? */
export function keyboardActivation(e) {
  if (e.key !== 'Enter' && e.key !== ' ') return null;
  const t = e.target instanceof Element ? e.target : null;
  if (!t || !t.matches(ACTIVABLE) && t.dataset.a11y !== 'click') return null;
  if (t.matches('input, select, textarea')) return null;
  let visible = true;
  try { visible = t.matches(':focus-visible'); } catch { /* navigateur sans :focus-visible */ }
  return visible || t.dataset.a11y === 'click' ? t : null;
}

/** Installe l'accessibilité sur tout le document (une fois, au démarrage). */
export function installA11y(doc = document) {
  enhance(doc.body);
  let pending = new Set();
  const flush = () => {
    const nodes = pending;
    pending = new Set();
    for (const n of nodes) if (n.isConnected) enhance(n);
  };
  new MutationObserver((records) => {
    const first = pending.size === 0;
    for (const r of records) for (const n of r.addedNodes) if (n.nodeType === 1) pending.add(n);
    if (first && pending.size) requestAnimationFrame(flush);
  }).observe(doc.body, { childList: true, subtree: true });
  // capture au niveau du document : avant les raccourcis de l'application (écoutés sur window)
  const onKey = (e) => {
    const t = keyboardActivation(e);
    if (!t) return;
    e.stopPropagation();
    if (t.dataset.a11y === 'click') {
      e.preventDefault();
      if (e.type === 'keydown' && !e.repeat && t.getAttribute('aria-disabled') !== 'true') t.click();
    }
    // boutons natifs : le navigateur les active lui-même (pas de preventDefault)
  };
  doc.addEventListener('keydown', onKey);
  doc.addEventListener('keyup', onKey);
}
