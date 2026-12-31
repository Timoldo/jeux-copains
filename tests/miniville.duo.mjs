// Miniville : trois téléphones, coups touchés à l'écran, télé et échange, absent, tricheur, fin, revanche, puis contre les ordis.
import assert from 'node:assert/strict';
import { replay, botMove, canBuy } from '../public/miniville/regles.js';
import { open, close, read, put, phone, pic, until, errors, URL_JEUX } from './outils.mjs';
await open();
const P = [await phone('A', 'iPhone SE'), await phone('B', 'Pixel 7'), await phone('C', 'iPhone SE')], [A, B, C] = P, X = await phone('X'), U = URL_JEUX + 'miniville/';
await A.goto(U); await pic(A, 'miniville-accueil'); await A.tap('#goFriend'); await A.fill('#name', 'Alex'); await A.tap('#create'); await A.waitForSelector('#lobby:not([hidden])'); const code = await A.getAttribute('#roomCode', 'data-code');
for (const [p, n] of [[B, 'Sam'], [C, 'Maximilien-Le']]) { await p.goto(U + '#' + code); await p.fill('#name', n); await p.tap('#join'); await p.waitForSelector('#lobby:not([hidden])'); }
await A.waitForFunction(() => document.getElementById('launch').textContent === 'Commencer à 3'); await A.tap('#launch'); for (const p of P) await p.waitForSelector('#game:not([hidden])');
const s0 = (await read('rooms/' + code)).starter, path = `rooms/${code}/rounds/0/moves`, list = async () => Object.values((await read(path)) || {}), state = async () => replay(3, s0, await list());
const button = (p, t) => p.locator('#act .btn', { hasText: t }).first(), says = (p, t) => p.waitForFunction(t => document.getElementById('status').textContent.includes(t), t);
const coins = async (p, st) => p.waitForFunction(l => [0, 1, 2].every(i => document.querySelector(`#people [data-p="${i}"] span`).textContent === l[i]), st.coins.map(String));
// deux tours complets au doigt
for (let t = 0; t < 6; t++) {
  let st = await state(); const p = P[st.player]; await button(p, 'Lancer').tap(); await until(async () => (await state()).count > st.count); st = await state(); assert.equal(st.phase, 'b');
  for (const q of P) await coins(q, st); await button(p, 'construi').or(button(p, 'Finir')).first().waitFor(); if (t === 1) { await p.reload(); await p.waitForSelector('#act .btn'); }
  if (t === 2) await pic(P[(st.player + 1) % 3], 'miniville-attente');
  if (canBuy(st, st.player, 'b1')) { await p.tap('[data-v=b1]'); await button(p, 'Construire').tap(); } else await button(p, /construire|Finir/).tap();
  await until(async () => (await state()).count > st.count);
}
// voir la ville d'un autre, lire une carte hors de son tour ; rien ne part
{ const st = await state(), q = P[(st.player + 1) % 3]; await q.locator('#people button').nth(st.player).tap(); await q.tap('[data-v=b9]'); await q.waitForSelector('#act >> text=par ferme'); await q.tap('[data-v=m3]'); assert.ok(await button(q, 'Il te manque').isDisabled()); await button(q, 'Fermer').tap(); assert.equal((await state()).count, st.count); }
// saut dans la partie : Alex a la télé et le centre d'affaires, et fait 6
async function add(v) { const l = await list(), st = replay(3, s0, l); await put(`${path}/${l.length}`, { p: st.player, v }); }
let l = await list(), st; const from = l.length;
for (;;) { st = replay(3, s0, l); if (st.phase === 'r' && st.player === 0 && st.cards[0][7] && st.cards[0][8] && st.coins[1] && st.coins[2]) break; const save = st.phase === 'b' && st.player === 0; l.push({ p: st.player, v: save ? ['b7', 'b8'].find(v => canBuy(st, 0, v)) || (st.cards[0][1] < 3 && canBuy(st, 0, 'b1') ? 'b1' : 'p') : st.phase === 'b' ? 'p' : botMove(st, true) }); assert.ok(l.length < 900); }
for (let i = from; i < l.length; i++) await put(`${path}/${i}`, l[i]); await add('r6'); if ((await state()).phase === 'k') await add('k');
await says(A, 'Ta télé'); assert.equal(await A.getAttribute('#dice', 'aria-label'), 'Dés : 6'); await pic(A, 'miniville-tele'); st = await state(); await button(A, 'Sam').tap(); await until(async () => (await state()).phase === 'x'); assert.equal((await state()).coins[1], Math.max(0, st.coins[1] - 5));
await button(A, 'Maximilien').tap(); st = await state(); await A.waitForSelector('#act >> text=Quel bâtiment donnes-tu'); await A.tap('[data-v=b8]'); await A.tap('[data-v=b1]'); await A.waitForSelector('#act >> text=Lequel prends-tu'); await pic(A, 'miniville-echange'); await A.tap('[data-v=b2]'); await until(async () => (await state()).phase === 'b');
{ const now = await state(); assert.equal(now.cards[0][1], st.cards[0][1] - 1); assert.equal(now.cards[2][1], st.cards[2][1] + 1); assert.equal(now.cards[0][2], st.cards[0][2] + 1); await button(A, /construire|Finir/).tap(); await until(async () => (await state()).player === 1); }
// tricheur : regarde Sam, annule le dernier coup, joue à sa place
await X.goto(URL_JEUX); await X.fill('#code', "c'est un essai"); await X.tap('#join'); await X.waitForURL('**/tricheur/'); await X.locator('article', { hasText: code }).locator('button', { hasText: 'Alex' }).tap(); await X.waitForSelector('#mask'); await X.waitForSelector('#game:not([hidden])');
const cheat = async t => { await X.tap('#mask'); await X.locator('#cheatBody button', { hasText: t }).first().tap(); }; let n = (await state()).count;
await X.tap('#mask'); assert.equal(await X.locator('#cheatBody >> text=Échanger les deux').count(), 0); await pic(X, 'miniville-triche'); await X.tap('[data-do=close]');
await cheat('Annuler'); await until(async () => (await state()).count === n - 1); await says(A, 'construire'); await says(B, 'Au tour d’Alex'); await button(X, /construire|Finir/).tap(); await X.waitForTimeout(500); assert.equal((await state()).count, n - 1);
await cheat('Jouer à sa place'); await button(X, /construire|Finir/).tap(); await until(async () => (await state()).player === 1); await says(B, 'À toi de lancer'); await X.goto('about:blank');
// Maximilien s'en va : son tour se joue tout seul
await C.tap('#quit'); await C.click('#sheetBtns >> text=Quitter'); await button(B, 'Lancer').tap(); for (let k = 0; k < 4 && (await state()).player === 1; k++) { const s = await state(); if (s.phase === 'b') await button(B, /construire|Finir/).tap(); else if (s.phase === 'k') await button(B, 'Garder').tap(); await until(async () => (await state()).count > s.count || (await state()).player !== 1).catch(() => {}); }
await until(async () => { const s = await state(); return s.player !== 2 && s.player !== 1; }); await says(A, 'À toi de lancer');
// fin de partie jouée d'un coup, puis revanche
l = await list(); const at = l.length; while (!(st = replay(3, s0, l)).over) l.push({ p: st.player, v: botMove(st, true) }); for (let i = at; i < l.length; i++) await anonPut(i, l[i]);
async function anonPut(i, v) { for (let k = 0; ; k++) try { return await put(`${path}/${i}`, v); } catch (e) { const now = (await list())[i]; if (now || k > 3) return; } }
for (let s; !(s = await state()).over;) { const l = await list(); await put(`${path}/${l.length}`, { p: s.player, v: botMove(s, true) }).catch(() => {}); }
st = await state(); for (const p of [A, B]) await p.waitForSelector('#shade:not([hidden])'); await pic(A, 'miniville-fin'); assert.equal(await A.textContent('#sheetTitle'), st.winner === 0 ? 'Victoire !' : ['', 'Sam', 'Maximilien-Le'][st.winner] + ' gagne');
for (const p of [A, B]) await p.click('#sheetBtns >> text=Revanche'); await until(async () => (await read(`rooms/${code}/want`))?.[1] === 1); for (const p of [A, B]) await p.waitForFunction(() => document.querySelector('#people span').textContent === '3' || document.querySelector('#people em'));
// contre les ordis : début, rechargement, puis reprise d'une partie presque finie
await C.goto(U); await C.tap('#botHard'); for (let t = 0; t < 2; t++) { await button(C, 'Lancer').tap({ timeout: 30000 }); await button(C, /construire|Finir/).tap(); }
await C.reload(); await C.tap('#resume'); await button(C, 'Lancer').waitFor({ timeout: 30000 });
l = []; for (;;) { st = replay(3, 0, l); if (st.over) break; l.push({ p: st.player, v: botMove(st, st.player === 0) }); if (l.length > 60 && st.player === 0 && st.phase === 'b' && canBuy(st, 0, l.at(-1).v) && replay(3, 0, l).over) { l.pop(); break; } if (replay(3, 0, l).over) l = []; }
await C.evaluate(b => localStorage.setItem('miniville-bot', JSON.stringify(b)), { starter: 0, moves: l, hard: true }); await C.reload(); await C.tap('#resume'); await C.waitForSelector('.tile.mark.can'); await pic(C, 'miniville-dernier'); await C.tap('.tile.mark.can'); await button(C, 'Construire').tap(); await C.waitForSelector('#shade:not([hidden])'); assert.equal(await C.textContent('#sheetTitle'), 'Victoire !');
for (const p of [A, C]) assert.ok(await p.evaluate(() => document.getElementById('act').getBoundingClientRect().bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth));
await close(); assert.deepEqual(errors, []); console.log('Miniville OK');
