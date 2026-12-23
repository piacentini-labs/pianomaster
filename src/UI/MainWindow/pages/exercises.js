// PianoMaster — Exercices générés automatiquement

import { tx, COLON, txc } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, toast } from '../../Components/ui.js';
import { EXERCISE_TYPES, generateExercise, PROGRESSIONS } from '../../../Learning/Exercises/generator.js';
import { DEXTERITY, HEALTH_NOTE, dexterityResults } from '../../../Learning/Exercises/dexterity.js';
import { SCALES, keyName } from '../../../Piano/Scales/scales.js';
import { pitchClassName, noteName } from '../../../Piano/Notes/notes.js';
import { writeMidi } from '../../../MIDI/Library/midi-writer.js';

const KEY_ORDER = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];

/** Catalogue organisé par niveau et par thème (exercices générés, reproductibles). */
const CATALOG = [
  { level: 0, theme: tx('Repérage'), spec: { type: 'reading', pool: [48, 60, 72], hands: 'R', length: 9, bpm: 60, seed: 3, title: tx('Trouver les Do') } },
  { level: 0, theme: tx('Position'), spec: { type: 'fiveFinger', key: 0, hands: 'R', bpm: 60, level: 0 } },
  { level: 0, theme: tx('Position'), spec: { type: 'fiveFinger', key: 0, hands: 'L', bpm: 60, level: 0 } },
  { level: 0, theme: tx('Lecture'), spec: { type: 'reading', key: 0, hands: 'R', level: 0, length: 12, bpm: 60, seed: 11 } },
  { level: 1, theme: tx('Lecture'), spec: { type: 'reading', key: 0, hands: 'L', level: 1, length: 16, bpm: 60, seed: 13 } },
  { level: 1, theme: tx('Rythme'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 0, bpm: 72, seed: 21 } },
  { level: 1, theme: tx('Intervalles'), spec: { type: 'intervals', key: 0, hands: 'R', level: 0, bpm: 60, seed: 31 } },
  { level: 1, theme: tx('Coordination'), spec: { type: 'contrary', key: 0, hands: 'both', bpm: 56, level: 0 } },
  { level: 1, theme: tx('Accords'), spec: { type: 'chords', key: 0, hands: 'R', bpm: 60 } },
  { level: 2, theme: tx('Rythme'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 2, bpm: 72, seed: 22 } },
  { level: 2, theme: tx('Gammes'), spec: { type: 'scale', key: 0, scale: 'major', hands: 'both', bpm: 60 } },
  { level: 2, theme: tx('Gammes'), spec: { type: 'scale', key: 7, scale: 'major', hands: 'R', bpm: 66 } },
  { level: 2, theme: tx('Accords'), spec: { type: 'inversions', key: 0, hands: 'R', bpm: 60 } },
  { level: 2, theme: tx('Lecture à vue'), spec: { type: 'sight', engine: 2, key: 0, hands: 'R', level: 1, bpm: 60, seed: 171 } },
  { level: 2, theme: tx('Intervalles'), spec: { type: 'intervals', key: 0, hands: 'R', level: 1, bpm: 60, seed: 32 } },
  { level: 3, theme: tx('Gammes'), spec: { type: 'scale', key: 9, scale: 'harmonic', hands: 'both', bpm: 72 } },
  { level: 3, theme: tx('Arpèges'), spec: { type: 'arpeggio', key: 0, hands: 'both', bpm: 72 } },
  { level: 3, theme: tx('Accords'), spec: { type: 'diatonic', key: 7, hands: 'R', bpm: 66 } },
  { level: 3, theme: tx('Lecture à vue'), spec: { type: 'sight', engine: 2, key: 7, hands: 'R', level: 2, bpm: 60, seed: 172 } },
  { level: 3, theme: tx('Agilité'), spec: { type: 'hanon', key: 0, hands: 'R', bpm: 60 } },
  { level: 3, theme: tx('Rythme'), spec: { type: 'rhythm', key: 0, hands: 'R', level: 3, bpm: 66, seed: 23 } },
  { level: 4, theme: tx('Gammes'), spec: { type: 'scale', key: 2, scale: 'major', hands: 'both', octaves: 2, bpm: 84, level: 3 } },
  { level: 4, theme: tx('Gammes'), spec: { type: 'scale', key: 10, scale: 'major', hands: 'both', octaves: 2, bpm: 76, level: 3 } },
  { level: 4, theme: tx('Arpèges'), spec: { type: 'arpeggio', key: 7, hands: 'both', octaves: 2, bpm: 80, level: 3 } },
  { level: 4, theme: tx('Lecture à vue'), spec: { type: 'sight', engine: 2, key: 5, hands: 'R', level: 3, bpm: 66, seed: 173 } },
  { level: 4, theme: tx('Intervalles'), spec: { type: 'intervals', key: 0, hands: 'R', level: 3, bpm: 66, seed: 34 } },
  { level: 5, theme: tx('Agilité'), spec: { type: 'hanon', key: 0, hands: 'both', bpm: 100 } },
  { level: 5, theme: tx('Gammes'), spec: { type: 'scale', key: 0, scale: 'chromatic', hands: 'R', octaves: 2, bpm: 96, level: 3 } },
  { level: 5, theme: tx('Gammes'), spec: { type: 'scale', key: 6, scale: 'major', hands: 'both', octaves: 2, bpm: 92, level: 3 } },
  // 2.1 : rythmes générés par règles (moteur 2, music-rules.js) — chaque motif est vérifié avant d'être proposé
  { level: 1, theme: tx('Rythme'), spec: { type: 'rhythm', engine: 2, key: 0, hands: 'R', level: 1, bpm: 72, seed: 201, title: tx('Rythme généré par règles — croches et soupirs, main droite') } },
  { level: 3, theme: tx('Rythme'), spec: { type: 'rhythm', engine: 2, key: 0, hands: 'R', level: 3, bpm: 66, seed: 203, title: tx('Rythme généré par règles — doubles croches et contretemps, main droite') } },
  { level: 4, theme: tx('Rythme'), spec: { type: 'rhythm', engine: 2, key: 0, hands: 'R', level: 4, bpm: 63, seed: 204, title: tx('Rythme généré par règles — croche pointée, triolets, syncope, main droite') } },
  { level: 5, theme: tx('Rythme'), spec: { type: 'rhythm', engine: 2, key: 0, hands: 'R', level: 5, bpm: 60, seed: 205, title: tx('Rythme généré par règles — doubles croches décalées, main droite') } },
];

