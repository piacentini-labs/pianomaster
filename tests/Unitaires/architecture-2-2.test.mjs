// PianoMaster 2.2 — Garde-fous d'architecture (analyse statique des imports de src).
// 1. Aucun import circulaire (mesuré : 0 cycle sur 131 modules le 2026-10-30).
// 2. Le rendu (UI/) n'importe ni `electron` ni un module `node:` : la fenêtre est isolée (sandbox, contextIsolation)
//    et passe uniquement par window.pm (preload).
// 3. Electron n'est importé que par le processus principal et le preload.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../src/', import.meta.url));
const files = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|mjs|cjs)$/.test(p)) files.push(p);
  }
};
walk(root);
const source = new Map(files.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const rel = (f) => path.relative(root, f).split(path.sep).join('/');

test('aucun import circulaire entre les modules de src', () => {
  const graph = new Map();
  for (const [f, src] of source) {
    const deps = [...src.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)]
      .map((m) => path.resolve(path.dirname(f), m[1] || m[2]))
      .filter((p) => source.has(p));
    graph.set(f, deps);
  }
  const cycles = [];
  const state = new Map();
  const stack = [];
  const visit = (n) => {
    state.set(n, 1);
    stack.push(n);
    for (const d of graph.get(n)) {
      if (state.get(d) === 1) cycles.push(stack.slice(stack.indexOf(d)).concat(d).map(rel).join(' → '));
      else if (!state.get(d)) visit(d);
    }
    stack.pop();
    state.set(n, 2);
  };
  for (const f of files) if (!state.get(f)) visit(f);
  assert.deepEqual(cycles, []);
});

test('le rendu (UI/) n\'importe ni electron ni un module node:', () => {
  const offenders = [...source]
    .filter(([f]) => rel(f).startsWith('UI/'))
    .filter(([, src]) => /from\s+['"](node:|electron['"])|require\(\s*['"](node:|electron['"])/.test(src))
    .map(([f]) => rel(f));
  assert.deepEqual(offenders, []);
});

test('electron n\'est importé que par le processus principal et le preload', () => {
  const importers = [...source]
    .filter(([, src]) => /from\s+['"]electron['"]|require\(\s*['"]electron['"]\s*\)/.test(src))
    .map(([f]) => rel(f))
    .sort();
  assert.deepEqual(importers, ['Core/Application/demarrage.js', 'Core/Application/main.js', 'Core/Application/preload.cjs']);
});
