// Accès tricheur : mot de passe, liste, regarder sans être vu, jouer à la place, annuler, échanger, secrets, message, nom, remise à zéro, suppression.
import assert from 'node:assert/strict';
import { open, close, read, anon, phone, pic, pair, until, errors, URL_JEUX as U } from './outils.mjs';
import { valid as mine } from '../public/laser/regles.js';
await open();
const [A, B, X] = [await phone('A'), await phone('B', 'iPhone SE'), await phone('X', 'iPhone SE')], P = [A, B], code = await pair(A, B, 'puissance-4');
// sans mot de passe : ni liste, ni changement, ni écran d'un autre
assert.equal(await anon('rooms', undefined, 'GET'), 401); assert.equal(await anon('admin/proof', undefined, 'GET'), 401);
assert.equal(await anon(`rooms/${code}/players/0/name`, 'Zut'), 401); assert.equal(await anon(`rooms/${code}/magie`, { n: 1 }), 401); assert.equal(await anon('admin/proof', { k: 'faux', at: { '.sv': 'timestamp' } }), 401);
assert.equal(await anon('', { [`rooms/${code}/starter`]: 1, 'admin/proof': { k: 'faux', at: { '.sv': 'timestamp' } } }, 'PATCH'), 401);
await X.goto(`${U}puissance-4/#triche=${code}.0`); await X.waitForURL(U); await X.goto(U + 'tricheur/'); await X.waitForURL(U);
await X.fill('#code', 'mauvais secret'); await X.tap('#join'); await X.waitForFunction(() => document.getElementById('msg').textContent.includes('une lettre ou un chiffre'));
await X.fill('#code', '  C’est un  ESSAI '); await X.tap('#join'); await X.waitForURL('**/tricheur/');
const look = async (c, name) => { await X.goto(U + 'tricheur/'); await X.locator('article', { hasText: c }).locator('button', { hasText: name }).tap(); await X.waitForSelector('#mask'); await X.waitForSelector('#game:not([hidden])'); };
const act = async t => { await X.tap('#mask'); await X.locator('#cheatBody button', { hasText: t }).first().tap(); };
const fill = async (label, t) => { await X.tap('#mask'); await X.fill(`#cheatBody input[placeholder^="${label}"]`, t); await X.press(`#cheatBody input[placeholder^="${label}"]`, 'Enter'); };
const col = async (p, c) => { const b = await p.locator('#cols').boundingBox(); await p.mouse.click(b.x + (c + .5) * b.width / 7, b.y + b.height / 2); };
const moves = async (r = 0) => Object.values((await read(`rooms/${code}/rounds/${r}/moves`)) || {}), discs = (p, n) => p.waitForFunction(n => document.querySelectorAll('#discs svg:not(#ghost)').length === n, n);
let s = (await read('rooms/' + code)).starter; const turn = p => p.waitForFunction(() => document.getElementById('status').textContent === 'À toi de jouer');
await X.waitForSelector('article >> text=' + code); await pic(X, 'triche-liste');
await turn(P[s]); await col(P[s], 3); await discs(P[1 - s], 1); await turn(P[1 - s]);
// regarder : aucune trace, aucun coup possible
await look(code, ['Alex', 'Sam'][1 - s]); await discs(X, 1); await turn(X); await col(X, 0); await X.waitForSelector('#bubble >> text=regardes'); assert.equal((await moves()).length, 1); assert.deepEqual((await read('rooms/' + code)).presence, ['on', 'on']);
// jouer à sa place
await act('Jouer à sa place'); await col(X, 0); await until(async () => (await moves()).length === 2); for (const p of P) await discs(p, 2);
await act('Annuler'); for (const p of P) await discs(p, 1); await turn(P[1 - s]); await X.tap('#mask'); await pic(X, 'triche-panneau'); await X.tap('[data-do=close]');
// partie finie, puis annulée : elle reprend ; ensuite les camps changent
for (const [i, c] of [0, 3, 0, 3, 0, 3].entries()) { const p = P[(s + 1 + i) % 2]; await turn(p); await col(p, c); await until(async () => (await moves()).length === i + 2); }
for (const p of P) await p.waitForSelector('#shade:not([hidden])');
await act('Annuler'); for (const p of P) { await p.waitForSelector('#shade', { state: 'hidden' }); await discs(p, 6); } await turn(P[s]);
await act('Échanger'); await turn(P[1 - s]); assert.equal((await read('rooms/' + code)).starter, 1 - s); await col(P[1 - s], 3); for (const p of P) await p.waitForSelector('#shade:not([hidden])'); assert.equal(await P[1 - s].textContent('#sheetTitle'), 'Victoire !');
await fill('Message', 'Je vois tout <b>'); for (const p of P) await p.waitForSelector('#bubble >> text=Je vois tout <b>'); await pic(B, 'triche-message');
await fill('Nouveau nom de Alex', 'Canard'); await B.waitForFunction(() => document.getElementById('versus').textContent === 'Contre Canard');
await X.tap('#mask'); await X.click('#cheatBody >> text=Remettre'); await X.click('#cheatBody >> text=Sûr'); for (const p of P) await discs(p, 0); assert.equal((await moves()).length, 0);
await X.tap('#mask'); await X.click('#cheatBody >> text=Supprimer'); await X.click('#cheatBody >> text=Sûr'); for (const p of P) await p.waitForSelector('#home:not([hidden])'); assert.equal(await read('rooms/' + code), null); await X.waitForURL('**/tricheur/');
assert.equal(await X.evaluate(() => localStorage.getItem('puissance-4-room')), null);
// secrets des autres jeux : bateaux, personnage, cristaux
async function other(id, ready, dir, label, ok) {
  const c = await pair(A, B, id); await ready(); await until(async () => { const d = await read(`rooms/${c}/rounds/0/${dir}`); return d?.[0] && d?.[1]; });
  await look(c, 'Sam'); const old = await read(`rooms/${c}/rounds/0/${dir}`); await act(`${label} Alex`); await until(async () => (await read(`rooms/${c}/rounds/0/${dir}/0`)) !== old[0]); const now = await read(`rooms/${c}/rounds/0/${dir}`); assert.equal(now[1], old[1]); assert.ok(ok(now[0]), now[0]);
  await act('Échanger'); await until(async () => (await read(`rooms/${c}/rounds/0/${dir}/0`)) === old[1]); await X.waitForTimeout(400); for (const p of [A, B, X]) assert.ok(await p.isVisible('#game')); await pic(X, 'triche-' + id); for (const p of P) { await p.goto('about:blank'); }
}
await other('bataille', async () => { for (const p of P) await p.tap('#ready'); }, 'fleets', 'Déplacer les bateaux de', v => /^(\d\d[hv]){5}$/.test(v));
await other('qui-est-ce', async () => {}, 'setup', 'Changer le personnage de', v => +v < 24);
await other('laser', async () => { for (const p of P) await p.tap('#right'); }, 'setup', 'Mélanger les cristaux de', mine);
// dessin : l'écran du dessinateur suit son trait ; annuler retire le trait entier partout
await A.goto(U + 'dessin/'); await A.tap('#goFriend'); await A.tap('#create'); await A.waitForSelector('#lobby:not([hidden])'); const dc = await A.getAttribute('#roomCode', 'data-code');
await B.goto(U + 'dessin/#' + dc); await B.tap('#join'); await A.waitForSelector('#launch:enabled'); await A.tap('#launch'); for (const p of P) await p.waitForSelector('#game:not([hidden])');
s = (await read('rooms/' + dc)).starter; await P[s].locator('#cover .btn').first().tap(); await P[s].waitForSelector('#tools:not([hidden])');
await look(dc, ['Alex', 'Sam'][s]);
const paper = await P[s].locator('#paper').boundingBox(), ink = p => p.evaluate(() => document.getElementById('paper').getContext('2d').getImageData(0, 0, 1024, 1024).data.some(Boolean)); await P[s].mouse.move(paper.x + 40, paper.y + 40); await P[s].mouse.down(); for (let i = 0; i < 90; i++) await P[s].mouse.move(paper.x + 40 + i * 2, paper.y + 40 + 30 * (i % 2)); await P[s].mouse.up();
for (const p of [...P, X]) await until(() => ink(p)); await X.waitForTimeout(700); await act('Annuler'); for (const p of [...P, X]) await until(async () => !await ink(p));
await X.goto(U + 'tricheur/'); await X.tap('#out'); await X.waitForURL(U); assert.equal(await X.evaluate(() => localStorage.getItem('triche')), null);
// le panneau a servi : la preuve enregistrée ne doit aider aucun inconnu, qui écrit directement dans la base
{ const T = { '.sv': 'timestamp' }, c = await pair(A, B, 'othello'), avant = JSON.stringify((await read('rooms/' + c)).players);
  await X.goto(U + 'tricheur/'); await X.evaluate(async c => { const n = await import('../commun/net.js'); await n.cheat("c'est un essai", c, { say: null }); }, c);
  for (const proof of [{ 'admin/proof/at': T }, { 'admin/proof/x': 1 }, { 'admin/proof': null }, { 'admin/proof': 'faux.2' }, { 'admin/proof': { k: 'faux', at: T } }, { 'admin/proof': '.1' }, {}]) assert.equal(await anon('', { [`rooms/${c}/players/0/name`]: 'Zut', ...proof }, 'PATCH'), 401, JSON.stringify(proof));
  assert.equal(await anon('admin/proof', null), 401); const juste = { [`rooms/${c}/starter`]: 1, 'admin/proof': "c'est un essai.unique" }; assert.equal(await anon('', juste, 'PATCH'), 200); assert.equal(await anon('', juste, 'PATCH'), 401, 'preuve rejouée'); assert.equal(JSON.stringify((await read('rooms/' + c)).players), avant); }
await close(); assert.deepEqual(errors, []); console.log('Tricheur OK');
