// PianoMaster — Bibliothèque : recherche instantanée, filtres, tri, collections, favoris, doublons, fiche morceau

import { i18n } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, el, levelBadge, coverStyle, initials, modal, confirmDialog, promptDialog, toast, debounce, friendlyError } from '../../Components/ui.js';
import { formatDuration, noteName } from '../../../Piano/Notes/notes.js';
import { LEVELS, levelLabel } from '../../../MIDI/Library/analysis.js';
import { parseMidi } from '../../../MIDI/Parser/midi-parser.js';
import { SORTS, UNSORTED, sortPieces, nextSort, sortLabel, handsOf } from '../../../MIDI/Library/sorting.js';

const ROW_H = 58;
const norm = (s) => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Origine d'un morceau (filtre « Origine ») : d'où il vient et sous quelle licence il est fourni. */
const ORIGINS = [
  ['catalog', 'Catalogue libre de droits', (p) => String(p.source).startsWith('catalogue:')],
  ['demo', 'Démonstrations', (p) => String(p.source).startsWith('demo')],
  ['exercise', 'Exercices enregistrés', (p) => p.source === 'exercise'],
  ['kb', 'Knowledge Base', (p) => p.source === 'kb'],
  ['imported', 'Mes fichiers importés', () => true], // tout le reste : fichiers ajoutés par l'utilisateur
];
const originOf = (p) => ORIGINS.find(([, , t]) => t(p))[0];

const SMART = [
  { id: 'all', label: 'Tous les morceaux', icon: 'library', test: () => true },
  { id: 'fav', label: 'Favoris', icon: 'star', test: (p) => p.favorite },
  { id: 'recent', label: 'Récemment joués', icon: 'clock', test: (p) => Boolean(p.last_opened_at) },
  { id: 'learning', label: 'En cours', icon: 'target', test: (p) => p.progress > 0 && p.progress < 90 },
  { id: 'mastered', label: 'Maîtrisés', icon: 'trophy', test: (p) => p.progress >= 90 },
  { id: 'todo', label: 'À trier', icon: 'filter', test: (p) => !p.genre || p.genre === UNSORTED },
  { id: 'demo', label: 'Démonstration', icon: 'sparkles', test: (p) => String(p.source).startsWith('demo') },
  { id: 'exercise', label: 'Exercices enregistrés', icon: 'dumbbell', test: (p) => p.source === 'exercise' },
  { id: 'kb', label: 'Knowledge Base', icon: 'database', test: (p) => p.source === 'kb' },
  { id: 'missing', label: 'Fichiers introuvables', icon: 'alert', test: (p) => p.missing },
];

