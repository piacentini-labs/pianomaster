// PianoMaster — Clavier et son : diagnostic des périphériques MIDI (entrées / sorties) et du moteur audio.
// Réception MIDI et production du son sont deux choses distinctes : un clavier MIDI envoie des notes, mais ne produit
// pas forcément de son ; le son vient du synthétiseur de PianoMaster et/ou d'un instrument branché en sortie MIDI.

import { tx, PERCENT } from '../../../Core/I18n/i18n.js';
import { icon } from '../../Icons/icons.js';
import { esc, toast, switchHtml } from '../../Components/ui.js';
import { KeyboardView } from '../../Components/keyboard.js';
import { INSTRUMENTS, FAMILIES } from '../../../MIDI/Player/synth.js';
import { MIDI_HELP, computerKeyToPitch } from '../../../MIDI/Devices/devices.js';
import { noteName, keyboardNotation, LETTER_NOTATION } from '../../../Piano/Notes/notes.js';
import { detectChord, chordPitchNames } from '../../../Piano/Chords/chords.js';
import { DEFAULT_SETTINGS } from '../../../Core/Configuration/defaults.js';

const ago = (t) => {
  if (!t) return tx('aucun message reçu');
  const s = Math.round((performance.now() - t) / 1000);
  return s < 2 ? tx('à l\'instant') : s < 60 ? `il y a ${s} s` : `il y a ${Math.round(s / 60)} min`;
};

const VOLUMES = [
  ['audio.volume', tx('Volume général'), tx('S\'applique à tous les sons de PianoMaster.')],
  ['audio.musicVolume', tx('Musique'), tx('Notes jouées par le logiciel (morceau, autre main, démonstrations).')],
  ['audio.userVolume', tx('Mon jeu'), tx('Notes que vous jouez (clavier MIDI, clavier d\'ordinateur, souris).')],
  ['audio.metronomeVolume', tx('Métronome'), tx('Clics du métronome et du décompte.')],
  ['audio.reverb', tx('Réverbération'), tx('Effet de salle (synthétiseur intégré uniquement).')],
];

