// PianoMaster — Voix neuronale locale « Piper » (processus principal)
//
// Piper (licence MIT) est un moteur de synthèse vocale qui fonctionne entièrement sur le poste, sans Internet, sans
// clé et sans coût. PianoMaster ne l'intègre pas dans le paquet : l'utilisateur dépose le programme et une voix
// française dans <dossier des données>/voix/ (procédure : GUIDE_TESTS_WINDOWS.md § 8). Tant que ce n'est pas fait, la
// voix « Piper » est signalée comme non installée et la synthèse du système reste utilisée.
//
// Sécurité : seul le programme situé à cet emplacement fixe est lancé (jamais un chemin reçu de l'interface), sans
// shell, avec un délai maximal ; le texte est transmis par l'entrée standard et borné en longueur.

import { tx } from '../I18n/i18n.js';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

export const PIPER_TEXT_MAX = 1200;
export const PIPER_TIMEOUT_MS = 20000;

/** Emplacements attendus : programme et première voix .onnx (avec son .onnx.json) dans <données>/voix. */
export function piperPaths(dataDir, platform = process.platform) {
  const dir = path.join(dataDir, 'voix');
  const exe = path.join(dir, 'piper', platform === 'win32' ? 'piper.exe' : 'piper');
  let model = null;
  try {
    model = fs.readdirSync(dir).filter((f) => f.endsWith('.onnx') && fs.existsSync(path.join(dir, `${f}.json`))).sort()[0] || null;
  } catch { /* dossier absent */ }
  return { dir, exe, model: model ? path.join(dir, model) : null };
}

/** État lisible : installé ou non, et pourquoi. */
export function piperStatus(dataDir) {
  const p = piperPaths(dataDir);
  if (!fs.existsSync(p.exe)) return { available: false, reason: tx`Programme Piper absent (${p.exe}).`, dir: p.dir };
  if (!p.model) return { available: false, reason: tx`Aucune voix .onnx (avec son fichier .onnx.json) dans ${p.dir}.`, dir: p.dir };
  return { available: true, voice: path.basename(p.model, '.onnx'), dir: p.dir };
}

/**
 * Synthétise `text` ; retourne le fichier WAV (Buffer). `rate` : 1 = normal (Piper : length_scale = 1 / rate).
 * Erreur explicite si Piper manque, échoue ou dépasse le délai.
 */
export async function piperSynthesize(dataDir, text, { rate = 1, timeoutMs = PIPER_TIMEOUT_MS } = {}) {
  const st = piperStatus(dataDir);
  if (!st.available) throw new Error(st.reason);
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, PIPER_TEXT_MAX);
  if (!clean) throw new Error(tx('Texte vide.'));
  const { exe, model } = piperPaths(dataDir);
  const r = Math.min(1.6, Math.max(0.6, Number(rate) || 1));
  const out = path.join(await fsp.mkdtemp(path.join(os.tmpdir(), 'pm-voix-')), 'phrase.wav');
  try {
    await new Promise((resolve, reject) => {
      const child = spawn(exe, ['--model', model, '--output_file', out, '--length_scale', (1 / r).toFixed(3), '--sentence_silence', '0.25'], { shell: false, windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
      let err = '';
      const timer = setTimeout(() => { child.kill(); reject(new Error(tx('La voix Piper ne répond pas (délai dépassé).'))); }, timeoutMs);
      child.stderr.on('data', (d) => { err = (err + d).slice(-400); });
      child.on('error', (e) => { clearTimeout(timer); reject(new Error(tx`Piper ne démarre pas : ${e.message}`)); });
      child.on('close', (code) => { clearTimeout(timer); code === 0 ? resolve() : reject(new Error(tx`Piper a échoué (code ${code}) ${err.trim()}`)); });
      child.stdin.end(clean, 'utf8');
    });
    const wav = await fsp.readFile(out);
    if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF') throw new Error(tx('Piper n\'a pas produit de fichier son valide.'));
    return wav;
  } finally {
    await fsp.rm(path.dirname(out), { recursive: true, force: true }).catch(() => {});
  }
}
