// Menu : catalogue, anciens liens, code vers le bon jeu, partie en cours, dossiers complets.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { JEUX } from '../public/jeux.js';
import { open, close, phone, pic, errors, URL_JEUX } from './outils.mjs';
for (const j of JEUX) for (const f of ['index.html', 'affiche.svg']) assert.ok(existsSync(new URL(`../public/${j.id}/${f}`, import.meta.url)), `${j.id}/${f}`);
assert.equal(new Set(JEUX.map(j => j.prefix)).size, JEUX.length, 'prefix uniques');
await open(); const A = await phone('A'), B = await phone('B', 'iPhone SE');
await A.goto(URL_JEUX); assert.equal(await A.locator('#games a, #solo a').count(), JEUX.length); await pic(A, 'menu');
await A.tap('#games a >> nth=0'); await A.waitForURL('**/bataille/'); await A.tap('#goFriend'); await A.tap('#create');
await A.waitForSelector('#lobby:not([hidden])'); const code = await A.textContent('#roomCode');
await A.goto(URL_JEUX); await A.waitForSelector('#games em'); // « Partie en cours »
await B.goto(URL_JEUX); await B.fill('#code', 'ZZZZZ'); await B.tap('#join'); await B.waitForFunction(() => document.getElementById('msg').textContent.startsWith('Aucune'));
await B.fill('#code', code.toLowerCase()); await B.tap('#join'); await B.waitForURL('**/bataille/#' + code); assert.equal(await B.inputValue('#friend #code'), code);
await B.goto('about:blank'); await B.goto(URL_JEUX + '#' + code); await B.waitForURL('**/bataille/#' + code); // ancien lien d'invitation
await B.goto('about:blank'); await B.goto(URL_JEUX + 'bataille/'); await B.tap('a.back'); await B.waitForSelector('#games a');
assert.equal(await B.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); await pic(B, 'menu-se');
await close(); assert.deepEqual(errors, []); console.log('Menu OK');
