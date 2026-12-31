// Boîte à idées : écrire, lire avec la clé, répondre, et ce que les règles refusent.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { open, close, read, anon, phone, until, errors, URL_JEUX as U } from './outils.mjs';
await open(); const A = await phone('A', 'iPhone SE'), msg = r => until(async () => r.test(await A.textContent('#envoi .msg'))), photo = async n => { assert.equal(await A.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); if (process.env.SHOTS) { await A.waitForTimeout(300); await A.screenshot({ path: `${process.env.SHOTS}/${n}.png`, fullPage: true }); } };
const outil = (a, cle = 'CLE_AVIS') => { try { return execFileSync('node', ['tools/avis.mjs', ...a], { env: { ...process.env, CLE_AVIS: cle, BASE: `http://127.0.0.1:${process.env.PORT_DB || 9000}`, NS: 'demo' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return 'refus ' + e.status; } };
await A.goto(U); await A.tap('.lien'); await A.waitForSelector('#sans:not([hidden])'); await A.tap('.gros'); await A.fill('#id', 'avis_1'); await A.fill('#mdp', 'un essai de mdp'); await A.tap('#go'); await A.waitForSelector('#in:not([hidden])');
await A.goto(U + 'avis/'); await A.tap('#envoyer'); await msg(/quelques mots/); await A.fill('#texte', 'Le jeu <b>Uno</b> !'); await A.tap('#envoyer'); await msg(/Merci/); await A.tap('[data-g=bug]'); await A.fill('#texte', 'Ça bloque'); await A.tap('#envoyer'); await until(async () => await A.locator('#liste li').count() === 2);
const l = JSON.parse(outil([])).filter(x => x.compte === 'avis_1'); assert.deepEqual(l.map(x => [x.place, x.genre, x.texte]), [['a0', 'jeu', 'Le jeu <b>Uno</b> !'], ['a1', 'bug', 'Ça bloque']]);
assert.equal(outil([], 'mauvaise'), 'refus 2'); assert.equal(outil(['avis_1', 'a0', 'fait', 'x'], 'mauvaise'), 'refus 2'); assert.equal(outil(['avis_1', 'a3', 'fait', 'rien là']), 'refus 2'); assert.match(outil(['avis_1', 'a0', 'fait', 'Il est dans le menu.']), /envoyée/);
for (const [p, v] of [['avis/avis_1/a2', { g: 'jeu', m: 'pirate', t: { '.sv': 'timestamp' } }], ['avis/avis_1/a1/rep', { e: 'fait', m: 'x' }], ['avis/avis_1', null], ['avis/avis_1/a1/m', 'changé']]) assert.equal(await anon(p, v), 401, p);
await A.reload(); await until(async () => /C’est fait : Il est dans le menu/.test(await A.textContent('#liste'))); await photo('avis');
for (let i = 0; i < 4; i++) { await A.fill('#texte', 'encore ' + i); await A.tap('#envoyer'); await until(async () => !(await A.inputValue('#texte')) && !(await A.isDisabled('#envoyer'))); } // la réponse lue laisse sa place
await A.fill('#texte', 'un de trop'); await A.tap('#envoyer'); await msg(/5 messages/); await A.tap('#liste button >> nth=0'); await until(async () => Object.keys(await read('avis/avis_1')).length === 4);
await A.goto(U + 'compte/'); await A.tap('summary >> text=Supprimer'); await A.fill('#last', 'un essai de mdp'); await A.tap('#erase button'); await A.tap('#erase button'); await until(async () => !(await read('cles/avis_1'))); assert.equal(await read('avis/avis_1'), null);
await close(); assert.deepEqual(errors, []); console.log('Avis OK');
