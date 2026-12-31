// Préférences : design, son et vibrations, sans compte puis avec, sur deux téléphones.
import assert from 'node:assert/strict';
import { open, close, read, phone, pic, until, errors, URL_JEUX as U } from './outils.mjs';
await open();
const A = await phone('A', 'iPhone SE'), B = await phone('B', 'Pixel 7'), style = p => p.evaluate(() => document.documentElement.dataset.style), fond = p => p.evaluate(() => getComputedStyle(document.body).backgroundColor), NOIR = 'rgb(20, 21, 21)', BLANC = 'rgb(255, 255, 255)';
const plein = async (p, n) => { assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, n); if (process.env.SHOTS) { await p.waitForTimeout(300); await p.screenshot({ path: `${process.env.SHOTS}/${n}.png`, fullPage: true }); } };
const defaut = process.env.STYLE || '';
// sans compte : le lien du menu mène au choix, qui s'applique aussitôt et reste partout
await A.goto(U); await A.waitForSelector('#games a'); assert.equal(await style(A), defaut); await A.tap('#pref'); await A.waitForSelector('#styles button'); assert.equal(await A.locator('#styles button').count(), 3); await plein(A, 'pref-origine');
await A.tap('[data-s=seance]'); await until(async () => await fond(A) === NOIR); assert.equal(await A.getAttribute('[data-s=seance]', 'aria-pressed'), 'true'); await plein(A, 'pref-seance');
await A.tap('[data-s=galerie]'); await until(async () => await fond(A) === BLANC); assert.equal(await A.locator('link#peau').count(), 1); await plein(A, 'pref-galerie'); await A.tap('[data-s=seance]');
await A.uncheck('#son'); await A.uncheck('#vib'); await A.goto(U); assert.equal(await fond(A), NOIR); await A.waitForSelector('#games a'); await plein(A, 'pref-menu-seance');
await A.goto(U + 'othello/'); assert.equal(await style(A), 'seance'); await A.tap('#local'); await A.waitForSelector('#game:not([hidden])'); assert.equal(await A.getAttribute('#sound', 'aria-pressed'), 'false');
await A.tap('#sound'); await A.goto(U + 'compte/'); assert.ok(await A.isChecked('#son')); assert.equal(await A.isChecked('#vib'), false); // réglé dans un jeu, visible ici
// les vibrations coupées le sont vraiment
await B.addInitScript(() => { window.V = 0; Object.defineProperty(navigator, 'vibrate', { value: () => { window.V++; return true; }, writable: true, configurable: true }); });
await B.goto(U + 'compte/'); assert.equal(await B.evaluate(() => { navigator.vibrate(5); return window.V; }), 1); await B.uncheck('#vib'); assert.equal(await B.evaluate(() => { navigator.vibrate(5); return window.V; }), 1);
// création du compte : les réglages du téléphone y entrent
await A.fill('#id', 'zoe_9'); await A.fill('#mdp', 'un essai de mdp'); await A.tap('#go'); await A.waitForSelector('#in:not([hidden])'); assert.deepEqual(await read('comptes/zoe_9/prefs'), { style: 'seance', son: true, vib: false });
await A.tap('#keep'); await A.waitForSelector('#picker', { state: 'hidden' }); await plein(A, 'pref-compte-seance');
// autre téléphone : il prend les réglages du compte sans recharger
await B.tap('[data-tab=old]'); await B.fill('#id', 'zoe_9'); await B.fill('#mdp', 'un essai de mdp'); await B.tap('#go'); await B.waitForSelector('#in:not([hidden])'); await until(async () => await fond(B) === NOIR); assert.equal(await B.isChecked('#vib'), false);
await B.tap('[data-s=galerie]'); await until(async () => await read('comptes/zoe_9/prefs/style') === 'galerie'); await plein(B, 'pref-compte-galerie'); await A.reload(); await until(async () => await fond(A) === BLANC);
// hors connexion : le choix part plus tard
await A.context().setOffline(true); await A.tap('[data-s=origine]'); await until(async () => await style(A) === ''); await A.context().setOffline(false); await A.evaluate(() => dispatchEvent(new Event('online'))); await until(async () => await read('comptes/zoe_9/prefs/style') === 'origine');
// valeur inconnue : le design d'origine
await A.evaluate(() => localStorage.setItem('bn-style', '"constructor"')); await A.goto(U); assert.equal(await style(A), ''); await pic(A, 'pref-menu');
await close(); assert.deepEqual(errors, []); console.log('Préférences OK');