function rollPreview(ex) {
  const notes = ex.notes;
  if (!notes.length) return '';
  const lo = Math.min(...notes.map((n) => n.pitch)) - 1;
  const hi = Math.max(...notes.map((n) => n.pitch)) + 1;
  const end = Math.max(...notes.map((n) => n.beat + n.beats));
  const w = 760;
  const h = 150;
  const x = (b) => 8 + (b / end) * (w - 16);
  const y = (p) => 8 + ((hi - p) / (hi - lo)) * (h - 24);
  const bars = [];
  for (let b = 0; b <= end; b += 4) bars.push(`<line x1="${x(b)}" x2="${x(b)}" y1="4" y2="${h - 12}" stroke="var(--border)" stroke-dasharray="2 4"/>`);
  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:${h}px;display:block">${bars.join('')}${notes.map((n) => `<rect x="${x(n.beat)}" y="${y(n.pitch) - 3}" width="${Math.max(3, x(n.beat + n.beats) - x(n.beat) - 1)}" height="7" rx="3" fill="var(${n.hand === 'L' ? '--left-hand' : '--right-hand'})"><title>${n.finger ? tx`doigt ${n.finger}` : ''}</title></rect>`).join('')}</svg>`;
}

export default {
  title: tx('Exercices'),
  async mount(view, ctx) {
    const saved = JSON.parse(localStorage.getItem('pm-exercise') || 'null');
    const spec = { type: 'scale', key: 0, minor: false, scale: 'major', hands: 'R', octaves: 1, bpm: 72, level: 1, seed: 1, ...(saved || {}) };
    const plan = await ctx.api('remediation:plan').catch(() => []);
    const dexResults = dexterityResults(await ctx.api('sessions:list', { limit: 400 }).catch(() => []));
    const nn = (p) => noteName(p, { lang: ctx.settings.general.noteNames, octaveStyle: ctx.settings.general.octaveStyle });
    const bundle = await ctx.api('stats:bundle').catch(() => ({ progress: {} }));
    const passage = { piece: ctx.pieces[0]?.id ?? null, a: 1, b: 4, hands: 'R' };
    const hardList = Object.values(bundle.progress || {}).filter((pr) => pr.hard_measures?.length && ctx.piece(pr.piece_id)).slice(0, 6).map((pr) => {
      const h = pr.hard_measures;
      return { id: pr.piece_id, title: ctx.piece(pr.piece_id).title, a: Math.max(1, Math.min(...h) - 1), b: Math.max(...h) + 1 };
    });

    const render = () => {
      localStorage.setItem('pm-exercise', JSON.stringify(spec));
      const ex = generateExercise(spec);
      const type = EXERCISE_TYPES.find((t) => t.id === spec.type);
      const usesScale = spec.type === 'scale';
      const usesProg = ['progression', 'accompanied'].includes(spec.type);
      const usesOctaves = ['scale', 'arpeggio'].includes(spec.type);
      const usesLevel = ['reading', 'rhythm', 'fiveFinger', 'scale', 'arpeggio', 'sight', 'intervals', 'progression', 'accompanied'].includes(spec.type);
      const oneHand = ['reading', 'rhythm', 'inversions', 'diatonic', 'sight', 'intervals'].includes(spec.type);
      if (oneHand && spec.hands === 'both') spec.hands = 'R';
      if (spec.type === 'contrary' || spec.type === 'accompanied') spec.hands = 'both';
      const duration = (Math.max(...ex.notes.map((n) => n.beat + n.beats)) * 60) / spec.bpm;
      view.innerHTML = `<div class="page">
        <div class="grid g-3" style="grid-template-columns:repeat(auto-fill,minmax(210px,1fr));margin-bottom:20px">
          ${EXERCISE_TYPES.map((t) => `<div class="tile ${t.id === spec.type ? 'on' : ''}" data-type="${t.id}"><span class="stat-ic">${icon(t.icon, 20)}</span><h4>${t.label}</h4><p>${t.description}</p></div>`).join('')}
        </div>
        <div class="grid g-2" style="grid-template-columns:minmax(0,1fr) minmax(0,1.6fr)">
          <div class="card" data-settings>
            <h2>${icon('sliders', 20)}${tx`Réglages`}</h2>
            <div class="col" style="gap:14px">
              <label class="field">${tx`Tonalité`}<select class="select" data-k="key">${KEY_ORDER.map((k) => `<option value="${k}" ${k === spec.key ? 'selected' : ''}>${esc(usesScale ? pitchClassName(k, { lang: ctx.settings.general.noteNames }) : keyName(k, spec.minor, ctx.settings.general.noteNames))}</option>`).join('')}</select></label>
              ${usesScale ? `<label class="field">${tx`Gamme`}<select class="select" data-k="scale">${Object.entries(SCALES).map(([k, v]) => `<option value="${k}" ${k === spec.scale ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>`
                : usesProg ? `<label class="field">${tx`Enchaînement`}<select class="select" data-k="prog">${Object.entries(PROGRESSIONS).map(([k, v]) => `<option value="${k}" ${k === ex.spec.prog ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}</select></label>`
                : `<div class="seg" data-k="minor"><button data-v="false" class="${!spec.minor ? 'on' : ''}">${tx`Majeur`}</button><button data-v="true" class="${spec.minor ? 'on' : ''}">${tx`Mineur`}</button></div>`}
              <div class="seg" data-k="hands">${[['L', tx('Main gauche')], ['R', tx('Main droite')], ...(oneHand ? [] : [['both', tx('Deux mains')]])].map(([v, l]) => `<button data-v="${v}" class="${spec.hands === v ? 'on' : ''}">${l}</button>`).join('')}</div>
              ${usesOctaves ? `<div class="seg" data-k="octaves">${[1, 2].map((o) => `<button data-v="${o}" class="${spec.octaves === o ? 'on' : ''}">${tx`${o} octave${o > 1 ? 's' : ''}`}</button>`).join('')}</div>` : ''}
              <label class="field">${tx`Tempo :`} <strong style="color:var(--text)">${tx`${spec.bpm} bpm</strong>`}<input type="range" min="40" max="160" step="4" value="${spec.bpm}" data-k="bpm"></label>
              ${usesLevel ? `<label class="field">${tx`Niveau :`} <strong style="color:var(--text)">${spec.level}</strong><input type="range" min="0" max="5" step="1" value="${spec.level}" data-k="level"></label>` : ''}
            </div>
          </div>
          <div class="card">
            <div class="card-head"><h2>${icon(type.icon, 20)}${esc(ex.title)}</h2></div>
            <div class="row wrap" style="margin-bottom:12px"><span class="chip">${tx`${ex.notes.length} notes`}</span><span class="chip">≈ ${Math.round(duration)} s</span><span class="chip">${tx`Mode conseillé : ${ex.mode === 'wait' ? tx('Attente') : tx('Jeu en mesure')}`}</span>${ex.notes.some((n) => n.finger) ? `<span class="chip">${tx`Doigtés inclus`}</span>` : ''}</div>
            <div style="background:var(--bg-elev-2);border-radius:12px;padding:8px">${rollPreview(ex)}</div>
            <div class="row wrap" style="margin-top:16px">
              <button class="btn primary lg" data-go="${ex.mode}">${icon('play', 18)}${tx`Commencer`}</button>
              <button class="btn lg" data-go="listen">${icon('volume', 18)}${tx`Écouter`}</button>
              ${['reading', 'rhythm', 'sight', 'intervals'].includes(spec.type) ? `<button class="btn lg ghost" data-reseed>${icon('refresh', 18)}${tx`Autre variante`}</button>` : ''}
              <span class="spacer"></span>
              <button class="btn ghost" data-export>${icon('download', 16)}${tx`Exporter en MIDI`}</button>
            </div>
          </div>
        </div>
        <div class="card" style="margin-top:18px"><h2>${icon('sparkles', 20)}${tx`Votre plan de rattrapage`}</h2>
          ${plan.length ? `<p class="muted" style="margin-top:0">${tx`Proposé à partir de vos difficultés actuelles. Quand un exercice est réussi lors de plusieurs séances, la difficulté est réévaluée et disparaît du plan.`}</p>
            <div class="col" style="gap:6px">${plan.map((x, i) => `<div class="track-row"><span class="name" style="white-space:normal"><strong>${esc(x.title)}${x.pitch != null ? `${COLON}${esc(nn(x.pitch))}` : ''}</strong> <span class="faint">— ${esc(x.reason)}</span></span><button class="btn sm primary" data-plan="${i}">${icon('play', 13)}${tx`Commencer`}</button></div>`).join('')}</div>`
            : `<p class="muted" style="margin:0">${tx`Aucune difficulté persistante détectée pour l'instant : continuez le parcours. Les exercices de rattrapage apparaîtront ici si une note, un passage, le rythme ou une main posent problème.`}</p>`}
        </div>
        <div class="card" style="margin-top:18px"><h2>${icon('hand', 20)}${tx`Programme de dextérité et de coordination`}</h2>
          <p class="muted" style="margin-top:0">${tx`Douze étapes progressives. Chacune mesure la précision, la <strong>régularité</strong> (± ms : plus c'est faible, plus le jeu est égal) et, à deux mains, la <strong>synchronisation</strong>. La vitesse ne vient qu'ensuite.`}</p>
          <div class="col" style="gap:4px">${DEXTERITY.map((d, i) => {
            const r = dexResults[d.id];
            return `<div class="track-row"><span class="dot" style="background:${r?.passed ? 'var(--success)' : r ? 'var(--warning)' : 'var(--text-faint)'}"></span><span class="name" style="white-space:normal"><strong>${i + 1}. ${esc(d.title)}</strong> <span class="faint">${tx`— ${esc(d.focus)} · ${d.mode === 'play' ? tx('en mesure') : tx('mode Attente')}, objectif ${d.goal} %${r ? ` ${tx`· dernier : ${Math.round(r.accuracy)} %${r.regularity != null ? tx`, ± ${Math.round(r.regularity)} ms` : ''}${r.sync != null ? tx`, mains à ${Math.round(r.sync)} ms` : ''}`}` : ''}`}</span></span><button class="btn sm" data-dex="${i}">${icon('play', 13)}${tx`Commencer`}</button></div>`;
          }).join('')}</div>
          <p class="warn-line" style="margin-bottom:0">${esc(HEALTH_NOTE)}</p>
        </div>
        <div class="card" style="margin-top:18px"><h2>${icon('library', 20)}${tx`Travailler un passage de vos morceaux`}</h2>
          <p class="muted" style="margin-top:0">${tx`Choisissez un morceau de la bibliothèque et les mesures à travailler : le passage est joué en boucle intelligente (ralenti, puis accélération progressive).`}</p>
          <div class="row wrap"><select class="select" data-pp aria-label="${tx`Morceau du passage`}" style="min-width:260px">${ctx.pieces.filter((p) => !p.missing).sort((a, b) => a.title.localeCompare(b.title, 'fr')).map((p) => `<option value="${p.id}" ${p.id === passage.piece ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select>
          <label class="row" style="gap:6px">${tx`Mesures`} <input class="input" type="number" min="1" data-pa value="${passage.a}" style="width:70px"> ${txc('intervalle', 'à')} <input class="input" type="number" min="1" data-pb aria-label="${tx`Dernière mesure du passage`}" value="${passage.b}" style="width:70px"></label>
          <div class="seg" data-ph>${[['R', tx('Main droite')], ['L', tx('Main gauche')], ['both', tx('Deux mains')]].map(([v, l]) => `<button data-v="${v}" class="${passage.hands === v ? 'on' : ''}">${l}</button>`).join('')}</div>
          <button class="btn primary" data-passage>${icon('repeat', 15)}${tx`Travailler ce passage`}</button></div>
          ${hardList.length ? `<div style="margin-top:12px">${tx`<strong>Passages difficiles relevés lors de vos séances :</strong>`}<div class="row wrap" style="margin-top:6px">${hardList.map((h) => `<button class="btn sm" data-hard="${h.id}:${h.a}:${h.b}">${icon('target', 13)}${tx`${esc(h.title)} — mesures ${h.a}–${h.b}`}</button>`).join('')}</div></div>` : ''}
        </div>
        <div class="card" style="margin-top:18px"><h2>${icon('list', 20)}${tx`Catalogue par niveau`}</h2>
          <p class="muted" style="margin-top:0">${tx`${CATALOG.length} exercices types, générés à partir de modèles (les exercices de lecture, de rythme, de déchiffrage et d'intervalles changent à chaque « Autre variante »).`}</p>
          <table class="table-mini"><tr><th>${tx`Niveau`}</th><th>${tx`Thème`}</th><th>${tx`Exercice`}</th><th>${tx`Durée`}</th><th></th></tr>${CATALOG.map((c, i) => {
            const ex = generateExercise(c.spec);
            const dur = (Math.max(...ex.notes.map((n) => n.beat + n.beats)) * 60) / ex.bpm;
            return `<tr><td>${c.level}</td><td>${esc(c.theme)}</td><td>${esc(ex.title)}</td><td>${tx`≈ ${Math.max(1, Math.round(dur / 6) / 10)} min`}</td><td><button class="btn sm" data-cat="${i}">${icon('play', 13)}${tx`Commencer`}</button></td></tr>`;
          }).join('')}</table></div>
      </div>`;
    };

    view.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-type], button');
      if (!t) return;
      if (t.dataset.cat) { const c = CATALOG[Number(t.dataset.cat)]; const ex = generateExercise(c.spec); return ctx.navigate('player', { exercise: { ...c.spec }, mode: ex.mode }); }
      if (t.closest('[data-ph]') && t.dataset.v) { passage.hands = t.dataset.v; t.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === t)); return; }
      if (t.dataset.passage !== undefined) {
        passage.piece = Number(view.querySelector('[data-pp]').value);
        passage.a = Math.max(1, Number(view.querySelector('[data-pa]').value) || 1);
        passage.b = Math.max(passage.a, Number(view.querySelector('[data-pb]').value) || passage.a);
        return ctx.navigate('player', { pieceId: passage.piece, loopMeasures: [passage.a, passage.b], hands: passage.hands, mode: 'wait', speed: 0.7 });
      }
      if (t.dataset.hard) { const [id, a, b] = t.dataset.hard.split(':').map(Number); return ctx.navigate('player', { pieceId: id, loopMeasures: [a, b], mode: 'wait', speed: 0.7 }); }
      if (t.dataset.type) {
        spec.type = t.dataset.type;
        render();
        // 2.2 : les réglages et « Commencer » sont sous la grille, hors de la vue sur un écran portable : on les y amène
        const reduce = document.documentElement.classList.contains('reduce-motion');
        view.querySelector('[data-settings]')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        return undefined;
      }
      const seg = t.closest('.seg[data-k]');
      if (seg && t.dataset.v != null) {
        const k = seg.dataset.k;
        spec[k] = k === 'minor' ? t.dataset.v === 'true' : k === 'octaves' ? Number(t.dataset.v) : t.dataset.v;
        return render();
      }
      if (t.dataset.go) return ctx.navigate('player', { exercise: { ...spec }, mode: t.dataset.go });
      if (t.dataset.reseed !== undefined) { spec.seed = Math.floor(Math.random() * 100000); return render(); }
      if (t.dataset.dex !== undefined) {
        const d = DEXTERITY[Number(t.dataset.dex)];
        return ctx.navigate('player', { exercise: d.spec, mode: d.mode, returnTo: 'exercises' });
      }
      if (t.dataset.plan !== undefined) {
        const x = plan[Number(t.dataset.plan)];
        if (x.pieceId) return ctx.navigate('player', { pieceId: x.pieceId, mode: x.mode, loopMeasures: x.loop, speed: x.speed });
        return ctx.navigate('player', { exercise: x.spec, mode: x.mode, returnTo: 'exercises' });
      }
      if (t.dataset.export !== undefined) {
        const ex = generateExercise(spec);
        const tracks = ['R', 'L'].map((h, i) => ({ name: h === 'R' ? tx('Main droite') : tx('Main gauche'), channel: i, program: 0, notes: ex.notes.filter((n) => n.hand === h) })).filter((tr) => tr.notes.length);
        const bytes = writeMidi({ title: ex.title, bpm: ex.bpm, timeSignature: [4, 4], keySignature: ex.keySignature, tracks });
        try {
          const f = await ctx.api('midi:saveFile', { bytes: [...bytes], name: ex.title });
          if (f) toast(tx`Exporté : ${f}`, { kind: 'success' });
        } catch (err) { ctx.error(err); }
      }
    });
    view.addEventListener('change', (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      spec[k] = ['key', 'bpm', 'level'].includes(k) ? Number(e.target.value) : e.target.value;
      render();
    });
    view.addEventListener('input', (e) => {
      const k = e.target.dataset.k;
      if (k === 'bpm' || k === 'level') {
        e.target.previousElementSibling.textContent = k === 'bpm' ? tx`${e.target.value} bpm` : e.target.value;
      }
    });
    render();
  },
};
