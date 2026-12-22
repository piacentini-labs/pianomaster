// PianoMaster — Lecture et écriture d'archives sans dépendance (zip, tar.gz, ar/.deb), en conservant ce qui compte
// pour les autres systèmes : droits d'exécution, liens symboliques (indispensables dans un paquet .app macOS),
// propriétaire root et bit setuid (chrome-sandbox d'Electron sous Linux).
// Utilisé par construire-multiplateforme.mjs. Testé par tests/Unitaires/archives-1-5.test.mjs.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const S_IFMT = 0o170000;
const S_IFLNK = 0o120000;
const S_IFDIR = 0o040000;

// ——— Lecture d'un zip (Electron officiel) ———

/** Entrées d'un zip : [{ name, mode, isDir, isLink, data() → Buffer }]. Mode Unix si l'archive l'indique. */
export function readZip(file) {
  const buf = fs.readFileSync(file);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error(`Zip illisible : ${file}`);
  let count = buf.readUInt16LE(eocd + 10);
  let cd = buf.readUInt32LE(eocd + 16);
  // zip64 (archives volumineuses)
  if (cd === 0xffffffff || count === 0xffff) {
    const loc = eocd - 20;
    if (buf.readUInt32LE(loc) === 0x07064b50) {
      const z64 = Number(buf.readBigUInt64LE(loc + 8));
      count = Number(buf.readBigUInt64LE(z64 + 32));
      cd = Number(buf.readBigUInt64LE(z64 + 48));
    }
  }
  const out = [];
  let p = cd;
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Répertoire central du zip corrompu.');
    const madeBy = buf.readUInt16LE(p + 4) >> 8;
    const method = buf.readUInt16LE(p + 10);
    let csize = buf.readUInt32LE(p + 20);
    let usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const ext = buf.readUInt32LE(p + 38);
    let off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    // champ zip64 éventuel
    let x = p + 46 + nlen;
    const xend = x + xlen;
    while (x + 4 <= xend) {
      const id = buf.readUInt16LE(x);
      const sz = buf.readUInt16LE(x + 2);
      if (id === 0x0001) {
        let q = x + 4;
        if (usize === 0xffffffff) { usize = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(buf.readBigUInt64LE(q)); q += 8; }
        if (off === 0xffffffff) { off = Number(buf.readBigUInt64LE(q)); }
      }
      x += 4 + sz;
    }
    const unixMode = madeBy === 3 ? (ext >>> 16) : 0;
    const isDir = name.endsWith('/') || (unixMode & S_IFMT) === S_IFDIR;
    const isLink = (unixMode & S_IFMT) === S_IFLNK;
    const mode = unixMode ? unixMode & 0o7777 : isDir ? 0o755 : 0o644;
    const localOff = off;
    out.push({
      name: name.replace(/\/$/, ''), mode, isDir, isLink,
      data() {
        const ln = buf.readUInt16LE(localOff + 26);
        const lx = buf.readUInt16LE(localOff + 28);
        const start = localOff + 30 + ln + lx;
        const raw = buf.subarray(start, start + csize);
        if (method === 0) return Buffer.from(raw);
        if (method === 8) return zlib.inflateRawSync(raw);
        throw new Error(`Méthode de compression non prise en charge (${method}) : ${name}`);
      },
    });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

// ——— Arborescence en mémoire ———
// Une arborescence = Map chemin (séparateur « / ») → { type: 'file'|'dir'|'link', mode, data?, target?, uid?, gid? }

export function treeFromZip(entries, { strip = '' } = {}) {
  const tree = new Map();
  for (const e of entries) {
    if (strip && !e.name.startsWith(strip)) continue;
    const rel = strip ? e.name.slice(strip.length).replace(/^\//, '') : e.name;
    if (!rel) continue;
    if (e.isDir) tree.set(rel, { type: 'dir', mode: e.mode || 0o755 });
    else if (e.isLink) tree.set(rel, { type: 'link', mode: 0o777, target: e.data().toString('utf8') });
    else tree.set(rel, { type: 'file', mode: e.mode || 0o644, data: e.data() });
  }
  return tree;
}

/** Ajoute un dossier du disque sous `prefix` (fichiers en 0644, dossiers en 0755). `skip(rel)` : exclusions. */
export function addFolder(tree, dir, prefix, { skip = () => false, mode = 0o644 } = {}) {
  const walk = (d, rel) => {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const r = rel ? `${rel}/${ent.name}` : ent.name;
      if (skip(r)) continue;
      const full = path.join(d, ent.name);
      const st = fs.statSync(full); // suit les jonctions (sources de développement)
      if (st.isDirectory()) { tree.set(`${prefix}/${r}`, { type: 'dir', mode: 0o755 }); walk(full, r); } else tree.set(`${prefix}/${r}`, { type: 'file', mode, data: fs.readFileSync(full) });
    }
  };
  tree.set(prefix, { type: 'dir', mode: 0o755 });
  walk(dir, '');
  return tree;
}

/** Complète les dossiers parents manquants et trie (parents avant enfants). */
export function normalizeTree(tree) {
  for (const k of [...tree.keys()]) {
    const parts = k.split('/');
    for (let i = 1; i < parts.length; i++) {
      const d = parts.slice(0, i).join('/');
      if (!tree.has(d)) tree.set(d, { type: 'dir', mode: 0o755 });
    }
  }
  return new Map([...tree.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)));
}