export default {
  title: tx('Clavier et son'),
  handlesMidi: true,
  async mount(view, ctx) {
    const s = () => ctx.settings;
    const nn = (p, o = {}) => noteName(p, { lang: s().general.noteNames, octaveStyle: s().general.octaveStyle, ...o });
    view.innerHTML = `<div class="page">
      <section class="hero" data-banner></section>
      <div class="grid g-2" style="align-items:start">
        <div class="col" style="gap:18px">
          <div class="card">
            <div class="card-head"><h2>${icon('usb', 20)}${tx`Claviers MIDI (entrées)`}</h2><span class="spacer"></span><button class="btn sm" data-a="refresh">${icon('refresh', 14)}${tx`Rechercher à nouveau`}</button></div>
            <label class="field">${tx`Clavier écouté`}<select class="select" data-k="midi.input"></select></label>
            <div data-inputs style="margin-top:10px"></div>
          </div>
          <div class="card">
            <h2>${icon('target', 20)}${tx`Test : jouez une touche`}</h2>
            <p class="muted" style="margin-top:0">${tx`Chaque touche reçue s'affiche ici avec son nom, son octave, son numéro MIDI et sa vélocité (force de frappe). Les touches s'enfoncent sur le clavier ci-dessous.`}</p>
            <div class="midi-live" data-live><div class="big-note">—</div><div class="muted">${tx`En attente d'une note…`}</div></div>
            <div class="kv-host" data-kb style="margin-top:12px"></div>
            <div class="row wrap" style="margin-top:10px"><span class="chip" data-pedal>${tx`Pédale : relâchée`}</span><span class="chip" data-held>${tx`Notes tenues : 0`}</span><span class="chip" data-chord>${tx`Accord : —`}</span><span class="spacer"></span>
              <button class="btn sm ghost" data-a="simulate" title="${tx`Envoie des messages MIDI simulés par le même chemin qu'un vrai clavier`}">${icon('wand', 14)}${tx`Simuler un clavier`}</button></div>
          </div>
          <div class="card">
            <div class="card-head"><h2>${icon('list', 20)}${tx`Derniers messages reçus`}</h2><span class="spacer"></span><button class="btn sm ghost" data-a="clearlog">${icon('trash', 14)}${tx`Effacer`}</button></div>
            <div class="midi-log" data-log></div>
          </div>
        </div>
        <div class="col" style="gap:18px">
          <div class="card">
            <h2>${icon('volume', 20)}${tx`Son de PianoMaster`}</h2>
            <div class="audio-state" data-audio></div>
            <div class="set-group" data-volumes></div>
            <div class="row wrap" style="margin-top:12px">
              <button class="btn" data-a="test-music">${icon('play', 15)}${tx`Tester la musique`}</button>
              <button class="btn" data-a="test-user">${icon('piano', 15)}${tx`Tester mon jeu`}</button>
              <button class="btn" data-a="test-click">${icon('metronome', 15)}${tx`Tester le métronome`}</button>
              <span class="spacer"></span><button class="btn ghost sm" data-a="defaults">${icon('refresh', 14)}${tx`Valeurs par défaut`}</button>
            </div>
            <p class="faint" data-measure style="font-size:.88em;margin-bottom:0"></p>
          </div>
          <div class="card">
            <h2>${icon('external', 20)}${tx`Sortie MIDI (instrument externe)`}</h2>
            <p class="muted" style="margin-top:0">${tx`Facultatif : envoyez les notes à un piano numérique ou à un synthétiseur branché en MIDI. Le volume réglé ci-dessus s'applique à la vélocité envoyée.`}</p>
            <label class="field">${tx`Sortie MIDI`}<select class="select" data-k="midi.output"></select></label>
            <label class="field" style="margin-top:10px">${tx`Production du son`}<select class="select" data-k="audio.output">
              <option value="synth">${tx`Synthétiseur intégré`}</option><option value="midi">${tx`Sortie MIDI uniquement`}</option><option value="both">${tx`Les deux`}</option></select></label>
            <div class="row" style="margin-top:12px"><button class="btn" data-a="test-out">${icon('play', 15)}${tx`Tester la sortie MIDI`}</button></div>
          </div>
          <div class="card">
            <h2>${icon('help', 20)}${tx`Tester un vrai clavier : procédure`}</h2>
            <ol class="muted" style="line-height:1.6;margin:0;padding-left:20px">
              <li>${tx`Branchez le clavier en USB et allumez-le : il doit apparaître en vert dans « Claviers MIDI » sans redémarrer.`}</li>
              <li>${tx`Jouez Do central puis quelques notes : nom, numéro, vélocité et touche enfoncée doivent correspondre.`}</li>
              <li>${tx`Plaquez un accord de trois notes : « Accord » doit afficher son nom ; relâchez : « Notes tenues : 0 ».`}</li>
              <li>${tx`Appuyez sur la pédale de sustain : « Pédale : enfoncée ».`}</li>
              <li>${tx`Tenez une note et débranchez le câble : la touche doit se relâcher à l'écran et un message s'afficher.`}</li>
              <li>${tx`Rebranchez : le clavier est reconnu automatiquement. Sinon, « Rechercher à nouveau ».`}</li>
              <li>${tx`Si vous n'entendez rien : vérifiez « Entendre mon clavier », le volume « Mon jeu » et le volume de Windows.`}</li>
            </ol>
          </div>
        </div>
      </div></div>`;
    const $ = (q) => view.querySelector(q);

    // ——— Clavier visuel du test ———
    const kb = new KeyboardView($('[data-kb]'), { low: 36, high: 96, labels: 'c', lang: keyboardNotation(s()), octaveStyle: s().general.octaveStyle, height: 110,
      onPress: (p) => { ctx.sound.noteOn(p, 90, null, 'user'); kb.press(p); },
      onRelease: (p) => { ctx.sound.noteOff(p, 'user'); kb.release(p); } });

    const renderBanner = () => {
      const list = ctx.devices.list();
      const on = list.listening.length > 0;
      const text = on ? tx`Clavier connecté : ${list.listening.map((i) => i.name).join(', ')}`
        : list.connected.length ? tx('Clavier branché mais non écouté')
          : list.status === 'denied' ? tx('Accès MIDI refusé') : list.status === 'unavailable' ? tx('MIDI indisponible') : tx('Aucun clavier MIDI connecté');
      const help = on ? tx('Jouez une touche : elle doit apparaître ci-dessous. Le son est produit par PianoMaster si « Entendre mon clavier » est activé.')
        : list.connected.length ? tx('Choisissez « Tous les claviers connectés » ou ce clavier dans la liste « Clavier écouté », ou cliquez sur « Connecter ».')
          : list.error || list.help || MIDI_HELP.none;
      $('[data-banner]').innerHTML = `<div style="flex:1"><h2 class="row" style="gap:12px"><span class="ms-dot big ${on ? 'on' : list.connected.length ? 'warn' : ''}"></span>${esc(text)}</h2><p>${esc(help)}</p>
        <div class="row wrap"><span class="chip">${icon('keyboard', 14)}${tx`Clavier d'ordinateur : ${s().midi.computerKeyboard ? tx('actif') : tx('désactivé')}`}</span><span class="chip">${icon('volume', 14)}${tx`Son : ${s().audio.muted ? tx('coupé') : s().audio.output === 'synth' ? tx('synthétiseur intégré') : s().audio.output === 'midi' ? tx('sortie MIDI') : tx('synthétiseur + sortie MIDI')}`}</span><span class="chip">${tx`Entendre mon clavier : ${s().midi.thru ? tx('oui') : tx('non')}`}</span></div></div>`;
    };

    const renderInputs = (full = true) => {
      const list = ctx.devices.list();
      const sel = $('[data-k="midi.input"]');
      if (full) {
        sel.innerHTML = `<option value="all">${tx`Tous les claviers connectés`}</option>${list.inputs.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}${d.manufacturer ? ` — ${esc(d.manufacturer)}` : ''}${d.state !== 'connected' ? tx(' (débranché)') : ''}</option>`).join('')}`;
        sel.value = list.inputs.some((d) => d.id === s().midi.input) || s().midi.input === 'all' ? s().midi.input : 'all';
      }
      $('[data-inputs]').innerHTML = list.inputs.length ? list.inputs.map((d) => {
        const plugged = d.state === 'connected';
        const status = !plugged ? tx('débranché') : !d.enabled ? tx('déconnecté (ignoré)') : d.listening ? tx('connecté, écouté') : tx('connecté, non écouté');
        return `<div class="dev-row"><span class="dot" style="background:${plugged && d.listening ? 'var(--success)' : plugged ? 'var(--warning)' : 'var(--text-faint)'}"></span>
          <div class="grow"><strong>${esc(d.name)}</strong><div class="faint" style="font-size:.85em">${tx`${esc(status)}${d.manufacturer ? ` · ${esc(d.manufacturer)}` : ''} · ${d.messages} message${d.messages > 1 ? 's' : ''} · ${esc(ago(d.lastActivity))}${d.held.length ? ` ${tx`· notes tenues : ${d.held.map((p) => esc(nn(p))).join(', ')}`}` : ''}`}</div></div>
          ${plugged ? (d.enabled ? `<button class="btn sm" data-disc="${esc(d.id)}">${tx`Déconnecter`}</button>` : `<button class="btn sm primary" data-conn="${esc(d.id)}">${tx`Connecter`}</button>`) : ''}
          ${plugged && s().midi.input !== d.id ? `<button class="btn sm ghost" data-only="${esc(d.id)}" title="${tx`N'écouter que ce clavier`}">${tx`Seul`}</button>` : ''}</div>`;
      }).join('') : `<p class="muted">${esc(list.error || MIDI_HELP.none)}</p>`;
      if (full) {
        const out = $('[data-k="midi.output"]');
        out.innerHTML = `<option value="none">${tx`Aucune`}</option>${list.outputs.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}${d.state !== 'connected' ? tx(' (débranchée)') : ''}</option>`).join('')}`;
        out.value = list.outputs.some((d) => d.id === s().midi.output) ? s().midi.output : 'none';
        $('[data-k="audio.output"]').value = s().audio.output;
      }
      renderBanner();
    };

    // ——— Moteur audio ———
    let outputs = [];
    const loadOutputs = async () => {
      try {
        const all = await navigator.mediaDevices?.enumerateDevices?.() || [];
        outputs = all.filter((d) => d.kind === 'audiooutput');
      } catch { outputs = []; }
    };
    const renderAudio = () => {
      const i = ctx.synth.info();
      const state = { running: tx('en marche'), suspended: tx('en veille (reprend au premier son)'), closed: tx('arrêté'), 'non démarré': tx('pas encore démarré (démarre au premier son)') }[i.state] || i.state;
      $('[data-audio]').innerHTML = `<div class="kv">
          <div><span>${tx`Moteur audio`}</span><strong>${esc(state)}</strong></div>
          <div><span>${tx`Fréquence`}</span><strong>${i.sampleRate ? tx`${i.sampleRate} Hz` : '—'}</strong></div>
          <div><span>${tx`Latence de sortie`}</span><strong>${i.baseLatency != null ? tx`${Math.round((i.baseLatency + (i.outputLatency || 0)) * 1000)} ms` : '—'}</strong></div>
          <div><span>${tx`Voix actives`}</span><strong>${i.voices}</strong></div></div>
        ${i.lastError ? `<p style="color:var(--danger)">${esc(i.lastError)}</p>` : ''}
        <label class="field" style="margin-top:12px">${tx`Sortie audio (haut-parleurs, casque)`}${i.canChooseOutput ? `<select class="select" data-k="audio.sinkId"><option value="">${tx`Sortie par défaut de Windows`}</option>${outputs.filter((d) => d.deviceId && d.deviceId !== 'default').map((d, n) => `<option value="${esc(d.deviceId)}" ${d.deviceId === s().audio.sinkId ? 'selected' : ''}>${esc(d.label || tx`Sortie audio n° ${n + 1}`)}</option>`).join('')}</select>` : `<span class="muted">${tx`Choix non disponible : la sortie par défaut de Windows est utilisée.`}</span>`}</label>
        <div class="faint field-label" style="margin-top:16px">${tx`Instrument du synthétiseur intégré — cliquez pour l'essayer`}</div>
        <div class="inst-grid" role="group" aria-label="${tx`Instrument`}">${FAMILIES.map(([fid, flabel]) => {
          const list = INSTRUMENTS.filter((x) => x.family === fid && x.available());
          return list.length ? `<div class="inst-fam"><h4>${esc(flabel)}</h4>${list.map((x) => `<button class="inst ${x.id === s().audio.instrument ? 'on' : ''}" data-inst="${esc(x.id)}" aria-pressed="${x.id === s().audio.instrument}"><strong>${esc(x.label)}</strong><span>${esc(x.desc)}</span></button>`).join('')}</div>` : '';
        }).join('')}</div>
        <p class="faint" style="font-size:.86em;margin-bottom:0">${tx`Tous ces sons sont fabriqués en direct par PianoMaster (aucun fichier à télécharger) : la lecture des morceaux et votre jeu utilisent le même instrument. Avec un piano numérique qui produit déjà son propre son, désactivez « Entendre mon clavier ».`}</p>`;
      $('[data-volumes]').innerHTML = `<div class="set-row"><div class="lbl">${tx`<strong>Son coupé</strong>`}<span>${tx`Coupe tout le son de PianoMaster (raccourci : ${esc(s().shortcuts.mute.replace('Key', ''))}).`}</span></div><div class="ctl">${switchHtml(s().audio.muted, 'data-k="audio.muted"')}</div></div>
        <div class="set-row"><div class="lbl">${tx`<strong>Entendre mon clavier</strong>`}<span>${tx`Désactivez si votre piano numérique produit déjà le son.`}</span></div><div class="ctl">${switchHtml(s().midi.thru, 'data-k="midi.thru"')}</div></div>
        <div class="set-row"><div class="lbl">${tx`<strong>Sensibilité à la vélocité</strong>`}<span>${tx`La force de frappe change le volume de la note.`}</span></div><div class="ctl">${switchHtml(s().midi.velocitySensitive, 'data-k="midi.velocitySensitive"')}</div></div>
        ${VOLUMES.map(([k, l, d]) => {
          const v = k.split('.').reduce((o, x) => o[x], s());
          return `<div class="set-row"><div class="lbl"><strong>${esc(l)}</strong><span>${esc(d)}</span></div><div class="ctl"><input type="range" min="0" max="1" step="0.05" value="${v}" data-k="${k}" style="width:170px"><b style="width:52px;text-align:right" data-out="${k}">${Math.round(v * 100)}${PERCENT}</b></div></div>`;
        }).join('')}`;
    };

    // ——— Messages en direct ———
    const live = (e) => {
      const nameFr = noteName(e.pitch, { lang: 'fr', octaveStyle: s().general.octaveStyle });
      const nameEn = noteName(e.pitch, { lang: LETTER_NOTATION, octaveStyle: 'intl' });
      const oct = s().general.octaveStyle === 'fr' ? Math.floor(e.pitch / 12) - 2 : Math.floor(e.pitch / 12) - 1;
      $('[data-live]').innerHTML = `<div class="big-note">${esc(nameFr)} <span class="muted" style="font-size:.5em">(${esc(nameEn)})</span></div>
        <div class="kv" style="margin-top:8px"><div><span>${tx`Octave`}</span><strong>${oct}</strong></div><div><span>${tx`Numéro MIDI`}</span><strong>${e.pitch}</strong></div>
        <div><span>${tx`Vélocité`}</span><strong>${e.velocity} / 127</strong><div class="progress" style="margin-top:4px"><i style="width:${(e.velocity / 127) * 100}%"></i></div></div>
        <div><span>${tx`Périphérique`}</span><strong>${esc(e.source || '')}${e.channel ? ` ${tx`· canal ${e.channel}`}` : ''}</strong></div></div>`;
    };
    const updateHeld = () => {
      const held = [...kb.pressed.keys()].sort((a, b) => a - b);
      const c = held.length >= 3 ? detectChord(held, { lang: s().general.noteNames }) : null;
      // mêmes noms que dans l'accord reconnu : Si♭ majeur = Si♭, Ré, Fa
      const names = c ? chordPitchNames(c, held, { lang: s().general.noteNames, octaveStyle: s().general.octaveStyle }) : held.map((p) => nn(p));
      $('[data-held]').textContent = tx`Notes tenues : ${held.length}${held.length ? ` (${names.join(', ')})` : ''}`;
      $('[data-chord]').textContent = tx`Accord : ${c ? c.name : '—'}`;
    };
    const renderLog = () => {
      const log = ctx.devices.log.slice(-25).reverse();
      $('[data-log]').innerHTML = log.length ? log.map((m) => `<div class="log-row ${m.ignored ? 'ign' : ''}"><span class="faint">${esc(m.source || '')}</span><span>${esc(m.text)}</span>${m.ignored ? `<span class="chip">${tx`ignoré : ${esc(m.ignored)}`}</span>` : ''}</div>`).join('') : `<p class="muted">${tx`Aucun message MIDI reçu depuis le démarrage.`}</p>`;
    };

    const offs = [
      ctx.devices.on('noteon', (e) => {
        kb.press(e.pitch, 'user');
        if (s().midi.thru) ctx.sound.noteOn(e.pitch, s().midi.velocitySensitive ? e.velocity : 96, null, 'user');
        live(e);
        updateHeld();
      }),
      ctx.devices.on('noteoff', (e) => {
        kb.release(e.pitch);
        if (s().midi.thru) ctx.sound.noteOff(e.pitch, 'user');
        updateHeld();
      }),
      ctx.devices.on('pedal', (e) => {
        $('[data-pedal]').textContent = tx`Pédale : ${e.down ? tx('enfoncée') : tx('relâchée')}`;
        $('[data-pedal]').classList.toggle('on', e.down);
        if (s().midi.thru) ctx.sound.setSustain(e.down, 'user');
      }),
      ctx.devices.on('message', renderLog),
      ctx.devices.on('devices', () => renderInputs(true)),
      ctx.on('settings', () => { renderBanner(); }),
    ];
    // rafraîchissement léger (activité, état du moteur) sans reconstruire les listes ouvertes
    const timer = setInterval(() => {
      renderInputs(false);
      if (!view.querySelector('[data-audio] select:focus')) {
        const i = ctx.synth.info();
        const strong = view.querySelectorAll('[data-audio] .kv strong');
        if (strong[3]) strong[3].textContent = String(i.voices);
      }
    }, 2000);
    ctx.synth.onstate = () => renderAudio();

    // ——— Actions ———
    view.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      try {
        if (b.dataset.inst) {
          // choix et essai immédiat : petite phrase puis accord, avec le nouvel instrument
          await ctx.patchSettings({ 'audio.instrument': b.dataset.inst });
          [[60, 0], [64, 0.18], [67, 0.36], [72, 0.54]].forEach(([p, at]) => setTimeout(() => ctx.sound.noteOn(p, 92, 0.32, 'music'), at * 1000));
          [60, 64, 67].forEach((p) => setTimeout(() => ctx.sound.noteOn(p, 84, 1.1, 'music'), 820));
          return renderAudio();
        }
        if (b.dataset.disc) { await ctx.devices.disconnectInput(b.dataset.disc); return renderInputs(); }
        if (b.dataset.conn) { await ctx.devices.connectInput(b.dataset.conn); toast(tx('Clavier connecté.'), { kind: 'success' }); return renderInputs(); }
        if (b.dataset.only) { await ctx.patchSettings({ 'midi.input': b.dataset.only }); return renderInputs(); }
        switch (b.dataset.a) {
          case 'refresh': {
            const list = await ctx.devices.refresh();
            toast(list.connected.length ? tx`${list.connected.length} clavier(s) trouvé(s).` : tx('Aucun clavier trouvé.'), { kind: list.connected.length ? 'success' : 'warning' });
            return renderInputs();
          }
          case 'simulate': {
            // Do-Mi-Sol plaqué puis relâché, avec la pédale : même chemin que les messages d'un vrai clavier
            const seq = [[0x90, 60, 80], [0x90, 64, 90], [0x90, 67, 100], [0xb0, 64, 127]];
            seq.forEach((m, i) => setTimeout(() => ctx.devices.simulate(m), i * 120));
            [[0x80, 60, 0], [0x80, 64, 0], [0x80, 67, 0], [0xb0, 64, 0]].forEach((m, i) => setTimeout(() => ctx.devices.simulate(m), 1200 + i * 80));
            return toast(tx('Messages simulés envoyés (aucun matériel réel).'), { timeout: 2500 });
          }
          case 'clearlog': ctx.devices.log.length = 0; return renderLog();
          case 'test-music': [60, 64, 67, 72].forEach((p, i) => setTimeout(() => ctx.sound.noteOn(p, 90, 0.6, 'music'), i * 160)); break;
          case 'test-user': [72, 67, 64, 60].forEach((p, i) => setTimeout(() => ctx.sound.noteOn(p, 90, 0.6, 'user'), i * 160)); break;
          case 'test-click': [0, 1, 2, 3].forEach((i) => ctx.synth.click(i === 0, i * 0.5)); break;
          case 'test-out': { const name = ctx.devices.testOutput(); return toast(tx`Arpège envoyé à « ${name} ». Si rien ne sonne, vérifiez l'instrument branché.`, { kind: 'success' }); }
          case 'defaults': {
            const d = DEFAULT_SETTINGS.audio;
            await ctx.patchSettings({ 'audio.volume': d.volume, 'audio.musicVolume': d.musicVolume, 'audio.userVolume': d.userVolume, 'audio.metronomeVolume': d.metronomeVolume, 'audio.reverb': d.reverb, 'audio.muted': false, 'audio.instrument': d.instrument });
            renderAudio();
            return toast(tx('Volumes et instrument rétablis.'), { kind: 'success' });
          }
          default: return;
        }
        // mesure du signal réellement produit à la sortie du moteur (le son lui-même n'est pas « entendu » par le logiciel)
        renderAudio();
        const m = await ctx.synth.measure(900);
        const db = m.peak > 0 ? Math.round(20 * Math.log10(m.peak)) : -Infinity;
        $('[data-measure]').textContent = m.peak > 0.001
          ? tx`Signal produit par le moteur : crête ${db} dB. Si vous n'entendez rien, vérifiez la sortie choisie et le volume de Windows.`
          : s().audio.muted ? tx('Aucun signal : le son est coupé.') : tx('Aucun signal mesuré : volume à zéro, ou son envoyé uniquement vers la sortie MIDI.');
      } catch (err) { ctx.error(err); }
    });
    view.addEventListener('input', (e) => {
      const k = e.target.dataset.k;
      if (k && e.target.type === 'range') {
        view.querySelector(`[data-out="${k}"]`).textContent = `${Math.round(Number(e.target.value) * 100)}${PERCENT}`;
        // effet immédiat pendant le glissement
        const v = Number(e.target.value);
        if (k === 'audio.volume') ctx.synth.setVolume(v);
        else if (k === 'audio.musicVolume') ctx.synth.setSourceVolume('music', v);
        else if (k === 'audio.userVolume') ctx.synth.setSourceVolume('user', v);
        else if (k === 'audio.metronomeVolume') ctx.synth.setMetronomeVolume(v);
      }
    });
    view.addEventListener('change', async (e) => {
      const k = e.target.dataset.k;
      if (!k) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? Number(e.target.value) : e.target.value;
      try {
        await ctx.patchSettings({ [k]: v });
        if (k === 'audio.sinkId' || k === 'audio.instrument') renderAudio();
        renderInputs();
      } catch (err) { ctx.error(err); }
    });

    // clavier d'ordinateur : visible aussi sur le clavier du test
    const held = new Map();
    this.onKey = (e, phase) => {
      if (!s().midi.computerKeyboard || e.ctrlKey || e.altKey || e.metaKey) return;
      if (phase === 'down' && !e.repeat) {
        const p = computerKeyToPitch(e.code, s().midi.computerOctave);
        if (p == null || held.has(e.code)) return;
        e.preventDefault();
        held.set(e.code, p);
        kb.press(p);
        ctx.sound.noteOn(p, 90, null, 'user');
        live({ pitch: p, velocity: 90, source: tx('Clavier d\'ordinateur') });
        updateHeld();
      } else if (phase === 'up' && held.has(e.code)) {
        const p = held.get(e.code);
        held.delete(e.code);
        kb.release(p);
        ctx.sound.noteOff(p, 'user');
        updateHeld();
      }
    };

    this.cleanup = () => {
      offs.forEach((off) => off());
      clearInterval(timer);
      ctx.synth.onstate = null;
      ctx.sound.allOff();
    };

    await loadOutputs();
    renderInputs();
    renderAudio();
    renderLog();
  },
  unmount() {
    this.cleanup?.();
    this.cleanup = null;
    this.onKey = null;
  },
};
