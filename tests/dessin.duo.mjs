// Dessine et devine : quatre téléphones, salon d'attente, dessin en direct, réponses simultanées, coupure, départ, revanche.
import assert from 'node:assert/strict';
import { replay, choices } from '../public/dessin/regles.js';
import { open, close, read, phone, pic, until, errors, URL_JEUX } from './outils.mjs';
await open();
const P = [await phone('A', 'iPhone SE'), await phone('B', 'Pixel 7'), await phone('C'), await phone('D', 'iPhone SE')], [A, B, C, D] = P, U = URL_JEUX + 'dessin/';
await A.goto(U); await pic(A, 'dessin-accueil'); await A.tap('#goFriend'); await A.fill('#name', 'Alex'); await A.tap('#create'); await A.waitForSelector('#lobby:not([hidden])');
const code = await A.getAttribute('#roomCode', 'data-code'); assert.ok(await A.isDisabled('#launch'));
for (const [p, n] of [[B, 'Sam'], [C, 'Maximilien-Le']]) { await p.goto(U + '#' + code); await p.fill('#name', n); await p.tap('#join'); await p.waitForSelector('#lobby:not([hidden])'); }
await A.waitForFunction(() => document.getElementById('launch').textContent === 'Commencer à 3'); assert.ok(await B.isHidden('#launch')); await pic(A, 'dessin-salon');
await A.tap('#launch'); const G = [A, B, C]; for (const p of G) await p.waitForSelector('#game:not([hidden])');
await D.goto(U + '#' + code); await D.fill('#name', 'Tard'); await D.tap('#join'); await D.waitForFunction(() => document.getElementById('friendMsg').textContent.includes('déjà commencé'));

const state = async (r = 0) => { const d = await read('rooms/' + code); return replay(3, (d.starter + r) % 3, `${code}-${r}`, Object.values(d.rounds?.[r]?.moves || {})); };
const pixels = p => p.evaluate(() => { const c = document.getElementById('paper'), d = c.getContext('2d').getImageData(0, 0, 1024, 1024).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
async function stroke(p, f, steps = 25) { const b = await p.locator('#paper').boundingBox(); for (let i = 0; i <= steps; i++) { const [x, y] = f(i / steps); await p.mouse.move(b.x + x * b.width, b.y + y * b.height); if (!i) await p.mouse.down(); } await p.mouse.up(); }
const circle = (cx, cy, r) => k => [cx + r * Math.cos(k * 6.3), cy + r * Math.sin(k * 6.3)];
let st = await state(); let d = G[st.drawer]; const [g1, g2] = G.filter(p => p !== d);
await d.waitForSelector('#cover .btn'); await pic(d, 'dessin-choix'); await pic(g1, 'dessin-attente');
await d.locator('#cover .btn').nth(1).tap(); await d.waitForSelector('#tools:not([hidden])'); for (const p of [g1, g2]) await p.waitForSelector('#guess:not([hidden])');
const word = choices(code + '-0', 0)[1];
await d.tap('#tools [data-c="2"]'); await d.tap('#tools [data-s="2"]'); await stroke(d, circle(.5, .5, .3));
await d.tap('#tools [data-c="0"]'); await d.tap('#tools [data-s="0"]'); await stroke(d, circle(.4, .42, .04)); await stroke(d, circle(.6, .42, .04)); await stroke(d, k => [.38 + k * .24, .6 + .07 * Math.sin(k * 3.14)]); await stroke(d, k => [.1 + k * .8, .9]);
await d.tap('[data-a="u"]');
// l'autre joueur voit le même dessin, et le retrouve après un rechargement
const same = async p => until(async () => Math.abs(await pixels(p) - await pixels(d)) < 200); await same(g1); assert.ok(await pixels(g1) > 20000);
await g1.reload(); await g1.waitForSelector('#guess:not([hidden])'); await same(g1);
await d.reload(); await d.waitForSelector('#tools:not([hidden])'); await same(d);
// tout le monde écrit en même temps : rien ne se perd
const say = async (p, t) => { await p.fill('#text', t); await p.press('#text', 'Enter'); };
const busy = stroke(d, circle(.5, .5, .42), 160);
for (let i = 0; i < 4; i++) await Promise.all([say(g1, 'essai a' + i), say(g2, 'essai b' + i)]);
await busy; await until(async () => { const s = await state(); return s.feed.length === 8 && s.strokes.length === 5; });
await same(g1); await pic(d, 'dessin-dessine'); await pic(g1, 'dessin-devine');
await say(g1, word.toUpperCase()); await g1.waitForFunction(() => document.getElementById('status').textContent.startsWith('Bravo')); await pic(g1, 'dessin-trouve');
await say(g2, 'le ' + word); await until(async () => (await state()).turn === 1);
await g1.waitForSelector('#cover:not([hidden]) h2'); await pic(g1, 'dessin-reponse'); assert.equal(await g1.textContent('#cover h2'), word);
// le dessinateur suivant part : les autres continuent sans lui
st = await state(); const gone = st.drawer; await G[gone].tap('#quit'); await G[gone].click('#sheetBtns >> text=Quitter');
await until2(async () => (await state()).turn >= 2, 25);
// on accélère la fin (fins de tour écrites par un joueur), puis classement et revanche
const { put } = await import('./outils.mjs');
for (;;) { st = await state(); if (st.over) break; const n = Object.keys(await read(`rooms/${code}/rounds/0/moves`)).length; await put(`rooms/${code}/rounds/0/moves/${n}`, { p: 0, v: 'f' + st.turn }); }
const stay = G.filter((_, i) => i !== gone); for (const p of stay) await p.waitForSelector('#shade:not([hidden])'); await pic(stay[0], 'dessin-fin');
await stay[0].click('#sheetBtns >> text=Revanche'); await stay[0].waitForSelector('#cover >> text=On attend'); await stay[1].click('#sheetBtns >> text=Revanche');
await stay[0].waitForFunction(() => !document.getElementById('cover').textContent.includes('On attend')); assert.equal((await state(1)).turn, 0);
async function until2(f, s) { for (const end = Date.now() + s * 1000; Date.now() < end;) { if (await f()) return; await new Promise(r => setTimeout(r, 200)); } throw new Error('délai dépassé'); }
await close(); assert.deepEqual(errors, []); console.log('Dessine et devine OK');
