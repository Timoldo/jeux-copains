// Bataille navale à deux téléphones, contre l'émulateur Firebase.
import assert from 'node:assert/strict';
import { decode, cellsOf, replay } from '../public/bataille/engine.js';
import { open, close, read, anon, phone, pic, until, pair, errors, URL_JEUX } from './outils.mjs';
await open(); const U = URL_JEUX + 'bataille/';
const A = await phone('A'), B = await phone('B', 'Pixel 7'), code = await pair(A, B, 'bataille');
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
await close(); assert.deepEqual(errors, []); console.log('Partie à distance OK');
