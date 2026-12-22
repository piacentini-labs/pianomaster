// PianoMaster — Table de la carte des compétences (Markdown), produite depuis les données (lecture seule).
// Sert à tenir à jour docs/competences-et-recommandations.md (§ 3) sans recopie à la main.
// Usage : node scripts/Audit/carte-competences.mjs

import { COMPETENCIES, DOMAINS, CAPACITIES, competencyLevel, competencyOf } from '../../src/Learning/Progression/competencies.js';
import { findLesson } from '../../src/Learning/Course/registry.js';

const CAP = { know: 'comprendre', read: 'lire', play: 'jouer', decode: 'lire puis jouer', hear: 'entendre', imitate: "reproduire d'oreille" };
console.log(`${COMPETENCIES.length} compétences, ${DOMAINS.length} domaines.\n`);
for (const d of DOMAINS) {
  console.log(`**${d.title}**\n`);
  console.log('| Identifiant | Compétence | Capacité | Niveau | Prérequis | Preuves (leçon : étapes) |');
  console.log('|---|---|---|---|---|---|');
  for (const c of COMPETENCIES.filter((x) => x.domain === d.id)) {
    const ev = c.evidence.map(([l, k]) => `${l} : ${CAP[k]}`).join(' · ');
    console.log(`| \`${c.id}\` | ${c.title}${c.note ? ` *(${c.note})*` : ''} | ${CAPACITIES[c.capacity].label} | ${competencyLevel(c)} | ${c.requires.map((r) => `\`${r}\``).join(', ') || '—'} | ${ev} |`);
  }
  console.log('');
}
// contrôle : chaque leçon citée existe et chaque prérequis existe
for (const c of COMPETENCIES) {
  for (const [l] of c.evidence) if (!findLesson(l)) console.error(`leçon inconnue : ${l}`);
  for (const r of c.requires) if (!competencyOf(r)) console.error(`prérequis inconnu : ${r}`);
}
