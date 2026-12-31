// Pendu : trois téléphones, choix du mot, lettres, tour refusé, mot entier, rechargement, départ, revanches, puis contre l'ordi.
import assert from 'node:assert/strict';
import { replay, lettres, finie } from '../public/pendu/regles.js';
import { open, close, read, put, phone, pic, until, errors, URL_JEUX } from './outils.mjs';
await open();
const P = [await phone('A', 'iPhone SE'), await phone('B', 'iPhone SE'), await phone('C', 'Pixel 7')], [A, B, C] = P, U = URL_JEUX + 'pendu/', NOM = ['Alex', 'Sam', 'Maximilien-Le'];
// compte les appels à resultat() sans rien changer d'autre
for (const p of P) await p.route('**/commun/coque.js', async r => { const x = await r.fetch(), t = await x.text(), n = t.replace(/export function resultat\((\w+)\)\s*\{/, '$&(window.res ??= []).push($1);'); assert.notEqual(n, t); await r.fulfill({ response: x, body: n }); });
const res = p => p.evaluate(() => window.res || []), says = (p, t) => p.waitForFunction(t => document.getElementById('status').textContent.includes(t), t), key = (p, k) => p.tap(`#clavier [data-k="${k}"]`), force = (p, k) => p.tap(`#clavier [data-k="${k}"]`, { force: true }); // force : touche grisée
const fits = async (p, sel) => { const r = await p.evaluate(sel => { const b = document.querySelector(sel).getBoundingClientRect(), g = document.getElementById('game'); return [b.bottom <= innerHeight, g.scrollHeight <= g.clientHeight + 1, document.documentElement.scrollWidth <= innerWidth, b.height > 0]; }, sel); assert.deepEqual(r, [true, true, true, true], sel); };
const cases = p => p.evaluate(() => [...document.querySelectorAll('#mot i')].map(i => i.textContent || '_').join('')), voit = (p, t) => p.waitForFunction(t => [...document.querySelectorAll('#mot i')].map(i => i.textContent || '_').join('') === t, t);
const traits = (p, n) => p.waitForFunction(n => [...document.querySelectorAll('#dessin [data-t] > .trait')].filter(t => t.parentNode.classList.contains('on') && getComputedStyle(t).strokeDashoffset === '0px').length === n, n); // vraiment dessinés

await A.goto(U); await pic(A, 'pendu-accueil'); await A.tap('#goFriend'); await A.fill('#name', NOM[0]); await A.tap('#create'); await A.waitForSelector('#lobby:not([hidden])'); const code = await A.getAttribute('#roomCode', 'data-code');
for (const p of [B, C]) { await p.goto(U + '#' + code); await p.fill('#name', NOM[P.indexOf(p)]); await p.tap('#join'); await p.waitForSelector('#lobby:not([hidden])'); }
await A.waitForFunction(() => document.getElementById('launch').textContent === 'Commencer à 3'); await A.tap('#launch'); for (const p of P) await p.waitForSelector('#game:not([hidden])');
const s0 = (await read('rooms/' + code)).starter, path = r => `rooms/${code}/rounds/${r}/moves`, list = async r => Object.values((await read(path(r))) || {}), state = async r => replay(3, (s0 + r) % 3, await list(r));
const add = async (r, v) => { const l = await list(r); await put(`${path(r)}/${l.length}`, { p: replay(3, (s0 + r) % 3, l).player, v }); };

/* manche 1 : le mot est choisi à l'écran, avec des fautes de frappe d'abord */
let ch = s0, g1 = (s0 + 1) % 3, g2 = (s0 + 2) % 3; const X = P[ch], Y = P[g1], Z = P[g2];
await says(X, 'À toi de choisir'); await says(Y, 'Au tour'); await Y.waitForSelector('#mot >> text=choisit un mot'); assert.ok(await Y.isHidden('#choisir')); await pic(Y, 'pendu-attente');
await X.fill('#secret', 'x'); await X.tap('#valider'); await X.waitForSelector('#secretMsg >> text=au moins 2 lettres'); await X.fill('#secret', 'chat 3'); await X.waitForSelector('#secretMsg >> text=Que des lettres'); await X.tap('#valider'); assert.equal((await list(0)).length, 0);
await X.tap('#hasard'); assert.ok((await X.inputValue('#secret')).length > 1); await X.waitForSelector('#secretMsg >> text=lettres'); await pic(X, 'pendu-choix'); await fits(X, '#valider');
await X.fill('#secret', 'garçon fêté'); await X.fill('#aideMot', '<b>Une</b> surprise'); await X.tap('#valider');
for (const p of [Y, Z]) { await voit(p, '__________'); assert.equal(await p.textContent('#indice'), 'Indice : <b>Une</b> surprise'); } await voit(X, 'GARÇONFÊTÉ');
// tour refusé : à l'écran, puis en forçant dans la base
await says(Y, 'À toi, une lettre'); await force(Z, 'E'); await force(X, 'E'); await Z.waitForTimeout(300); assert.equal((await list(0)).length, 1);
await key(Y, 'C'); await voit(Y, '___Ç______'); await voit(Z, '___Ç______'); await says(Z, 'À toi, une lettre'); await put(`${path(0)}/2`, { p: g1, v: 'lG' }); await key(Z, 'E'); await until(async () => (await state(0)).count === 3); for (const p of [Y, Z]) await voit(p, '___Ç___Ê_É'); assert.ok(!(await state(0)).essais.includes('G'));
// viser puis relâcher : le doigt part de Z et finit sur B
await says(Y, 'À toi'); { const c = k => Y.locator(`#clavier [data-k="${k}"]`).boundingBox(), a = await c('Z'), b = await c('B'); assert.ok(a.width >= 30 && a.height >= 50); await Y.mouse.move(a.x + 9, a.y + 20); await Y.mouse.down(); await Y.mouse.move(b.x + 9, b.y + 20, { steps: 4 }); await pic(Y, 'pendu-vise'); await Y.mouse.up(); }
for (const p of P) await traits(p, 1); assert.equal((await state(0)).essais.join(''), 'CEB'); await Y.waitForSelector('#clavier .faux[data-k=B]'); assert.equal((await Y.textContent('#reste')), '1/10');
// rechargement en pleine partie
await Z.reload(); await says(Z, 'À toi, une lettre'); await voit(Z, '___Ç___Ê_É'); await traits(Z, 1); await force(Z, 'C'); await Z.waitForTimeout(150); assert.equal((await list(0)).length, 5); // lettre déjà dite
// mot entier : faux, puis juste
const remplit = async (p, t) => { await key(p, 'mot'); for (const c of t) await key(p, c); };
await remplit(Z, 'GAR'); await force(Z, 'ok'); await key(Z, 'efface'); await voit(Z, 'GA_Ç___Ê_É'); for (const c of 'RONIT') await key(Z, c); await pic(Z, 'pendu-mot'); await key(Z, 'ok'); await traits(X, 2); await X.waitForSelector('#rates >> text=GARCONIETE'); await pic(X, 'pendu-secret');
assert.deepEqual(await res(Y), []); await says(Y, 'À toi'); await remplit(Y, 'GARONFT'); await key(Y, 'ok');
for (const p of P) await p.waitForSelector('#shade:not([hidden])'); assert.equal(await Y.textContent('#sheetTitle'), 'Victoire !'); assert.equal(await Z.textContent('#sheetTitle'), 'Victoire !'); assert.equal(await X.textContent('#sheetTitle'), 'Mot trouvé !'); assert.match(await X.textContent('#sheetText'), /GARÇON FÊTÉ/); await pic(Y, 'pendu-trouve');
assert.deepEqual([await res(X), await res(Y), await res(Z)], [[false], [true], [true]]); assert.equal(finie(await read('rooms/' + code)), true);
await Y.reload(); await Y.waitForSelector('#shade:not([hidden])'); assert.deepEqual(await res(Y), []); // déjà comptée

/* manche 2 : au suivant de choisir ; dix erreurs */
for (const p of P) await p.click('#sheetBtns >> text=Revanche'); await says(Y, 'À toi de choisir'); await says(X, 'Au tour'); await X.waitForSelector('#shade', { state: 'hidden' }); assert.ok(await X.isVisible('#ardoise')); await traits(X, 0);
await Y.fill('#secret', 'anticonstitutionnel-le'); await Y.tap('#valider'); await says(Z, 'À toi'); await pic(Z, 'pendu-long'); assert.equal(await Z.textContent('#indice'), ''); await key(Z, 'K'); await says(X, 'À toi');
for (const c of 'WXZQJY') await add(1, 'l' + c); await traits(X, 7); await says(Z, 'Au tour'); await fits(X, '#clavier'); await pic(X, 'pendu-sept'); assert.equal(finie(await read('rooms/' + code)), false);
await key(X, 'P'); await traits(Z, 8); await key(Z, 'B'); await traits(X, 9); await key(X, 'M'); for (const p of P) await p.waitForSelector('#shade:not([hidden])'); assert.equal(await Y.textContent('#sheetTitle'), 'Victoire !'); assert.equal(await X.textContent('#sheetTitle'), 'Pendu !'); assert.match(await X.textContent('#sheetText'), /ANTICONSTITUTIONNEL-LE/); await pic(X, 'pendu-perdu');
assert.deepEqual([await res(X), await res(Y), await res(Z)], [[false, false], [true], [true, false]]);

/* manche 3 : celui qui doit choisir s'en va, puis son absence ne gêne pas le tour des autres */
for (const p of P) await p.click('#sheetBtns >> text=Revanche'); await says(Z, 'À toi de choisir'); await Z.tap('#quit'); await Z.click('#sheetBtns >> text=Quitter'); await until(async () => (await state(2)).mot); let st = await state(2); assert.ok(st.auto); assert.equal(st.player, ch); await says(X, 'À toi'); await X.waitForSelector('#info >> text=pris au hasard'); await fits(X, '#clavier');
await X.waitForTimeout(400); { const l = await state(2); assert.equal(l.count, 1); } for (let t = 0, w = [...new Set(lettres(st.mot))]; t < w.length; t++) { const p = t % 2 ? Y : X; await says(p, 'À toi'); await key(p, w[t]); await until(async () => (await state(2)).count === t + 2); }
for (const p of [X, Y]) await p.waitForSelector('#shade:not([hidden])'); assert.equal(await X.textContent('#sheetTitle'), 'Victoire !');
/* manche 4 : X choisit ; Z est parti, son tour passe tout seul ; puis Y s'en va aussi */
for (const p of [X, Y]) await p.click('#sheetBtns >> text=Revanche'); await says(X, 'À toi de choisir'); await X.fill('#secret', 'île'); await X.tap('#valider'); await says(Y, 'À toi'); await key(Y, 'A'); await until(async () => (await state(3)).count === 3); st = await state(3); assert.equal(st.player, g1); assert.equal(st.erreurs, 1); assert.equal(st.last.type, 'passe'); await says(Y, 'À toi'); await Y.waitForSelector('#info >> text=son tour passe');
await Y.tap('#quit'); await Y.click('#sheetBtns >> text=Quitter'); await says(X, 'Plus personne'); await X.waitForTimeout(2500); assert.ok((await state(3)).count <= 4); await fits(X, '#clavier');

/* contre l'ordi : reprise après fermeture, gagner, perdre */
await Z.goto(U); await Z.tap('#botEasy'); await says(Z, 'À toi, une lettre'); assert.match(await Z.textContent('#indice'), /^Indice : ./); assert.ok(await Z.isHidden('#people'));
const secret = async p => lettres(await p.evaluate(() => JSON.parse(localStorage.getItem('pendu-bot')).moves[0].v.slice(1).split('|')[0])); let w = await secret(Z); await key(Z, w[0]); await Z.keyboard.press([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find(c => !w.includes(c)).toLowerCase()); await traits(Z, 1);
await Z.reload(); await Z.waitForSelector('#resume:not([hidden])'); await Z.tap('#resume'); await traits(Z, 1); assert.equal(await secret(Z), w); assert.equal((await cases(Z))[0] === '_', false);
for (const c of new Set(w.slice(1))) if (c !== w[0]) await key(Z, c); await Z.waitForSelector('#shade:not([hidden])'); assert.equal(await Z.textContent('#sheetTitle'), 'Victoire !'); assert.deepEqual(await res(Z), [true]); assert.equal(await Z.evaluate(() => localStorage.getItem('pendu-bot')), null);
await Z.click('#sheetBtns >> text=Rejouer'); await says(Z, 'À toi, une lettre'); await traits(Z, 0); await Z.tap('#quit');
await Y.goto(U); await Y.tap('#botHard'); await says(Y, 'À toi, une lettre'); assert.equal(await Y.textContent('#indice'), ''); w = await secret(Y); await pic(Y, 'pendu-ordi');
{ const faux = [...'AZERTYUIOPQSDFGHJKLMWXCVBN'].filter(c => !w.includes(c)); for (let i = 0; i < 10; i++) { await key(Y, faux[i]); await traits(Y, i + 1); } } await Y.waitForSelector('#shade:not([hidden])'); assert.equal(await Y.textContent('#sheetTitle'), 'Pendu !'); assert.deepEqual(await res(Y), [false]);
await close(); assert.deepEqual(errors, []); console.log('Pendu OK');
