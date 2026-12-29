// Mastermind : deux téléphones, choix des codes, reprise, revanche, puis contre l'ordinateur.
import assert from 'node:assert/strict';
import { replay, botMove } from '../public/mastermind/regles.js';
import { open, close, read, phone, pic, until, pair, manche, fin, tour, errors, URL_JEUX } from './outils.mjs';
await open();
const A = await phone('A', 'iPhone SE'), B = await phone('B', 'Pixel 7'), P = [A, B], code = await pair(A, B, 'mastermind');
const type = async (p, v) => { if (await p.textContent('#erase') === 'Effacer') await p.click('#erase'); for (const c of v) await p.click(`#palette [data-c="${c}"]`); };
const play = async (p, v) => { if (!await p.locator('#game').isVisible()) return; await type(p, v); await p.locator('#ok').click({ timeout: 500 }); };
async function secrets(r, l) { for (const i of [0, 1]) { await P[i].waitForSelector('#game.hide'); await type(P[i], l[i]); if (!r && !i) await pic(A, 'mastermind-code'); await P[i].click('#ok'); await until(async () => (await read(`rooms/${code}/rounds/${r}/setup/${i}`)) === l[i]); } for (const p of P) await p.waitForSelector('#game:not(.hide)'); }
await A.click('#palette [data-c="1"]'); await A.click('#secret [data-s="0"]'); assert.equal(await A.textContent('#erase'), 'Au hasard'); await A.click('#erase'); assert.ok(await A.isEnabled('#ok'));
await secrets(0, ['0123', '5454']);
await fin(P, await manche(P, code, 0, { state: replay, choose: (st, p) => botMove(st.tries[p], true), play, name: 'mastermind' }), code, 'mastermind');
await secrets(1, ['1111', '2222']);
const C = await phone('C', 'iPhone SE'); await C.goto(`${URL_JEUX}mastermind/`); await pic(C, 'mastermind-accueil'); await C.tap('#botEasy'); await C.click('#erase'); await C.click('#ok');
for (let k = 0; ; k++) {
  await tour(C); if (await C.isVisible('#shade')) break;
  const n = await C.locator('#mine .keys[role]').count(); assert.ok(n < 10);
  await play(C, ['0011', '2233', '4455', '0123', '1234', '2345', '3450', '4501', '5012', '0000'][n]);
  await C.waitForFunction(n => document.querySelectorAll('#mine .keys[role]').length > n && !/^(À toi|Dernière)/.test(document.getElementById('status').textContent), n);
  if (k === 1) { await C.reload(); await C.tap('#resume'); } if (k === 4) await pic(C, 'mastermind-ordi');
}
await close(); assert.deepEqual(errors, []); console.log('Mastermind OK');
