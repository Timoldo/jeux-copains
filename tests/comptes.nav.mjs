// Comptes : règles de sécurité, création, deux téléphones, avatar, jeux préférés, victoires comptées une fois,
// mot de passe changé, suppression, et site intact tant que les règles ne sont pas publiées.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { open, close, read, anon, phone, pic, pair, until, errors, URL_JEUX as U } from './outils.mjs';
import { JEUX } from '../public/jeux.js';
import { AVATARS, avatar } from '../public/commun/avatars.js';
await open();
const DB = `http://127.0.0.1:${process.env.PORT_DB || 9000}`, NOW = { '.sv': 'timestamp' }, INC = { '.sv': { increment: 1 } }, K = 'a'.repeat(43), K2 = 'b'.repeat(43);
const maj = (o, ns) => ns ? fetch(`${DB}/.json?ns=${ns}`, { method: 'PATCH', body: JSON.stringify(o) }).then(r => r.status) : anon('', o, 'PATCH');
const voir = async (id, k, p = '') => { const r = await fetch(`${DB}/comptes/${id}${p}.json?ns=demo&orderBy="$key"${k === undefined ? '' : `&startAt=${encodeURIComponent(JSON.stringify(k))}`}`), t = await r.text(); return r.status === 400 && /error/.test(t) ? 401 : r.status; }; // 400 : demande mal formée, refusée aussi
const OK = 200, NON = 401, non = async (p, quoi) => assert.equal(await p, NON, quoi), oui = async (p, quoi) => assert.equal(await p, OK, quoi);

