// PianoMaster — Anonymisation d'un rapport de diagnostic (fonction pure, testée)
// Le fichier de diagnostic est destiné à être envoyé par un testeur : on retire ce qui identifie la personne
// (dossier personnel, nom d'utilisateur du système, adresses électroniques) sans rien perdre d'utile au diagnostic.
// Aucune donnée n'est envoyée automatiquement : c'est la personne qui choisit d'envoyer le fichier.

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * `home` : dossier personnel (ex. C:\Users\Marie) ; `user` : nom d'utilisateur du système.
 * Les deux formes de séparateurs (\ et /) sont traitées, sans tenir compte de la casse.
 */
export function anonymize(text, { home = '', user = '' } = {}) {
  // courriels d'abord (ils peuvent contenir le nom d'utilisateur)
  let out = String(text ?? '').replace(/[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu, '<courriel>');
  if (home) {
    for (const h of new Set([home, home.replace(/\\/g, '/'), home.replace(/\//g, '\\'), home.replace(/\\/g, '\\\\')])) {
      out = out.replace(new RegExp(escape(h), 'gi'), '~');
    }
  }
  if (user && user.length >= 3) out = out.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escape(user)}(?=[^\\p{L}\\p{N}]|$)`, 'giu'), '$1<utilisateur>');
  return out;
}
