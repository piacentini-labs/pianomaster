// PianoMaster — Accueil progressif et point de départ conseillé (fonctions pures, testées)
// Questions facultatives (toutes peuvent être passées et modifiées ensuite dans Paramètres › Profil d'apprentissage).
// La recommandation n'impose rien : elle propose un point de départ, explique pourquoi, et laisse toujours la
// possibilité de commencer au niveau Découverte. Aucun examen n'est imposé à l'arrivée.

import { tx } from '../../Core/I18n/i18n.js';

export const ONBOARDING_QUESTIONS = [
  { key: 'played', title: tx('Avez-vous déjà joué du piano ou d\'un clavier ?'), options: [['never', tx('Jamais')], ['little', tx('Un peu (quelques notes, une comptine)')], ['some', tx('Oui, je sais lire et jouer des morceaux simples')], ['lot', tx('Oui, j\'ai joué régulièrement (même il y a longtemps)')]] },
  { key: 'instrument', title: tx('Avez-vous un instrument ?'), options: [['digital', tx('Un clavier ou un piano numérique')], ['acoustic', tx('Un piano acoustique')], ['none', tx('Pas d\'instrument pour l\'instant')]] },
  { key: 'midi', title: tx('Pouvez-vous brancher un clavier MIDI à l\'ordinateur ?'), options: [['yes', tx('Oui (câble USB ou interface MIDI)')], ['later', tx('Plus tard')], ['no', tx('Non : j\'apprends avec le clavier d\'ordinateur ou la souris')]] },
  { key: 'goal', title: tx('Que souhaitez-vous faire ?'), options: [['discover', tx('Découvrir le piano')], ['resume', tx('Reprendre après une pause')], ['evaluate', tx('Évaluer mon niveau pour commencer au bon endroit')]] },
  { key: 'objectives', multi: true, title: tx('Vos objectifs (plusieurs choix possibles)'), options: [['pieces', tx('Jouer des morceaux que j\'aime')], ['reading', tx('Lire les partitions')], ['accompany', tx('Accompagner (chanter, jouer avec d\'autres)')], ['improvise', tx('Improviser, composer')], ['exams', tx('Préparer des évaluations')], ['fun', tx('Me détendre, me faire plaisir')]] },
  { key: 'minutes', title: tx('Combien de temps souhaitez-vous pratiquer par jour ?'), options: [['10', tx('10 minutes')], ['20', tx('20 minutes')], ['30', tx('30 minutes')], ['45', tx('45 minutes ou plus')]] },
];

const OBJECTIVE_HINT = {
  pieces: tx('Bibliothèque : vos fichiers MIDI et le catalogue libre de droits.'),
  reading: tx('Module C (solfège) et module H (lecture).'),
  accompany: tx('Module G (accords) et module I (coordination).'),
  improvise: tx('Module L (improvisation et création) et le Mode libre.'),
  exams: tx('Niveaux et examens, défis de la semaine.'),
  fun: tx('Jeux musicaux et défis du jour.'),
};

/**
 * Point de départ conseillé d'après les réponses (réponses absentes = question passée).
 * Retourne { title, reasons[], primary, others[], dailyGoal, notes[] } ; chaque action : { label, route, params }.
 */
export function onboardingRecommendation(a = {}, { midiConnected = false } = {}) {
  const reasons = [];
  const notes = [];
  const discovery = { label: tx('Commencer au niveau Découverte (module A)'), route: 'lessons', params: { course: 'bases', lesson: 'ba-01' } };
  const evaluation = { label: tx('Faire l\'évaluation de départ'), route: 'levels', params: { placement: true } };
  const program = { label: tx('Voir le programme complet'), route: 'modules', params: {} };
  let primary = discovery;
  let title = tx('Commencer par la découverte du piano');
  const experienced = a.played === 'some' || a.played === 'lot';
  if (a.goal === 'evaluate' || (experienced && a.goal !== 'discover' && a.goal !== 'resume')) {
    primary = evaluation;
    title = tx('Une évaluation de départ, à votre rythme');
    reasons.push(tx('Vous souhaitez commencer au bon endroit : l\'évaluation vérifie quelques compétences, étape par étape, et vous conseille un niveau. Ce n\'est ni un examen ni une certification ; vous pouvez l\'interrompre et décider ensuite.'));
  } else if (a.goal === 'resume') {
    primary = experienced ? evaluation : { label: tx('Revoir les bases (programme)'), route: 'modules', params: {} };
    title = tx('Reprendre en douceur');
    reasons.push(experienced ? tx('Après une pause, une évaluation de départ permet de retrouver votre niveau sans tout recommencer ; rien n\'est perdu si vous préférez revoir les bases.') : tx('Revoir rapidement les bases permet de reprendre confiance avant d\'aller plus loin.'));
  } else {
    reasons.push(a.played === 'never' || !a.played ? tx('Pour un premier contact, le module A présente le clavier, la posture et les premières notes, pas à pas.') : tx('Le module A permet de vérifier les bases rapidement ; vous pouvez passer les leçons déjà connues.'));
  }
  if (a.midi === 'no' || a.midi === 'later' || (!midiConnected && a.midi !== 'yes')) notes.push(tx('Sans clavier MIDI, jouez avec le clavier de l\'ordinateur (rangée A S D F…) ou la souris : la plupart des leçons et des jeux restent possibles. Seules les étapes qui mesurent la force de frappe demandent un clavier MIDI.'));
  if (a.midi === 'yes' && !midiConnected) notes.push(tx('Aucun clavier MIDI n\'est détecté pour l\'instant : branchez-le, puis vérifiez-le dans « Clavier et son ».'));
  if (a.instrument === 'none') notes.push(tx('Pas d\'instrument : le clavier de l\'ordinateur suffit pour commencer. À terme, un clavier d\'au moins 61 touches sensibles à la force de frappe rend le travail plus naturel.'));
  if (a.instrument === 'acoustic' && a.midi !== 'yes') notes.push(tx('Avec un piano acoustique sans sortie MIDI, PianoMaster ne peut pas entendre ce que vous jouez : utilisez un clavier MIDI ou le clavier de l\'ordinateur pour les exercices notés.'));
  const objectives = String(a.objectives || '').split(',').filter((x) => OBJECTIVE_HINT[x]);
  for (const o of objectives) notes.push(tx`Objectif « ${ONBOARDING_QUESTIONS[4].options.find(([k]) => k === o)[1]} » : ${OBJECTIVE_HINT[o]}`);
  const dailyGoal = Number(a.minutes) || null;
  const others = [discovery, evaluation, program].filter((x) => x !== primary && x.label !== primary.label);
  return { title, reasons, primary, others, dailyGoal, notes };
}
