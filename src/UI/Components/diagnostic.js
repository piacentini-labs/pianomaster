// PianoMaster — Diagnostic complet (lecture seule) : base de données, sauvegardes, MIDI, audio.
// Rapport lisible, copiable dans le presse-papiers pour une demande d'aide. Aucune donnée n'est modifiée.

import { i18n, tx, COLON } from '../../Core/I18n/i18n.js';
import { esc, modal, toast } from './ui.js';

const ok = (cond) => `<span class="chip ${cond ? 'on' : 'bad'}">${cond ? tx('OK') : tx('À vérifier')}</span>`;
const ko = (n) => tx`${(n / 1024).toFixed(0)} Ko`;

export async function diagnosticDialog(ctx) {
  const d = await ctx.api('diag:run');
  const midi = ctx.devices.list();
  const audio = ctx.synth.info();
  const db = d.database;
  const lastOk = d.backups.last?.check?.ok;
  const rows = [
    [tx('Base de données'), tx`${ok(db.integrity === 'ok' && db.schema === db.expected)} intégrité « ${esc(db.integrity)} », schéma v${db.schema} (attendu v${db.expected}), ${ko(db.size)}`],
    [tx('Contenu'), tx`${db.pieces} morceau(x) dont ${db.missing} introuvable(s) · ${db.profiles} profil(s) · ${db.sessions} séance(s) · ${db.compositions} composition(s) · ${db.examRuns} passage(s) d'examen`],
    [tx('Sauvegardes'), tx`${ok(d.backups.count > 0 && lastOk !== false)} ${d.backups.count} sauvegarde(s)${d.backups.last ? tx`, dernière le ${esc(new Date(d.backups.last.created_at).toLocaleString(i18n.locale))} (${lastOk ? tx('valide') : tx('à vérifier')})` : ''} · automatique : ${d.backups.auto ? tx('oui') : tx('non')}`],
    [tx('Entrée MIDI'), tx`${ok(midi.available && midi.status !== 'denied')} accès ${esc({ ready: tx('autorisé'), init: tx('en cours'), denied: tx('refusé'), unavailable: tx('indisponible') }[midi.status] || midi.status)} · ${midi.connected.length} clavier(s) branché(s), ${midi.listening.length} écouté(s)${midi.listening.length ? `${COLON}${esc(midi.listening.map((i) => i.name).join(', '))}` : ''}${midi.error ? ` · ${esc(midi.error)}` : ''}`],
    [tx('Sortie MIDI'), tx`${midi.outputs.length} sortie(s) disponible(s) · choisie : ${esc(ctx.settings.midi.output === 'none' ? tx('aucune') : (midi.outputs.find((o) => o.id === ctx.settings.midi.output)?.name || tx('non branchée')))}`],
    [tx('Audio'), tx`${ok(!audio.lastError)} moteur ${esc({ running: tx('en marche'), suspended: tx('en veille (démarre au premier son)'), closed: tx('fermé') }[audio.state] || audio.state)}${audio.sampleRate ? tx`, ${audio.sampleRate} Hz` : ''}${audio.outputLatency != null ? tx`, latence ${Math.round((audio.baseLatency + audio.outputLatency) * 1000)} ms` : ''} · instrument ${esc(audio.instrument)} · son ${audio.muted ? tx('coupé') : tx('actif')}${audio.lastError ? ` · ${esc(audio.lastError)}` : ''}`],
    [tx('Logiciel'), tx`PianoMaster ${esc(d.version)} · Electron ${esc(d.electron)} · ${esc(d.platform)}`],
    [tx('Dossier des données'), esc(d.dataDir)],
  ];
  const text = rows.map(([k, v]) => `${k}${COLON}${v.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim()}`).join('\n');
  modal({
    title: tx('Diagnostic'), icon: 'shield', wide: true,
    body: `<div class="col" style="gap:6px">${rows.map(([k, v]) => `<div class="track-row" style="align-items:flex-start"><strong style="width:170px;flex:none">${esc(k)}</strong><span style="white-space:normal">${v}</span></div>`).join('')}
      <p class="faint" style="margin:6px 0 0">${tx`Ce diagnostic ne modifie rien. Pour plus de détails : Clavier et son (MIDI et audio), Paramètres › Sauvegardes (vérification et optimisation de la base).`}</p></div>`,
    actions: [
      { label: tx('Copier le rapport'), icon: 'copy', run: async () => { await navigator.clipboard.writeText(text); toast(tx('Rapport copié.'), { kind: 'success' }); return false; } },
      // 1.5 : fichier à joindre à un signalement (testeurs) — anonymisé, jamais envoyé automatiquement
      { label: tx('Enregistrer un fichier de diagnostic'), icon: 'download', run: async () => {
        try {
          const file = await ctx.api('diag:export', text);
          if (file) toast(tx`Fichier enregistré (dossier personnel et nom d'utilisateur masqués) : ${file.split(/[\\/]/).pop()}`, { kind: 'success', timeout: 7000 });
        } catch (e) { toast(tx`Fichier non enregistré : ${e.message}`, { kind: 'warning' }); }
        return false;
      } },
      { label: tx('Fermer'), kind: 'primary' },
    ],
  });
  return { rows, text };
}

