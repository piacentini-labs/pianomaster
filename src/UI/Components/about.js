// PianoMaster — Fenêtre « À propos de PianoMaster » (accessible depuis le menu, l'Aide et les Paramètres)

import { LOGO, icon } from '../Icons/icons.js';
import { esc, modal } from './ui.js';
import { PRODUCT, copyright } from '../../Core/Configuration/product.js';

export function aboutDialog(ctx) {
  const info = ctx.info || {};
  const body = `<div class="about">
    <div class="about-head"><span class="brand-logo">${LOGO}</span><div><strong class="about-name">${esc(PRODUCT.name)}</strong><span class="about-sig">Créé par ${esc(PRODUCT.creator)} · Édité par ${esc(PRODUCT.publisher)}</span><span class="faint">${esc(PRODUCT.tagline)} · version ${esc(info.version || '')}</span></div></div>
    ${PRODUCT.presentation.map((p) => `<p>${esc(p)}</p>`).join('')}
    <h4>${icon('user', 16)} Créateur et éditeur</h4>
    <p>${esc(PRODUCT.creatorText)}</p>
    <p>${esc(PRODUCT.publisherText)}</p>
    <h4>${icon('info', 16)} Informations</h4>
    <div class="kv"><div><span>Créateur et concepteur</span><strong>${esc(PRODUCT.creator)}</strong></div><div><span>Éditeur</span><strong>${esc(PRODUCT.publisher)}</strong></div>
      <div><span>Version</span><strong>${esc(info.version || '—')}</strong></div><div><span>Licence</span><strong>${esc(PRODUCT.license)}</strong></div>
      <div><span>Moteur</span><strong>Electron ${esc(info.electron || '')}</strong></div><div><span>Données</span><strong>Locales, hors ligne</strong></div></div>
    <h4>${icon('shield', 16)} Crédits et licences</h4>
    <ul class="about-list">${PRODUCT.thirdParty.map(([n, l]) => `<li><strong>${esc(n)}</strong> : ${esc(l)}</li>`).join('')}</ul>
    <p class="faint">${esc(PRODUCT.content)}</p>
    <p class="faint">Code source, documentation et signalement des problèmes : ${esc(PRODUCT.repository)}</p>
    <p class="about-copy">${esc(PRODUCT.signature)} · ${esc(copyright())}</p>
  </div>`;
  const m = modal({ title: 'À propos de PianoMaster', icon: 'info', wide: true, body, actions: [{ label: 'Fermer', kind: 'primary' }] });
  m.root.querySelector('.modal').scrollTop = 0; // la présentation d'abord (le focus sur « Fermer » faisait défiler vers le bas)
  return m;
}
