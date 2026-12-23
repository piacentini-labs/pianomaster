// PianoMaster — Mode libre et composition
// Jouer librement (clavier MIDI, clavier d'ordinateur, souris), enregistrer, corriger les notes dans une grille
// (hauteur, début, durée, main), ajouter silences et accords, régler le tempo, écouter, sauvegarder par profil,
// importer et exporter un véritable fichier MIDI, ou envoyer la composition à la bibliothèque pour l'apprendre.

import { i18n, tx } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, toast, modal, confirmDialog } from '../../Components/ui.js';
import { KeyboardView } from '../../Components/keyboard.js';
import { createPlayback } from '../../Components/playback.js';
import { computerKeyToPitch } from '../../../MIDI/Devices/devices.js';
import { noteName, keyboardNotation } from '../../../Piano/Notes/notes.js';
import { readMusicXml, importWarnings } from '../../../MIDI/Parser/musicxml.js';
import {
  GRIDS, CHORD_TYPES, emptyComposition, notesFromEvents, quantize, totalBeats, insertRest, insertChord, addNote,
  updateNote, deleteNote, resplit, compositionToMidi, compositionFromMidi, IMPORT_TITLE, compositionFromMusicXml, sortNotes,
} from '../../../MIDI/Composition/composition.js';

const PX = 44; // pixels par temps
const ROW = 12; // pixels par demi-ton
// liste ordonnée (dans un objet, la clé « 7 » passerait en tête et deviendrait le choix par défaut)
const CHORD_LABELS = [['maj', tx('majeur')], ['min', tx('mineur')], ['dim', tx('diminué')], ['aug', tx('augmenté')], ['sus4', 'sus4'], ['7', tx('7 (dominante)')], ['maj7', 'maj7'], ['m7', 'm7']];