/* ---------- les règles, sans passer par le site ---------- */
{
  const profil = { cree: NOW, jeu: 'Zoé', avatar: 'chat-1' }, neuf = (id, k = K, p = profil, proof = `${k}.1`) => maj({ [`cles/${id}`]: k, [`preuves/${id}`]: proof, [`comptes/${id}`]: p, 'nombre/n': INC, 'nombre/id': id }), MOINS = { 'nombre/n': { '.sv': { increment: -1 } }, 'nombre/id': 'zoe' };
  await oui(anon('version', undefined, 'GET'));
  // création refusée si elle est incomplète ou mal formée
  await non(neuf('ab'), 'id court'); await non(neuf('Zoé'), 'id avec accent'); await non(neuf('zoe', ''), 'clé vide'); await non(neuf('zoe', 'court'), 'clé courte'); await non(neuf('zoe', K, profil, `${K2}.1`), 'preuve fausse');
  for (const p of [null, { ...profil, cree: 5 }, { ...profil, jeu: '' }, { ...profil, jeu: 'x'.repeat(15) }, { ...profil, jeu: 3 }, { ...profil, avatar: '<svg>' }, { ...profil, nom: 'x'.repeat(41) }, { ...profil, prenom: true }, { ...profil, photo: 'x' }, { jeu: 'Zoé', avatar: 'chat-1' }, { ...profil, favoris: { 'a b': true } }, { ...profil, favoris: { dekal: 'x' } }, { ...profil, stats: { dekal: { v: -1 } } }, { ...profil, stats: { dekal: { v: 'x' } } }, { ...profil, stats: { dekal: { z: 1 } } }, { ...profil, stats: 'x' }, { ...profil, stats: { dekal: 'x' } }, { ...profil, favoris: 'x' }, { ...profil, faits: 5 }, { ...profil, faits: { 'ABCDE-0': 5 } }]) await non(neuf('zoe', K, p), JSON.stringify(p));
  await non(anon('cles/zoe', K)); await non(anon('comptes/zoe', profil)); await non(anon('preuves/zoe', `${K}.1`)); await non(maj({ 'cles/zoe': K, 'preuves/zoe': `${K}.1` }));
  await oui(neuf('zoe')); await oui(neuf('max', K2));
  // pseudo déjà pris, même avec sa propre clé
  await non(neuf('zoe', K2)); await non(neuf('zoe', K, profil, `${K2}.2`)); await non(maj({ 'cles/zoe': K2, 'preuves/zoe': `${K2}.2` }));
  // lire : seulement avec la bonne clé
  await oui(voir('zoe', '!' + K)); await oui(voir('zoe', '!' + K, '/stats'));
  for (const k of [undefined, '', '!', '!null', '!undefined', K, '!' + K2, `!${K}x`, `!${K.slice(1)}`, null, true]) await non(voir('zoe', k), 'lecture ' + k);
  for (const k of [undefined, '', '!', '!null', '!' + K, null]) await non(voir('personne', k), 'compte absent ' + k);
  for (const p of ['comptes', 'cles', 'preuves', 'cles/zoe', 'preuves/zoe', 'comptes/zoe', 'comptes/zoe/jeu', 'comptes/zoe/nom', 'comptes/personne', 'cles/personne', 'preuves/personne', '']) await non(anon(p, undefined, 'GET'), 'GET ' + p);
  for (const p of ['comptes', 'cles', 'preuves']) for (const k of ['!', '!' + K, '!null']) assert.equal((await fetch(`${DB}/${p}.json?ns=demo&orderBy="$key"&startAt=${encodeURIComponent(JSON.stringify(k))}`)).status, NON, 'liste ' + p);
  // écrire : une preuve neuve dans le même envoi, sinon rien
  let n = 1; const preuve = (k = K) => ({ 'preuves/zoe': `${k}.${++n}` });
  await oui(maj({ ...preuve(), 'comptes/zoe/nom': 'Martin' })); const jouee = `${K}.${n}`;
  await non(anon('comptes/zoe/nom', 'Pirate')); await non(anon('comptes/zoe', { ...profil })); await non(anon('comptes/zoe', undefined, 'DELETE')); await non(anon('cles/zoe', undefined, 'DELETE')); await non(anon('cles/zoe', K2)); await non(anon('cles/zoe', ''));
  await non(maj({ 'preuves/zoe': jouee, 'comptes/zoe/nom': 'Pirate' }), 'vieille preuve'); await non(maj({ 'preuves/zoe': null, 'comptes/zoe/nom': 'Pirate' }), 'preuve effacée');
  for (const v of ['', '.', 'null.1', '.1', K, `${K2}.9`, `x${K}.9`, 1, true, NOW, { k: K, at: NOW }, { a: `${K}.9` }]) await non(maj({ 'preuves/zoe': v, 'comptes/zoe/nom': 'Pirate' }), 'preuve ' + JSON.stringify(v));
  await non(maj({ 'preuves/zoe/x': NOW, 'comptes/zoe/nom': 'Pirate' }), 'sous la preuve'); await non(maj({ 'preuves/zoe/x': NOW }));
  await non(maj({ 'preuves/max': `${K2}.5`, 'comptes/zoe/nom': 'Pirate' }), 'preuve d’un autre compte'); await non(maj({ 'preuves/max': `${K2}.5`, 'comptes/zoe': null, 'cles/zoe': null }));
  await non(maj({ 'preuves/fantome': 'null.1', 'comptes/fantome': profil }), 'compte inexistant'); await non(maj({ 'preuves/fantome': `${K}.1`, 'comptes/fantome': profil })); await non(maj({ 'preuves/fantome': 'null.1', 'comptes/fantome/nom': 'x' }));
  await non(maj({ ...preuve(), 'cles/zoe': null }), 'clé seule effacée'); await non(maj({ ...preuve(), 'comptes/zoe': null }), 'profil seul effacé'); await non(maj({ ...preuve(), 'cles/zoe': '' })); await non(maj({ ...preuve(), 'comptes/zoe/cree': 5 })); await non(maj({ ...preuve(), 'comptes/zoe/truc': 5 })); await non(maj({ ...preuve(), 'comptes/zoe/stats/dekal/v': .5 }));
  // effacer la preuve ne donne aucun droit et ne dit pas si un compte existe
  await oui(anon('preuves/zoe', undefined, 'DELETE')); await oui(anon('preuves/personne', undefined, 'DELETE')); await non(anon('comptes/zoe/nom', 'Pirate')); await non(maj({ 'preuves/zoe': `${K2}.1`, 'comptes/zoe/nom': 'Pirate' }));
  // une même partie ne compte qu'une fois
  const gagne = p => maj({ ...preuve(), [`comptes/zoe/faits/${p}`]: NOW, 'comptes/zoe/stats/dekal/v': INC });
  await oui(gagne('ABCDE-0')); await non(gagne('ABCDE-0'), 'recomptée'); await oui(gagne('ABCDE-1')); assert.equal(await read('comptes/zoe/stats/dekal/v'), 2);
  // changer la clé : l'ancienne ne vaut plus rien ; puis tout effacer
  await oui(maj({ ...preuve(), 'cles/zoe': K2 })); await non(maj({ ...preuve(), 'comptes/zoe/nom': 'x' })); await non(voir('zoe', '!' + K)); await oui(voir('zoe', '!' + K2)); await oui(maj({ ...preuve(K2), 'comptes/zoe/nom': 'Bis' }));
  assert.equal(await read('comptes/zoe/nom'), 'Bis');
  await non(maj({ ...preuve(K2), 'cles/zoe': null, 'comptes/zoe': null }), 'effacé sans décompter'); await oui(maj({ ...preuve(K2), ...MOINS, 'cles/zoe': null, 'comptes/zoe': null })); await non(voir('zoe', '!' + K2)); await non(maj({ ...preuve(K2), 'comptes/zoe/nom': 'x' })); await oui(neuf('zoe')); // libre à nouveau
  assert.equal(readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8').split('MOT_DE_PASSE').length, 3);
}
assert.equal(AVATARS.length, 24); for (const c of ['', null, 'chat', 'chat-9', 'zorro-1', 'constructor-1', '<b>-1']) assert.equal(avatar(c), '');

/* ---------- le site ---------- */
const A = await phone('A', 'iPhone SE'), B = await phone('B'), A2 = await phone('A2'), MDP = 'vélo rouge 7';
const msg = (p, f, t) => p.waitForFunction(([f, t]) => document.querySelector(f + ' .msg').textContent.includes(t), [f, t]), dedans = p => p.waitForSelector('#in:not([hidden])'), large = async p => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
const plein = async (p, n) => { await large(p); if (process.env.SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: `${process.env.SHOTS}/${n}.png`, fullPage: true }); } };
const taille = async (p, sel) => { for (const e of await p.locator(sel).all()) if (await e.isVisible()) { const b = await e.boundingBox(); assert.ok(b.height >= 43.5 && b.width >= 38, `${sel} ${b.width}×${b.height}`); } };
// sans compte : le menu ne charge ni Firebase ni les avatars
const charges = []; A.on('request', r => charges.push(r.url())); await A.goto(U); await A.waitForSelector('#games a'); await A.waitForTimeout(900);
assert.deepEqual(charges.filter(u => /vendor|avatars|9\d\d\d\/\./.test(u)), []); assert.equal(await A.locator('.star').count(), 0);
assert.ok(await A.evaluate(() => { const t = [...document.querySelector('main').children].filter(e => !e.hidden); return t[0].id === 'top' && t[1].id === 'joinForm'; })); await large(A); await pic(A, 'compte-menu-sans');
await A.tap('#me'); await A.waitForURL('**/compte/'); await plein(A, 'compte-creer');
await A.fill('#id', 'Zo'); await A.fill('#mdp', MDP); await A.tap('#go'); await msg(A, '#login', '3 à 20');
await A.fill('#id', 'Léo_7'); await A.fill('#mdp', 'court'); await A.tap('#go'); await msg(A, '#login', '8 caractères'); assert.equal(await A.inputValue('#id'), 'leo_7');
await A.fill('#mdp', MDP); await A.fill('#pseudo', 'Léo <b>'); await A.tap('#go'); await dedans(A); await A.waitForSelector('#picker:not([hidden])'); await plein(A, 'compte-avatar'); await taille(A, 'main button');
await A.tap('#colors [data-a=f4]'); await A.tap('#faces [data-a=renard]'); await A.tap('#keep'); await A.waitForSelector('#picker', { state: 'hidden' });
await A.fill('#prenom', 'Léo'); await A.fill('#nom', 'Martin'); await A.tap('#infos button'); await msg(A, '#infos', 'enregistré');
const p1 = await read('comptes/leo_7'); assert.equal(p1.avatar, 'renard-4'); assert.equal(p1.prenom, 'Léo'); assert.equal(p1.nom, 'Martin'); assert.equal(await A.textContent('#who'), 'Léo <b>');
const cle = await read('cles/leo_7'); assert.match(cle, /^[\w-]{43}$/); assert.ok(!JSON.stringify([await read('comptes'), await read('cles'), await read('preuves'), await A.evaluate(() => ({ ...localStorage }))]).includes(MDP), 'mot de passe jamais écrit');
// second téléphone : déjà pris, mauvais mot de passe, puis le profil
await A2.goto(U + 'compte/'); await A2.fill('#id', 'LEO_7'); await A2.fill('#mdp', 'autre mot de passe'); await A2.tap('#go'); await msg(A2, '#login', 'déjà pris');
await A2.tap('[data-tab=old]'); await plein(A2, 'compte-entrer'); await A2.tap('#go'); await msg(A2, '#login', 'incorrect'); await A2.fill('#id', 'inconnu'); await A2.tap('#go'); await msg(A2, '#login', 'incorrect');
await A2.fill('#id', 'léo_7'); await A2.fill('#mdp', MDP); await A2.tap('#go'); await dedans(A2); assert.equal(await A2.inputValue('#nom'), 'Martin');
// jeux préférés, dans le menu : l'étoile n'ouvre pas le jeu
await A.goto(U); await A.waitForSelector('#me svg path[fill="#c9b0f5"]'); await taille(A, '.star'); await A.tap('.card[data-id=laser] .star'); await A.tap('.card[data-id=spider] .star'); await until(async () => (await read('comptes/leo_7/favoris'))?.spider);
assert.equal(A.url(), U); assert.equal(await A.locator('#games a').first().getAttribute('href'), 'laser/'); assert.equal(await A.locator('#solo a').first().getAttribute('href'), 'spider/'); assert.equal(await A.locator('#games a, #solo a').count(), JEUX.length);
await A.evaluate(() => scrollTo(0, 0)); await pic(A, 'compte-menu'); await A.evaluate(() => document.getElementById('solo').scrollIntoView()); await pic(A, 'compte-menu-solo'); await large(A);
await A.tap('.card[data-id=spider] .star'); await until(async () => !(await read('comptes/leo_7/favoris')).spider);
// partie : pseudo prérempli, avatar chez l'autre seulement s'il a un compte
await A.goto(U + 'puissance-4/'); await A.tap('#goFriend'); assert.equal(await A.inputValue('#name'), 'Léo <b>'); const code = await pair(A, B, 'puissance-4');
assert.equal((await read('rooms/' + code)).players[0].a, 'renard-4'); assert.equal((await read('rooms/' + code)).players[1].a, undefined);
await B.waitForSelector('#face svg'); assert.ok(await A.isHidden('#face')); await large(B); await pic(B, 'compte-partie');
// Léo gagne ; la partie rechargée n'est pas recomptée
const jouer = async (r, gagnant) => { const d = await read('rooms/' + code), s = (d.starter + r) % 2; for (let i = 0; i < 8; i++) { const p = (s + i) % 2; await anon(`rooms/${code}/rounds/${r}/moves/${i}`, { p, v: p === gagnant ? '0' : String(3 + (i & 2)) }); if (p === gagnant && i >= 6) break; } };
const stats = () => read('comptes/leo_7/stats/puissance-4');
await jouer(0, 0); await A.waitForSelector('#shade:not([hidden])'); assert.equal(await A.textContent('#sheetTitle'), 'Victoire !'); await until(async () => (await stats())?.v === 1);
for (let i = 0; i < 2; i++) { await A.reload(); await A.waitForSelector('#shade:not([hidden])'); } await A.waitForTimeout(600); assert.deepEqual(await stats(), { p: 1, v: 1 });
// même si ce téléphone a oublié qu'elle était comptée, Firebase refuse
await A.evaluate(() => { const s = JSON.parse(localStorage.getItem('compte')); delete s.profil.faits; localStorage.setItem('compte', JSON.stringify(s)); }); await A.reload(); await A.waitForSelector('#shade:not([hidden])'); await until(() => A.evaluate(() => localStorage.getItem('compte-file') === '[]')); assert.deepEqual(await stats(), { p: 1, v: 1 });
// revanche perdue : une partie de plus, pas de victoire
for (const p of [A, B]) await p.click('#sheetBtns >> text=Revanche'); await until(async () => (await read(`rooms/${code}/want`))?.every(w => w === 1)); await jouer(1, 1); await A.waitForSelector('#shade:not([hidden])'); await until(async () => (await stats()).p === 2); assert.equal((await stats()).v, 1);
assert.equal(await read('comptes/leo_7/stats/puissance-4/s'), null); assert.equal(await B.evaluate(() => localStorage.getItem('compte-file')), null);
// un tricheur qui regarde ne compte rien
await A2.evaluate(() => localStorage.setItem('triche', "c'est un essai")); await A2.goto(`${U}puissance-4/#triche=${code}.0`); await A2.waitForSelector('#shade:not([hidden])'); await A2.waitForTimeout(500); assert.equal((await stats()).p, 2); assert.ok(!await A2.evaluate(() => JSON.parse(localStorage.getItem('compte-file') || '[]').length)); await A2.goto('about:blank');
// salle d'attente à plusieurs
await A.goto(U + 'dessin/'); await A.tap('#goFriend'); await A.tap('#create'); await A.waitForSelector('#lobbyList svg'); await pic(A, 'compte-salon'); assert.match(await A.textContent('#lobbyList'), /Léo <b> \(toi\)/);
// solo, hors connexion : la victoire attend, puis part ; annuler et regagner ne compte qu'une fois
await A.goto(U + 'billes/'); const croix = ['bot', { mode: 0, moves: [], time: 1 }]; const { solve, start } = await import('../public/billes/regles.js'), path = solve(start(0)).path;
await A.evaluate(([k, v]) => localStorage.setItem('billes-' + k, JSON.stringify(v)), [croix[0], { ...croix[1], moves: path.slice(0, -1) }]); await A.reload(); await A.waitForSelector('#resume:not([hidden])'); await A.route('**/vendor/firebase.js', r => r.abort()); await A.context().setOffline(true); await A.tap('#resume');
const at = async h => { const b = await A.locator('#board').boundingBox(); return [b.x + b.width * (.5 + (h % 7 - 3) * .104), b.y + b.height * (.5 + (Math.floor(h / 7) - 3) * .104)]; }, dernier = async () => { for (const h of path.at(-1).split('.')) await A.mouse.click(...await at(+h)); };
await A.waitForTimeout(400); await dernier(); await A.waitForFunction(() => /Gagné|Parfait/.test(document.getElementById('status').textContent)); await A.tap('#undo'); await dernier(); await A.waitForSelector('#shade:not([hidden])');
assert.equal(await A.evaluate(() => JSON.parse(localStorage.getItem('compte-file')).length), 1); assert.equal(await read('comptes/leo_7/stats/billes'), null);
await A.unroute('**/vendor/firebase.js'); await A.context().setOffline(false); await A.goto(U + 'compte/'); await dedans(A); await until(async () => (await read('comptes/leo_7/stats/billes'))?.s === 1);
await until(() => A.evaluate(() => /2victoires/.test(document.getElementById('totals').textContent.replace(/\s/g, '')) || document.querySelector('#totals dd').textContent === '2')); assert.match(await A.textContent('#stats'), /Puissance 4Avec des copains\s: 1 victoire en 2 parties/); await plein(A, 'compte-profil'); await taille(A, 'main button');
// profil gardé hors ligne
await A.route('**/vendor/firebase.js', r => r.abort()); await A.reload(); await dedans(A); await A.waitForFunction(() => document.getElementById('info').textContent.startsWith('Hors ligne')); assert.equal(await A.textContent('#who'), 'Léo <b>'); await A.unroute('**/vendor/firebase.js'); await A.reload(); await dedans(A);
// mot de passe changé : l'autre téléphone doit se reconnecter
await A.click('summary >> text=Changer'); const changer = async (a, b, c = b) => { await A.fill('#old', a); await A.fill('#new1', b); await A.fill('#new2', c); await A.tap('#pass button'); };
await changer('pas celui-là', 'nouveau mdp 8'); await msg(A, '#pass', 'incorrect'); await changer(MDP, 'nouveau mdp 8', 'autre'); await msg(A, '#pass', 'différents'); await changer(MDP, 'nouveau mdp 8'); await msg(A, '#pass', 'changé'); assert.notEqual(await read('cles/leo_7'), cle);
await A2.goto(U + 'compte/'); await A2.waitForFunction(() => document.getElementById('info').textContent.includes('Reconnecte-toi')); assert.equal(await A2.inputValue('#id'), 'leo_7'); await pic(A2, 'compte-perdu');
await A2.fill('#mdp', MDP); await A2.tap('#go'); await msg(A2, '#login', 'incorrect'); await A2.fill('#mdp', 'nouveau mdp 8'); await A2.tap('#go'); await dedans(A2);
await A2.tap('#leave'); await A2.waitForSelector('#out:not([hidden])'); assert.equal(await A2.evaluate(() => localStorage.getItem('compte')), null); await A2.goto(U); assert.equal(await A2.locator('.star').count(), 0);
// suppression : confirmation, puis plus aucune trace
await A.click('summary >> text=Supprimer'); await A.fill('#last', 'pas celui-là'); await A.tap('#erase button'); assert.ok(await read('cles/leo_7')); await A.tap('#erase button'); await msg(A, '#erase', 'incorrect'); await A.fill('#last', 'nouveau mdp 8'); await A.tap('#erase button'); await A.tap('#erase button');
await A.waitForFunction(() => document.getElementById('info').textContent.includes('supprimé')); for (const n of ['cles', 'comptes', 'preuves']) assert.equal(await read(n + '/leo_7'), null, n);

