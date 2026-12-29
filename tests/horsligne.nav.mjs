// Une seule visite du menu suffit pour installer l'appli et jouer contre l'ordinateur sans réseau.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { JEUX } from '../public/jeux.js';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const { defaultBrowserType, ...o } = devices['Pixel 7'], U = process.env.SITE || `http://127.0.0.1:${process.env.PORT_WEB || 8080}/`;
const b = await chromium.launch(), c = await b.newContext(o), p = await c.newPage(); p.setDefaultTimeout(10000);
await p.goto(U); const s = await c.newCDPSession(p);
await p.evaluate(() => navigator.serviceWorker.ready);
assert.deepEqual((await s.send('Page.getInstallabilityErrors')).installabilityErrors.filter(e => e.errorId !== 'in-incognito'), []);
// bouton : n'apparaît que si Chrome propose l'installation, puis la demande
assert.equal(await p.isVisible('#install'), false);
await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.asked = true; }; dispatchEvent(e); });
if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/installer.png' });
await p.tap('#install'); assert.ok(await p.evaluate(() => window.asked));
await c.setOffline(true); await p.reload(); assert.equal(await p.locator('#games a, #solo a').count(), JEUX.length);
for (const j of JEUX) { await p.goto(U + j.id + '/'); await p.waitForSelector('#sound .on', { state: 'attached' }); }
await p.goto(U + 'scores/'); await p.waitForSelector('#names input'); await p.goto(U + 'bataille/'); await p.tap('#botEasy'); await p.tap('#ready'); await p.waitForSelector('#game:not(.place)');
await b.close(); console.log('Hors connexion OK');
