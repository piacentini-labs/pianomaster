// PianoMaster — Gammes : notes, armure, doigtés, démonstration, exercices, accords des degrés, morceaux associés.

import { i18n, tx, PERCENT, COLON, lower } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, toast } from '../../Components/ui.js';
import { KeyboardView } from '../../Components/keyboard.js';
import { createPlayback } from '../../Components/playback.js';
import { createGuidedPractice, TEMPO_MIN, TEMPO_MAX } from '../../Components/guided-practice.js';
import { MAJOR_KEYS, MINOR_KEYS, scaleSheet, scaleMidi, inversions, scaleCoverage } from '../../../Piano/Scales/theory.js';
import { FINGERING_SOURCE } from '../../../Piano/Scales/scales.js';
import { computerKeyToPitch } from '../../../MIDI/Devices/devices.js';
import { pitchClassName, keyboardNotation, textNotation, LETTER_NOTATION, modalName } from '../../../Piano/Notes/notes.js';

const TYPES = [['major', tx('Majeures')], ['minor', tx('Mineures naturelles')], ['harmonic', tx('Mineures harmoniques')], ['melodic', tx('Mineures mélodiques')], ['chromatic', tx('Chromatique')]];
// gamme chromatique : orthographe usuelle (dièses sauf Mi♭, La♭, Si♭), dans la notation choisie
const CHROMATIC_FLATS = new Set([3, 8, 10]);
// 2.2 (refonte R7) : une phrase simple par type de gamme, pour un débutant (le vocabulaire est expliqué)
const TYPE_TEXT = {
  major: tx('Une gamme majeure sonne claire et joyeuse. Elle suit toujours le même escalier : ton, ton, demi-ton, ton, ton, ton, demi-ton (un demi-ton = la touche voisine, blanche ou noire ; un ton = deux demi-tons).'),
  minor: tx('Une gamme mineure sonne plus sombre, plus mélancolique. La mineure « naturelle » utilise les mêmes touches que sa relative majeure.'),
  harmonic: tx('La mineure harmonique est une mineure dont la 7e note est montée d\'un demi-ton : on entend un petit saut, d\'une couleur orientale.'),
  melodic: tx('La mineure mélodique monte ses 6e et 7e notes en montant, puis redescend comme la mineure naturelle.'),
};
const TEMPO_KEY = 'pm.gammes.tempo';
const INTRO_KEY = 'pm.gammes.intro-vue';
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* stockage indisponible : réglage non mémorisé */ } } };

