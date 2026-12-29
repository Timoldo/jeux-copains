// Othello : deux téléphones, reprise, revanche, puis contre l'ordinateur.
import assert from 'node:assert/strict';
import { replay, legal, botMove } from '../public/othello/regles.js';
import { open, close, phone, pic, pair, manche, fin, tour, errors, URL_JEUX } from './outils.mjs';
await open();
const A = await phone('A', 'iPhone SE'), B = await phone('B', 'Pixel 7'), P = [A, B], code = await pair(A, B, 'othello');
const play = (p, i) => p.locator(`#board [data-i="${i}"]`).click({ timeout: 500 });
// coups choisis pour finir vite : on prend le plus de pions possible
const choose = (st, p) => { const all = legal(st.board, p).map(String); return all[Math.floor(Math.random() * all.length)] ?? botMove(st.board, p); };
await fin(P, await manche(P, code, 0, { state: replay, choose, play, name: 'othello' }), code, 'othello');
for (const p of P) await p.waitForFunction(() => document.querySelectorAll('.disc').length === 4);
const C = await phone('C'); await C.goto(`${URL_JEUX}othello/`); await pic(C, 'othello-accueil'); await C.tap('#botHard');
for (let k = 0; k < 6; k++) {
  await tour(C); await C.waitForSelector('#board .can'); if (k === 5) await pic(C, 'othello-ordi');
  const n = await C.locator('.disc').count(); await C.locator('#board .can').first().click(); await C.waitForFunction(n => document.querySelectorAll('.disc').length > n, n);
  if (k === 1) { await C.reload(); await C.tap('#resume'); }
}
await close(); assert.deepEqual(errors, []); console.log('Othello OK');
