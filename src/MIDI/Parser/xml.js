// PianoMaster — Lecteur XML minimal (sans dépendance, utilisable aussi dans les tests automatiques)
// Suffisant pour MusicXML : éléments, attributs, texte, entités usuelles. Ignore commentaires, DTD, instructions, CDATA.

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => {
  if (e[0] === '#') {
    const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : ''; // au-delà : caractère inexistant (fichier abîmé)
  }
  return ENTITIES[e] ?? m;
});

export function parseXml(text) {
  const root = { name: '#document', attrs: {}, children: [], text: '' };
  const stack = [root];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const lt = text.indexOf('<', i);
    if (lt < 0) break;
    if (lt > i) {
      const t = text.slice(i, lt);
      if (t.trim()) stack[stack.length - 1].text += decode(t);
    }
    if (text.startsWith('<!--', lt)) { i = text.indexOf('-->', lt) + 3; if (i < 3) break; continue; }
    if (text.startsWith('<![CDATA[', lt)) {
      const end = text.indexOf(']]>', lt);
      if (end < 0) break; // section jamais refermée (fichier tronqué) : sans cet arrêt, la lecture repartait du début, sans fin
      stack[stack.length - 1].text += text.slice(lt + 9, end);
      i = end + 3;
      continue;
    }
    if (text[lt + 1] === '?' || text[lt + 1] === '!') {
      // instruction ou DOCTYPE (éventuellement avec sous-ensemble interne entre crochets)
      let depth = 0;
      let j = lt + 1;
      for (; j < n; j++) {
        if (text[j] === '[') depth++;
        else if (text[j] === ']') depth--;
        else if (text[j] === '>' && depth <= 0) break;
      }
      i = j + 1;
      continue;
    }
    const gt = text.indexOf('>', lt);
    if (gt < 0) break;
    let tag = text.slice(lt + 1, gt);
    if (tag[0] === '/') {
      if (stack.length > 1) stack.pop();
      i = gt + 1;
      continue;
    }
    const selfClosing = tag.endsWith('/');
    if (selfClosing) tag = tag.slice(0, -1);
    const m = /^([^\s/>]+)/.exec(tag);
    const el = { name: m ? m[1] : '', attrs: {}, children: [], text: '' };
    const re = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
    let a;
    while ((a = re.exec(tag))) el.attrs[a[1]] = decode(a[3] ?? a[4] ?? '');
    stack[stack.length - 1].children.push(el);
    if (!selfClosing) stack.push(el);
    i = gt + 1;
  }
  return root;
}

/** Aides de navigation. */
export const kids = (el, name) => (el?.children || []).filter((c) => c.name === name);
export const kid = (el, name) => (el?.children || []).find((c) => c.name === name) || null;
export const txt = (el, name) => (name ? kid(el, name)?.text : el?.text)?.trim() ?? '';
export function find(el, path) {
  let cur = el;
  for (const p of path.split('/')) {
    cur = kid(cur, p);
    if (!cur) return null;
  }
  return cur;
}
