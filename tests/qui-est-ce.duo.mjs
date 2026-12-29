// Qui est-ce ? : deux téléphones, reprise, revanche, puis contre l'ordinateur.
import assert from 'node:assert/strict';
import { replay, botMove } from '../public/qui-est-ce/regles.js';
import { open, close, phone, pic, pair, manche, fin, tour, errors, URL_JEUX } from './outils.mjs';
await open();
const A = await phone('A', 'iPhone SE'), B = await phone('B', 'Pixel 7'), P = [A, B], code = await pair(A, B, 'qui-est-ce');
const T = { timeout: 700 };
async function play(p, v) {
  if (v[0] === 'q') { if (!await p.locator(`[data-q="${v.slice(2)}"]`).isVisible()) await p.locator('#ask').click(T); await p.locator(`[data-q="${v.slice(2)}"]`).click(T); }
  else { if (!await p.isVisible('#shade')) await p.locator(`#board [data-i="${v.slice(2)}"]`).click(T); await p.locator('#sheetBtns >> text=accuse').click(T); }
}
await A.waitForFunction(() => /toi|réfléchit/.test(document.getElementById('status').textContent)); await pic(A, 'qui-est-ce-debut');
const choose = (st, p) => botMove(st.up[p], false);
await fin(P, await manche(P, code, 0, { state: replay, choose, play, name: 'qui-est-ce' }), code, 'qui-est-ce');
await manche(P, code, 1, { state: replay, choose, play, name: 'qui-est-ce' }); for (const p of P) await p.waitForSelector('#shade:not([hidden])');
const C = await phone('C', 'iPhone SE'); await C.goto(`${URL_JEUX}qui-est-ce/`); await pic(C, 'qui-est-ce-accueil'); await C.tap('#botHard');
for (let k = 0; ; k++) {
  await tour(C); if (await C.isVisible('#shade')) break;
  const s = await C.evaluate(() => JSON.parse(localStorage.getItem('qui-est-ce-bot'))), up = s ? replay(s.starter, s.moves, s.secrets).up[0] : [...Array(24).keys()], v = botMove(up);
  if (k === 0) { await C.click('#ask'); await pic(C, 'qui-est-ce-questions'); await C.click('#panelClose'); }
  await play(C, v); await C.waitForFunction(() => !/^À toi/.test(document.getElementById('status').textContent));
  if (k === 1) { await C.reload(); await C.tap('#resume'); }
}
await close(); assert.deepEqual(errors, []); console.log('Qui est-ce OK');