/** Écrit une arborescence sur le disque (sous Windows, les liens symboliques sont écrits comme petits fichiers texte). */
export function writeTree(tree, dest) {
  for (const [rel, e] of normalizeTree(tree)) {
    const full = path.join(dest, ...rel.split('/'));
    if (e.type === 'dir') fs.mkdirSync(full, { recursive: true });
    else if (e.type === 'file') { fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, e.data); }
    else { fs.mkdirSync(path.dirname(full), { recursive: true }); try { fs.symlinkSync(e.target, full); } catch { fs.writeFileSync(full, `lien symbolique → ${e.target}\n`); } }
  }
}

// ——— tar (ustar + noms longs GNU) ———

function octal(n, len) { return `${n.toString(8).padStart(len - 1, '0')}\0`; }
function tarHeader({ name, mode, size, type, linkname = '', uid = 0, gid = 0, mtime }) {
  const h = Buffer.alloc(512, 0);
  h.write(name, 0, 100, 'utf8');
  h.write(octal(mode & 0o7777, 8), 100, 'ascii');
  h.write(octal(uid, 8), 108, 'ascii');
  h.write(octal(gid, 8), 116, 'ascii');
  h.write(octal(size, 12), 124, 'ascii');
  h.write(octal(mtime, 12), 136, 'ascii');
  h.write('        ', 148, 'ascii');
  h.write(type, 156, 'ascii');
  h.write(linkname, 157, 100, 'utf8');
  h.write('ustar\0', 257, 'ascii');
  h.write('00', 263, 'ascii');
  h.write(uid === 0 ? 'root' : 'user', 265, 'ascii');
  h.write(gid === 0 ? 'root' : 'user', 297, 'ascii');
  let sum = 0;
  for (const b of h) sum += b;
  h.write(`${sum.toString(8).padStart(6, '0')}\0 `, 148, 'ascii');
  return h;
}
const pad512 = (n) => Buffer.alloc((512 - (n % 512)) % 512, 0);

/** Archive tar d'une arborescence (`root` : préfixe, ex. « ./ » pour un paquet .deb). */
export function tarBuffer(tree, { root = '', mtime = Math.floor(Date.now() / 1000), owner = 0 } = {}) {
  const parts = [];
  for (const [rel, e] of normalizeTree(tree)) {
    let name = `${root}${rel}${e.type === 'dir' ? '/' : ''}`;
    const nameBuf = Buffer.from(name, 'utf8');
    if (nameBuf.length > 99) { // nom long : en-tête GNU « L »
      const data = Buffer.concat([nameBuf, Buffer.from([0])]);
      parts.push(tarHeader({ name: '././@LongLink', mode: 0o644, size: data.length, type: 'L', mtime }), data, pad512(data.length));
      name = name.slice(0, 99);
    }
    const uid = e.uid ?? owner;
    const gid = e.gid ?? owner;
    if (e.type === 'dir') parts.push(tarHeader({ name, mode: e.mode, size: 0, type: '5', mtime, uid, gid }));
    else if (e.type === 'link') parts.push(tarHeader({ name, mode: 0o777, size: 0, type: '2', linkname: e.target, mtime, uid, gid }));
    else parts.push(tarHeader({ name, mode: e.mode, size: e.data.length, type: '0', mtime, uid, gid }), e.data, pad512(e.data.length));
  }
  parts.push(Buffer.alloc(1024, 0));
  return Buffer.concat(parts);
}

export const targz = (tree, opts) => zlib.gzipSync(tarBuffer(tree, opts), { level: 9 });

// ——— zip (avec modes Unix et liens symboliques si demandé) ———

