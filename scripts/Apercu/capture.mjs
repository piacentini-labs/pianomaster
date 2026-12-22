// Captures de l'interface servie par serveur.mjs. Usage : node capture.mjs <url> <dossier> <route…> (route « welcome » = 1er écran)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const [url, out, ...routes] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(process.env.W || 1440), height: Number(process.env.H || 900) }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
// profil neuf : la fenêtre « Bienvenue » est fermée, sauf si sa capture est demandée en premier
if (routes[0] !== 'welcome') { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
for (const route of routes) {
  if (route === 'welcome') {
    await page.screenshot({ path: path.join(out, '00-welcome.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    continue;
  }
  const [id, action] = route.split('+');
  const btn = await page.$(`#nav [data-route="${id}"]`);
  if (!btn) { errors.push(`route absente : ${id}`); continue; }
  await btn.click();
  await page.waitForTimeout(1200);
  if (action) { await page.evaluate(action); await page.waitForTimeout(1500); }
  await page.screenshot({ path: path.join(out, `${route.replace(/[^a-z0-9-]/gi, '_').slice(0, 40)}.png`) });
}
console.log(JSON.stringify({ errors: errors.slice(0, 20) }, null, 1));
await browser.close();
