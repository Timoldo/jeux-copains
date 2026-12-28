// Deux téléphones contre l'émulateur Firebase. Voir README pour le lancer.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { decode, cellsOf, replay } from '../public/engine.js';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const SHOTS = process.env.SHOTS, DB = 'http://127.0.0.1:9000', NS = '?ns=demo';
const own = { Authorization: 'Bearer owner' };
const r0 = await fetch(`${DB}/.settings/rules.json${NS}`, { method: 'PUT', headers: own, body: readFileSync('database.rules.json') });
assert.equal(r0.status, 200, await r0.text());
const read = async p => (await fetch(`${DB}/${p}.json${NS}`, { headers: own })).json();
const anon = async (p, v, m = 'PUT') => (await fetch(`${DB}/${p}.json${NS}`, { method: m, body: v === undefined ? undefined : JSON.stringify(v) })).status;

const b = await chromium.launch(); const errors = [];
async function phone(name, dev = 'iPhone 13') {
  const { defaultBrowserType, ...o } = devices[dev];
  const ctx = await b.newContext({ ...o, serviceWorkers: 'block' });
  await ctx.route('**/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `export const DATABASE_URL='http://127.0.0.1:9000/?ns=demo'` }));
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push(name + ': ' + e.message));
  p.on('console', m => m.type() === 'error' && errors.push(name + ': ' + m.text())); return p;
}
const pic = (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` });
const U = 'http://127.0.0.1:8080/';
const A = await phone('A'), B = await phone('B', 'Pixel 7');
await A.goto(U); await pic(A, 'accueil');
await A.tap('#goFriend'); await A.fill('#name', 'Alex'); await A.tap('#create');
await A.waitForSelector('#lobby:not([hidden])'); const code = await A.textContent('#roomCode'); await pic(A, 'salon');
await B.goto(U + '#' + code); await B.fill('#name', 'Sam'); await pic(B, 'rejoindre'); await B.tap('#join');
await A.waitForSelector('#game.place'); await B.waitForSelector('#game.place'); await pic(A, 'placement');
// troisième joueur refusé
const C = await phone('C'); await C.goto(U + '#' + code); await C.tap('#join');
await C.waitForFunction(() => document.getElementById('friendMsg').textContent.includes('déjà')); await C.context().close();
await A.tap('#ready'); await A.waitForFunction(() => document.getElementById('status').textContent.startsWith('Sam place')); await B.tap('#ready');
await A.waitForSelector('#game:not(.place)'); await B.waitForSelector('#game:not(.place)');

const state = async r => {
  const d = await read('rooms/' + code), R = d.rounds[r], F = [0, 1].map(i => decode(R.fleets[i])), shots = Object.values(R.shots || {});
  return { F, shots, st: replay(F, (d.starter + r) % 2, shots) };
};
const pages = [A, B];
const tap = async (p, c) => { const q = await p.locator('#foe').boundingBox(); await p.touchscreen.tap(q.x + (c % 10 + .5) * q.width / 10, q.y + (Math.floor(c / 10) + .5) * q.height / 10); };
const until = async f => { for (let i = 0; i < 200; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 40)); } throw new Error('délai dépassé'); };
async function playRound(r, onStep) {
  for (let k = 0; ; k++) {
    const { F, shots, st } = await state(r); if (st.winner !== null) return st.winner;
    const p = st.turn, foe = 1 - p, ships = F[foe].flatMap(cellsOf).filter(c => !st.marks[foe][c]);
    const water = [...Array(100).keys()].filter(c => !st.marks[foe][c] && !F[foe].flatMap(cellsOf).includes(c));
    const c = k % 4 === 2 && k < 16 ? water[(k * 7) % water.length] : ships[0];
    if (k === 1) { await tap(pages[foe], 5); } // tir hors tour : sans effet
    const n = shots.length;
    await until(async () => { await tap(pages[p], c); await new Promise(r => setTimeout(r, 60)); return Object.keys((await read(`rooms/${code}/rounds/${r}/shots`)) || {}).length > n; });
    await onStep?.(k);
  }
}
let slow;
const w = await playRound(0, async k => {
  if (k === 7) { // coupure puis rechargement : B retrouve la partie
    await B.reload(); await B.waitForSelector('#game:not([hidden]):not(.place)');
  }
  if (k === 9) { await A.context().setOffline(true); await new Promise(r => setTimeout(r, 300)); await A.context().setOffline(false); }
  if (k === 11) { await new Promise(r => setTimeout(r, 1500)); await pic(A, 'jeu-A'); await pic(B, 'jeu-B'); }
});
await Promise.all(pages.map(p => p.waitForSelector('#shade:not([hidden])'))); await pic(pages[w], 'victoire'); await pic(pages[1 - w], 'defaite');
assert.equal(await pages[w].textContent('#sheetTitle'), 'Victoire !');
// règles de sécurité
assert.equal(await anon(`rooms/${code}/rounds/0/shots/0`, { p: 0, c: 3 }), 401);
assert.equal(await anon(`rooms/${code}/players/1`, { id: 'x', name: 'x' }), 401);
assert.equal(await anon(`rooms/${code}`, undefined, 'DELETE'), 401);
assert.equal(await anon(`rooms`, undefined, 'GET'), 401);
assert.equal(await anon(`rooms/${code}/autre`, 1), 401);
assert.equal(await anon(`ailleurs`, 1), 401);
// revanche
await A.click('#sheetBtns >> text=Revanche'); await A.waitForSelector('#game.place');
await B.waitForFunction(() => document.getElementById('bubble').textContent.includes('revanche'));
await B.click('#sheetBtns >> text=Revanche'); await B.waitForSelector('#game.place');
await A.tap('#ready'); await B.tap('#ready'); await A.waitForSelector('#game:not(.place)');
// message puis départ
await A.tap('#talk'); await A.click('#sheetBtns >> text=Bien joué'); await B.waitForFunction(() => !document.getElementById('bubble').hidden && document.getElementById('bubble').textContent.startsWith('Bien'));
await B.tap('#quit'); await B.click('#sheetBtns >> text=Quitter');
await A.waitForFunction(() => document.getElementById('net').textContent.includes('a quitté'));
console.log('Partie à distance OK, code', code); await b.close();
if (errors.length) { console.log('Erreurs console :\n' + [...new Set(errors)].join('\n')); }
