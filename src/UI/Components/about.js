// PianoMaster — Fenêtre « À propos de PianoMaster » (accessible depuis le menu, l'Aide et les Paramètres)

import { LOGO, icon } from '../Icons/icons.js';
import { esc, modal } from './ui.js';
import { t, tx } from '../../Core/I18n/i18n.js';
import { PRODUCT, copyright } from '../../Core/Configuration/product.js';

export function aboutDialog(ctx) {
  const info = ctx.info || {};
  const body = `<div class="about">
    <div class="about-head"><span class="brand-logo">${LOGO}</span><div><strong class="about-name">${esc(PRODUCT.name)}</strong><span class="about-sig">${esc(t('about.createdBy', { name: PRODUCT.creator }))} · ${esc(t('about.publishedBy', { name: PRODUCT.publisher }))}</span><span class="faint">${esc(PRODUCT.tagline)} · ${esc(t('about.version', { version: info.version || '' }))}</span></div></div>
    ${PRODUCT.presentation.map((p) => `<p>${esc(p)}</p>`).join('')}
    <h4>${icon('user', 16)} ${esc(t('about.people'))}</h4>
    <p>${esc(PRODUCT.creatorText)}</p>
    <p>${esc(PRODUCT.publisherText)}</p>
    <h4>${icon('info', 16)} ${esc(t('about.information'))}</h4>
    <div class="kv"><div><span>${esc(t('about.creator'))}</span><strong>${esc(PRODUCT.creator)}</strong></div><div><span>${esc(t('about.publisher'))}</span><strong>${esc(PRODUCT.publisher)}</strong></div>
      <div><span>${esc(t('about.versionLabel'))}</span><strong>${esc(info.version || '—')}</strong></div><div><span>${esc(t('about.license'))}</span><strong>${esc(PRODUCT.license)}</strong></div>
      <div><span>${esc(t('about.engine'))}</span>${tx`<strong>Electron ${esc(info.electron || '')}</strong>`}</div><div><span>${esc(t('about.data'))}</span><strong>${esc(t('about.dataValue'))}</strong></div></div>
    <h4>${icon('shield', 16)} ${esc(t('about.credits'))}</h4>
    <ul class="about-list">${PRODUCT.thirdParty.map(([n, l]) => `<li><strong>${esc(n)}</strong> : ${esc(l)}</li>`).join('')}</ul>
    <p class="faint">${esc(PRODUCT.content)}</p>
    <p class="faint">${esc(t('about.source', { url: PRODUCT.repository }))}</p>
    <p class="about-copy">${esc(PRODUCT.signature)} · ${esc(copyright())}</p>
  </div>`;
  const m = modal({ title: t('shell.about'), icon: 'info', wide: true, body, actions: [{ label: t('about.close'), kind: 'primary' }] });
  m.root.querySelector('.modal').scrollTop = 0; // la présentation d'abord (le focus sur « Fermer » faisait défiler vers le bas)
  return m;
}
