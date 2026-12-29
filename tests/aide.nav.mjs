// Règles : accessibles sur l'accueil, l'écran « ami » et en pleine partie, jamais imposées, sans rien interrompre.
import assert from 'node:assert/strict';
import { JEUX } from '../public/jeux.js';
import { open, close, phone, pic, errors, URL_JEUX } from './outils.mjs';
await open();
await Promise.all(JEUX.map(async (j, n) => {
  const p = await phone(j.id, n % 2 ? 'iPhone 13' : 'iPhone SE'); await p.goto(URL_JEUX + j.id + '/');
  const shut = () => p.waitForSelector('#rules', { state: 'hidden' }), read = async () => { await p.waitForSelector('#rulesText >> text=Le but'); assert.equal(await p.textContent('#rulesTitle'), j.title); assert.ok(await p.evaluate(() => { const b = document.getElementById('rulesClose').getBoundingClientRect(); return b.top >= 0 && b.right <= innerWidth && b.width >= 44; })); };
  assert.ok(await p.isHidden('#rules')); assert.ok(await p.evaluate(() => document.getElementById('home').scrollHeight <= innerHeight + 1), j.id + ' : accueil sans défiler');
  await p.tap('#home .help'); await read(); await pic(p, 'regles-' + j.id); await p.tap('#rulesClose'); await shut();
  if (!j.solo) { await p.tap('#goFriend'); await p.tap('#friend .help'); await read(); await p.touchscreen.tap(100, 8); await shut(); await p.tap('#friendBack'); }
  if (!j.solo && !await p.locator('#botEasy').count()) return; // pas de partie contre l'ordinateur
  await p.tap(j.solo ? '#home [data-mode]' : '#botEasy'); await p.waitForSelector('#game:not([hidden])'); assert.ok(await p.isHidden('#rules'));
  await p.tap('#bar .help'); await read(); await p.keyboard.press('Escape'); await shut(); assert.ok(await p.isVisible('#game')); assert.ok(await p.isHidden('#shade'));
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
}));
await close(); assert.deepEqual(errors, []); console.log('Règles OK');
