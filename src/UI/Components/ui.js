// PianoMaster — Composants d'interface (notifications, fenêtres, badges, graphiques)

import { tx, COLON, PERCENT } from '../../Core/I18n/i18n.js';
import { icon } from '../Icons/icons.js';
import { levelLabel } from '../../MIDI/Library/analysis.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// ——— Notifications discrètes ———
export function toast(message, { kind = 'info', timeout = 3800, action = null } = {}) {
  const root = document.getElementById('toasts');
  const ic = { success: 'check', error: 'alert', warning: 'alert', info: 'info' }[kind] || 'info';
  const node = el(`<div class="toast ${kind}" role="status">${icon(ic, 18)}<div class="msg">${esc(message)}</div></div>`);
  if (action) {
    const b = el(`<button class="btn sm">${esc(action.label)}</button>`);
    b.onclick = () => { action.run(); close(); };
    node.append(b);
  }
  const x = el(`<button class="icon-btn sm" title="${tx`Fermer`}" aria-label="${tx`Fermer`}">${icon('x', 14)}</button>`);
  x.onclick = () => close();
  node.append(x);
  root.append(node);
  let timer = setTimeout(close, timeout);
  node.onmouseenter = () => clearTimeout(timer);
  node.onmouseleave = () => { timer = setTimeout(close, 1500); };
  function close() {
    clearTimeout(timer);
    node.classList.add('out');
    setTimeout(() => node.remove(), 220);
  }
  return close;
}

// ——— Fenêtres modales ———
let modalCount = 0;
export function modal({ title, body = '', actions = [], wide = false, icon: ic = null, onClose = null }) {
  const root = document.getElementById('modal-root');
  const titleId = `modal-title-${++modalCount}`;
  const opener = document.activeElement;
  const back = el(`<div class="modal-back"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
    <div class="modal-head">${ic ? `<span class="stat-ic">${icon(ic, 20)}</span>` : ''}<h3 id="${titleId}">${esc(title)}</h3><button class="icon-btn" data-x title="${tx`Fermer`}" aria-label="${tx`Fermer`}">${icon('x', 16)}</button></div>
    <div class="modal-body"></div><div class="modal-foot"></div></div></div>`);
  const bodyEl = back.querySelector('.modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body; else bodyEl.append(body);
  const foot = back.querySelector('.modal-foot');
  if (!actions.length) foot.remove();
  let closed = false;
  const close = (value) => {
    if (closed) return;
    closed = true;
    back.remove();
    document.removeEventListener('keydown', onKey, true);
    // le focus revient là où il était (navigation au clavier, lecteurs d'écran)
    if (opener?.isConnected && typeof opener.focus === 'function' && !document.querySelector('.modal-back')) opener.focus({ preventScroll: true });
    onClose?.(value);
  };
  for (const a of actions) {
    const b = el(`<button class="btn ${a.kind || ''}">${a.icon ? icon(a.icon, 16) : ''}${esc(a.label)}</button>`);
    b.onclick = async () => {
      const r = a.run ? await a.run(bodyEl) : a.value;
      if (r !== false) close(r ?? a.value);
    };
    foot.append(b);
  }
  back.querySelector('[data-x]').onclick = () => close(null);
  back.addEventListener('mousedown', (e) => { if (e.target === back) close(null); });
  const onKey = (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(null); }
    // Tab reste dans la fenêtre ouverte
    if (e.key === 'Tab' && root.lastElementChild === back) {
      const f = [...back.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
    }
  };
  document.addEventListener('keydown', onKey, true);
  root.append(back);
  // focus immédiat : aucune frappe n'est perdue entre l'ouverture de la fenêtre et la saisie
  back.querySelector('input, select, textarea, .btn.primary')?.focus();
  return { close, body: bodyEl, root: back };
}

export function confirmDialog(title, text, { okLabel = tx('Confirmer'), danger = false } = {}) {
  return new Promise((resolve) => {
    modal({
      title, body: `<p>${text}</p>`, icon: danger ? 'alert' : 'info',
      actions: [{ label: tx('Annuler'), kind: 'ghost', value: false }, { label: okLabel, kind: danger ? 'danger' : 'primary', value: true }],
      onClose: (v) => resolve(Boolean(v)),
    });
  });
}

export function promptDialog(title, label, value = '') {
  return new Promise((resolve) => {
    const m = modal({
      title, body: `<label class="field">${esc(label)}<input class="input" value="${esc(value)}"></label>`,
      actions: [{ label: tx('Annuler'), kind: 'ghost', value: null }, { label: tx('Valider'), kind: 'primary', run: (b) => b.querySelector('input').value.trim() || false }],
      onClose: (v) => resolve(v || null),
    });
    m.body.querySelector('input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { const v = e.target.value.trim(); if (v) { resolve(v); m.close(v); } }
    });
  });
}

// ——— Petits éléments ———
export function levelBadge(level) {
  const l = Math.max(0, Math.min(5, Math.round(level ?? 0)));
  return `<span class="level lv${l}" title="${tx`Niveau ${l} — ${levelLabel(l)}`}"><i>${[1, 2, 3, 4, 5].map((i) => `<b class="${i <= l ? 'f' : ''}"></b>`).join('')}</i>${levelLabel(l)}</span>`;
}

