// Ouvre un morceau de la bibliothèque dans le lecteur, capture à l'arrêt puis pendant la lecture.
import { createRequire } from 'node:module';
import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [url, out, title = 'Ode à la joie', prefix = 'lecteur', w = '1440', h = '900'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.keyboard.press('Escape');
await page.click('#nav [data-route="player"]');
await page.waitForTimeout(1000);
await page.locator('#view').getByText(title, { exact: true }).first().click();
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(out, `${prefix}-arret.png`) });
const play = await page.$('#view [data-a="play"]');
if (play) { await play.click(); await page.waitForTimeout(3500); await page.screenshot({ path: path.join(out, `${prefix}-lecture.png`) }); }
else errors.push('bouton de lecture introuvable');
console.log(JSON.stringify({ errors: errors.slice(0, 15) }, null, 1));
await browser.close();
