// Jeux solo : glisser, toucher, annuler, indice, reprise, fin de partie et records ; rubrique du menu.
import assert from 'node:assert/strict';
import { search } from '../public/commun/paquet.js';
import { solve, start, apply } from '../public/billes/regles.js';
import { open, close, phone, pic, until, errors, URL_JEUX as U } from './outils.mjs';
await open();
const saved = (p, id) => p.evaluate(id => JSON.parse(localStorage.getItem(id + '-bot')), id), wide = async p => assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.getElementById('tools').getBoundingClientRect().bottom > innerHeight), false);
async function cartes(id, mode, dev, total) {
  const game = (await import(`../public/${id}/regles.js`)).default, p = await phone(id + mode, dev); await p.goto(`${U}${id}/`); await pic(p, `${id}-accueil`); await p.tap(`[data-mode="${mode}"]`); await p.waitForFunction(n => document.querySelectorAll('.card').length === n, total); await wide(p);
  // la donne affichée ne dit pas son numéro : on impose le nôtre en reprenant une partie enregistrée
  const seeds = (await import(`../public/${id}/graines.js`)).default[mode], seed = seeds[seeds.length - 2], path = search(game, game.deal(seed, mode), 6000).path;
  const load = async (moves, time = 61) => { await p.goto('about:blank'); await p.goto(`${U}${id}/`); await p.evaluate(([id, v]) => localStorage.setItem(id + '-bot', JSON.stringify(v)), [id, { seed, mode, moves, time }]); await p.reload(); await p.tap('#resume'); await p.waitForSelector('.card', { state: 'attached' }); await p.waitForTimeout(350); };
  const first = path.slice(0, 1); let s = game.apply(game.deal(seed, mode), path[0]); await load(first);
  const point = (f, k) => p.evaluate(async ([f, k]) => { await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished.catch(() => {}))); const e = document.querySelector(`.card[data-p="${f}"][data-k="${k}"]`) || document.querySelector(`.slot[data-p="${f}"]`), r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + 7]; }, [f, k]);
  for (const v of path.slice(1, 26)) { // vraie partie au doigt
    if (v === 'd') await p.mouse.click(...await point(0, s.piles[0].length - 1)); else { const [f, n, t] = v.split('.').map(Number), a = await point(f, s.piles[f].length - n), b = await point(t, s.piles[t].length - 1); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(a[0] + 9, a[1] + 9); await p.mouse.move(b[0] + 3, b[1] + 6, { steps: 2 }); await p.mouse.up(); }
    s = game.apply(s, v); first.push(v); await until(async () => (await saved(p, id)).moves.length === first.length).catch(() => {}); assert.deepEqual((await saved(p, id)).moves, first, v);
  }
  await pic(p, `${id}-${mode}`); await p.tap('#undo'); assert.equal((await saved(p, id)).moves.length, 25); await p.tap('#hint'); await p.waitForSelector('.glow'); await p.reload(); await p.tap('#resume'); await p.waitForFunction(() => document.getElementById('status').textContent.includes('25 coups')); await p.waitForTimeout(350);
  // lâcher au mauvais endroit : rien ne bouge
  { const f = game.deal(seed, mode).piles.length - 1, st = first.slice(0, 25).reduce((x, v) => game.apply(x, v), game.deal(seed, mode)), a = await point(f, st.piles[f].length - 1); if (st.piles[f].length) { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(a[0] - 40, 500, { steps: 3 }); await p.mouse.move(12, 560); await p.mouse.up(); assert.equal((await saved(p, id)).moves.length, 25); } }
  // presque fini, puis victoire
  await load(path.slice(0, -1)); const v = path.at(-1); if (v === 'd') await p.mouse.click(...await point(0, 99)); else if (await p.isVisible('#finish')) await p.tap('#finish'); else { const st = path.slice(0, -1).reduce((x, v) => game.apply(x, v), game.deal(seed, mode)), [f, n] = v.split('.').map(Number); await p.mouse.click(...await point(f, st.piles[f].length - n)); }
  await p.waitForSelector('#shade:not([hidden])'); await pic(p, `${id}-fin`); assert.equal(await p.textContent('#sheetTitle'), 'Gagné !'); assert.match(await p.textContent('#sheetText'), /coups en 1:0\d[^]*Parties gagnées : 1/); assert.equal(await saved(p, id), null);
  await p.click('#sheetBtns >> text=Rejouer la même'); await p.waitForFunction(() => document.getElementById('status').textContent.includes('0 coup')); await p.tap('#quit'); assert.ok(await p.isHidden('#resume'));
}
async function billes() {
  const p = await phone('billes', 'iPhone SE'); await p.goto(U + 'billes/'); await pic(p, 'billes-accueil'); await p.tap('[data-mode=full]'); await p.waitForFunction(() => document.querySelectorAll('#balls i').length === 32); await wide(p);
  const at = async h => { const b = await p.locator('#board').boundingBox(); return [b.x + b.width * (.5 + (h % 7 - 3) * .104), b.y + b.height * (.5 + (Math.floor(h / 7) - 3) * .104)]; }, { path } = solve(start('full')), done = [];
  for (const [i, v] of path.entries()) { const [f, t] = v.split('.').map(Number); if (i % 2) { await p.mouse.click(...await at(f)); await p.mouse.click(...await at(t)); } else { await p.mouse.move(...await at(f)); await p.mouse.down(); await p.mouse.move(...await at(t), { steps: 3 }); await p.mouse.up(); } done.push(v); if (i < 30) assert.deepEqual((await saved(p, 'billes')).moves, done, v);
    if (i === 12) { await p.waitForTimeout(700); await pic(p, 'billes-jeu'); await p.tap('#undo'); done.pop(); await p.reload(); await p.tap('#resume'); await p.waitForFunction(() => document.querySelectorAll('#balls .out').length === 12); await p.tap('#hint'); await p.waitForSelector('#balls .glow'); await p.mouse.click(5, 300); await p.mouse.click(...await at(f)); await p.mouse.click(...await at(t)); done.push(v); } }
  await p.waitForSelector('#shade:not([hidden])'); assert.match(await p.textContent('#sheetTitle'), /Gagné|Parfait/); await pic(p, 'billes-fin'); await p.click('#sheetBtns >> text=Menu');
  // figure perdue : on peut annuler le dernier saut
  await p.click('[data-mode="0"]'); await pic(p, 'billes-figures'); await p.click('#sheetBtns >> text=La croix'); let s = start(0); const wrong = []; (function go(s) { const l = [...s].flatMap(f => [2, -2, 14, -14].map(d => `${f}.${f + d}`)).filter(v => apply(s, v)); if (!l.length) return s.size > 1; for (const v of l) { wrong.push(v); if (go(apply(s, v))) return true; wrong.pop(); } return false; })(s);
  for (const v of wrong) { const [f, t] = v.split('.').map(Number); await p.mouse.move(...await at(f)); await p.mouse.down(); await p.mouse.move(...await at(t), { steps: 3 }); await p.mouse.up(); } await p.waitForSelector('#sheetTitle >> text=Il reste'); await p.click('#sheetBtns >> text=Annuler le dernier'); assert.equal((await saved(p, 'billes'))?.moves.length ?? 0, wrong.length - 1);
}
await Promise.all([cartes('klondike', 1, 'iPhone SE', 52), cartes('klondike', 3, 'Pixel 7', 52), cartes('spider', 2, 'iPhone SE', 104), cartes('freecell', 0, 'iPhone 13', 52), billes()]);
const m = await phone('menu', 'iPhone SE'); await m.goto(U); assert.equal(await m.locator('#solo a').count(), 4); assert.ok(await m.evaluate(() => document.getElementById('code').getBoundingClientRect().bottom < document.getElementById('games').getBoundingClientRect().top)); await m.tap('#jump a >> nth=1'); await until(() => m.evaluate(() => { const r = document.getElementById('solo').getBoundingClientRect(); return r.top < innerHeight && r.top > 0; })); await pic(m, 'menu-solo'); await m.tap('#solo a >> nth=0'); await m.waitForURL('**/billes/');
await close(); assert.deepEqual(errors, []); console.log('Solo OK');
