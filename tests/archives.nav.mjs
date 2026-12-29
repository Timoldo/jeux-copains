// Archives de l'écran tricheur : parties finies ou abandonnées rangées à part, menu qui s'ouvre au doigt et le reste après une actualisation.
import assert from 'node:assert/strict';
import { open, close, phone, pic, until, errors, URL_JEUX as U } from './outils.mjs';
await open();
const DB = `http://127.0.0.1:${process.env.PORT_DB || 9000}`, set = async (p, v) => { const r = await fetch(`${DB}/${p}.json?ns=demo`, { method: 'PATCH', headers: { Authorization: 'Bearer owner' }, body: JSON.stringify(v) }); assert.equal(r.status, 200, await r.text()); };
const H = 3600e3, now = Date.now(), duo = { 0: { id: 'a', name: 'Alex' }, 1: { id: 'b', name: 'Sam <b>' } }, m = l => l.map((v, i) => ({ p: i % 2, v })), won = { moves: m(['0', '1', '0', '1', '0', '1', '0']) }, playing = { moves: m(['0', '1', '0']) };
const p4 = (hours, presence, rounds, more) => ({ game: 'puissance-4', starter: 0, createdAt: now - hours * H, players: duo, presence, rounds, ...more }), off = ['off', 'left'];
const mine = {
  ARFIN: p4(-1, off, [won]), ARREV: p4(-1, off, [won, { moves: m(['3', '3']) }], { want: [1, 1] }), ARSEU: p4(-1, off, [won], { want: { 0: 1 } }),
  ARLIV: p4(3, ['on', 'off'], [won]), ARJOU: p4(3, ['on', 'on'], [playing]), ARVIV: p4(90, ['on', 'off'], [playing]),
  ARPAS: p4(5, off, [playing]), ARVIE: p4(49, off, [playing]), ARSAN: { starter: 0, createdAt: now - 50 * H, players: { 0: duo[0] } },
  AROUI: { ...p4(-1, off, [won]), game: 'essai' }, ARNON: { ...p4(-1, off, [playing]), game: 'essai' },
  ARBIZ: p4(1, 'zut', { 0: { moves: 'abc' }, x: 4 }), ARCAS: { game: 'dekal', starter: 0, players: { 0: 'zut', 2: { name: 4 } }, createdAt: 'hier' },
};
for (let i = 0; i < 60; i++) mine[`AR${String.fromCharCode(65 + i % 26, 65 + (i / 26 | 0))}Z`] = p4(24 * 10 + i, off, [i % 2 ? won : playing]);
await set('rooms', mine);
const X = await phone('X', 'iPhone SE');
// un jeu arrivé après coup : il apporte sa propre fonction finie(d, code)
await X.route('**/jeux.js', async r => { const a = await r.fetch(); r.fulfill({ response: a, body: await a.text() + "\nJEUX.push({ id: 'essai', title: 'Jeu tout neuf' });" }); });
await X.route('**/essai/regles.js', r => r.fulfill({ contentType: 'text/javascript', body: "export const finie = (d, code) => code === 'AROUI';" }));
await X.addInitScript(() => { const real = setInterval; window.setInterval = (f, ms, ...a) => { if (ms === 60000) window.actualise = f; return real(f, ms, ...a); }; });
await X.goto(U); await X.fill('#code', "c'est un essai"); await X.tap('#join'); await X.waitForURL('**/tricheur/'); await X.waitForSelector('#archBtn:not([hidden])');
const has = (box, code) => X.locator(`#${box} article`, { hasText: code }).count(), where = async code => { for (const b of ['live', 'old', 'arch']) if (await has(b, code)) return b; return ''; };
const tag = code => X.locator('article', { hasText: code }).locator('small').allTextContents();
for (const [code, box, t] of [['ARFIN', 'arch', 'Terminée'], ['ARSEU', 'arch', 'Terminée'], ['AROUI', 'arch', 'Terminée'], ['ARVIE', 'arch', 'Abandonnée'], ['ARSAN', 'arch', 'Abandonnée'], ['ARLIV', 'live', 'Terminée'], ['ARJOU', 'live'], ['ARVIV', 'live'], ['ARREV', 'old'], ['ARPAS', 'old'], ['ARNON', 'old'], ['ARBIZ', 'old']]) {
  assert.equal(await where(code), box, code); assert.deepEqual(await tag(code), t ? [t] : [], code);
}
// replié au départ, 50 parties au plus
assert.equal(await X.isVisible('#arch'), false); assert.equal(await X.getAttribute('#archBtn', 'aria-expanded'), 'false'); assert.equal(await X.locator('#arch article').count(), 50);
const total = async () => +/^Archives \((\d+)\)$/.exec(await X.textContent('#archName'))[1]; assert.ok(await total() >= 66);
await X.locator('#archBtn').scrollIntoViewIfNeeded(); await pic(X, 'archives-replie');
for (const b of await X.locator('main button:visible').all()) { const r = await b.boundingBox(); assert.ok(r.height >= 44 && r.width >= 44); }
await X.tap('#archBtn'); await X.waitForSelector('#arch:not([hidden])'); assert.ok(await X.isVisible('#arch >> text=Les 50 plus récentes')); await pic(X, 'archives-ouvert');
assert.ok(await X.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
// l'actualisation automatique garde le menu ouvert et la page à sa place, et range la partie qui vient de se vider
const y = await X.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight / 2); return scrollY; }); await set('rooms/ARPAS/rounds/0', won);
await X.evaluate(() => { window.actualise(); }); await until(async () => await where('ARPAS') === 'arch'); assert.ok(await X.isVisible('#arch')); assert.ok(Math.abs(await X.evaluate(() => scrollY) - y) < 400);
await X.tap('#archBtn'); assert.equal(await X.isVisible('#arch'), false); await set('rooms/ARLIV/presence', { 0: 'left' });
await X.tap('#again'); await until(async () => await where('ARLIV') === 'arch'); assert.equal(await X.isVisible('#arch'), false);
// depuis les archives, on ouvre toujours l'écran d'un joueur
await X.tap('#archBtn'); await X.locator('#arch article', { hasText: 'ARFIN' }).locator('button', { hasText: 'Sam <b>' }).tap(); await X.waitForSelector('#mask'); await X.waitForSelector('#game:not([hidden])');
await set('rooms', Object.fromEntries(Object.keys(mine).map(c => [c, null])));
await close(); assert.deepEqual(errors, []); console.log('Archives OK');
