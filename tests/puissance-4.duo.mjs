// Puissance 4 : deux téléphones, reprise, revanche, puis contre l'ordinateur.
import assert from 'node:assert/strict';
import { replay, botMove } from '../public/puissance-4/regles.js';
import { open, close, phone, pic, pair, manche, fin, tour, errors, URL_JEUX } from './outils.mjs';
await open();
const A = await phone('A', 'iPhone SE'), B = await phone('B', 'Pixel 7'), P = [A, B], code = await pair(A, B, 'puissance-4');
const play = async (p, c) => { const b = await p.locator('#cols').boundingBox(); await p.mouse.click(b.x + (+c + .5) * b.width / 7, b.y + b.height / 2); };
const M = { state: replay, choose: (st, p) => botMove(st.board, p), play, name: 'puissance-4' };
await fin(P, await manche(P, code, 0, M), code, 'puissance-4');
for (const p of P) await p.waitForFunction(() => !document.querySelector('#discs svg:not(#ghost)'));
await manche(P, code, 1, M); for (const p of P) await p.waitForSelector('#shade:not([hidden])');
const C = await phone('C'); await C.goto(`${URL_JEUX}bataille/#${code}`); await C.tap('#join'); // code d'un autre jeu refusé
await C.waitForFunction(() => document.getElementById('friendMsg').textContent.includes('autre jeu'));
await C.goto(`${URL_JEUX}puissance-4/`); await pic(C, 'puissance-4-accueil'); await C.tap('#botHard');
for (let k = 0; ; k++) {
  await tour(C); if (await C.isVisible('#shade')) break;
  const s = await C.evaluate(() => JSON.parse(localStorage.getItem('puissance-4-bot'))) || { starter: 0, moves: [] }, st = replay(s.starter, s.moves), n = s.moves.length;
  assert.equal(st.turn, 0);
  await play(C, botMove(st.board, 0)); await C.waitForFunction(n => !document.getElementById('shade').hidden || (JSON.parse(localStorage.getItem('puissance-4-bot'))?.moves.length ?? 99) > n + 1, n);
  if (k === 1) { await C.reload(); await C.tap('#resume'); }
}
await pic(C, 'puissance-4-ordi'); await close(); assert.deepEqual(errors, []); console.log('Puissance 4 OK');