/* ---------- anciennes règles (dans une base à part) : message clair, jeu intact ---------- */
{
  const R = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8')); for (const n of ['version', 'cles', 'preuves', 'comptes', 'nombre', 'garde']) delete R.rules[n]; delete R.rules.rooms.$code.players.$p.a;
  R.rules.admin.proof['.write'] = "newData.child('k').val() === \"MOT_DE_PASSE\" && newData.child('at').val() === now"; const W = R.rules.rooms.$code, neuve = /\(newData\.parent\(\)\.parent\(\)\.child\('admin\/proof'\)\.isString\(\).*root\.child\('admin\/proof'\)\.val\(\)\)/; assert.match(W['.write'], neuve); const frein = / && newData\.parent\(\)\.parent\(\)\.child\('garde\/c'\).*?garde\/t'\)\.val\(\)\)/; assert.match(W['.write'], frein); W['.write'] = W['.write'].replace(frein, '').replace(neuve, "newData.parent().parent().child('admin/proof/at').val() === now");
  assert.equal((await fetch(`${DB}/.settings/rules.json?ns=ancien`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(R) })).status, 200);
  const P = [await phone('C', 'iPhone SE'), await phone('D')]; for (const p of P) await p.context().route('**/commun/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `export const DATABASE_URL='${DB}/?ns=ancien'` }));
  await P[0].goto(U + 'compte/'); await P[0].waitForFunction(() => document.getElementById('info').textContent.includes('pas encore activés')); assert.ok(await P[0].isDisabled('#go')); await plein(P[0], 'compte-inactif');
  // même avec un reste de compte sur le téléphone, on joue
  await P[0].evaluate(k => localStorage.setItem('compte', JSON.stringify({ id: 'zoe', k, vu: 0, profil: { cree: 1, jeu: 'Zoé', avatar: 'chat-1' } })), K);
  await P[0].goto(U); await P[0].waitForTimeout(1200); const c = await pair(P[0], P[1], 'othello'); await P[0].evaluate(async c => { const n = await import('../commun/net.js'); await n.cheat('MOT_DE_PASSE', c, { starter: 1 }); }, c); // l'accès tricheur marche encore
  assert.ok(await P[0].evaluate(async c => { const n = await import('../commun/net.js'); return n.cheat('faux', c, { starter: 0 }).then(() => false, () => true); }, c)); assert.ok(await P[0].evaluate(() => !JSON.parse(localStorage.getItem('compte')).perdu));
}
await close(); assert.deepEqual(errors, []); console.log('Comptes OK');
