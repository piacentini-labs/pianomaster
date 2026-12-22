// Crochet de résolution : « electron » → faux module (même instance pour main.js et pour le serveur d'aperçu).
const target = new URL('./electron-factice.mjs', import.meta.url).href;
export async function resolve(specifier, context, next) {
  if (specifier === 'electron') return { url: target, shortCircuit: true };
  return next(specifier, context);
}
