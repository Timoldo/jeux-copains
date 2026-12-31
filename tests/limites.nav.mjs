// Limites de la base, avec les vraies valeurs : 50 comptes, 30 salons par tranche de dix minutes,
// et dix téléphones qui jouent en même temps à cinq jeux différents.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, close, phone, pair, errors, URL_JEUX as U } from './outils.mjs';
await open();
const DB = `http://127.0.0.1:${process.env.PORT_DB || 9000}`, NS = 'limites', own = { Authorization: 'Bearer owner' }, NOW = { '.sv': 'timestamp' }, INC = { '.sv': { increment: 1 } }, DEC = { '.sv': { increment: -1 } };
assert.equal((await fetch(`${DB}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: own, body: readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8') })).status, 200);
const maj = async o => (await fetch(`${DB}/.json?ns=${NS}`, { method: 'PATCH', body: JSON.stringify(o) })).status, lire = async p => (await fetch(`${DB}/${p}.json?ns=${NS}`, { headers: own })).json(), forcer = (p, v) => fetch(`${DB}/${p}.json?ns=${NS}`, { method: 'PUT', headers: own, body: JSON.stringify(v) });
const oui = async (p, q) => assert.equal(await p, 200, q), non = async (p, q) => assert.equal(await p, 401, q);
const tel = async (n, d) => { const p = await phone(n, d); await p.context().route('**/commun/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `export const DATABASE_URL='${DB}/?ns=${NS}'` })); return p; };

/* ---------- dix joueurs, cinq jeux, en même temps ---------- */
const jeux = ['puissance-4', 'othello', 'bataille', 'mastermind', 'laser'], codes = await Promise.all(jeux.map(async (j, i) => { const P = await Promise.all([tel('A' + i), tel('B' + i)]), code = await pair(...P, j); return { j, P, code }; }));
assert.equal(new Set(codes.map(c => c.code)).size, 5); for (const { j, code } of codes) { const d = await lire('rooms/' + code); assert.equal(d.game || 'bataille', j); assert.deepEqual(d.presence, ['on', 'on'], j); }
{ // un coup joué arrive chez l'autre, et seulement là
  const { P, code } = codes[0], s = (await lire('rooms/' + code)).starter; await P[s].waitForFunction(() => /^À toi/.test(document.getElementById('status').textContent));
  const t = Date.now(); await P[s].locator('#cols button').nth(3).tap(); await P[1 - s].waitForFunction(() => document.querySelectorAll('#discs svg').length >= 1); console.log(`coup reçu en ${Date.now() - t} ms, dix téléphones ouverts`);
  assert.equal((await lire('rooms/' + codes[1].code)).rounds, undefined);
}
assert.equal((await lire('garde')).n, 5, 'cinq créations simultanées, cinq comptées');

/* ---------- 30 salons par tranche ---------- */
const L = 'ABCDEFGHJKMNPQRSTUVWXYZ', code = i => 'ZZZ' + L[Math.floor(i / 20)] + L[i % 20], salon = { createdAt: NOW, starter: 0, players: { 0: { id: 'a', name: 'b' } } }, suite = c => maj({ ['rooms/' + c]: salon, 'garde/n': INC, 'garde/c': c });
await non(maj({ ['rooms/' + code(0)]: salon }), 'sans compter'); await non(maj({ ['rooms/' + code(0)]: salon, 'garde/n': INC, 'garde/c': code(1) }), 'autre code'); await non(maj({ 'garde/n': INC, 'garde/c': code(0) }), 'compter pour rien'); await non(maj({ 'garde/n': INC, 'garde/c': codes[0].code }), 'salon déjà là');
await non(maj({ ['rooms/' + code(0)]: salon, ['rooms/' + code(1)]: salon, 'garde/n': INC, 'garde/c': code(0) }), 'deux d’un coup'); await non(maj({ ['rooms/' + code(0)]: salon, garde: { t: NOW, n: 1, c: code(0) } }), 'tranche rouverte trop tôt'); await non(maj({ garde: null }));
// un texte à la place d'une liste : refusé, sinon il pourrait remplir la base
const gros = o => maj({ ['rooms/' + code(0)]: { ...salon, ...o }, 'garde/n': INC, 'garde/c': code(0) }); for (const o of [{ rounds: 'x' }, { rounds: { 0: 'x' } }, { rounds: { 0: { moves: 'x' } } }, { rounds: { 0: { setup: 'x' } } }, { players: 'x' }, { say: 'x' }, { want: 'x' }, { presence: 'x' }, { magie: 'x' }, { autre: 1 }]) await non(gros(o), JSON.stringify(o));
for (let i = 5; i < 30; i++) await oui(suite(code(i)), 'salon ' + i); await non(suite(code(40)), 'le 31e');
const X = await tel('X', 'iPhone SE'), creer = async () => { await X.goto(U); await X.evaluate(() => localStorage.clear()); await X.goto(U + 'othello/'); await X.tap('#goFriend'); await X.fill('#name', 'Zoé'); await X.tap('#create'); };
await creer(); await X.waitForFunction(() => /dix minutes/.test(document.getElementById('friend').textContent)); // message clair ; les parties en cours continuent
{ const { P, code: c } = codes[0], s = (await lire('rooms/' + c)).starter; await P[1 - s].locator('#cols button').nth(2).tap(); await P[s].waitForFunction(() => document.querySelectorAll('#discs svg').length >= 2); }
await forcer('garde/t', Date.now() - 601000); await creer(); await X.waitForSelector('#lobby:not([hidden])'); assert.equal((await lire('garde')).n, 1, 'nouvelle tranche');

/* ---------- codes courts ---------- */
{ const C = await lire('codes'); assert.equal(Object.keys(C).length, 6); assert.ok(Object.keys(C).every(c => c.length === 1)); assert.equal(new Set(Object.values(C).map(x => x.r)).size, 6);
  const pris = Object.keys(C)[0], [libre, autre] = [...'ABCDEFGHJKMNPQRSTUVWXYZ23456789'].filter(c => !C[c]), neufSalon = (i, c, o = {}) => suiteAvec(i, { ['codes/' + c]: { r: code(i), t: NOW, ...o } }, c), suiteAvec = (i, plus, court) => maj({ ['rooms/' + code(i)]: { ...salon, court }, 'garde/n': INC, 'garde/c': code(i), ...plus });
  await non(neufSalon(60, pris), 'code encore utilisé'); await non(maj({ ['codes/' + libre]: { r: codes[0].code, t: NOW } }), 'sans créer de partie'); await non(neufSalon(60, 'O')); await non(neufSalon(60, 'ABC')); await non(neufSalon(60, libre, { t: 5 })); await non(neufSalon(60, libre, { x: 1 }));
  await non(suiteAvec(60, { ['codes/' + libre]: { r: code(60), t: NOW }, ['codes/' + autre]: { r: code(60), t: NOW } }, libre), 'deux codes pour une partie'); await non(maj({ ['codes/' + pris]: null })); await oui(neufSalon(60, libre));
  await forcer(`codes/${pris}/t`, Date.now() - 1201000); await oui(neufSalon(61, pris), 'libéré après vingt minutes');
  // tout est pris : deux caractères
  const plein = Object.fromEntries([...'ABCDEFGHJKMNPQRSTUVWXYZ23456789'].map(c => [c, { r: 'ZZZZZ', t: Date.now() }])); await forcer('codes', plein); await creer(); await X.waitForSelector('#lobby:not([hidden])'); assert.match(await X.textContent('#roomCode'), /^[A-Z2-9]{2}$/); }

/* ---------- 50 comptes ---------- */
const K = 'a'.repeat(43), neuf = (id, plus = { 'nombre/n': INC, 'nombre/id': id }) => maj({ ['cles/' + id]: K, ['preuves/' + id]: K + '.1', ['comptes/' + id]: { cree: NOW, jeu: 'Zoé', avatar: 'chat-1', prefs: { style: 'seance', son: true, vib: false } }, ...plus });
await non(neuf('zoe', {}), 'sans compter'); await non(neuf('zoe', { 'nombre/n': 0, 'nombre/id': 'zoe' })); await non(neuf('zoe', { 'nombre/n': 1, 'nombre/id': 'max' })); await non(maj({ 'nombre/n': 1, 'nombre/id': 'zoe' }), 'compter pour rien');
for (let i = 1; i <= 50; i++) await oui(neuf('joueur' + i), 'compte ' + i); await non(neuf('joueur51'), 'le 51e'); await non(maj({ nombre: null })); await non(maj({ 'nombre/n': DEC, 'nombre/id': 'joueur1' }), 'décompter sans effacer');
const pref = (v, n) => maj({ 'preuves/joueur1': K + '.p' + n, 'comptes/joueur1/prefs': v }); await oui(pref({ style: 'galerie' }, 1)); let n = 2; for (const v of [{ style: 5 }, { style: '<b>' }, { son: 'oui' }, { autre: true }, 'x']) await non(pref(v, n++), JSON.stringify(v));
const inscrire = async () => { await X.goto(U + 'compte/'); await X.fill('#id', 'nouveau'); await X.fill('#mdp', 'un essai de mdp'); await X.tap('#go'); };
await inscrire(); await X.waitForFunction(() => /50 comptes/.test(document.querySelector('#login .msg').textContent));
await oui(maj({ 'preuves/joueur9': K + '.2', 'cles/joueur9': null, 'comptes/joueur9': null, 'nombre/n': DEC, 'nombre/id': 'joueur9' })); await inscrire(); await X.waitForSelector('#in:not([hidden])'); assert.equal((await lire('nombre')).n, 50); // une place se libère
await close(); assert.deepEqual(errors, []); console.log('Limites OK');