export default {
  title: tx('Gammes'),
  handlesMidi: true,
  async mount(view, ctx, params) {
    const s = () => ctx.settings;
    let type = params.type || 'major';
    let keyIdx = params.key ?? 0;
    let hands = 'R';
    let octaves = 1;
    const [sessions, keyData] = await Promise.all([
      ctx.api('sessions:list', { limit: 1000 }).catch(() => []),
      ctx.api('library:keyData').catch(() => []),
    ]);
    const timers = new Set();
    const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
    let kb = null;
    let guided = null;
    let direction = 'up';
    // vitesse d'écoute (notes par minute) : mémorisée sur ce poste, comme un réglage de confort
    let tempo = Math.min(TEMPO_MAX, Math.max(TEMPO_MIN, Number(store.get(TEMPO_KEY)) || 80));

    view.innerHTML = '<div class="page"><div data-intro></div><div class="seg" data-types style="margin-bottom:12px"></div><div class="scale-grid" data-keys style="margin-bottom:18px"></div><div data-sheet class="col" style="gap:18px"></div></div>';
    const $ = (q) => view.querySelector(q);

    const keys = () => (type === 'major' ? MAJOR_KEYS : MINOR_KEYS);
    const sheet = () => scaleSheet(...keys()[keyIdx], type);

    // 2.0 : écoutes par le composant commun (une nouvelle écoute remplace la précédente au lieu de s'y superposer,
    // bouton marqué pendant la lecture, message si le son est coupé ou la sortie indisponible)
    const playback = createPlayback(ctx);
    function playEvents(events, button) {
      const r = playback.play(events, { button, onNote: (p, d) => kb?.flash(p, 'demo', Math.max(150, d * 950)) });
      if (!r.ok) toast(r.error, { kind: 'warning', timeout: 6000 });
      return r;
    }
    function renderIntro() {
      const host = $('[data-intro]');
      if (store.get(INTRO_KEY)) { host.innerHTML = ''; return; }
      host.innerHTML = `<section class="card intro-card" style="margin-bottom:16px"><div class="intro-ico">${icon('scale', 24)}</div>
        <h2>${tx`Qu'est-ce qu'une gamme ?`}</h2>
        <p class="lead">${tx`Une <b>gamme</b>, c'est une suite de notes jouées dans l'ordre, comme les marches d'un escalier. Elle part d'une note (la <b>tonique</b>, qui donne son nom à la gamme) et monte jusqu'à la même note, une <b>octave</b> plus haut (sept touches blanches plus loin pour Do majeur).
        Pour commencer : choisissez <b>Do majeur</b>, écoutez-la, puis cliquez sur <b>Jouer pas à pas</b> : la touche à jouer s'allume en jaune.`}</p>
        <div class="row wrap"><button class="btn sm ghost" data-intro-ok>${icon('check', 14)}${tx`J'ai compris`}</button></div></section>`;
    }

    function play(pitches, step = 0.35, show = true, button = null) {
      return playEvents(pitches.map((pitch, i) => ({ pitch, at: i * step, dur: step * 0.95 })), button);
    }

    function results(pc, scale) {
      const list = sessions.filter((x) => x.exercise?.type === 'scale' && x.exercise.key === pc && x.exercise.scale === scale && x.mode !== 'listen');
      if (!list.length) return null;
      return { count: list.length, best: Math.max(...list.map((x) => x.accuracy)), last: list[0], bestSpeed: Math.max(...list.map((x) => x.max_speed || 0)) };
    }

    function renderTop() {
      $('[data-types]').innerHTML = TYPES.map(([v, l]) => `<button data-type="${v}" class="${v === type ? 'on' : ''}">${l}</button>`).join('');
      $('[data-keys]').innerHTML = type === 'chromatic' ? '' : keys().map(([l, a], i) => {
        const sh = scaleSheet(l, a, type);
        const r = results(sh.tonicPc, type);
        return `<button class="btn ${i === keyIdx ? 'primary' : ''}" data-key="${i}" title="${esc(sh.signature.text)}">${esc(sh.name)}${r ? ` <span class="faint" style="font-size:.8em">${Math.round(r.best)}${PERCENT}</span>` : ''}</button>`;
      }).join('');
    }

    function exerciseButtons(pc, scaleId) {
      return `<div class="row wrap"><div class="seg" data-hands>${[['R', tx('Main droite')], ['L', tx('Main gauche')], ['both', tx('Deux mains')]].map(([v, l]) => `<button data-hand="${v}" class="${hands === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="seg" data-octs>${[1, 2].map((o) => `<button data-oct="${o}" class="${octaves === o ? 'on' : ''}">${tx`${o} octave${o > 1 ? 's' : ''}`}</button>`).join('')}</div></div>
        <div class="row wrap" style="margin-top:10px">
          <button class="btn primary" data-ex="slow">${icon('target', 15)}${tx`Exercice lent (mode Attente)`}</button>
          <button class="btn" data-ex="metro">${icon('metronome', 15)}${tx`Avec métronome (60 bpm)`}</button>
          <button class="btn" data-ex="test">${icon('trophy', 15)}${tx`Test en mesure (80 bpm)`}</button>
          <button class="btn ghost" data-ex="arp">${icon('wave', 15)}${tx`Arpège`}</button>
        </div>`;
    }

    function launch(kind, pc, scaleId, minor) {
      const base = kind === 'arp'
        ? { type: 'arpeggio', key: pc, minor, hands, octaves, bpm: 60 }
        : { type: 'scale', key: pc, scale: scaleId, hands, octaves, bpm: kind === 'test' ? 80 : 60, level: kind === 'test' ? 3 : 1 };
      const mode = kind === 'slow' || kind === 'arp' ? 'wait' : 'play';
      ctx.navigate('player', { exercise: base, mode, metronome: kind !== 'slow' && kind !== 'arp', returnTo: 'scales', returnParams: { type, key: keyIdx } });
    }

    function renderChromatic() {
      const notes = Array.from({ length: 13 }, (_, i) => 60 + i);
      const rh = [1, 3, 1, 3, 1, 2, 3, 1, 3, 1, 3, 1, 2];
      $('[data-sheet]').innerHTML = `<section class="card"><h2>${icon('scale', 20)}${tx`Gamme chromatique`}</h2>
        <p class="muted" style="margin-top:0">${tx`Toutes les touches, blanches et noires, dans l'ordre : 12 demi-tons par octave. En montant, on l'écrit plutôt avec des dièses ; en descendant, avec des bémols.`}</p>
        <div class="scale-notes">${notes.map((p, i) => `<span>${tx`${esc(pitchClassName(p, { lang: s().general.noteNames, flats: CHROMATIC_FLATS.has(p % 12) }))}<small>doigt ${rh[i]}</small>`}</span>`).join('')}</div>
        <p class="faint" style="font-size:.88em">${tx`Doigté main droite (montée depuis Do) : 1 sur les touches blanches, 3 sur les noires, 2 sur Fa et sur Do après Mi et Si. ${esc(FINGERING_SOURCE)}`}</p>
        <div class="kv-host" data-kb></div>
        <div class="row wrap" style="margin-top:12px"><button class="btn" data-play="chrom">${icon('volume', 15)}${tx`Écouter`}</button>
        <button class="btn primary" data-chrom="slow">${icon('target', 15)}${tx`Exercice lent`}</button><button class="btn" data-chrom="metro">${icon('metronome', 15)}${tx`Avec métronome`}</button></div></section>`;
      kb = makeKb(55, 79);
      kb.setMarks(Object.fromEntries(notes.map((p) => [p, p === 60 || p === 72 ? 'mark-root' : 'mark-scale'])));
      kb.setTexts(Object.fromEntries(notes.map((p, i) => [p, String(rh[i])])));
    }

    function makeKb(lo, hi) {
      return new KeyboardView($('[data-kb]'), {
        low: lo, high: hi, labels: 'c', lang: keyboardNotation(s()), octaveStyle: s().general.octaveStyle, height: 120,
        onPress: (p) => { ctx.sound.noteOn(p, 90, null, 'user'); kb.press(p); },
        onRelease: (p) => { ctx.sound.noteOff(p, 'user'); kb.release(p); },
      });
    }

    function renderSheet() {
      if (type === 'chromatic') return renderChromatic();
      const sh = sheet();
      const minor = type !== 'major';
      const midi = scaleMidi(...keys()[keyIdx], type, null, 1);
      const r = results(sh.tonicPc, type);
      const tonic = sh.chords[0];
      // morceaux : tonalité estimée correspondante, et part des notes réellement dans la gamme
      const assoc = keyData.filter((k) => k.histogram).map((k) => ({ ...k, coverage: scaleCoverage(k.histogram, sh.tonicPc, type === 'major' ? 'major' : 'minor') }));
      const sameKey = assoc.filter((k) => k.keyPc === sh.tonicPc && Boolean(k.keyMinor) === minor).sort((a, b) => b.coverage - a.coverage);
      const close = assoc.filter((k) => !sameKey.includes(k) && k.coverage >= 0.9).sort((a, b) => b.coverage - a.coverage).slice(0, 6);
      const noHist = keyData.filter((k) => !k.histogram).length;
      const pieceRow = (k) => `<div class="track-row" data-piece="${k.id}" style="cursor:pointer"><span class="name">${esc(k.title)}${k.composer ? ` <span class="faint">— ${esc(k.composer)}</span>` : ''}</span>
        <span class="chip" title="${tx`Estimation automatique (algorithme de Krumhansl-Schmuckler)`}">${tx`${esc(k.key_name || '?')} · estimation${k.keyConfidence != null ? tx`, confiance ${Math.round(k.keyConfidence * 100)} %` : ''}`}</span>
        <span class="chip" title="${tx`Part de la durée des notes qui appartient à la gamme`}">${tx`${Math.round(k.coverage * 100)} % des notes dans la gamme`}</span></div>`;
      const blacks = midi.slice(0, 7).filter((p) => [1, 3, 6, 8, 10].includes(p % 12)).length;
      $('[data-sheet]').innerHTML = `
        <section class="card" data-main>
          <div class="card-head"><h2>${icon('scale', 20)}${esc(sh.name)} <span class="muted" style="font-weight:400">— ${esc(lower(sh.typeLabel))}${esc(sh.nameEn === sh.name || LETTER_NOTATION === 'de' ? '' : ` · ${sh.nameEn}`)}</span></h2><span class="spacer"></span>
            ${r ? `<span class="chip on">${tx`Meilleur résultat ${Math.round(r.best)} % · ${r.count} essai${r.count > 1 ? 's' : ''}`}</span>` : `<span class="chip">${tx`Pas encore travaillée`}</span>`}</div>
          <p class="lead" style="margin-top:0">${esc(TYPE_TEXT[type] || '')} ${blacks ? tx`${esc(sh.name)} utilise <b>${blacks} touche${blacks > 1 ? 's' : ''} noire${blacks > 1 ? 's' : ''}</b>.` : tx`${esc(sh.name)} n'utilise <b>que des touches blanches</b> : idéale pour commencer.`}</p>
          <div class="scale-notes">${sh.notes.map((n, i) => `<span>${esc(n.name)}<small>${esc(n.name === n[LETTER_NOTATION] ? n.fr : n[LETTER_NOTATION])}${sh.fingering ? ` ${tx`· doigt ${sh.fingering.R[i]}`}` : ''}</small></span>`).join('')}<span>${esc(sh.notes[0].name)}<small>${esc(sh.notes[0].name === sh.notes[0][LETTER_NOTATION] ? sh.notes[0].fr : sh.notes[0][LETTER_NOTATION])}${sh.fingering ? ` ${tx`· doigt ${sh.fingering.R[7]}`}` : ''}</small></span></div>
          ${sh.descending ? `<p class="muted" style="margin-bottom:0">${tx`En descendant, la mineure mélodique reprend la forme naturelle : ${sh.descending.map((n) => esc(n.name)).join(' – ')}.`}</p>` : ''}
          <p class="faint" style="font-size:.86em">${sh.fingering ? tx`Les chiffres sur les touches sont les doigts de la main droite (1 = pouce, 5 = auriculaire). ${esc(sh.fingering.source)}` : tx('Doigté non fourni pour cette gamme : aucune référence fiable n\'est intégrée au logiciel. Demandez conseil à votre professeur.')}</p>
          <div data-stage>
            <div class="row wrap" style="margin-bottom:12px;align-items:center"><button class="btn" data-play="scale">${icon('volume', 15)}${tx`Écouter la gamme`}</button><button class="btn ghost" data-play="arp">${icon('volume', 15)}${tx`L'arpège`}</button><button class="btn ghost" data-play="cadence">${icon('volume', 15)}${tx`La cadence I–IV–V–I`}</button>
              <label class="guided-tempo" title="${tx`Vitesse des écoutes`}">${icon('metronome', 15)}<span>${tx`Vitesse`}</span><input type="range" min="${TEMPO_MIN}" max="${TEMPO_MAX}" step="4" value="${tempo}" data-tempo aria-label="${tx`Vitesse des écoutes, en notes par minute`}"><output data-bpm>${tempo}</output></label>
              <span class="spacer"></span><button class="btn primary" data-guided-start>${icon('target', 15)}${tx`Jouer pas à pas`}</button></div><div class="kv-host" data-kb></div></div>
          <div data-guided class="hidden"></div>
        </section>
        <section class="card"><h2>${icon('dumbbell', 20)}${tx`S'exercer dans le lecteur`}</h2>
          <p class="muted" style="margin-top:0">${tx`Exercice complet avec les notes qui tombent, le métronome et un bilan enregistré dans vos statistiques.`}</p>${exerciseButtons(sh.tonicPc, type)}
          ${r ? `<p class="muted" style="margin-bottom:0">${tx`Dernier essai : ${Math.round(r.last.accuracy)} % le ${new Date(r.last.started_at).toLocaleDateString(i18n.locale)} (${r.last.mode === 'play' ? tx('en mesure') : tx('mode Attente')}, vitesse ${Math.round((r.last.speed || 1) * 100)} %).`}</p>` : ''}</section>
        <details class="card more"><summary>${icon('chord', 18)}${tx`Pour aller plus loin : armure, accords et morceaux de cette gamme`}</summary>
          <div class="kv" style="margin:6px 0 12px"><div><span>${tx`Armure (altérations écrites au début de la partition)`}</span><strong>${esc(sh.signature.text)}</strong></div><div><span>${tx`${minor ? tx('Relative majeure') : tx('Relative mineure')} (mêmes touches, autre point de départ)`}</span><strong>${esc(modalName(sh.relative.name, !minor))}</strong></div></div>
          ${sh.fingering ? `<p class="faint" style="font-size:.86em;margin-top:0">${tx`Main gauche, en montant : ${sh.fingering.L.map((f) => esc(String(f))).join(' – ')}.`}</p>` : ''}
          <h3 style="margin:14px 0 6px">${tx`Accords sur les degrés${type !== 'major' ? tx(' (mineur harmonique)') : ''}`}</h3>
          <p class="muted" style="margin-top:0">${tx`Un <b>accord</b>, ce sont plusieurs notes jouées ensemble. Sur chaque note de la gamme (chaque <b>degré</b>), on peut construire un accord avec les notes de la gamme.`}</p>
          <table class="table-mini"><tr><th>${tx`Degré`}</th><th>${tx`Accord`}</th><th>${tx`Notes`}</th><th>${tx`Anglais`}</th><th></th></tr>${sh.chords.map((c, i) => `<tr><td><strong>${esc(c.roman)}</strong></td><td>${esc(c.fr)}</td><td>${c.notes.map((n) => esc(n.name)).join(' – ')}</td><td>${esc(c.en)}</td><td><button class="icon-btn sm" data-chord="${i}" title="${tx`Écouter`}" aria-label="${tx`Écouter l'accord ${esc(c.fr)}`}">${icon('volume', 14)}</button></td></tr>`).join('')}</table>
          <h3 class="faint" style="font-size:.8em;text-transform:uppercase;letter-spacing:.08em;margin:14px 0 6px">${tx`Renversements de l'accord de tonique`}</h3>
          <div class="row wrap">${inversions(tonic).map((inv, i) => `<button class="btn sm" data-inv="${i}">${icon('volume', 13)}${esc(inv.label)}${COLON}${inv.notes.map((n) => esc(n.name)).join(' – ')}</button>`).join('')}</div>
          <h3 style="margin:18px 0 6px">${tx`Morceaux associés`}</h3>
          <p class="muted" style="margin-top:0">${tx`La tonalité d'un morceau est <strong>estimée</strong> automatiquement d'après les notes jouées ; elle peut se tromper (modulations, modes, morceaux courts). La colonne « % des notes dans la gamme » indique honnêtement la part des notes réellement comprises dans la gamme : un morceau n'utilise presque jamais uniquement les notes d'une gamme.`}</p>
          ${sameKey.length ? tx`<strong>Tonalité estimée : ${esc(sh.name)}</strong>${sameKey.map(pieceRow).join('')}` : `<p class="muted">${tx`Aucun morceau de la bibliothèque n'est estimé dans cette tonalité.`}</p>`}
          ${close.length ? `<strong style="display:block;margin-top:12px">${tx`Autres morceaux utilisant surtout ces notes (au moins 90 %)</strong>${close.map(pieceRow).join('')}`}` : ''}
          ${noHist ? `<p class="faint">${tx`${noHist} morceau(x) n'ont pas pu être analysés (fichier introuvable).`}</p>` : ''}</details>`;
      const lo = Math.min(...midi) - 2;
      const hi = Math.max(...midi) + 2;
      kb = makeKb(lo, hi);
      kb.setMarks(Object.fromEntries(midi.map((p) => [p, p % 12 === sh.tonicPc ? 'mark-root' : 'mark-scale'])));
      if (sh.fingering) kb.setTexts(Object.fromEntries(midi.map((p, i) => [p, String(sh.fingering.R[i])])));
      else kb.setTexts(Object.fromEntries(midi.map((p, i) => [p, sh.notes[i % 7].name])));
    }

    // ——— Pratique guidée pas à pas (refonte R7) : la touche à jouer s'allume, chaque note est vérifiée ———
    function stopGuided() {
      guided?.destroy();
      guided = null;
    }
    function startGuided() {
      stopGuided();
      const sh = sheet();
      const left = hands === 'L';
      const up = scaleMidi(...keys()[keyIdx], type, null, 1).map((p) => p - (left ? 12 : 0));
      const downBase = type === 'melodic' ? scaleMidi(...keys()[keyIdx], 'minor', null, 1).map((p) => p - (left ? 12 : 0)) : up;
      const fingers = sh.fingering ? sh.fingering[left ? 'L' : 'R'] : null;
      const seq = direction === 'both' ? [...up, ...downBase.slice().reverse().slice(1)] : up;
      const fingerOf = (i) => (fingers ? (i < up.length ? fingers[i] : fingers[up.length - 1 - (i - up.length + 1)]) : null);
      const texts = {};
      seq.forEach((p, i) => { if (fingers && texts[p] == null) texts[p] = String(fingerOf(i)); });
      $('[data-stage]').classList.add('hidden');
      const host = $('[data-guided]');
      host.classList.remove('hidden');
      host.innerHTML = `<div class="row wrap" style="margin-bottom:10px;align-items:center">${tx`<strong>Pas à pas — ${esc(sh.name)}, ${left ? tx('main gauche') : tx('main droite')}</strong>`}<span class="spacer"></span>
        <div class="seg" data-dirs>${[['up', tx('Montée')], ['both', tx('Montée et descente')]].map(([v, l]) => `<button data-dir="${v}" class="${direction === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <div class="seg" data-ghands>${[['R', tx('Main droite')], ['L', tx('Main gauche')]].map(([v, l]) => `<button data-ghand="${v}" class="${(left ? 'L' : 'R') === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <button class="btn sm ghost" data-guided-stop>${icon('x', 14)}${tx`Fermer`}</button></div><div data-guided-body></div>`;
      guided = createGuidedPractice(host.querySelector('[data-guided-body]'), ctx, {
        steps: seq, low: Math.min(...seq) - 2, high: Math.max(...seq) + 2, texts, bpm: tempo,
        instruction: (st, i) => tx`Note ${i + 1} sur ${seq.length} : jouez ${nameOf(st.pitches[0])}${fingers ? ` ${tx`avec le doigt ${fingerOf(i)}`}` : ''}`,
        onTempo: (v) => { tempo = v; store.set(TEMPO_KEY, String(v)); },
        doneActions: `<button class="btn" data-ex="slow">${icon('play', 15)}${tx`Continuer dans le lecteur`}</button>`,
        onDone: (sum) => {
          ctx.api('activity:add', {
            skill: type === 'major' ? 'gamme-majeure-jouer' : 'gammes-mineures-jouer', activity: 'gammes:pas-a-pas', outcome: sum.outcome, correct: sum.outcome !== 'failed',
            detail: { competency: type === 'major' ? 'gamme-majeure-jouer' : 'gammes-mineures-jouer', key: sh.tonicPc, scale: type, hand: left ? 'L' : 'R', direction, errors: sum.errors, hints: sum.hints, accuracy: sum.accuracy },
          }).catch(() => {});
        },
      });
    }
    const nameOf = (p) => pitchClassName(p, { lang: textNotation(s().general.noteNames) });

    function render() {
      stopGuided();
      renderIntro();
      renderTop();
      renderSheet();
    }

    view.addEventListener('click', (e) => {
      const b = e.target.closest('button, [data-piece]');
      if (!b) return;
      if (b.matches('[data-intro-ok]')) { store.set(INTRO_KEY, '1'); return renderIntro(); }
      if (b.matches('[data-guided-start]')) return startGuided();
      if (b.matches('[data-guided-stop]')) { stopGuided(); $('[data-guided]').classList.add('hidden'); $('[data-stage]').classList.remove('hidden'); return; }
      if (b.dataset.dir) { direction = b.dataset.dir; return startGuided(); }
      if (b.dataset.ghand) { hands = b.dataset.ghand; return startGuided(); }
      if (b.dataset.type) { type = b.dataset.type; keyIdx = 0; return render(); }
      if (b.dataset.key) { keyIdx = Number(b.dataset.key); render(); return; }
      if (b.dataset.piece) return ctx.navigate('player', { pieceId: Number(b.dataset.piece) });
      if (b.dataset.hand) { hands = b.dataset.hand; stopGuided(); return renderSheet(); }
      if (b.dataset.oct) { octaves = Number(b.dataset.oct); stopGuided(); return renderSheet(); }
      if (b.dataset.chrom) return ctx.navigate('player', { exercise: { type: 'scale', key: 0, scale: 'chromatic', hands: 'R', octaves: 1, bpm: 60 }, mode: b.dataset.chrom === 'slow' ? 'wait' : 'play', metronome: b.dataset.chrom === 'metro', returnTo: 'scales', returnParams: { type: 'chromatic' } });
      if (type === 'chromatic') { if (b.dataset.play) play([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72], 0.25, true, b); return; }
      const sh = sheet();
      const midi = scaleMidi(...keys()[keyIdx], type, null, 1);
      if (b.dataset.ex) return launch(b.dataset.ex, sh.tonicPc, type, type !== 'major');
      if (b.dataset.play === 'scale') {
        const down = type === 'melodic' ? scaleMidi(...keys()[keyIdx], 'minor', null, 1).slice().reverse().slice(1) : midi.slice().reverse().slice(1);
        return play([...midi, ...down], 60 / tempo, true, b);
      }
      if (b.dataset.play === 'arp') { const r = midi[0]; const t = midi[2]; const f = midi[4]; return play([r, t, f, r + 12, f, t, r], 60 / tempo, true, b); }
      if (b.dataset.play === 'cadence') {
        const chords = [0, 3, 4, 0].map((d) => sh.chords[d]);
        const events = chords.flatMap((c, i) => {
          const root = midi[c.degree - 1];
          return c.notes.map((n) => ({ pitch: root + ((n.pc - c.notes[0].pc + 12) % 12), at: i, dur: 0.9, velocity: 80 }));
        });
        return playEvents(events, b);
      }
      if (b.dataset.chord) {
        const c = sh.chords[Number(b.dataset.chord)];
        const root = midi[c.degree - 1];
        return playEvents(c.notes.map((n) => ({ pitch: root + ((n.pc - c.notes[0].pc + 12) % 12), at: 0, dur: 1.2 })), b);
      }
      if (b.dataset.inv) {
        const inv = inversions(sh.chords[0])[Number(b.dataset.inv)];
        let prev = midi[0] - 1;
        const events = [];
        for (const n of inv.notes) {
          let p = midi[0] + ((n.pc - sh.tonicPc + 12) % 12);
          while (p <= prev) p += 12;
          prev = p;
          events.push({ pitch: p, at: 0, dur: 1.2 });
        }
        return playEvents(events, b);
      }
    });

    view.addEventListener('input', (e) => {
      if (!e.target.matches('[data-tempo]')) return;
      tempo = Number(e.target.value);
      view.querySelector('[data-bpm]').textContent = String(tempo);
      store.set(TEMPO_KEY, String(tempo));
    });

    // jeu libre sur le petit clavier : MIDI et clavier d'ordinateur ; pendant le pas à pas, chaque note est vérifiée
    const offs = [
      ctx.devices.on('noteon', (e) => { if (guided) guided.press(e.pitch); else kb?.press(e.pitch); if (s().midi.thru) ctx.sound.noteOn(e.pitch, e.velocity, null, 'user'); }),
      ctx.devices.on('noteoff', (e) => { if (guided) guided.release(e.pitch); else kb?.release(e.pitch); if (s().midi.thru) ctx.sound.noteOff(e.pitch, 'user'); }),
    ];
    const heldKeys = new Map();
    this.onKey = (e, phase) => {
      if (!s().midi.computerKeyboard || e.ctrlKey || e.altKey || e.metaKey) return;
      if (phase === 'down' && !e.repeat) {
        const p = computerKeyToPitch(e.code, s().midi.computerOctave);
        if (p == null || heldKeys.has(e.code)) return;
        e.preventDefault();
        heldKeys.set(e.code, p);
        if (guided) guided.press(p); else kb?.press(p);
        ctx.sound.noteOn(p, 90, null, 'user');
      } else if (phase === 'up' && heldKeys.has(e.code)) {
        const p = heldKeys.get(e.code);
        heldKeys.delete(e.code);
        if (guided) guided.release(p); else kb?.release(p);
        ctx.sound.noteOff(p, 'user');
      }
    };
    this.cleanup = () => { stopGuided(); for (const t of timers) clearTimeout(t); playback.stop(); offs.forEach((o) => o()); ctx.sound.allOff(); };
    render();
  },
  unmount() {
    this.cleanup?.();
    this.cleanup = null;
    this.onKey = null;
  },
};