export default {
  title: tx('Mode libre et composition'),
  handlesMidi: true,
  async mount(view, ctx, params) {
    const s = () => ctx.settings;
    const nn = (p) => noteName(p, { lang: s().general.noteNames, octaveStyle: s().general.octaveStyle });
    let comp = params.id ? await ctx.api('compositions:get', params.id).catch(() => null) : null;
    comp = comp || emptyComposition();
    let saved = JSON.stringify(comp);
    let list = await ctx.api('compositions:list').catch(() => []);
    let grid = 0.5;
    let selected = null;
    let cursor = 0; // point d'insertion (temps)
    let recording = null; // { t0, events, startBeat, metro }
    let playing = null; // minuteurs de lecture
    const held = new Map();
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };

    view.innerHTML = `<div class="page"><div class="compose">
      <aside class="card compose-side" data-side></aside>
      <div class="col" style="gap:14px;min-width:0">
        <div class="card">
          <div class="row wrap" style="gap:10px">
            <input class="input" data-title aria-label="${tx`Titre de la composition`}" style="flex:1;min-width:200px" maxlength="120">
            <label class="row" style="gap:6px">${tx`Tempo`} <input class="input" type="number" min="30" max="240" data-bpm style="width:76px"> ${tx`bpm`}</label>
            <select class="select" data-ts title="${tx`Chiffrage`}">${['4/4', '3/4', '2/4', '6/8'].map((t) => `<option>${t}</option>`).join('')}</select>
            <select class="select" data-grid title="${tx`Quantification`}">${Object.entries(GRIDS).map(([g, l]) => `<option value="${g}">${tx`Grille : ${l}`}</option>`).join('')}</select>
            <label class="row" style="gap:6px" title="${tx`Notes à partir de ce point : main droite`}">${tx`Partage`} <select class="select" data-split>${Array.from({ length: 25 }, (_, i) => 48 + i).map((p) => `<option value="${p}">${esc(nn(p))}</option>`).join('')}</select></label>
          </div>
          <div class="row wrap" style="margin-top:12px;gap:8px">
            <button class="btn primary" data-a="rec">${icon('record', 15)}${tx`Enregistrer`}</button>
            <label class="row" style="gap:6px"><input type="checkbox" data-metro checked> ${tx`Métronome`}</label>
            <button class="btn" data-a="play">${icon('play', 15)}${tx`Écouter`}</button>
            <button class="btn" data-a="stop">${icon('stop', 14)}${tx`Arrêter`}</button>
            <span class="tb-sep"></span>
            <button class="btn sm" data-a="rest" title="${tx`Insère un silence au point d'insertion (les notes suivantes sont décalées)`}">${icon('plus', 13)}${tx`Silence`}</button>
            <button class="btn sm" data-a="chord" title="${tx`Insère un accord au point d'insertion`}">${icon('chord', 13)}${tx`Accord`}</button>
            <button class="btn sm" data-a="quantize" title="${tx`Aligne toutes les notes sur la grille`}">${icon('grid', 13)}${tx`Quantifier`}</button>
            <span class="spacer"></span>
            <button class="btn sm" data-a="save">${icon('check', 13)}${tx`Sauvegarder`}</button>
            <button class="btn sm" data-a="new">${icon('file', 13)}${tx`Nouvelle`}</button>
            <button class="btn sm ghost" data-a="import">${icon('download', 13)}${tx`Importer MIDI`}</button>
            <button class="btn sm ghost" data-a="importscore" title="${tx`Partition MusicXML (.musicxml, .xml, .mxl) : notes vérifiables et corrigeables avant l'export MIDI`}">${icon('note', 13)}${tx`Importer une partition`}</button>
            <button class="btn sm ghost" data-a="export">${icon('upload', 13)}${tx`Exporter MIDI`}</button>
            <button class="btn sm ghost" data-a="learn" title="${tx`Ajoute la composition à la bibliothèque et l'ouvre dans le lecteur`}">${icon('piano', 13)}${tx`Apprendre`}</button>
          </div>
          <div class="muted" data-status style="margin-top:8px;font-size:.88em"></div>
        </div>
        <div class="card" style="padding:10px">
          <div class="row" style="margin-bottom:6px;gap:8px">${tx`<strong>Grille</strong>`}<span class="faint" style="font-size:.86em">${tx`Cliquez dans la grille pour ajouter une note, sur une note pour la choisir ; cliquez sur la règle pour placer le point d'insertion.`}</span></div>
          <div class="roll-host" data-roll></div>
          <div class="row wrap" data-edit style="margin-top:8px;gap:6px"></div>
        </div>
        <div class="card" style="padding:12px"><div class="kv-host" data-kb></div>
          <p class="faint" style="margin:8px 0 0;font-size:.85em">${tx`Jouez librement au clavier MIDI, au clavier de l'ordinateur ou à la souris. Pendant l'enregistrement, chaque note jouée est ajoutée à la composition, à partir du point d'insertion.`}</p></div>
      </div></div></div>`;
    const $ = (q) => view.querySelector(q);

    const kb = new KeyboardView($('[data-kb]'), {
      low: 36, high: 84, labels: s().display.keyLabels === 'none' ? 'c' : s().display.keyLabels, lang: keyboardNotation(s()), octaveStyle: s().general.octaveStyle, height: 110,
      onPress: (p) => noteOn(p, 90), onRelease: (p) => noteOff(p),
    });

    function status(text) { $('[data-status]').textContent = text; }
    const dirty = () => JSON.stringify(comp) !== saved;

    function renderSide() {
      $('[data-side]').innerHTML = `<h2 style="font-size:1em">${icon('music', 18)}${tx`Mes compositions`}</h2>
        ${list.length ? list.map((c) => `<div class="track-row ${c.id === comp.id ? 'note-now' : ''}"><span class="name" data-open="${c.id}" style="cursor:pointer" title="${tx`Ouvrir`}">${esc(c.title)}<br><span class="faint" style="font-size:.8em">${tx`${c.note_count} notes · ${Math.round(c.bpm)} bpm · ${new Date(c.updated_at).toLocaleDateString(i18n.locale)}`}</span></span><button class="icon-btn sm" data-del="${c.id}" title="${tx`Supprimer`}" aria-label="${tx`Supprimer`}">${icon('trash', 13)}</button></div>`).join('')
          : `<p class="muted" style="font-size:.9em">${tx`Aucune composition enregistrée pour ce profil.`}</p>`}`;
    }

    function renderFields() {
      $('[data-title]').value = comp.title;
      $('[data-bpm]').value = Math.round(comp.bpm);
      $('[data-ts]').value = `${comp.timeSignature[0]}/${comp.timeSignature[1]}`;
      $('[data-grid]').value = String(grid);
      $('[data-split]').value = String(comp.split);
    }

    function renderRoll() {
      const notes = comp.notes;
      const pitches = notes.map((n) => n.pitch);
      const lo = Math.min(48, ...pitches) - 2;
      const hi = Math.max(76, ...pitches) + 2;
      const per = comp.timeSignature[1] === 8 ? comp.timeSignature[0] / 2 : comp.timeSignature[0];
      const beats = Math.max(16, Math.ceil((totalBeats(comp) + per * 2) / per) * per, Math.ceil(cursor + per));
      const w = beats * PX + 50;
      const h = (hi - lo + 1) * ROW + 20;
      const y = (p) => 20 + (hi - p) * ROW;
      const parts = [];
      for (let p = lo; p <= hi; p++) {
        const black = [1, 3, 6, 8, 10].includes(p % 12);
        parts.push(`<rect x="50" y="${y(p)}" width="${w - 50}" height="${ROW}" class="${black ? 'rr-black' : 'rr-white'}"/>`);
        if (p % 12 === 0) parts.push(`<text x="4" y="${y(p) + ROW - 2}" class="rr-label">${esc(nn(p))}</text>`);
      }
      for (let b = 0; b <= beats; b += grid > 0 ? grid : 1) parts.push(`<line x1="${50 + b * PX}" x2="${50 + b * PX}" y1="20" y2="${h}" class="${b % per === 0 ? 'rr-bar' : 'rr-beat'}"/>`);
      for (let b = 0; b < beats; b += per) parts.push(`<text x="${54 + b * PX}" y="14" class="rr-label">${b / per + 1}</text>`);
      parts.push(`<rect x="50" y="0" width="${w - 50}" height="18" class="rr-ruler" data-ruler/>`);
      for (const n of notes) {
        parts.push(`<rect x="${50 + n.beat * PX + 1}" y="${y(n.pitch) + 1}" width="${Math.max(6, n.beats * PX - 2)}" height="${ROW - 2}" rx="3" class="rr-note ${n.hand === 'L' ? 'left' : 'right'} ${n.id === selected ? 'sel' : ''}" data-note="${n.id}"><title>${tx`${esc(nn(n.pitch))} · temps ${Math.round(n.beat * 100) / 100 + 1} · ${n.beats} temps · ${n.hand === 'L' ? tx('main gauche') : tx('main droite')}`}</title></rect>`);
      }
      parts.push(`<line x1="${50 + cursor * PX}" x2="${50 + cursor * PX}" y1="0" y2="${h}" class="rr-cursor"/>`);
      $('[data-roll]').innerHTML = `<svg class="roll" width="${w}" height="${h}" data-svg data-lo="${lo}" data-hi="${hi}">${parts.join('')}</svg>`;
      renderEdit();
      status(tx`${notes.length} note${notes.length > 1 ? 's' : ''} · ${Math.ceil(totalBeats(comp) / per)} mesure(s) · point d'insertion : temps ${Math.round(cursor * 100) / 100 + 1}${dirty() ? tx(' · modifications non sauvegardées') : ''}${recording ? tx(' · ● ENREGISTREMENT EN COURS') : ''}`);
    }

    function renderEdit() {
      const n = comp.notes.find((x) => x.id === selected);
      $('[data-edit]').innerHTML = n ? `<strong>${esc(nn(n.pitch))}</strong>
        <button class="btn sm" data-e="up" title="${tx`Un demi-ton plus haut`}">${icon('chevronRight', 12)}${tx`Plus aigu`}</button><button class="btn sm" data-e="down">${tx`Plus grave`}</button>
        <button class="btn sm" data-e="left" title="${tx`Avancer d'un pas de grille`}">${tx`◀ Avancer`}</button><button class="btn sm" data-e="right">${tx`Retarder ▶`}</button>
        <button class="btn sm" data-e="shorter">${tx`Plus courte`}</button><button class="btn sm" data-e="longer">${tx`Plus longue`}</button>
        <button class="btn sm" data-e="hand">${n.hand === 'L' ? tx('Main gauche → droite') : tx('Main droite → gauche')}</button>
        <button class="btn sm danger" data-e="del">${icon('trash', 12)}${tx`Supprimer`}</button>` : `<span class="faint" style="font-size:.86em">${tx`Aucune note choisie.`}</span>`;
    }

    // ——— Jeu libre et enregistrement ———
    function noteOn(pitch, velocity) {
      if (held.has(pitch)) return;
      held.set(pitch, true);
      kb.press(pitch);
      ctx.sound.noteOn(pitch, s().midi.velocitySensitive ? velocity : 90, null, 'user');
      if (recording) recording.events.push({ type: 'on', pitch, velocity, t: performance.now() - recording.t0 });
    }
    function noteOff(pitch) {
      if (!held.has(pitch)) return;
      held.delete(pitch);
      kb.release(pitch);
      ctx.sound.noteOff(pitch, 'user');
      if (recording) recording.events.push({ type: 'off', pitch, t: performance.now() - recording.t0 });
    }

    function startRecording() {
      stopPlayback();
      const beatMs = 60000 / comp.bpm;
      recording = { t0: performance.now() + beatMs * 4, events: [], startBeat: cursor, metro: null };
      // décompte d'une mesure, puis métronome facultatif
      const metro = $('[data-metro]').checked;
      let k = 0;
      const tick = () => {
        if (!recording) return;
        if (k < 4 || metro) ctx.synth.click(k % comp.timeSignature[0] === 0);
        k++;
        recording.metro = later(tick, beatMs);
      };
      tick();
      const b = $('[data-a="rec"]');
      b.innerHTML = `${icon('stop', 15)}${tx`Terminer l'enregistrement`}`;
      b.classList.add('danger');
      toast(tx('Décompte de 4 temps, puis jouez.'), { timeout: 2500 });
      renderRoll();
    }
    function stopRecording() {
      const r = recording;
      recording = null;
      clearTimeout(r.metro);
      for (const p of [...held.keys()]) noteOff(p);
      const notes = notesFromEvents(r.events.filter((e) => e.t >= -50).map((e) => ({ ...e, t: Math.max(0, e.t) })), { bpm: comp.bpm, grid, split: comp.split, startBeat: r.startBeat });
      comp.notes = sortNotes([...comp.notes, ...notes]);
      cursor = Math.max(cursor, totalBeats(comp));
      const b = $('[data-a="rec"]');
      b.innerHTML = `${icon('record', 15)}${tx`Enregistrer`}`;
      b.classList.remove('danger');
      toast(notes.length ? tx`${notes.length} note(s) enregistrée(s).` : tx('Aucune note jouée pendant l\'enregistrement.'), { kind: notes.length ? 'success' : 'warning' });
      renderRoll();
    }

    // 2.0 : écoute par le composant commun (bouton « Écouter » marqué pendant la lecture, message si le son est coupé)
    const playback = createPlayback(ctx);
    function stopPlayback() {
      playback.stop();
      playing = null;
      kb.releaseAll();
    }
    function play() {
      stopPlayback();
      if (!comp.notes.length) return toast(tx('La composition est vide : enregistrez ou ajoutez des notes.'), { kind: 'warning' });
      const beat = 60 / comp.bpm;
      const r = playback.play(comp.notes.map((n) => ({ pitch: n.pitch, velocity: n.velocity || 80, at: n.beat * beat, dur: n.beats * beat * 0.95 })), {
        button: view.querySelector('[data-a="play"]'), onNote: (p, d) => kb.flash(p, 'demo', Math.max(120, d * 950)),
      });
      if (!r.ok) return toast(r.error, { kind: 'warning', timeout: 6000 });
      playing = true;
    }

    async function save() {
      comp.id = await ctx.api('compositions:save', comp);
      saved = JSON.stringify(comp);
      list = await ctx.api('compositions:list');
      renderSide();
      renderRoll();
      toast(tx('Composition sauvegardée.'), { kind: 'success' });
    }

    async function chordDialog() {
      const roots = Array.from({ length: 25 }, (_, i) => 36 + i);
      const r = await new Promise((resolve) => modal({
        title: tx('Ajouter un accord'), icon: 'chord',
        body: `<div class="grid g-2" style="gap:10px"><label class="field">${tx`Fondamentale`}<select class="select" data-root>${roots.map((p) => `<option value="${p}" ${p === 48 ? 'selected' : ''}>${esc(nn(p))}</option>`).join('')}</select></label>
          <label class="field">${tx`Type`}<select class="select" data-type>${CHORD_LABELS.map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></label>
          <label class="field">${tx`Durée (temps)`}<input class="input" type="number" min="0.25" max="16" step="0.25" value="${comp.timeSignature[0]}" data-beats></label>
          <label class="field">${tx`Main`}<select class="select" data-hand><option value="">${tx`Selon le partage`}</option><option value="L">${tx`Main gauche`}</option><option value="R">${tx`Main droite`}</option></select></label></div>
          <p class="faint" style="margin:0">${tx`L'accord est placé au point d'insertion (temps ${Math.round(cursor * 100) / 100 + 1}).`}</p>`,
        actions: [{ label: tx('Annuler'), kind: 'ghost', value: null }, { label: tx('Ajouter'), kind: 'primary', icon: 'plus', run: (b) => ({ root: Number(b.querySelector('[data-root]').value), type: b.querySelector('[data-type]').value, beats: Number(b.querySelector('[data-beats]').value) || 4, hand: b.querySelector('[data-hand]').value || null }) }],
        onClose: (v) => resolve(v),
      }));
      if (!r) return;
      comp.notes = insertChord(comp.notes, { beat: cursor, root: r.root, type: r.type, beats: r.beats, hand: r.hand, split: comp.split });
      cursor += r.beats;
      renderRoll();
    }

    // ——— Événements ———
    view.addEventListener('change', (e) => {
      if (e.target.matches('[data-title]')) comp.title = e.target.value.trim() || tx('Ma composition');
      if (e.target.matches('[data-bpm]')) comp.bpm = Math.max(30, Math.min(240, Number(e.target.value) || 90));
      if (e.target.matches('[data-ts]')) comp.timeSignature = e.target.value.split('/').map(Number);
      if (e.target.matches('[data-grid]')) grid = Number(e.target.value);
      if (e.target.matches('[data-split]')) { comp.split = Number(e.target.value); comp.notes = resplit(comp.notes, comp.split); }
      renderRoll();
    });
    view.addEventListener('click', async (e) => {
      try {
        const svg = e.target.closest('[data-svg]');
        if (svg) {
          const r = svg.getBoundingClientRect();
          const x = e.clientX - r.left;
          const yy = e.clientY - r.top;
          const beat = Math.max(0, (x - 50) / PX);
          const g = grid > 0 ? grid : 0.25;
          if (e.target.dataset.note) { selected = e.target.dataset.note; return renderRoll(); }
          if (e.target.closest('[data-ruler]') || yy < 20) { cursor = Math.round(beat / g) * g; return renderRoll(); }
          const pitch = Number(svg.dataset.hi) - Math.floor((yy - 20) / ROW);
          comp.notes = addNote(comp.notes, { pitch, beat: Math.floor(beat / g) * g, beats: grid > 0 ? grid : 1, split: comp.split });
          ctx.sound.noteOn(pitch, 80, 0.3, 'user');
          return renderRoll();
        }
        const ed = e.target.closest('[data-e]');
        if (ed && selected) {
          const n = comp.notes.find((x) => x.id === selected);
          const g = grid > 0 ? grid : 0.25;
          const patch = { up: { pitch: n.pitch + 1 }, down: { pitch: n.pitch - 1 }, left: { beat: n.beat - g }, right: { beat: n.beat + g }, shorter: { beats: n.beats - g }, longer: { beats: n.beats + g }, hand: { hand: n.hand === 'L' ? 'R' : 'L' } }[ed.dataset.e];
          if (ed.dataset.e === 'del') { comp.notes = deleteNote(comp.notes, selected); selected = null; } else { comp.notes = updateNote(comp.notes, selected, patch); if (patch.pitch != null) ctx.sound.noteOn(patch.pitch, 80, 0.3, 'user'); }
          return renderRoll();
        }
        const open = e.target.closest('[data-open]');
        if (open) {
          if (dirty() && !(await confirmDialog(tx('Ouvrir une autre composition'), tx('Les modifications non sauvegardées de la composition actuelle seront perdues.'), { okLabel: tx('Ouvrir') }))) return;
          comp = await ctx.api('compositions:get', Number(open.dataset.open));
          saved = JSON.stringify(comp);
          selected = null; cursor = 0;
          renderFields(); renderSide(); return renderRoll();
        }
        const del = e.target.closest('[data-del]');
        if (del) {
          if (!(await confirmDialog(tx('Supprimer la composition'), tx('Cette composition sera définitivement supprimée de ce profil. Exportez-la en MIDI auparavant si vous souhaitez la conserver.'), { okLabel: tx('Supprimer'), danger: true }))) return;
          await ctx.api('compositions:delete', Number(del.dataset.del));
          if (comp.id === Number(del.dataset.del)) { delete comp.id; saved = ''; }
          list = await ctx.api('compositions:list');
          renderSide(); return renderRoll();
        }
        const b = e.target.closest('[data-a]');
        if (!b) return;
        switch (b.dataset.a) {
          case 'rec': return recording ? stopRecording() : startRecording();
          case 'play': return play();
          case 'stop': stopPlayback(); if (recording) stopRecording(); return;
          case 'rest': {
            const beats = comp.timeSignature[1] === 8 ? 1.5 : 1;
            comp.notes = insertRest(comp.notes, cursor, beats);
            cursor += beats;
            return renderRoll();
          }
          case 'chord': return chordDialog();
          case 'quantize': if (!(grid > 0)) return toast(tx('Choisissez d\'abord une grille (croche, noire…).'), { kind: 'warning' }); comp.notes = quantize(comp.notes, grid); return renderRoll();
          case 'save': return save();
          case 'new':
            if (dirty() && !(await confirmDialog(tx('Nouvelle composition'), tx('Les modifications non sauvegardées seront perdues.'), { okLabel: tx('Continuer') }))) return;
            comp = emptyComposition(); saved = JSON.stringify(comp); selected = null; cursor = 0; renderFields(); renderSide(); return renderRoll();
          case 'import': {
            const f = await ctx.api('compositions:pickMidi');
            if (!f) return;
            comp = compositionFromMidi(f.bytes, { title: f.name, split: comp.split });
            comp.title = comp.title === IMPORT_TITLE ? f.name : comp.title;
            saved = ''; selected = null; cursor = 0;
            renderFields(); renderRoll();
            return toast(tx`${comp.notes.length} notes importées : sauvegardez pour conserver la composition.`, { kind: 'success' });
          }
          case 'importscore': {
            if (dirty() && !(await confirmDialog(tx('Importer une partition'), tx('Les modifications non sauvegardées de la composition en cours seront perdues.'), { okLabel: tx('Continuer') }))) return;
            const f = await ctx.api('compositions:pickScore');
            if (!f) return;
            let song;
            try { song = await readMusicXml(f.bytes); } catch (err) { return ctx.error(err, tx('Partition illisible : ')); }
            comp = compositionFromMusicXml(song, { title: f.name, split: comp.split });
            saved = ''; selected = null; cursor = 0;
            renderFields(); renderRoll();
            const warnings = importWarnings(song.importReport);
            modal({
              title: tx('Partition importée'), icon: 'note', wide: true,
              body: `<p>${tx`<strong>${comp.notes.length} notes</strong> importées de « ${esc(f.name)} » (${song.measures.length} mesures, ${comp.bpm} bpm, ${comp.timeSignature.join('/')}${song.notes.some((n) => n.staff === 2) ? tx(', deux portées : main droite / main gauche') : ''}).`}</p>
                ${warnings.length ? `<p class="warn-line">${tx`À vérifier :`}</p><ul class="muted">${warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : `<p class="muted">${tx`Aucune limite de lecture relevée.`}</p>`}
                <p class="faint">${tx`Le fichier d'origine n'est pas modifié. Vérifiez et corrigez les notes dans la grille, puis sauvegardez ou exportez en MIDI.`}</p>`,
              actions: [{ label: tx('Vérifier les notes'), kind: 'primary', icon: 'check' }],
            });
            return;
          }
          case 'export': {
            if (!comp.notes.length) return toast(tx('La composition est vide.'), { kind: 'warning' });
            const file = await ctx.api('midi:saveFile', { bytes: [...compositionToMidi(comp)], name: comp.title });
            if (file) toast(tx`Fichier MIDI exporté : ${file}`, { kind: 'success', timeout: 7000 });
            return;
          }
          case 'learn': {
            if (!comp.notes.length) return toast(tx('La composition est vide.'), { kind: 'warning' });
            const r = await ctx.api('library:importBytes', { bytes: [...compositionToMidi(comp)], name: comp.title });
            await ctx.refreshLibrary();
            const id = r.added[0] ?? r.duplicates?.[0]?.id ?? null;
            if (id) return ctx.navigate('player', { pieceId: id, mode: 'wait' });
            return toast(tx('Impossible d\'ajouter la composition à la bibliothèque.'), { kind: 'warning' });
          }
          default:
        }
      } catch (err) {
        ctx.error(err);
      }
    });

    // clavier MIDI et clavier d'ordinateur
    const offs = [
      ctx.devices.on('noteon', (e) => noteOn(e.pitch, e.velocity)),
      ctx.devices.on('noteoff', (e) => noteOff(e.pitch)),
      ctx.devices.on('pedal', (e) => ctx.sound.setSustain(e.down, 'user')),
    ];
    let octave = s().midi.computerOctave;
    this.onKey = (e, phase) => {
      if (!s().midi.computerKeyboard || e.ctrlKey || e.altKey || e.metaKey) return;
      if (phase === 'down' && (e.code === s().shortcuts.octaveDown || e.code === s().shortcuts.octaveUp)) { octave = Math.max(1, Math.min(7, octave + (e.code === s().shortcuts.octaveUp ? 1 : -1))); return; }
      const p = computerKeyToPitch(e.code, octave);
      if (p == null) return;
      e.preventDefault();
      if (phase === 'down' && !e.repeat) noteOn(p, 90); else if (phase === 'up') noteOff(p);
    };
    // fermeture de l'application : la composition en cours est sauvegardée si elle a été modifiée
    this.flush = async () => { if (recording) stopRecording(); if (dirty() && comp.notes.length) await save(); };
    this.cleanup = () => {
      for (const t of timers) clearTimeout(t);
      if (recording) stopRecording();
      // changement de page : une composition modifiée n'est jamais perdue (sauvegarde automatique)
      if (dirty() && comp.notes.length) ctx.api('compositions:save', comp).then(() => toast(tx`Composition « ${comp.title} » sauvegardée automatiquement.`, { kind: 'success' })).catch((err) => ctx.error(err));
      stopPlayback();
      offs.forEach((o) => o());
      for (const p of [...held.keys()]) noteOff(p);
    };

    renderFields();
    renderSide();
    renderRoll();
  },

  unmount() {
    this.cleanup?.();
    this.cleanup = null;
    this.onKey = null;
    this.flush = null;
  },
};
