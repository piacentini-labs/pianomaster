// PianoMaster — Schéma « jouer avec le clavier de l'ordinateur » : quelle touche joue quelle note.
// Les lettres affichées sont celles de VOTRE clavier (AZERTY, QWERTY… détecté) ; les positions physiques ne changent pas.

import { tx } from '../../Core/I18n/i18n.js';
import { esc, modal } from './ui.js';
import { COMPUTER_LAYOUT, computerKeyToPitch, keyLabels } from '../../MIDI/Devices/devices.js';
import { noteName, namesShown, TEXT_NOTATION } from '../../Piano/Notes/notes.js';

/** HTML du schéma pour une octave donnée (rangée noire décalée d'une demi-touche, comme sur un piano). */
export function computerKeysHtml({ octave, labelOf, settings }) {
  const lang = namesShown(settings.general.noteNames) ? settings.general.noteNames : TEXT_NOTATION;
  const nn = (p) => noteName(p, { lang, octaveStyle: settings.general.octaveStyle });
  const key = (code, black) => {
    if (!code) return '<span class="ck-key ck-gap"></span>';
    const p = computerKeyToPitch(code, octave);
    return `<span class="ck-key ${black ? 'ck-black' : 'ck-white'}" title="${tx`${esc(nn(p))} (n° MIDI ${p})`}"><b>${esc(labelOf(code))}</b><small>${esc(nn(p))}</small></span>`;
  };
  return `<div class="ck">
    <div class="ck-row ck-top">${COMPUTER_LAYOUT.top.map((c) => key(c, true)).join('')}</div>
    <div class="ck-row">${COMPUTER_LAYOUT.middle.map((c) => key(c, false)).join('')}</div>
  </div>`;
}

/** Fenêtre d'aide avec le schéma et les touches de changement d'octave. */
export async function computerKeysDialog(ctx, octave) {
  const labelOf = await keyLabels();
  const sc = ctx.settings.shortcuts;
  const body = `<p style="margin-top:0">${tx`Rangée du milieu : touches <strong>blanches</strong>. Rangée du dessus : touches <strong>noires</strong> (dièses / bémols). Les lettres sont celles de votre clavier.`}</p>
    ${computerKeysHtml({ octave, labelOf, settings: ctx.settings })}
    <p>${tx`Octave :`} <span class="kbd">${esc(labelOf(sc.octaveDown))}</span> ${tx`plus grave,`} <span class="kbd">${esc(labelOf(sc.octaveUp))}</span> ${tx`plus aiguë. Les touches de jeu ne déclenchent jamais de commande ; les raccourcis (Espace, flèches…) restent disponibles.`}</p>
    <p class="faint">${tx`Deux mains : utilisez les deux moitiés de la rangée (main gauche sur ${esc(labelOf('KeyA'))} ${esc(labelOf('KeyS'))} ${esc(labelOf('KeyD'))} ${esc(labelOf('KeyF'))}, main droite sur ${esc(labelOf('KeyH'))} ${esc(labelOf('KeyJ'))} ${esc(labelOf('KeyK'))} ${esc(labelOf('KeyL'))}). Le clavier d'ordinateur ne mesure pas la force de frappe : pour une pratique réaliste, un clavier MIDI reste indispensable.`}</p>`;
  return modal({ title: tx('Jouer avec le clavier de l\'ordinateur'), icon: 'keyboard', wide: true, body, actions: [{ label: tx('Fermer'), kind: 'primary', icon: 'check' }] });
}
