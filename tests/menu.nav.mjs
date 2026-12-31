// Menu : catalogue, anciens liens, code vers le bon jeu, partie en cours, dossiers complets.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { JEUX } from '../public/jeux.js';
import { open, close, read, phone, pic, errors, URL_JEUX } from './outils.mjs';
for (const j of JEUX) for (const f of ['index.html', 'affiche.svg']) assert.ok(existsSync(new URL(`../public/${j.id}/${f}`, import.meta.url)), `${j.id}/${f}`);
assert.equal(new Set(JEUX.map(j => j.prefix)).size, JEUX.length, 'prefix uniques');
await open(); const A = await phone('A'), B = await phone('B', 'iPhone SE');
await A.goto(URL_JEUX); assert.equal(await A.locator('#games a, #solo a').count(), JEUX.length); await pic(A, 'menu');
await A.tap('#games a >> nth=0'); await A.waitForURL('**/bataille/'); await A.tap('#goFriend'); await A.tap('#create');
await A.waitForSelector('#lobby:not([hidden])'); const code = await A.getAttribute('#roomCode', 'data-code');
await A.goto(URL_JEUX); await A.waitForSelector('#games em'); // « Partie en cours »
await B.goto(URL_JEUX); await B.fill('#code', 'ZZZZZ'); await B.tap('#join'); await B.waitForFunction(() => document.getElementById('msg').textContent.startsWith('Aucune'));
await B.fill('#code', code.toLowerCase()); await B.tap('#join'); await B.waitForURL('**/bataille/#' + code); assert.equal(await B.inputValue('#friend #code'), code);
// code court : un caractère, une seconde entre deux essais, et il marche aussi sur la page du jeu
const bref = (await read('rooms/' + code)).court; assert.match(bref, /^[A-Z2-9]$/); await B.goto(URL_JEUX); await B.fill('#code', '0'); const t0 = Date.now(); for (let i = 0; i < 3; i++) { await B.tap('#join'); await B.waitForFunction(() => document.getElementById('msg').textContent.startsWith('Aucune')); } assert.ok(Date.now() - t0 >= 2000, 'une seconde entre deux essais');
await B.fill('#code', bref.toLowerCase()); await B.tap('#join'); await B.waitForURL('**/bataille/#' + code); await B.goto('about:blank'); await B.goto(URL_JEUX + 'bataille/'); await B.tap('#goFriend'); await B.fill('#friend #code', bref); await B.tap('#join'); await B.waitForSelector('#game:not([hidden])');  await B.evaluate(() => localStorage.clear()); // B n'a plus de partie en cours
await B.goto('about:blank'); await B.goto(URL_JEUX + '#' + code); await B.waitForURL('**/bataille/#' + code); // ancien lien d'invitation
await B.goto('about:blank'); await B.goto(URL_JEUX + 'bataille/'); await B.tap('a.back'); await B.waitForSelector('#games a');
assert.equal(await B.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); await pic(B, 'menu-se');
await close(); assert.deepEqual(errors, []); console.log('Menu OK');
