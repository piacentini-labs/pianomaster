// PianoMaster — Liaison avec la MIDI Knowledge Base (projet distinct, facultatif)

import { icon } from '../../Icons/icons.js';
import { esc, toast } from '../../Components/ui.js';

export default {
  title: 'Knowledge Base',
  async mount(view, ctx) {
    const render = async () => {
      let st;
      try { st = await ctx.api('kb:status'); } catch (e) { st = { found: false, error: e.message }; }
      const kbPieces = ctx.pieces.filter((p) => p.source === 'kb').length;
      view.innerHTML = `<div class="page">
        <section class="hero"><div style="flex:1">
          <h2>MIDI Knowledge Base</h2>
          <p>Une base de connaissances musicale distincte et facultative : œuvres, ressources MIDI, métadonnées et analyses. Elle est <strong>indépendante</strong> de PianoMaster (décision D-0002) : PianoMaster lit ses données et peut lui proposer de nouveaux morceaux via sa boîte d'import, sans jamais la modifier directement.</p>
          <div class="row wrap">
            ${st.found ? `<button class="btn primary lg" data-a="import">${icon('download', 18)}Importer les MIDI de la base</button><button class="btn lg" data-a="open">${icon('folder', 18)}Ouvrir le dossier</button>` : ''}
            <button class="btn lg ${st.found ? 'ghost' : 'primary'}" data-a="choose">${icon('link', 18)}${st.found ? 'Changer de dossier' : 'Indiquer le dossier de la base'}</button>
          </div>
        </div><span class="stat-ic" style="width:96px;height:96px;border-radius:28px">${icon('database', 48)}</span></section>
        ${st.found ? `<div class="grid g-4" style="margin-bottom:18px">
          ${[['music', st.works, 'Fiches œuvres'], ['file', st.midi, 'Ressources MIDI'], ['upload', st.inbox, 'En attente d\'import (09-Import/MIDI)'], ['library', kbPieces, 'Dans votre bibliothèque']].map(([ic, v, l]) => `<div class="card stat-card"><span class="stat-ic">${icon(ic, 22)}</span><div class="stat"><span class="v">${v}</span><span class="l">${l}</span></div></div>`).join('')}
        </div>
        <div class="card"><h2>${icon('info', 20)}Emplacement</h2><p class="muted" style="word-break:break-all;margin:0">${esc(st.path)}</p><p class="muted">Index SQLite de la base : ${st.database ? '<strong style="color:var(--success)">présent</strong>' : 'pas encore construit (exécutez l\'indexation côté Knowledge Base)'}.</p></div>`
        : `<div class="card flat empty">${icon('database', 42)}<h3>Base introuvable</h3><p>Indiquez le dossier « MIDIKnowledgeBase » (il contient 01-Oeuvres, 04-Ressources, 09-Import…).</p></div>`}
        <div class="grid g-2" style="margin-top:18px">
          <div class="card"><h2>${icon('download', 20)}De la base vers PianoMaster</h2><p class="muted" style="line-height:1.55">« Importer les MIDI de la base » ajoute à votre bibliothèque toutes les ressources de <span class="kbd">04-Ressources/MIDI</span>, avec le titre, le compositeur, le genre et le niveau issus des fiches œuvres (<span class="kbd">01-Oeuvres/Oeuvres/*.json</span>). Les doublons sont ignorés automatiquement.</p></div>
          <div class="card"><h2>${icon('upload', 20)}De PianoMaster vers la base</h2><p class="muted" style="line-height:1.55">Dans la fiche d'un morceau (Bibliothèque), « Vers la Knowledge Base » dépose le fichier dans <span class="kbd">09-Import/MIDI</span> avec son analyse PianoMaster. Lancez ensuite l'import côté base :<br><span class="kbd">python 11-Scripts/main.py</span> puis « Importer les MIDI ».</p></div>
        </div>
      </div>`;
    };
    view.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      try {
        if (a === 'choose') { const r = await ctx.api('kb:choose'); if (r && !r.found) toast('Ce dossier ne ressemble pas à une MIDI Knowledge Base.', { kind: 'warning' }); await ctx.loadSettings(); return render(); }
        if (a === 'open') return ctx.api('kb:open');
        if (a === 'import') { await ctx.importWith('kb:importAll'); return render(); }
      } catch (err) { ctx.error(err); }
    });
    await render();
  },
};