const COVER_HUES = [262, 199, 330, 160, 28, 220, 290, 12, 180, 245];
export function coverStyle(text) {
  let h = 0;
  for (const c of String(text)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hue = COVER_HUES[h % COVER_HUES.length];
  return `background: linear-gradient(135deg, hsl(${hue} 75% 58%), hsl(${(hue + 40) % 360} 70% 42%))`;
}

export function initials(text) {
  const words = String(text || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 1 || /\d/.test(w));
  return (words[0]?.[0] || '?').toUpperCase() + (words[1]?.[0] || '').toUpperCase();
}

export function ring(value, { size = 132, stroke = 11, label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  const id = `rg${Math.random().toString(36).slice(2, 8)}`;
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--accent-2)"/></linearGradient></defs>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--bg-elev-3)" stroke-width="${stroke}"/>
    ${v > 0.001 ? `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c * v} ${c}"/>` : ''}
    </svg><div class="ring-label"><div><strong>${esc(label)}</strong><span>${esc(sub)}</span></div></div></div>`;
}

/** Histogramme SVG (valeurs ≥ 0). */
/** Maximum d'axe « rond » pour deux intervalles (0, max/2, max) : graduations entières lisibles (0, 6, 12 et non 0, 6, 11). */
export function niceAxisMax(raw) {
  const half = Math.max(1, Number.isFinite(raw) ? raw / 2 : 1);
  let p = 1;
  while (p * 10 <= half) p *= 10;
  for (const m of [1, 2, 2.5, 3, 4, 5, 6, 8, 10]) {
    const step = m * p;
    if (step >= half && Number.isInteger(step)) return step * 2;
  }
  return 20 * p;
}

export function barChart(items, { height = 170, width = 1000, format = (v) => v, color = 'var(--accent)', goal = null } = {}) {
  const w = width;
  const pad = { l: 34, r: 8, t: 10, b: 24 };
  const max = niceAxisMax(Math.max(1, goal || 0, ...items.map((i) => i.value)) * 1.1);
  const bw = (w - pad.l - pad.r) / Math.max(1, items.length);
  const y = (v) => pad.t + (height - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, max / 2, max].map((v) => `<text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(format(v))}</text><line class="axis" x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke-dasharray="3 4" opacity=".6"/>`).join('');
  const bars = items.map((it, i) => {
    const x = pad.l + i * bw + bw * 0.18;
    const bh = Math.max(it.value > 0 ? 2 : 0, height - pad.b - y(it.value));
    const label = items.length <= 14 || i % Math.ceil(items.length / 10) === 0 ? `<text x="${x + bw * 0.32}" y="${height - 6}" text-anchor="middle">${esc(it.label)}</text>` : '';
    return `<rect x="${x}" y="${height - pad.b - bh}" width="${bw * 0.64}" height="${bh}" rx="3" fill="${it.color || color}" opacity="${it.dim ? 0.45 : 1}"><title>${esc(it.title || `${it.label}${COLON}${format(it.value)}`)}</title></rect>${label}`;
  }).join('');
  const goalLine = goal ? `<line x1="${pad.l}" x2="${w - pad.r}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--warning)" stroke-dasharray="5 4"/><text x="${w - pad.r}" y="${y(goal) - 4}" text-anchor="end" style="fill:var(--warning)">${tx`objectif`}</text>` : '';
  return `<svg class="chart" viewBox="0 0 ${w} ${height}" style="width:100%;height:auto">${ticks}${bars}${goalLine}</svg>`;
}

/** Courbe SVG (valeurs null ignorées). */
export function lineChart(points, { height = 170, width = 1000, min = 0, max = 100, format = (v) => `${Math.round(v)}${PERCENT}` } = {}) {
  const w = width;
  const pad = { l: 40, r: 10, t: 10, b: 24 };
  const valid = points.map((p, i) => ({ ...p, i })).filter((p) => p.value != null);
  const x = (i) => pad.l + (w - pad.l - pad.r) * (points.length <= 1 ? 0.5 : i / (points.length - 1));
  const y = (v) => pad.t + (height - pad.t - pad.b) * (1 - (v - min) / (max - min || 1));
  const ticks = [min, (min + max) / 2, max].map((v) => `<text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${esc(format(v))}</text><line class="axis" x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke-dasharray="3 4" opacity=".6"/>`).join('');
  if (!valid.length) return `<svg class="chart" viewBox="0 0 ${w} ${height}" style="width:100%;height:auto">${ticks}<text x="${w / 2}" y="${height / 2}" text-anchor="middle">${tx`Pas encore de données`}</text></svg>`;
  const d = valid.map((p, k) => `${k ? 'L' : 'M'}${x(p.i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const area = `${d} L${x(valid[valid.length - 1].i).toFixed(1)},${height - pad.b} L${x(valid[0].i).toFixed(1)},${height - pad.b} Z`;
  const id = `lc${Math.random().toString(36).slice(2, 8)}`;
  const dots = valid.map((p) => `<circle cx="${x(p.i)}" cy="${y(p.value)}" r="3.2" fill="var(--bg-elev)" stroke="var(--accent-2)" stroke-width="2"><title>${esc(p.label)}${COLON}${esc(format(p.value))}</title></circle>`).join('');
  const labels = points.map((p, i) => (points.length <= 14 || i % Math.ceil(points.length / 10) === 0 ? `<text x="${x(i)}" y="${height - 6}" text-anchor="middle">${esc(p.label)}</text>` : '')).join('');
  return `<svg class="chart" viewBox="0 0 ${w} ${height}" style="width:100%;height:auto"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent-2)" stop-opacity=".35"/><stop offset="1" stop-color="var(--accent-2)" stop-opacity="0"/></linearGradient></defs>${ticks}<path d="${area}" fill="url(#${id})"/><path d="${d}" fill="none" stroke="var(--accent-2)" stroke-width="2.4" stroke-linejoin="round"/>${dots}${labels}</svg>`;
}

export function switchHtml(checked, attrs = '') {
  return `<label class="switch"><input type="checkbox" ${checked ? 'checked' : ''} ${attrs}><span></span></label>`;
}

export function debounce(fn, ms = 200) {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
}

export function friendlyError(error) {
  return String(error?.message || error || tx('Erreur inconnue')).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}
