// __TITRE__ : deux téléphones, reprise, revanche, puis contre l'ordinateur.
import assert from 'node:assert/strict';
import { replay, botMove } from '../public/__ID__/regles.js';
import { open, close, read, phone, pic, until, pair, errors, URL_JEUX } from './outils.mjs';
await open();
const A = await phone('A', 'iPhone SE'), B = await phone('B', 'Pixel 7'), P = [A, B], code = await pair(A, B, '__ID__');
const tap = (p, c) => p.tap(`#board [data-c="${c}"]`);
async function round(r) {
  for (;;) {
    const d = await read('rooms/' + code), moves = Object.values(d.rounds?.[r]?.moves || {}), st = replay((d.starter + r) % 2, moves);
    if (st.over) return st;
    const v = botMove(st.board, st.turn), n = moves.length;
    if (n === 1) await tap(P[1 - st.turn], v); // hors tour : sans effet
    if (n === 2) { await B.reload(); await B.waitForSelector('#game:not([hidden])'); }
    await until(async () => { await tap(P[st.turn], v); return Object.keys((await read(`rooms/${code}/rounds/${r}/moves`)) || {}).length > n; });
    if (n === 3) await pic(A, '__ID__-jeu');
  }
}
for (const r of [0, 1]) {
  const st = await round(r); for (const p of P) await p.waitForSelector('#shade:not([hidden])');
  if (st.winner !== null) assert.equal(await P[st.winner].textContent('#sheetTitle'), 'Victoire !');
  if (!r) { await pic(B, '__ID__-fin'); for (const p of P) await p.click('#sheetBtns >> text=Revanche'); await until(async () => { const w = await read(`rooms/${code}/want`); return w?.[0] === 1 && w?.[1] === 1; }); for (const p of P) await p.waitForFunction(() => !document.querySelector('#board svg')); }
}
// code d'un autre jeu refusé
const C = await phone('C'); await C.goto(`${URL_JEUX}bataille/#${code}`); await C.tap('#join');
await C.waitForFunction(() => document.getElementById('friendMsg').textContent.includes('autre jeu'));
// contre l'ordinateur, avec reprise
await C.goto(`${URL_JEUX}__ID__/`); await pic(C, '__ID__-accueil'); await C.tap('#bot');
for (let k = 0; k < 9 && await C.isHidden('#shade'); k++) {
  await C.waitForFunction(() => !document.getElementById('shade').hidden || document.getElementById('status').textContent === 'À toi de jouer');
  if (await C.isVisible('#shade')) break;
  await C.locator('#board button:not(:has(svg))').first().click(); await C.waitForTimeout(1500);
  if (k === 0) { await C.reload(); await C.tap('#resume'); }
}
await C.waitForSelector('#shade:not([hidden])');
await close(); assert.deepEqual(errors, []); console.log("__TITRE__ OK");
