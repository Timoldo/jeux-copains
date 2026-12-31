// QR code d'invitation : lisible sur l'écran, il mène dans la bonne partie ; tout tient sur un petit téléphone.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { JEUX } from '../public/jeux.js';
import { open, close, phone, pic, errors, URL_JEUX as U } from './outils.mjs';
const need = createRequire(import.meta.url), jsQR = need('jsqr'), lire = jsQR.default || jsQR;
await open();
// lit une vraie capture d'écran, comme le ferait un appareil photo
async function scan(p) {
  const shot = (await p.screenshot()).toString('base64');
  const [w, h, data] = await p.evaluate(async b => { const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); let s = ''; const d = g.getImageData(0, 0, c.width, c.height).data; for (let k = 0; k < d.length; k += 4) s += d[k + 1] > 127 ? '1' : '0'; return [c.width, c.height, s]; }, shot);
  const px = new Uint8ClampedArray(w * h * 4); for (let k = 0; k < w * h; k++) px.fill(data[k] === '1' ? 255 : 0, k * 4, k * 4 + 3), px[k * 4 + 3] = 255; return lire(px, w, h)?.data;
}
await Promise.all(JEUX.filter(j => !j.solo).map(async (j, n) => {
  const p = await phone(j.id, n % 2 ? 'iPhone 13' : 'iPhone SE'); await p.goto(`${U}${j.id}/`); await p.tap('#goFriend'); await p.tap('#create'); await p.waitForSelector('#qr svg'); await p.waitForTimeout(400);
  const code = await p.getAttribute('#roomCode', 'data-code'), url = await scan(p); assert.equal(url, `${U}${j.id}/#${code}`);
  assert.ok(await p.evaluate(() => { const f = document.getElementById('friend'); return f.scrollHeight <= innerHeight + 1 && f.scrollWidth <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }), j.id + ' : tient sans défiler'); await pic(p, 'qr-' + j.id);
  if (n > 1) return; const q = await phone(j.id + '-ami'); await q.goto(url); await q.tap('#join'); await q.waitForSelector('#game:not([hidden])'); await p.waitForSelector('#game:not([hidden])');
}));
await close(); assert.deepEqual(errors, []); console.log('QR OK');
