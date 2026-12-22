// PianoMaster — Journalisation (fichiers texte quotidiens, conservation 14 jours)

import fs from 'node:fs';
import path from 'node:path';

const LEVELS = ['DEBUG', 'INFO', 'WARNING', 'ERROR', 'CRITICAL'];

export class Logger {
  constructor(dir, { verbose = false } = {}) {
    this.dir = dir;
    this.verbose = verbose;
    fs.mkdirSync(dir, { recursive: true });
    this.cleanup();
  }

  file() {
    return path.join(this.dir, `pianomaster-${new Date().toISOString().slice(0, 10)}.log`);
  }

  write(level, message, detail) {
    if (level === 'DEBUG' && !this.verbose) return;
    const extra = detail instanceof Error ? ` | ${detail.stack || detail.message}` : detail !== undefined ? ` | ${safe(detail)}` : '';
    const line = `[${new Date().toISOString()}] [${level}] ${message}${extra}\n`;
    try { fs.appendFileSync(this.file(), line, 'utf8'); } catch { /* journal indisponible : on n'interrompt jamais le logiciel */ }
  }

  debug(m, d) { this.write('DEBUG', m, d); }
  info(m, d) { this.write('INFO', m, d); }
  warn(m, d) { this.write('WARNING', m, d); }
  error(m, d) { this.write('ERROR', m, d); }
  critical(m, d) { this.write('CRITICAL', m, d); }

  cleanup(days = 14) {
    try {
      const limit = Date.now() - days * 86400000;
      for (const f of fs.readdirSync(this.dir)) {
        const full = path.join(this.dir, f);
        if (f.endsWith('.log') && fs.statSync(full).mtimeMs < limit) fs.unlinkSync(full);
      }
    } catch { /* sans gravité */ }
  }

  tail(lines = 200) {
    try {
      return fs.readFileSync(this.file(), 'utf8').split('\n').slice(-lines).join('\n');
    } catch {
      return '';
    }
  }
}

function safe(v) {
  try { return typeof v === 'string' ? v : JSON.stringify(v); } catch { return String(v); }
}

export { LEVELS };
