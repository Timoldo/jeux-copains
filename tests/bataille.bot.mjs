// Contre l'ordinateur : placement au doigt, reprise, partie complète, images/s.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const SHOTS = process.env.SHOTS, errors = [], b = await chromium.launch();
const { defaultBrowserType, ...o } = devices['iPhone SE'];
const p = await (await b.newContext(o)).newPage(); p.on('pageerror', e => errors.push(e.message));
await p.goto(`http://127.0.0.1:${process.env.PORT_WEB || 8080}/bataille/`); await p.tap('#botEasy');
if (SHOTS) await p.screenshot({ path: SHOTS + '/se-place.png' });
// glisser un bateau : jamais de chevauchement à l'arrivée
const m = await p.locator('#mine').boundingBox();
for (let i = 0; i < 12; i++) {
  const s = await p.locator('#mine .ship').nth(i % 5).boundingBox();
  await p.mouse.move(s.x + 10, s.y + 10); await p.mouse.down(); await p.mouse.move(m.x + (i * 53) % m.width, m.y + (i * 91) % m.height, { steps: 5 }); await p.mouse.up();
  await p.mouse.click(m.x + (i * 37) % m.width, m.y + (i * 61) % m.height); await p.waitForTimeout(200);
}
await p.tap('#ready'); await p.waitForSelector('#game:not(.place)');
const { decode } = await import('../public/bataille/engine.js');
assert.ok(decode(JSON.parse(await p.evaluate(() => localStorage.getItem('bn-fleet')))), 'flotte valide après manipulations');
await p.evaluate(() => { window.F = []; let l = performance.now(); const t = n => { F.push(n - l); l = n; requestAnimationFrame(t); }; requestAnimationFrame(t); });
let done = false;
for (let k = 0; k < 100 && !done; k++) {
  await p.waitForFunction(() => !document.getElementById('shade').hidden || (!document.getElementById('foe').classList.contains('idle') && /tirer|Rejoue/.test(document.getElementById('status').textContent)), null, { timeout: 40000 });
  if (await p.isVisible('#shade')) { done = true; break; }
  const before = await p.locator('#foe .mark').count();
  const s = await p.evaluate(() => JSON.parse(localStorage.getItem('bn-bot')));
  const cells = decode(s.fleets[1]).flatMap((x, i) => Array.from({ length: [5, 4, 3, 3, 2][i] }, (_, j) => x.c + j * (x.v ? 10 : 1)));
  const shot = new Set(s.shots.filter(x => x.p === 0).map(x => x.c));
  const c = k === 2 || k === 6 ? [...Array(100).keys()].find(c => !shot.has(c) && !cells.includes(c)) : cells.find(c => !shot.has(c));
  const q = await p.locator('#foe').boundingBox(); await p.touchscreen.tap(q.x + (c % 10 + .5) * q.width / 10, q.y + (Math.floor(c / 10) + .5) * q.height / 10);
  await p.waitForFunction(n => document.querySelectorAll('#foe .mark').length > n, before);
  if (k === 8) { if (SHOTS) await p.screenshot({ path: SHOTS + '/se-jeu.png' });
    const f = await p.evaluate(() => F.slice(5)); f.sort((a, b) => a - b); console.log('image médiane', f[f.length >> 1].toFixed(1), 'ms, 99e centile', f[Math.floor(f.length * .99)].toFixed(1), 'ms');
    await p.reload(); await p.tap('#resume'); await p.waitForSelector('#game:not([hidden])'); }
}
assert.ok(done); assert.equal(await p.textContent('#sheetTitle'), 'Victoire !');
assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
assert.deepEqual(errors, []); console.log('Ordinateur OK'); await b.close();
