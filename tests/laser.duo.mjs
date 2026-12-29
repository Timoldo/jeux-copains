// Bataille laser : deux téléphones, placement au doigt, tirs, reprise, annonce, revanche, puis contre l'ordinateur.
import assert from 'node:assert/strict';
import { PIECES, SLOTS, W, entry, replay, check, decode, known } from '../public/laser/regles.js';
import { open, close, read, phone, pic, until, pair, fin, tour, errors, URL_JEUX } from './outils.mjs';
await open();
const A = await phone('A', 'iPhone SE'), B = await phone('B', 'Pixel 7'), P = [A, B], code = await pair(A, B, 'laser');
const spot = async (p, x, y) => { const b = await p.locator('#board').boundingBox(); return [b.x + x * b.width / 480, b.y + y * b.width / 480]; };
const drag = async (p, a, b) => { await p.mouse.move(...await spot(p, ...a)); await p.mouse.down(); await p.mouse.move(...await spot(p, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), { steps: 3 }); await p.mouse.move(...await spot(p, ...b), { steps: 3 }); await p.mouse.up(); };
const tap = async (p, x, y) => p.mouse.click(...await spot(p, x, y));
const aim = async (p, s) => { const [r, c] = entry(s); await tap(p, (c + 1.5) * 40, (r + 1.5) * 40); };
const fire = async (p, s) => { await aim(p, s); await p.locator('#right').click({ timeout: 800 }); };
const plan = p => p.evaluate(() => JSON.parse(localStorage.getItem('laser-plan')));
// pose sur la carte la solution donnée : tourne dans la réserve, puis glisse (le cristal est tenu 30 plus haut que le doigt)
async function solve(p, mine) {
  for (const [i, t] of mine.entries()) {
    const slot = [54 + 93 * i, 437]; for (let k = 0; k < 4 && ((await plan(p))?.turn?.[i] ?? 0) !== t.o; k++) await tap(p, ...slot);
    const s = PIECES[i].turns[t.o]; await drag(p, slot, [(t.c + 1 + s[0].length / 2) * 40, (t.r + 1 + s.length / 2) * 40 + 30]);
    assert.deepEqual((await plan(p)).plan[i], t);
  }
}
const db = r => read(`rooms/${code}/rounds/${r}`), first = (await read('rooms/' + code)).starter;
await A.click('#left'); assert.ok(await A.isEnabled('#right')); await pic(A, 'laser-placement'); // une mine au hasard est toujours permise
for (const p of P) await p.click('#right'); await until(async () => { const d = await db(0); return d?.setup?.[0] && d?.setup?.[1]; });
const S = (await db(0)).setup.map(String), st = async (r = 0, f = first) => { const d = await db(r); return replay(f, Object.values(d?.moves || {}), d.setup); };
for (let n = 0; n < 8; n++) {
  const now = await st(), p = P[now.turn], k = known(now.shots[now.turn]), s = Array.from({ length: SLOTS }, (_, i) => (i * 7 + 8) % SLOTS).find(i => !k.has(i));
  if (n === 1) { await aim(P[1 - now.turn], 5); assert.ok(await P[1 - now.turn].isDisabled('#right')); } // hors tour
  if (n === 4) { await B.reload(); await B.waitForSelector('#game:not([hidden])'); }
  await tour(p); await until(async () => { await fire(p, s).catch(() => {}); await new Promise(ok => setTimeout(ok, 60)); return (await st()).count > n; });
  if (n === 6) { await P[1 - now.turn].waitForFunction(() => document.querySelector('#tabMine').getAttribute('aria-pressed') === 'true' && document.querySelector('.shot')); await P[1 - now.turn].waitForTimeout(700); await pic(P[1 - now.turn], 'laser-touche'); }
}
let now = await st(); const w = P[now.turn], mine = decode(S[1 - now.turn]); await tour(w); await solve(w, mine); assert.ok(check((await plan(w)).plan).ok); await aim(w, known(now.shots[now.turn]).keys().next().value); await pic(w, 'laser-carte');
await w.reload(); await w.waitForSelector('#game:not([hidden])'); await tour(w); assert.deepEqual((await plan(w)).plan, mine); // la carte survit au rechargement
await w.click('#left'); await pic(w, 'laser-annonce'); await w.click('#sheetBtns >> text=Oui'); await until(async () => (await st()).over);
now = await st(); assert.equal(P[now.winner], w); await w.waitForFunction(() => document.getElementById('status').textContent === 'Victoire !'); await fin(P, now, code, 'laser');
for (const p of P) await p.waitForFunction(() => document.getElementById('status').textContent === 'Cache tes cristaux');
// contre l'ordinateur, avec reprise puis une annonce fausse
const C = await phone('C'); await C.goto(`${URL_JEUX}laser/`); await pic(C, 'laser-accueil'); await C.tap('#botHard'); await C.click('#right');
const saved = () => C.evaluate(() => JSON.parse(localStorage.getItem('laser-bot')));
for (let k = 0; k < 3; k++) { await tour(C); const n = (await saved()).moves.length; await fire(C, k * 2); await C.waitForFunction(n => JSON.parse(localStorage.getItem('laser-bot')).moves.length > n + 1, n); if (k === 1) { await C.reload(); await C.tap('#resume'); } }
await tour(C); const b = await saved(); const wrong = decode(b.secrets[0]); await solve(C, wrong); await C.click('#left'); assert.match(await C.textContent('#sheetText'), /ne colle pas/); await C.click('#sheetBtns >> text=Oui');
await C.waitForSelector('#shade:not([hidden])'); await C.waitForFunction(() => /gagne/.test(document.getElementById('sheetTitle').textContent)); await pic(C, 'laser-perdu');
await close(); assert.deepEqual(errors, []); console.log('Bataille laser OK');
