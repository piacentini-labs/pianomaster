// PianoMaster — Diagnostic complet (lecture seule) : base de données, sauvegardes, MIDI, audio.
// Rapport lisible, copiable dans le presse-papiers pour une demande d'aide. Aucune donnée n'est modifiée.

import { i18n } from '../../Core/I18n/i18n.js';
import { esc, modal, toast } from './ui.js';

const ok = (cond) => `<span class="chip ${cond ? 'on' : 'bad'}">${cond ? 'OK' : 'À vérifier'}</span>`;
const ko = (n) => `${(n / 1024).toFixed(0)} Ko`;

export async function diagnosticDialog(ctx) {
  const d = await ctx.api('diag:run');
  const midi = ctx.devices.list();
  const audio = ctx.synth.info();
  const db = d.database;
  const lastOk = d.backups.last?.check?.ok;
  const rows = [
    ['Base de données', `${ok(db.integrity === 'ok' && db.schema === db.expected)} intégrité « ${esc(db.integrity)} », schéma v${db.schema} (attendu v${db.expected}), ${ko(db.size)}`],
    ['Contenu', `${db.pieces} morceau(x) dont ${db.missing} introuvable(s) · ${db.profiles} profil(s) · ${db.sessions} séance(s) · ${db.compositions} composition(s) · ${db.examRuns} passage(s) d'examen`],
    ['Sauvegardes', `${ok(d.backups.count > 0 && lastOk !== false)} ${d.backups.count} sauvegarde(s)${d.backups.last ? `, dernière le ${esc(new Date(d.backups.last.created_at).toLocaleString(i18n.locale))} (${lastOk ? 'valide' : 'à vérifier'})` : ''} · automatique : ${d.backups.auto ? 'oui' : 'non'}`],
    ['Entrée MIDI', `${ok(midi.available && midi.status !== 'denied')} accès ${esc({ ready: 'autorisé', init: 'en cours', denied: 'refusé', unavailable: 'indisponible' }[midi.status] || midi.status)} · ${midi.connected.length} clavier(s) branché(s), ${midi.listening.length} écouté(s)${midi.listening.length ? ` : ${esc(midi.listening.map((i) => i.name).join(', '))}` : ''}${midi.error ? ` · ${esc(midi.error)}` : ''}`],
    ['Sortie MIDI', `${midi.outputs.length} sortie(s) disponible(s) · choisie : ${esc(ctx.settings.midi.output === 'none' ? 'aucune' : (midi.outputs.find((o) => o.id === ctx.settings.midi.output)?.name || 'non branchée'))}`],
    ['Audio', `${ok(!audio.lastError)} moteur ${esc({ running: 'en marche', suspended: 'en veille (démarre au premier son)', closed: 'fermé' }[audio.state] || audio.state)}${audio.sampleRate ? `, ${audio.sampleRate} Hz` : ''}${audio.outputLatency != null ? `, latence ${Math.round((audio.baseLatency + audio.outputLatency) * 1000)} ms` : ''} · instrument ${esc(audio.instrument)} · son ${audio.muted ? 'coupé' : 'actif'}${audio.lastError ? ` · ${esc(audio.lastError)}` : ''}`],
    ['Logiciel', `PianoMaster ${esc(d.version)} · Electron ${esc(d.electron)} · ${esc(d.platform)}`],
    ['Dossier des données', esc(d.dataDir)],
  ];
  const text = rows.map(([k, v]) => `${k} : ${v.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim()}`).join('\n');
  modal({
    title: 'Diagnostic', icon: 'shield', wide: true,
    body: `<div class="col" style="gap:6px">${rows.map(([k, v]) => `<div class="track-row" style="align-items:flex-start"><strong style="width:170px;flex:none">${esc(k)}</strong><span style="white-space:normal">${v}</span></div>`).join('')}
      <p class="faint" style="margin:6px 0 0">Ce diagnostic ne modifie rien. Pour plus de détails : Clavier et son (MIDI et audio), Paramètres › Sauvegardes (vérification et optimisation de la base).</p></div>`,
    actions: [
      { label: 'Copier le rapport', icon: 'copy', run: async () => { await navigator.clipboard.writeText(text); toast('Rapport copié.', { kind: 'success' }); return false; } },
      // 1.5 : fichier à joindre à un signalement (testeurs) — anonymisé, jamais envoyé automatiquement
      { label: 'Enregistrer un fichier de diagnostic', icon: 'download', run: async () => {
        try {
          const file = await ctx.api('diag:export', text);
          if (file) toast(`Fichier enregistré (dossier personnel et nom d'utilisateur masqués) : ${file.split(/[\\/]/).pop()}`, { kind: 'success', timeout: 7000 });
        } catch (e) { toast(`Fichier non enregistré : ${e.message}`, { kind: 'warning' }); }
        return false;
      } },
      { label: 'Fermer', kind: 'primary' },
    ],
  });
  return { rows, text };
}

