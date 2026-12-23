// PianoMaster — Espace solfège : 11 notions (portée, clés, lignes supplémentaires, altérations, valeurs, silences,
// mesures, intervalles, armures, accords, grande portée). Même moteur interactif que le cours (pages/lessons.js),
// avec une portée dessinée pour chaque question ; réponses par choix ou en jouant la note.

import { tx } from '../../../Core/I18n/i18n.js';
import lessons from './lessons.js';

export default {
  title: tx('Solfège'),
  handlesMidi: true,
  mount(view, ctx, params) {
    return lessons.mount.call(this, view, ctx, { ...params, course: 'solfege' });
  },
  unmount() {
    return lessons.unmount.call(this);
  },
};
