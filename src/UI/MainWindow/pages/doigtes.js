// PianoMaster — Parcours « Doigtés » : 8 leçons (numéros des doigts, positions, passage du pouce, gammes, choix d'un
// doigté, Lettre à Élise expliquée, doigtés adaptés). Même moteur interactif que le cours (pages/lessons.js).

import { tx } from '../../../Core/I18n/i18n.js';
import lessons from './lessons.js';

export default {
  title: tx('Doigtés'),
  handlesMidi: true,
  mount(view, ctx, params) {
    return lessons.mount.call(this, view, ctx, { ...params, course: 'doigtes' });
  },
  unmount() {
    return lessons.unmount.call(this);
  },
};