export default {
  title: 'Bibliothèque',
  async mount(view, ctx, params) {
    const s = ctx.settings;
    const state = {
      query: params.query || '',
      smart: params.smart || 'all',
      collection: null,
      levels: new Set(),
      genre: '',
      duration: '',
      tempo: '',
      key: '',
      progress: '',
      hands: '',
      origin: '',
      sort: SORTS[s.library.sort] ? s.library.sort : 'title',
      sortDir: s.library.sortDir || SORTS[s.library.sort]?.defaultDir || 'asc',
      view: s.library.view,
      selected: params.select || null,
    };
    let list = [];
    let previewStop = null;
    this.state = state;

    view.innerHTML = `<div class="page"><div class="lib">
      <aside class="lib-side" data-side></aside>
      <div style="min-width:0">
        <div class="lib-toolbar">
          <button class="btn primary" data-act="files">${icon('plus', 16)}Ajouter des fichiers</button>
          <button class="btn" data-act="folder">${icon('folder', 16)}Importer un dossier</button>
          <button class="btn" data-act="catalog" title="Morceaux du domaine public arrangés pour PianoMaster">${icon('sparkles', 16)}Catalogue libre de droits</button>
          <span class="spacer"></span>
          <select class="select" data-sort title="Trier par">${Object.entries(SORTS).map(([k, v]) => `<option value="${k}" ${k === state.sort ? 'selected' : ''}>Tri : ${v.label}</option>`).join('')}</select>
          <button class="btn sm sort-dir" data-sortdir title="Inverser le sens du tri"></button>
          <div class="seg" data-viewseg><button data-view="list" title="Liste">${icon('list', 16)}</button><button data-view="grid" title="Vignettes">${icon('grid', 16)}</button></div>
          <button class="icon-btn" data-act="dups" title="Rechercher les doublons (aucune suppression automatique)" aria-label="Rechercher les doublons (aucune suppression automatique)">${icon('copy', 18)}</button>
          <button class="icon-btn" data-act="locate" title="Rechercher les fichiers déplacés ou manquants" aria-label="Rechercher les fichiers déplacés ou manquants">${icon('search', 18)}</button>
          <button class="icon-btn" data-act="csv" title="Exporter la liste (CSV)" aria-label="Exporter la liste (CSV)">${icon('download', 18)}</button>
          <button class="icon-btn" data-act="exportjson" title="Exporter la bibliothèque (métadonnées, collections, annotations)" aria-label="Exporter la bibliothèque (métadonnées, collections, annotations)">${icon('upload', 18)}</button>
          <button class="icon-btn" data-act="importjson" title="Restaurer / fusionner un export de bibliothèque" aria-label="Restaurer / fusionner un export de bibliothèque">${icon('refresh', 18)}</button>
        </div>
        <div class="filters" data-filters></div>
        <div data-count class="muted" style="margin:-4px 0 10px;font-size:.9em"></div>
        <div data-list></div>
      </div>
    </div></div>`;

    const side = view.querySelector('[data-side]');
    const filtersEl = view.querySelector('[data-filters]');
    const listEl = view.querySelector('[data-list]');
    const countEl = view.querySelector('[data-count]');
    document.getElementById('global-search').value = state.query;

    const renderSide = () => {
      const pieces = ctx.pieces;
      side.innerHTML = `${SMART.map((sm) => {
        const n = pieces.filter(sm.test).length;
        if (!n && !['all', 'fav'].includes(sm.id)) return '';
        return `<button class="nav-item ${state.smart === sm.id && !state.collection ? 'active' : ''}" data-smart="${sm.id}">${icon(sm.icon, 17)}<span>${sm.label}</span><span class="nav-badge">${n}</span></button>`;
      }).join('')}
        <div class="nav-section" style="display:flex;align-items:center">Collections<span class="spacer"></span><button class="icon-btn sm" data-newcol title="Nouvelle collection" aria-label="Nouvelle collection">${icon('plus', 15)}</button></div>
        ${ctx.collections.map((c) => `<button class="nav-item ${state.collection === c.id ? 'active' : ''}" data-col="${c.id}">${icon('layers', 17)}<span style="overflow:hidden;text-overflow:ellipsis">${esc(c.name)}</span><span class="nav-badge">${c.count}</span></button>`).join('') || '<p class="faint" style="padding:4px 12px;font-size:.88em">Regroupez vos morceaux : « À apprendre », « Cours du lundi », « Concert »…</p>'}`;
    };

    const genres = () => [...new Set(ctx.pieces.map((p) => p.genre).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const keys = () => [...new Set(ctx.pieces.map((p) => p.key_name).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
    const renderFilters = () => {
      filtersEl.innerHTML = `${LEVELS.map((l) => `<button class="chip btnlike ${state.levels.has(l.level) ? 'on' : ''}" data-level="${l.level}">${l.label}</button>`).join('')}
        <select class="select" data-genre style="height:30px;font-size:.88em"><option value="">Tous les genres</option>${genres().map((g) => `<option ${g === state.genre ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
        <select class="select" data-duration style="height:30px;font-size:.88em"><option value="">Toutes durées</option><option value="short" ${state.duration === 'short' ? 'selected' : ''}>Moins de 3 min</option><option value="mid" ${state.duration === 'mid' ? 'selected' : ''}>3 à 6 min</option><option value="long" ${state.duration === 'long' ? 'selected' : ''}>Plus de 6 min</option></select>
        <select class="select" data-tempo style="height:30px;font-size:.88em"><option value="">Tous tempos</option><option value="slow" ${state.tempo === 'slow' ? 'selected' : ''}>Lent (&lt; 80)</option><option value="mid" ${state.tempo === 'mid' ? 'selected' : ''}>Modéré (80–120)</option><option value="fast" ${state.tempo === 'fast' ? 'selected' : ''}>Rapide (&gt; 120)</option></select>
        <select class="select" data-key style="height:30px;font-size:.88em" title="Tonalité estimée automatiquement"><option value="">Toutes tonalités</option>${keys().map((k) => `<option ${k === state.key ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>
        <select class="select" data-progress style="height:30px;font-size:.88em"><option value="">Toute progression</option><option value="none" ${state.progress === 'none' ? 'selected' : ''}>Jamais travaillés</option><option value="low" ${state.progress === 'low' ? 'selected' : ''}>Progression &lt; 50 %</option><option value="high" ${state.progress === 'high' ? 'selected' : ''}>Progression ≥ 50 %</option></select>
        <select class="select" data-hands style="height:30px;font-size:.88em" title="Nombre de mains (renseigné par le catalogue ou dans la fiche du morceau)"><option value="">Une ou deux mains</option><option value="1" ${state.hands === '1' ? 'selected' : ''}>Une main</option><option value="2" ${state.hands === '2' ? 'selected' : ''}>Deux mains</option><option value="unknown" ${state.hands === 'unknown' ? 'selected' : ''}>Non renseigné</option></select>
        <select class="select" data-origin style="height:30px;font-size:.88em" title="Origine et licence"><option value="">Toutes origines</option>${ORIGINS.map(([k, l]) => `<option value="${k}" ${state.origin === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        ${state.levels.size || state.genre || state.duration || state.tempo || state.key || state.progress || state.hands || state.origin ? `<button class="chip btnlike" data-clear>${icon('x', 12)}Effacer les filtres</button>` : ''}`;
    };

    const compute = () => {
      const terms = norm(state.query).split(/\s+/).filter(Boolean);
      const smart = SMART.find((x) => x.id === state.smart) || SMART[0];
      list = ctx.pieces.filter((p) => {
        if (state.collection) { if (!p.collections.includes(state.collection)) return false; } else if (!smart.test(p)) return false;
        if (state.levels.size && !state.levels.has(p.level)) return false;
        if (state.genre && p.genre !== state.genre) return false;
        if (state.duration === 'short' && p.duration >= 180) return false;
        if (state.duration === 'mid' && (p.duration < 180 || p.duration > 360)) return false;
        if (state.duration === 'long' && p.duration <= 360) return false;
        if (state.tempo === 'slow' && !(p.tempo < 80)) return false;
        if (state.tempo === 'mid' && !(p.tempo >= 80 && p.tempo <= 120)) return false;
        if (state.tempo === 'fast' && !(p.tempo > 120)) return false;
        if (state.key && p.key_name !== state.key) return false;
        if (state.progress === 'none' && p.progress > 0) return false;
        if (state.progress === 'low' && !(p.progress > 0 && p.progress < 50)) return false;
        if (state.progress === 'high' && !(p.progress >= 50)) return false;
        if (state.hands === 'unknown' ? handsOf(p) != null : state.hands && handsOf(p) !== Number(state.hands)) return false;
        if (state.origin && originOf(p) !== state.origin) return false;
        if (terms.length) {
          if (!p._search) p._search = norm(`${p.title} ${p.composer} ${p.artist} ${p.genre} ${p.tags} ${p.key_name} ${p.file_name} ${p.comment} niveau${p.level}`);
          if (!terms.every((t) => p._search.includes(t))) return false;
        }
        return true;
      });
      // tri de toute la liste filtrée (pas seulement des lignes affichées) ; « Récemment joués » sans tri choisi :
      // la dernière ouverture d'abord
      list = state.smart === 'recent' && state.sort === 'title' ? sortPieces(list, 'opened', 'desc') : sortPieces(list, state.sort, state.sortDir);
    };
    const syncSortControls = () => {
      const sel = view.querySelector('[data-sort]');
      if (sel) sel.value = state.sort;
      const b = view.querySelector('[data-sortdir]');
      if (b) {
        b.innerHTML = `${state.sortDir === 'desc' ? '▼' : '▲'} ${esc(SORTS[state.sort].dirs[state.sortDir === 'desc' ? 1 : 0])}`;
        b.title = `${sortLabel(state.sort, state.sortDir)} — cliquer pour inverser`;
      }
    };
    const setSort = (key, dir) => {
      state.sort = key;
      state.sortDir = dir;
      ctx.patchSettings({ 'library.sort': key, 'library.sortDir': dir });
      syncSortControls();
      renderList();
    };

    const rowHtml = (p, i) => `<div class="trow ${p.id === state.selected ? 'sel' : ''} ${p.missing ? 'missing' : ''}" data-id="${p.id}" style="position:absolute;left:0;right:0;top:${i * ROW_H}px">
      <div class="cover" style="${coverStyle(p.title)};width:36px;height:36px;font-size:.85em">${esc(initials(p.title))}</div>
      <div class="cell"><div class="t" title="${esc(p.title)}">${esc(p.title)}</div><div class="s">${esc(p.genre || '')}${p.tags ? ` · ${esc(p.tags)}` : ''}</div></div>
      <div class="cell muted" title="${esc(p.composer || p.artist || '')}">${esc(p.composer || p.artist || '—')}</div>
      <div class="cell">${levelBadge(p.level)}</div>
      <div class="cell muted" style="font-variant-numeric:tabular-nums">${formatDuration(p.duration)}</div>
      <div class="cell muted">${p.tempo ? `${Math.round(p.tempo)} bpm` : '—'}</div>
      <div class="cell">${p.progress > 0 ? `<div class="progress" title="${Math.round(p.progress)} %"><i style="width:${Math.min(100, p.progress)}%"></i></div>` : '<span class="faint">—</span>'}</div>
      <div class="acts"><button class="icon-btn sm ${p.favorite ? 'fav' : ''}" data-fav="${p.id}" title="Favori" aria-label="Favori">${icon(p.favorite ? 'starFill' : 'star', 16)}</button><button class="icon-btn sm" data-playid="${p.id}" title="Jouer" aria-label="Jouer">${icon('play', 15)}</button></div>
    </div>`;

    const renderVisible = () => {
      const box = listEl.querySelector('.vlist');
      if (!box) return;
      const rect = box.getBoundingClientRect();
      const vrect = view.getBoundingClientRect();
      const start = Math.max(0, Math.floor((vrect.top - rect.top) / ROW_H) - 8);
      const end = Math.min(list.length, Math.ceil((vrect.bottom - rect.top) / ROW_H) + 8);
      if (box.dataset.range === `${start}-${end}-${list.length}`) return;
      box.dataset.range = `${start}-${end}-${list.length}`;
      box.innerHTML = list.slice(start, end).map((p, k) => rowHtml(p, start + k)).join('');
    };

    let gridLimit = 400;
    let gridKey = '';
    const renderList = () => {
      compute();
      // nouvelle recherche ou nouveaux filtres : la grille repart des 400 premières cartes
      const key = `${state.query}|${state.smart}|${state.collection}|${[...state.levels]}|${state.genre}|${state.duration}|${state.tempo}|${state.key}|${state.progress}|${state.hands}|${state.origin}|${state.sort}|${state.sortDir}`;
      if (key !== gridKey) { gridKey = key; gridLimit = 400; }
      countEl.textContent = `${list.length} morceau${list.length > 1 ? 'x' : ''}${state.query ? ` pour « ${state.query} »` : ''}`;
      view.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === state.view));
      if (!list.length) {
        listEl.innerHTML = `<div class="card flat empty">${icon(ctx.pieces.length ? 'search' : 'music', 42)}<h3>${ctx.pieces.length ? 'Aucun morceau ne correspond' : 'Votre bibliothèque est vide'}</h3><p>${ctx.pieces.length ? 'Modifiez la recherche ou les filtres.' : 'Ajoutez des fichiers MIDI, importez un dossier entier ou glissez-les dans la fenêtre.'}</p></div>`;
        return;
      }
      if (state.view === 'grid') {
        // 2.2 : plus de limite fixe — 400 cartes d'abord (affichage rapide), puis 400 de plus à la demande
        const shown = list.slice(0, gridLimit);
        listEl.innerHTML = `<div class="cards">${shown.map((p) => `<div class="pcard" data-id="${p.id}"><div class="art" style="${coverStyle(p.title)}"><span class="big">${esc(initials(p.title))}</span>${levelBadge(p.level)}</div>
          <div class="body"><div class="t" title="${esc(p.title)}">${esc(p.title)}</div><div class="muted" style="font-size:.88em">${esc(p.composer || p.genre || '—')} · ${formatDuration(p.duration)}</div>
          <div class="row"><div class="progress" style="flex:1"><i style="width:${Math.min(100, p.progress)}%"></i></div><button class="icon-btn sm ${p.favorite ? 'fav' : ''}" data-fav="${p.id}" style="${p.favorite ? 'color:var(--warning)' : ''}" aria-label="Favori">${icon(p.favorite ? 'starFill' : 'star', 15)}</button><button class="icon-btn sm" data-playid="${p.id}" aria-label="Ouvrir ce morceau" title="Ouvrir ce morceau">${icon('play', 14)}</button></div></div></div>`).join('')}</div>
          ${list.length > shown.length ? `<div class="row" style="justify-content:center;margin-top:14px;gap:12px"><span class="muted">${shown.length} affichés sur ${list.length}</span><button class="btn" data-more>${icon('plus', 15)}Afficher ${Math.min(400, list.length - shown.length)} de plus</button></div>` : ''}`;
        return;
      }
      const head = (k, l) => {
        const on = state.sort === k;
        const arrow = on ? (state.sortDir === 'desc' ? ' ▼' : ' ▲') : '';
        return `<button data-sorthead="${k}" class="${on ? 'on' : ''}" aria-sort="${on ? (state.sortDir === 'desc' ? 'descending' : 'ascending') : 'none'}" title="${esc(on ? `${sortLabel(k, state.sortDir)} — cliquer pour inverser` : `Trier par ${SORTS[k].label.toLowerCase()}`)}">${l}${arrow}</button>`;
      };
      listEl.innerHTML = `<div class="table"><div class="thead"><span></span>${head('title', 'Titre')}${head('composer', 'Compositeur')}${head('level', 'Niveau')}${head('duration', 'Durée')}${head('tempo', 'Tempo')}${head('progress', 'Progression')}<span></span></div>
        <div class="vlist" style="height:${list.length * ROW_H}px"></div></div>`;
      renderVisible();
    };

    const rerender = () => {
      syncSortControls();
      renderSide();
      renderFilters();
      renderList();
    };

    const onScroll = () => renderVisible();
    view.addEventListener('scroll', onScroll);
    this.cleanup = () => {
      view.removeEventListener('scroll', onScroll);
      previewStop?.();
      document.querySelector('.drawer')?.remove();
      offLib();
    };
    const offLib = ctx.on('library', () => {
      rerender();
      if (state.selected && document.querySelector('.drawer')) openDrawer(state.selected, true);
    });

    // ——— Fiche morceau ———
    const openDrawer = async (id, keepScroll = false) => {
      const p = ctx.piece(id);
      if (!p) return;
      state.selected = id;
      listEl.querySelectorAll('.trow').forEach((r) => r.classList.toggle('sel', Number(r.dataset.id) === id));
      let full;
      try { full = await ctx.api('library:get', id); } catch (e) { return ctx.error(e); }
      const a = full.analysis || {};
      const old = document.querySelector('.drawer');
      const scroll = keepScroll ? old?.querySelector('.drawer-body')?.scrollTop : 0;
      old?.remove();
      const nn = (x) => (x == null ? '—' : noteName(x, { lang: s.general.noteNames, octaveStyle: s.general.octaveStyle }));
      const d = el(`<aside class="drawer">
        <div class="drawer-head"><div class="cover" style="${coverStyle(p.title)};width:58px;height:58px;font-size:1.3em">${esc(initials(p.title))}</div>
          <div style="flex:1;min-width:0"><h3 style="margin:0 0 4px;font-family:var(--font-display);font-size:1.25em">${esc(p.title)}</h3><div class="muted">${esc(p.composer || 'Compositeur inconnu')}</div><div class="row" style="margin-top:8px">${levelBadge(p.level)}${full.level_manual != null ? '<span class="chip">ajusté</span>' : ''}${p.missing ? '<span class="chip" style="color:var(--danger)">fichier introuvable</span>' : ''}</div></div>
          <button class="icon-btn" data-close title="Fermer" aria-label="Fermer">${icon('x', 18)}</button></div>
        <div class="drawer-body">
          <div class="row wrap"><button class="btn primary" data-open="wait">${icon('target', 16)}Apprendre</button><button class="btn" data-open="play">${icon('play', 15)}Jouer</button><button class="btn" data-open="listen">${icon('volume', 16)}Écouter</button><button class="btn ghost" data-preview>${icon('eye', 16)}Aperçu</button></div>
          <div class="kv">
            <div><span>Durée</span><strong>${formatDuration(p.duration)}</strong></div><div><span>Tempo</span><strong>${p.tempo ? `${Math.round(p.tempo)} bpm` : '—'}${a.tempoMin !== a.tempoMax && a.tempoMin ? ` <small class="faint">(${a.tempoMin}–${a.tempoMax})</small>` : ''}</strong></div>
            <div><span>Mesure</span><strong>${esc(p.time_signature || '—')}</strong></div><div><span>Tonalité estimée</span><strong>${esc(p.key_name || '—')}</strong></div>
            <div><span>Notes</span><strong>${p.note_count ?? '—'}</strong></div><div><span>Accords</span><strong>${p.chord_count ?? '—'}</strong></div>
            <div><span>Étendue</span><strong>${nn(p.range_low)} → ${nn(p.range_high)}</strong></div><div><span>Polyphonie max.</span><strong>${full.max_polyphony ?? '—'}</strong></div>
            <div><span>Pistes</span><strong>${p.track_count ?? '—'}</strong></div><div><span>Pédale</span><strong>${p.uses_pedal ? 'Oui' : 'Non'}</strong></div>
            <div><span>Difficulté calculée</span><strong>${(p.difficulty ?? 0).toFixed(1)} / 5</strong></div><div><span>Notes / seconde</span><strong>${a.features?.notesPerSecond ?? '—'}</strong></div>
          </div>
          ${p.progress > 0 ? `<div><div class="row"><strong>Progression</strong><span class="spacer"></span><span class="muted">${Math.round(p.progress)} % · meilleure précision ${Math.round(p.best_accuracy || 0)} % · ${formatDuration(p.total_time || 0)} de travail</span></div><div class="progress" style="margin-top:8px"><i style="width:${Math.min(100, p.progress)}%"></i></div></div>` : ''}
          <hr class="sep" style="margin:4px 0">
          <div class="grid g-2" style="gap:10px">
            <label class="field">Titre<input class="input" data-f="title" value="${esc(full.title)}"></label>
            <label class="field">Compositeur<input class="input" data-f="composer" value="${esc(full.composer)}"></label>
            <label class="field">Artiste / interprète<input class="input" data-f="artist" value="${esc(full.artist)}"></label>
            <label class="field">Arrangeur<input class="input" data-f="arranger" value="${esc(full.arranger)}"></label>
            <label class="field">Genre<input class="input" data-f="genre" value="${esc(full.genre)}" list="genres-list"></label>
            <label class="field">Niveau<select class="select" data-f="level_manual"><option value="">Automatique (${LEVELS[full.level_auto]?.label})</option>${LEVELS.map((l) => `<option value="${l.level}" ${full.level_manual === l.level ? 'selected' : ''}>${l.level} — ${l.label}</option>`).join('')}</select></label>
          </div>
          <datalist id="genres-list">${genres().concat(['Classique', 'Jazz', 'Blues', 'Rock', 'Pop', 'Noël', 'Disney', 'Musique de film', 'Jeux vidéo', 'Variété française', 'Musiques du monde', 'Exercices', 'Gammes', 'Accords', 'Improvisation', 'Personnel', 'À trier']).filter((g, i, arr) => arr.indexOf(g) === i).map((g) => `<option value="${esc(g)}">`).join('')}</datalist>
          <label class="field">Mots-clés<input class="input" data-f="tags" value="${esc(full.tags)}" placeholder="séparés par des virgules"></label>
          <label class="field">Note personnelle<textarea class="input" data-f="comment" placeholder="Doigtés, conseils du professeur, objectifs…">${esc(full.comment)}</textarea></label>
          <div><strong>Collections</strong><div class="tag-line" style="margin-top:8px">${ctx.collections.map((c) => `<button class="chip btnlike ${p.collections.includes(c.id) ? 'on' : ''}" data-togglecol="${c.id}">${esc(c.name)}</button>`).join('')}<button class="chip btnlike" data-newcol>${icon('plus', 12)}Nouvelle</button></div></div>
          ${full.license || full.provenance ? `<div class="card flat" style="padding:12px"><strong>${icon('shield', 14)} Provenance et licence</strong>
            ${full.skills ? `<p style="margin:6px 0 0"><span class="faint">Compétences travaillées :</span> ${esc(full.skills)}</p>` : ''}${full.hands_info ? `<p style="margin:4px 0 0"><span class="faint">Mains :</span> ${esc(full.hands_info)}</p>` : ''}
            ${full.provenance ? `<p style="margin:4px 0 0"><span class="faint">Provenance :</span> ${esc(full.provenance)}</p>` : ''}${full.license ? `<p style="margin:4px 0 0"><span class="faint">Licence :</span> ${esc(full.license)}</p>` : ''}</div>` : ''}
          <div class="faint" style="font-size:.85em;word-break:break-all">${esc(full.path)}<br>Importé le ${new Date(full.imported_at).toLocaleString(i18n.locale)} · ${full.play_count || 0} ouverture(s)</div>
          <div class="col" data-extras style="gap:12px"></div>
        </div>
        <div class="drawer-foot">
          <button class="btn sm" data-a="rename" title="Renommer le fichier : « Compositeur - Titre.mid »">${icon('wand', 15)}Renommer le fichier</button>
          <button class="btn sm" data-a="reveal">${icon('folder', 15)}Explorateur</button>
          <button class="btn sm" data-a="reanalyze">${icon('refresh', 15)}Réanalyser</button>
          ${p.missing ? `<button class="btn sm" data-a="relocate">${icon('link', 15)}Relocaliser</button>` : ''}
          ${ctx.kbAvailable === false ? '' : `<button class="btn sm" data-a="kb" title="Déposer dans la boîte d'import de la MIDI Knowledge Base">${icon('database', 15)}Vers la Knowledge Base</button>`}
          <span class="spacer"></span>
          <button class="btn sm danger" data-a="remove">${icon('trash', 15)}Retirer</button>
        </div></aside>`);
      document.body.append(d);
      if (scroll) d.querySelector('.drawer-body').scrollTop = scroll;
      renderExtras(d, id, p).then(() => { if (scroll) d.querySelector('.drawer-body').scrollTop = scroll; });
      const save = debounce(async (field, value) => {
        try {
          await ctx.api('library:update', id, { [field]: value });
          await ctx.refreshLibrary();
        } catch (e) { ctx.error(e); }
      }, 500);
      d.addEventListener('input', (e) => { const f = e.target.dataset.f; if (f && f !== 'level_manual') save(f, e.target.value); });
      d.addEventListener('change', (e) => { if (e.target.dataset.f === 'level_manual') save('level_manual', e.target.value === '' ? null : Number(e.target.value)); });
      d.onclick = async (e) => {
        const t = e.target.closest('button');
        if (!t) return;
        try {
          if (t.dataset.close !== undefined) { previewStop?.(); d.remove(); state.selected = null; listEl.querySelectorAll('.trow.sel').forEach((r) => r.classList.remove('sel')); return; }
          if (t.dataset.open) { previewStop?.(); d.remove(); return ctx.navigate('player', { pieceId: id, mode: t.dataset.open }); }
          if (t.dataset.preview !== undefined) return togglePreview(id, t);
          if (t.dataset.togglecol) {
            const cid = Number(t.dataset.togglecol);
            await ctx.api(p.collections.includes(cid) ? 'collections:remove' : 'collections:add', cid, [id]);
            await ctx.refreshLibrary();
            return;
          }
          if (t.dataset.newcol !== undefined) {
            const name = await promptDialog('Nouvelle collection', 'Nom de la collection');
            if (!name) return;
            const cid = await ctx.api('collections:create', name);
            await ctx.api('collections:add', cid, [id]);
            await ctx.refreshLibrary();
            return;
          }
          const act = t.dataset.a;
          if (act === 'rename') {
            const r = await ctx.api('library:rename', id);
            toast(`Fichier renommé : ${r.file_name}`, { kind: 'success' });
            await ctx.refreshLibrary();
          } else if (act === 'reveal') await ctx.api('library:reveal', id);
          else if (act === 'reanalyze') { await ctx.api('library:reanalyze', id); await ctx.refreshLibrary(); toast('Analyse recalculée.', { kind: 'success' }); }
          else if (act === 'relocate') { const r = await ctx.api('library:relocate', id); if (r) { await ctx.refreshLibrary(); toast('Fichier retrouvé.', { kind: 'success' }); } }
          else if (act === 'kb') { const target = await ctx.api('kb:send', id); toast(`Déposé dans la Knowledge Base : ${target.split(/[\\/]/).slice(-3).join('/')}`, { kind: 'success', timeout: 6000 }); }
          else if (act === 'remove') removePieces([id], d);
        } catch (err) {
          ctx.error(err);
        }
      };
    };

    // ——— Œuvre, versions, ressources, annotations, marqueurs (fiche morceau) ———
    const KIND_ICON = { midi: 'music', musicxml: 'note', pdf: 'file', audio: 'volume', video: 'video', other: 'file' };
    const KIND_LABEL = { midi: 'MIDI', musicxml: 'MusicXML', pdf: 'PDF', audio: 'Audio', video: 'Vidéo', other: 'Document' };
    const renderExtras = async (d, id, p) => {
      const box = d.querySelector('[data-extras]');
      if (!box) return;
      let work;
      let res;
      let notes;
      let marks;
      try {
        [work, res, notes, marks] = await Promise.all([ctx.api('works:get', id), ctx.api('resources:list', id), ctx.api('annotations:list', id), ctx.api('markers:list', id)]);
      } catch (e) { return ctx.error(e); }
      box.innerHTML = `
        <div class="card flat" style="padding:12px"><strong>${icon('layers', 15)} Œuvre et versions</strong>
          <p class="faint" style="margin:4px 0 8px;font-size:.86em">Regroupez plusieurs fichiers d'une même œuvre (original, version facile, arrangement…).</p>
          <div class="row"><input class="input" style="flex:1" data-work placeholder="Œuvre (ex. Lettre à Élise)" value="${esc(work.work?.title || '')}"><input class="input" style="width:150px" data-version placeholder="Version" value="${esc(work.version_label || '')}"><button class="btn sm" data-x="savework">${icon('check', 14)}</button></div>
          ${work.versions.length > 1 ? `<div style="margin-top:8px">${work.versions.map((v) => `<div class="track-row" ${v.id !== id ? `data-goto="${v.id}" style="cursor:pointer"` : ''}><span class="dot" style="background:${v.id === id ? 'var(--accent)' : 'var(--text-faint)'}"></span><span class="name">${esc(v.version_label || v.title)} <span class="faint">— ${esc(v.file_name)}</span></span>${levelBadge(v.level)}</div>`).join('')}</div>` : ''}
        </div>
        <div class="card flat" style="padding:12px"><div class="row"><strong>${icon('link', 15)} Ressources associées</strong><span class="spacer"></span>
          <select class="select" data-addkind style="height:30px;font-size:.88em"><option value="">＋ Ajouter…</option><option value="musicxml">Partition MusicXML</option><option value="pdf">Partition PDF</option><option value="audio">Audio de référence</option><option value="video">Vidéo de référence</option><option value="midi">Autre fichier MIDI</option><option value="other">Autre document</option></select></div>
          ${res.length ? res.map((r) => `<div class="track-row">${icon(KIND_ICON[r.kind] || 'file', 15)}<span class="name" title="${esc(r.path)}">${esc(r.label || r.path)} <span class="faint">(${KIND_LABEL[r.kind] || r.kind})</span>${r.missing ? ' <span class="chip" style="color:var(--danger)">introuvable</span>' : ''}</span>
            ${r.missing ? `<button class="btn sm" data-res-relink="${r.id}">Relier</button>` : `${r.kind === 'musicxml' ? `<button class="btn sm primary" data-res-score="${r.id}" title="Afficher la partition et la jouer">${icon('note', 13)}Partition</button>` : ''}${r.kind === 'midi' ? `<button class="btn sm" data-res-import="${r.id}" title="Ajouter ce fichier comme version">${icon('plus', 13)}Version</button>` : ''}<button class="btn sm" data-res-open="${r.id}">${icon('external', 13)}Ouvrir</button>`}
            <button class="icon-btn sm" data-res-reveal="${r.id}" title="Explorateur" aria-label="Explorateur">${icon('folder', 14)}</button><button class="icon-btn sm" data-res-del="${r.id}" title="Retirer le lien (le fichier n'est pas supprimé)" aria-label="Retirer le lien (le fichier n'est pas supprimé)">${icon('x', 14)}</button></div>`).join('') : '<p class="faint" style="margin:6px 0 0;font-size:.86em">Aucune : ajoutez une partition PDF ou MusicXML, un enregistrement audio ou une vidéo de référence. Les fichiers restent à leur place.</p>'}
          <p class="faint" style="margin:6px 0 0;font-size:.82em">Les PDF s'affichent dans la visionneuse intégrée ; la reconnaissance de la musique dans un PDF image (OMR) n'est pas intégrée.</p>
        </div>
        <div class="card flat" style="padding:12px"><strong>${icon('edit', 15)} Annotations personnelles</strong>
          ${notes.map((a) => `<div class="track-row"><span class="name" style="white-space:normal">${a.measure ? `<span class="chip">mesure ${a.measure}</span> ` : ''}${esc(a.text)}</span><button class="icon-btn sm" data-note-del="${a.id}" title="Supprimer" aria-label="Supprimer">${icon('trash', 14)}</button></div>`).join('')}
          <div class="row" style="margin-top:8px"><input class="input" type="number" min="1" data-note-m placeholder="Mesure" style="width:90px"><input class="input" style="flex:1" data-note-t placeholder="Ex. « mesure 12 : pouce sous le 3e doigt »"><button class="btn sm" data-x="addnote">${icon('plus', 14)}</button></div>
        </div>
        <div class="card flat" style="padding:12px"><strong>${icon('repeat', 15)} Passages marqués</strong>
          ${marks.length ? marks.map((m) => `<div class="track-row"><span class="name">${esc(m.name)} <span class="faint">${formatDuration(m.start)}${m.end ? ` → ${formatDuration(m.end)}` : ''}</span></span><button class="btn sm" data-mark-go="${m.id}">${icon('repeat', 13)}Travailler</button><button class="icon-btn sm" data-mark-del="${m.id}" aria-label="Supprimer ce passage" title="Supprimer ce passage">${icon('x', 14)}</button></div>`).join('') : '<p class="faint" style="margin:6px 0 0;font-size:.86em">Créez des marqueurs pendant la lecture (panneau d\'informations › Passages).</p>'}
        </div>`;
      box.onchange = async (e) => {
        if (e.target.dataset.addkind === undefined || !e.target.value) return;
        try {
          const r = await ctx.api('resources:add', id, e.target.value);
          if (r?.length) { toast(`${r.length} ressource(s) associée(s).`, { kind: 'success' }); await ctx.refreshLibrary(); renderExtras(d, id, p); }
        } catch (err) { ctx.error(err); }
        e.target.value = '';
      };
      box.onclick = async (e) => {
        const b = e.target.closest('button, [data-goto]');
        if (!b) return;
        e.stopPropagation();
        try {
          if (b.dataset.goto) return openDrawer(Number(b.dataset.goto));
          if (b.dataset.x === 'savework') {
            await ctx.api('works:set', id, { title: box.querySelector('[data-work]').value, composer: p.composer, versionLabel: box.querySelector('[data-version]').value });
            await ctx.refreshLibrary();
            toast('Œuvre enregistrée.', { kind: 'success', timeout: 1800 });
            return renderExtras(d, id, p);
          }
          if (b.dataset.x === 'addnote') {
            const text = box.querySelector('[data-note-t]').value;
            const m = Number(box.querySelector('[data-note-m]').value) || null;
            await ctx.api('annotations:add', id, { text, measure: m });
            return renderExtras(d, id, p);
          }
          if (b.dataset.noteDel) { await ctx.api('annotations:delete', Number(b.dataset.noteDel)); return renderExtras(d, id, p); }
          if (b.dataset.markDel) { await ctx.api('markers:delete', Number(b.dataset.markDel)); return renderExtras(d, id, p); }
          if (b.dataset.markGo) {
            const m = marks.find((x) => x.id === Number(b.dataset.markGo));
            d.remove();
            return ctx.navigate('player', { pieceId: id, loopTimes: [m.start, m.end ?? m.start + 4] });
          }
          if (b.dataset.resOpen) return ctx.api('resources:open', Number(b.dataset.resOpen));
          if (b.dataset.resReveal) return ctx.api('resources:reveal', Number(b.dataset.resReveal));
          if (b.dataset.resScore) { d.remove(); return ctx.navigate('player', { resourceId: Number(b.dataset.resScore), pieceId: id, view: 'score' }); }
          if (b.dataset.resImport) {
            const r = res.find((x) => x.id === Number(b.dataset.resImport));
            const rep = await ctx.api('library:import', [r.path]);
            const newId = rep.added[0] ?? null;
            if (newId && work.work) await ctx.api('works:set', newId, { title: work.work.title, composer: work.work.composer, versionLabel: r.label });
            await ctx.refreshLibrary();
            return toast(newId ? 'Version ajoutée à la bibliothèque.' : 'Ce fichier est déjà dans la bibliothèque.', { kind: 'success' });
          }
          if (b.dataset.resRelink) { await ctx.api('resources:relink', Number(b.dataset.resRelink)); return renderExtras(d, id, p); }
          if (b.dataset.resDel) {
            if (!(await confirmDialog('Retirer la ressource', 'Le lien est retiré de la fiche ; <strong>le fichier n\'est pas supprimé</strong> du disque.', { okLabel: 'Retirer le lien' }))) return;
            await ctx.api('resources:remove', Number(b.dataset.resDel));
            await ctx.refreshLibrary();
            return renderExtras(d, id, p);
          }
        } catch (err) { ctx.error(err); }
      };
    };

    const removePieces = async (ids, drawer) => {
      if (s.general.confirmDelete && !(await confirmDialog('Retirer de la bibliothèque', `Retirer ${ids.length > 1 ? `${ids.length} morceaux` : 'ce morceau'} de la bibliothèque ? <br><strong>Le fichier MIDI n'est pas supprimé</strong> du disque, et vous pourrez annuler.`, { okLabel: 'Retirer', danger: true }))) return;
      await ctx.api('library:remove', ids);
      drawer?.remove();
      state.selected = null;
      await ctx.refreshLibrary();
      toast(`${ids.length > 1 ? `${ids.length} morceaux retirés` : 'Morceau retiré'}.`, { action: { label: 'Annuler', run: async () => { await ctx.api('library:undoRemove', ids); await ctx.refreshLibrary(); } }, timeout: 8000 });
    };

    const togglePreview = async (id, btn) => {
      if (previewStop) { previewStop(); return; }
      try {
        const { bytes } = await ctx.api('library:read', id);
        const song = parseMidi(bytes);
        const t0 = song.notes[0]?.time || 0;
        const notes = song.notes.filter((n) => n.time - t0 < 15 && !song.tracks.find((t) => t.index === n.track)?.isDrum);
        const timers = notes.map((n) => setTimeout(() => ctx.sound.noteOn(n.pitch, n.velocity, Math.min(n.soundDuration, 3)), (n.time - t0) * 1000));
        btn.innerHTML = `${icon('stop', 15)}Arrêter`;
        const end = setTimeout(() => previewStop?.(), 15500);
        previewStop = () => {
          timers.forEach(clearTimeout);
          clearTimeout(end);
          ctx.sound.allOff();
          previewStop = null;
          if (btn.isConnected) btn.innerHTML = `${icon('eye', 16)}Aperçu`;
        };
      } catch (e) { ctx.error(e); }
    };

    /** Catalogue libre de droits : métadonnées complètes, ajout sélectif ou total (doublons ignorés). */
    const showCatalog = async () => {
      const list = (await ctx.api('catalog:list')).sort((a, b) => a.level - b.level || a.title.localeCompare(b.title, 'fr'));
      const body = el(`<div class="col" style="gap:8px">
        <p style="margin:0">Œuvres du <strong>domaine public</strong>, classées du plus simple au plus exigeant : des <strong>arrangements simplifiés écrits pour PianoMaster</strong> et des <strong>pièces originales</strong> dont le fichier MIDI provient d'une source libre vérifiée (licence de chaque fichier contrôlée, voir la provenance). Les chansons protégées (films, variété récente) peuvent être ajoutées à partir de vos propres fichiers.</p>
        <div style="max-height:52vh;overflow:auto" class="col">${list.map((p) => `<label class="track-row" style="cursor:${p.inLibrary ? 'default' : 'pointer'};align-items:flex-start" data-catrow="${esc(p.id)}">
          <input type="checkbox" data-cat="${esc(p.id)}" ${p.inLibrary ? 'checked disabled' : ''} style="margin-top:4px" aria-label="${esc(p.title)}">
          <span class="name" style="white-space:normal"><strong>${esc(p.title)}</strong> — ${esc(p.composer)} ${p.sourced ? '<span class="chip" style="font-size:.75em">Pièce originale · fichier sourcé</span>' : '<span class="chip" style="font-size:.75em">Arrangement PianoMaster</span>'}<br>
          <span class="faint" style="font-size:.86em">Niveau ${p.level} (${esc(levelLabel(p.level))}${p.sourced ? ', estimation' : ''}) · ${formatDuration(p.duration)} · ${esc(p.handsInfo)} · ${esc(p.skills.join(', '))}<br>${esc(p.license)}<br>Provenance : ${esc(p.provenance)}</span></span>
          ${p.inLibrary ? '<span class="chip on">Dans la bibliothèque</span>' : ''}</label>`).join('')}</div></div>`);
      const add = (ids) => ctx.importWith('library:seedCatalog', ids); // rapport d'import affiché par importWith
      modal({
        title: `Catalogue libre de droits (${list.length} morceaux)`, icon: 'sparkles', wide: true, body,
        actions: [
          { label: 'Fermer', kind: 'ghost' },
          { label: 'Ajouter la sélection', icon: 'plus', run: (b) => { const ids = [...b.querySelectorAll('[data-cat]:checked:not(:disabled)')].map((x) => x.dataset.cat); if (!ids.length) { toast('Cochez au moins un morceau.', { kind: 'warning' }); return false; } return add(ids); } },
          { label: 'Tout ajouter', kind: 'primary', icon: 'download', run: () => add(null) },
        ],
      });
    };

    const showDuplicates = async () => {
      const groups = await ctx.api('library:duplicates');
      if (!groups.length) return toast('Aucun doublon musical détecté : chaque morceau est unique.', { kind: 'success' });
      const body = el(`<div class="col"><p>Ces morceaux contiennent la <strong>même musique</strong> (fichiers différents). Conservez-en un par groupe.</p>
        ${groups.map((g, gi) => `<div class="card flat" style="padding:12px">${g.map((p, i) => `<label class="track-row"><input type="checkbox" data-dup="${p.id}" ${i > 0 ? 'checked' : ''}><span class="name"><strong>${esc(p.title)}</strong> <span class="faint">— ${esc(p.file_name)}</span></span><span class="faint" style="font-size:.85em">${i === 0 ? 'le plus ancien' : ''}</span></label>`).join('')}</div>`).join('')}
        <p class="faint" style="font-size:.88em">Les morceaux cochés seront retirés de la bibliothèque (fichiers conservés sur le disque).</p></div>`);
      modal({
        title: `${groups.length} groupe${groups.length > 1 ? 's' : ''} de doublons`, icon: 'copy', wide: true, body,
        actions: [{ label: 'Annuler', kind: 'ghost' }, { label: 'Retirer les doublons cochés', kind: 'primary', run: async (b) => {
          const ids = [...b.querySelectorAll('[data-dup]:checked')].map((x) => Number(x.dataset.dup));
          if (ids.length) { await ctx.api('library:remove', ids); await ctx.refreshLibrary(); toast(`${ids.length} doublon(s) retiré(s).`, { kind: 'success', action: { label: 'Annuler', run: async () => { await ctx.api('library:undoRemove', ids); await ctx.refreshLibrary(); } } }); }
        } }],
      });
    };

    // ——— Événements ———
    view.addEventListener('click', async (e) => {
      try {
        const t = e.target.closest('button, .trow, .pcard');
        if (!t) return;
        if (t.dataset.act === 'files') return ctx.importWith('library:pick', 'files');
        if (t.dataset.act === 'folder') return ctx.importWith('library:pick', 'folder');
        if (t.dataset.act === 'dups') return showDuplicates();
        if (t.dataset.act === 'catalog') return showCatalog();
        if (t.dataset.act === 'locate') {
          const missing = ctx.pieces.filter((p) => p.missing).length;
          const choose = await confirmDialog('Fichiers déplacés', `${missing} morceau(x) marqué(s) introuvable(s). PianoMaster cherche des fichiers au contenu <strong>strictement identique</strong> autour de leur ancien emplacement et dans la bibliothèque. Voulez-vous aussi indiquer un dossier où chercher ?`, { okLabel: 'Choisir un dossier' });
          const closeWait = toast('Recherche des fichiers en cours…', { timeout: 120000 });
          const r = await ctx.api('library:locateMissing', choose).finally(closeWait);
          await ctx.refreshLibrary();
          if (r) toast(r.found.length ? `${r.found.length} fichier(s) retrouvé(s) et relié(s) (${r.searched} fichiers examinés). ${r.stillMissing ? `${r.stillMissing} toujours introuvable(s).` : ''}` : `Aucun fichier retrouvé (${r.searched} fichiers examinés).`, { kind: r.found.length ? 'success' : 'warning', timeout: 8000 });
          return;
        }
        if (t.dataset.act === 'exportjson') { const f = await ctx.api('library:exportJson'); if (f) toast(`Bibliothèque exportée : ${f}`, { kind: 'success' }); return; }
        if (t.dataset.act === 'importjson') {
          const r = await ctx.api('library:importJson');
          if (!r) return;
          await ctx.refreshLibrary();
          modal({ title: 'Bibliothèque restaurée', icon: 'check', body: `<p>${r.updated} morceau(x) mis à jour, ${r.imported} réimporté(s), ${r.collections} collection(s) créée(s), ${r.resources} ressource(s), ${r.annotations} annotation(s), ${r.markers} marqueur(s).</p>${r.missing.length ? `<p><strong>${r.missing.length} morceau(x) introuvable(s)</strong> (fichier absent) : ${r.missing.slice(0, 15).map(esc).join(', ')}${r.missing.length > 15 ? '…' : ''}</p>` : ''}<p class="faint">Une sauvegarde complète a été faite avant l'import.</p>`, actions: [{ label: 'Fermer', kind: 'primary' }] });
          return;
        }
        if (t.dataset.act === 'csv') { const f = await ctx.api('library:exportCsv', list.map((p) => p.id)); if (f) toast(`Liste exportée : ${f}`, { kind: 'success' }); return; }
        if (t.dataset.view) { state.view = t.dataset.view; ctx.patchSettings({ 'library.view': state.view }); return renderList(); }
        if (t.dataset.smart) { state.smart = t.dataset.smart; state.collection = null; return rerender(); }
        if (t.dataset.col) { state.collection = Number(t.dataset.col); return rerender(); }
        if (t.dataset.newcol !== undefined && t.closest('[data-side]')) {
          const name = await promptDialog('Nouvelle collection', 'Nom de la collection (ex. « À apprendre »)');
          if (name) { await ctx.api('collections:create', name); await ctx.refreshLibrary(); }
          return;
        }
        if (t.dataset.level) { const l = Number(t.dataset.level); state.levels.has(l) ? state.levels.delete(l) : state.levels.add(l); renderFilters(); return renderList(); }
        if (t.dataset.clear !== undefined) { state.levels.clear(); state.genre = state.duration = state.tempo = state.key = state.progress = state.hands = state.origin = ''; renderFilters(); return renderList(); }
        if (t.dataset.sorthead) { const n = nextSort({ key: state.sort, dir: state.sortDir }, t.dataset.sorthead); return setSort(n.key, n.dir); }
        if (t.dataset.sortdir !== undefined) return setSort(state.sort, state.sortDir === 'asc' ? 'desc' : 'asc');
        if (t.dataset.fav) {
          e.stopPropagation();
          const p = ctx.piece(Number(t.dataset.fav));
          await ctx.api('library:update', p.id, { favorite: !p.favorite });
          await ctx.refreshLibrary();
          return;
        }
        if (t.dataset.playid) { e.stopPropagation(); return ctx.navigate('player', { pieceId: Number(t.dataset.playid) }); }
        if (t.dataset.id) return openDrawer(Number(t.dataset.id));
      } catch (err) {
        ctx.error(err);
      }
    });
    view.addEventListener('dblclick', (e) => {
      const r = e.target.closest('.trow, .pcard');
      if (r) { document.querySelector('.drawer')?.remove(); ctx.navigate('player', { pieceId: Number(r.dataset.id) }); }
    });
    view.addEventListener('change', (e) => {
      if (e.target.dataset.sort !== undefined) setSort(e.target.value, SORTS[e.target.value].defaultDir);
      if (e.target.dataset.hands !== undefined) { state.hands = e.target.value; renderFilters(); renderList(); }
      if (e.target.dataset.origin !== undefined) { state.origin = e.target.value; renderFilters(); renderList(); }
      if (e.target.dataset.genre !== undefined) { state.genre = e.target.value; renderFilters(); renderList(); }
      if (e.target.dataset.duration !== undefined) { state.duration = e.target.value; renderFilters(); renderList(); }
      if (e.target.dataset.tempo !== undefined) { state.tempo = e.target.value; renderFilters(); renderList(); }
      if (e.target.dataset.key !== undefined && e.target.closest('[data-filters]')) { state.key = e.target.value; renderFilters(); renderList(); }
      if (e.target.dataset.progress !== undefined) { state.progress = e.target.value; renderFilters(); renderList(); }
    });
    view.addEventListener('contextmenu', async (e) => {
      const col = e.target.closest('[data-col]');
      if (!col) return;
      e.preventDefault();
      const c = ctx.collections.find((x) => x.id === Number(col.dataset.col));
      modal({
        title: `Collection « ${c.name} »`, icon: 'layers', body: '<p>Que voulez-vous faire ?</p>',
        actions: [
          { label: 'Supprimer', kind: 'danger', run: async () => { await ctx.api('collections:delete', c.id); state.collection = null; await ctx.refreshLibrary(); } },
          { label: 'Renommer', kind: 'primary', run: async () => { const n = await promptDialog('Renommer la collection', 'Nouveau nom', c.name); if (n) { await ctx.api('collections:rename', c.id, n); await ctx.refreshLibrary(); } } },
        ],
      });
    });

    listEl.addEventListener('click', (e) => {
      if (!e.target.closest('[data-more]')) return;
      gridLimit += 400;
      const y = view.scrollTop;
      renderList();
      view.scrollTop = y;
    });

    this.onSearch = (q) => {
      state.query = q;
      renderList();
    };
    this.onKey = (e) => {
      if (e.key === 'Delete' && state.selected) removePieces([state.selected], document.querySelector('.drawer'));
      if (e.key === 'Enter' && state.selected) ctx.navigate('player', { pieceId: state.selected });
    };
    this.onResize = () => renderVisible();

    rerender();
    if (state.selected) openDrawer(state.selected);
  },
  unmount() {
    this.cleanup?.();
  },
};