/**
 * Zip d'une arborescence. `unix` : enregistre les droits et les liens symboliques (macOS, Linux) ; sinon zip
 * classique (Windows). Les noms sont en UTF-8.
 */
export function zipBuffer(tree, { unix = false, date = new Date() } = {}) {
  const locals = [];
  const central = [];
  let offset = 0;
  const dosTime = ((date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1)) & 0xffff;
  const dosDate = (((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()) & 0xffff;
  for (const [rel, e] of normalizeTree(tree)) {
    const name = Buffer.from(e.type === 'dir' ? `${rel}/` : rel, 'utf8');
    const raw = e.type === 'file' ? e.data : e.type === 'link' ? Buffer.from(e.target, 'utf8') : Buffer.alloc(0);
    const deflate = e.type === 'file' && raw.length > 64;
    const comp = deflate ? zlib.deflateRawSync(raw, { level: 9 }) : raw;
    const method = deflate ? 8 : 0;
    const crc = zlib.crc32(raw) >>> 0;
    if (offset > 0xfffffff0 || comp.length > 0xfffffff0) throw new Error('Archive trop volumineuse pour ce format (zip64 non pris en charge à l\'écriture).');
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(method, 8);
    lh.writeUInt16LE(dosTime, 10); lh.writeUInt16LE(dosDate, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
    locals.push(lh, name, comp);
    const typeBits = e.type === 'dir' ? S_IFDIR : e.type === 'link' ? S_IFLNK : 0o100000;
    const ext = unix ? (((typeBits | (e.mode & 0o7777)) << 16) >>> 0) | (e.type === 'dir' ? 0x10 : 0) : (e.type === 'dir' ? 0x10 : 0x20);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(unix ? (3 << 8) | 20 : 20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(method, 10); ch.writeUInt16LE(dosTime, 12); ch.writeUInt16LE(dosDate, 14); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(ext >>> 0, 38); ch.writeUInt32LE(offset, 42);
    central.push(ch, name);
    offset += 30 + name.length + comp.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  const n = central.length / 2;
  if (n > 0xffff) throw new Error('Trop de fichiers pour ce format (zip64 non pris en charge à l\'écriture).');
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(n, 8); end.writeUInt16LE(n, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// ——— ar (paquet .deb) ———

export function arBuffer(members) {
  const parts = [Buffer.from('!<arch>\n', 'ascii')];
  const mtime = Math.floor(Date.now() / 1000);
  for (const { name, data } of members) {
    const h = `${name.padEnd(16)}${String(mtime).padEnd(12)}${'0'.padEnd(6)}${'0'.padEnd(6)}${'100644'.padEnd(8)}${String(data.length).padEnd(10)}\`\n`;
    parts.push(Buffer.from(h, 'ascii'), data);
    if (data.length % 2) parts.push(Buffer.from('\n'));
  }
  return Buffer.concat(parts);
}

/** Lecture d'un ar (vérification des paquets produits). */
export function readAr(buf) {
  if (buf.toString('ascii', 0, 8) !== '!<arch>\n') throw new Error('Pas une archive ar.');
  const out = [];
  let p = 8;
  while (p + 60 <= buf.length) {
    const name = buf.toString('ascii', p, p + 16).trim();
    const size = Number(buf.toString('ascii', p + 48, p + 58).trim());
    out.push({ name, data: buf.subarray(p + 60, p + 60 + size) });
    p += 60 + size + (size % 2);
  }
  return out;
}

/** Lecture d'un tar (vérification) : [{ name, mode, type, size, linkname, uid }]. */
export function readTar(buf) {
  const out = [];
  let p = 0;
  let longName = null;
  while (p + 512 <= buf.length) {
    const h = buf.subarray(p, p + 512);
    if (h.every((b) => b === 0)) break;
    const field = (o, l) => h.toString('utf8', o, o + l).replace(/\0.*$/s, '');
    const size = parseInt(field(124, 12).trim() || '0', 8);
    const type = String.fromCharCode(h[156]);
    const data = buf.subarray(p + 512, p + 512 + size);
    if (type === 'L') { longName = data.toString('utf8').replace(/\0.*$/s, ''); p += 512 + size + ((512 - (size % 512)) % 512); continue; }
    out.push({ name: longName || field(0, 100), mode: parseInt(field(100, 8).trim(), 8), uid: parseInt(field(108, 8).trim(), 8), type, size, linkname: field(157, 100), data });
    longName = null;
    p += 512 + size + ((512 - (size % 512)) % 512);
  }
  return out;
}
