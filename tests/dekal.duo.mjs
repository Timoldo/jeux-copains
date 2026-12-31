// Dékal : trois téléphones, cartes retournées en même temps, coupure, départ d'un joueur, revanche, puis contre l'ordinateur.
import assert from 'node:assert/strict';
import { replay, botMove } from '../public/dekal/regles.js';
import { open, close, read, put, phone, pic, until, errors, URL_JEUX } from './outils.mjs';
await open();
const P = [await phone('A', 'iPhone SE'), await phone('B', 'Pixel 7'), await phone('C', 'iPhone SE')], [A, B, C] = P, U = URL_JEUX + 'dekal/', T = { timeout: 3000 };
await A.goto(U); await pic(A, 'dekal-accueil'); await A.tap('#goFriend'); await A.fill('#name', 'Alex'); await A.tap('#create'); await A.waitForSelector('#lobby:not([hidden])'); const code = await A.getAttribute('#roomCode', 'data-code');
for (const [p, n] of [[B, 'Sam'], [C, 'Maximilien-Le']]) { await p.goto(U + '#' + code); await p.fill('#name', n); await p.tap('#join'); await p.waitForSelector('#lobby:not([hidden])'); }
await A.waitForFunction(() => document.getElementById('launch').textContent === 'Commencer à 3'); await A.tap('#launch'); for (const p of P) await p.waitForSelector('#game:not([hidden])');
const starter = (await read('rooms/' + code)).starter, list = async r => Object.values((await read(`rooms/${code}/rounds/${r}/moves`)) || {}), state = async (r = 0) => replay(3, (starter + r) % 3, `${code}-${r}`, await list(r));
const flip = (p, i) => p.locator(`#cards [data-i="${i}"]`).click(T), take = async (p, v) => { await p.locator(`#center [data-k="${v[1]}"]`).click(T); await p.locator('.arrow.' + v[2]).click(T); };
for (let t = 0; t < 3; t++) {
  let st = await state(); for (const p of P) { await p.waitForSelector('#board.flip'); assert.ok(await p.evaluate(() => document.getElementById('info').getBoundingClientRect().bottom <= innerHeight), 'tout tient à l’écran'); } if (!t) await pic(A, 'dekal-debut');
  await Promise.all(P.map((p, i) => flip(p, +botMove(st, i, true).slice(1)))); await until(async () => (await state()).phase === 't'); // tous en même temps : rien ne se perd
  for (let k = 0; k < 3; k++) {
    st = await state(); const p = P[st.player]; await p.waitForSelector('.arrow'); assert.equal(await P[(st.player + 1) % 3].locator('.arrow').count(), 0);
    if (t === 1 && !k) { await p.reload(); await p.waitForSelector('.arrow'); } if (t === 2 && !k) await pic(p, 'dekal-choix');
    const n = st.count; await take(p, botMove(st, st.player, true)); await until(async () => (await state()).count > n);
  }
}
// l'écran de chacun montre bien sa grille
for (const [i, p] of P.entries()) await p.waitForFunction(g => g.every((v, k) => document.querySelector(`#cards [data-i="${k}"] b`)?.textContent === v), (await state()).grids[i].map(c => c.up ? String(c.v) : ''));
await C.tap('#quit'); await C.click('#sheetBtns >> text=Quitter'); await flip(A, (await state()).grids[0].findIndex(c => !c.up)); await flip(B, (await state()).grids[1].findIndex(c => !c.up));
for (let i = 0; i < 6 && (await state()).turn < 4; i++) { const st = await state(); if (st.phase === 't' && st.player < 2) await take(P[st.player], botMove(st, st.player, true)); await until(async () => (await state()).count > st.count); }
assert.equal((await state()).turn, 4); // C est parti, la partie avance
for (;;) { const l = await list(0), st = replay(3, starter, code + '-0', l); if (st.over) break; const p = st.phase === 't' ? st.player : st.holes.indexOf(null); await put(`rooms/${code}/rounds/0/moves/${l.length}`, { p, v: botMove(st, p, p === 0) }).catch(() => {}); }
const end = await state(); await A.waitForTimeout(900); await pic(A, 'dekal-annule'); for (const p of [A, B]) await p.waitForSelector('#shade:not([hidden])'); await pic(A, 'dekal-fin'); assert.match(await A.textContent('#sheetText'), new RegExp(`Toi : ${end.scores[0].points} point`));
for (const p of [A, B]) await p.click('#sheetBtns >> text=Revanche'); for (const p of [A, B]) await p.waitForFunction(() => document.querySelectorAll('.card.back').length >= 15); await B.waitForSelector('#board.flip');
// contre l'ordinateur, partie entière avec reprise
await C.goto(U); await C.tap('#botHard');
for (let k = 0; ; k++) {
  await C.waitForFunction(() => !document.getElementById('shade').hidden || document.querySelector('#board.flip') || document.querySelector('.arrow'), null, { timeout: 20000 }); if (await C.isVisible('#shade')) break;
  const b = await C.evaluate(() => JSON.parse(localStorage.getItem('dekal-bot'))); if (!b) { await C.waitForTimeout(200); continue; } const st = replay(2, b.starter, b.seed, b.moves);
  if (k === 5) { await C.reload(); await C.tap('#resume'); continue; }
  if (st.phase === 'f' && st.holes[0] === null) await flip(C, +botMove(st, 0, true).slice(1)); else if (st.player === 0) await take(C, botMove(st, 0, true));
  if (k === 24) await pic(C, 'dekal-ordi');
}
assert.match(await C.textContent('#sheetText'), /Toi : \d+ point/); assert.equal(await C.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
await close(); assert.deepEqual(errors, []); console.log('Dékal OK');
