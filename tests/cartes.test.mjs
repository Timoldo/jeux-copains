import test from 'node:test';
import assert from 'node:assert/strict';
import { search, shuffle, card, flip } from '../public/commun/paquet.js';
import klondike from '../public/klondike/regles.js';
import spider from '../public/spider/regles.js';
import freecell from '../public/freecell/regles.js';
import kg from '../public/klondike/graines.js';
import sg from '../public/spider/graines.js';
import fg from '../public/freecell/graines.js';
const C = (r, s, up = true) => flip(card(s * 13 + r - 1), up), piles = (n, o) => Array.from({ length: n }, (_, i) => o[i] || []);

test('mélange complet et toujours pareil', () => { const a = shuffle(104, 7); assert.equal(new Set(a).size, 104); assert.deepEqual(a, shuffle(104, 7)); assert.notDeepEqual(a, shuffle(104, 8)); });
for (const [name, game, seeds, total, cap] of [['klondike', klondike, kg, 52, 4000], ['spider', spider, sg, 104, 6000], ['freecell', freecell, fg, 52, 4000]]) test(`${name} : donnes gagnables, aucune carte perdue`, () => {
  for (const [mode, l] of Object.entries(seeds)) {
    assert.equal(new Set(l).size, l.length); assert.ok(l.length >= 40, `${mode} : ${l.length}`);
    for (const seed of [l[0], l[l.length >> 1], l.at(-1)]) {
      let s = game.deal(seed, +mode); const r = search(game, s, cap); assert.ok(r.path, `${name} ${mode} ${seed}`);
      for (const v of r.path) { s = game.apply(s, v); assert.ok(s, v); assert.equal(new Set(s.piles.flat().map(c => c.id)).size, total); } assert.ok(game.won(s)); assert.deepEqual(game.moves(s).filter(v => v !== 'd'), []);
    }
  }
});
test('klondike : règles', () => {
  const s = { mode: 3, piles: piles(13, { 0: [C(2, 0, false), C(3, 0, false), C(4, 0, false), C(5, 0, false)], 6: [C(9, 3, false), C(7, 0), C(6, 1)], 7: [C(8, 2)], 8: [C(7, 3)], 10: [C(1, 1)] }) }, ok = v => !!klondike.apply(s, v);
  assert.ok(ok('6.2.7')); assert.ok(ok('6.1.8')); assert.ok(ok('10.1.2')); for (const v of ['8.1.6', '6.1.9', '7.1.9', '6.3.7', '10.1.9', '0.1.7', '6.0.7', '99.1.2', 'x', '']) assert.ok(!ok(v), v);
  assert.ok(klondike.apply(s, '6.2.7').piles[6][0].up); let d = klondike.apply(s, 'd'); assert.deepEqual(d.piles[1].map(c => c.r), [5, 4, 3]); d = klondike.apply(d, 'd'); assert.equal(d.piles[0].length, 0); d = klondike.apply(d, 'd'); assert.deepEqual(d.piles[0], s.piles[0]); assert.equal(s.piles[0].length, 4);
});
test('klondike : la fin se joue seule', () => { const s = { mode: 3, piles: piles(13, { 0: [C(12, 0, false), C(13, 0, false)], 1: [C(11, 0)], 2: Array.from({ length: 10 }, (_, i) => C(i + 1, 0)), 3: Array.from({ length: 13 }, (_, i) => C(i + 1, 1)), 4: Array.from({ length: 13 }, (_, i) => C(i + 1, 2)), 5: Array.from({ length: 11 }, (_, i) => C(i + 1, 3)), 6: [C(13, 3)], 7: [C(12, 3)] }) }; let e = s; for (const v of klondike.finish(s)) e = klondike.apply(e, v); assert.ok(klondike.won(e)); });
test('freecell : nombre de cartes déplaçables', () => {
  const p = { 0: [C(1, 0)], 1: [C(2, 0)], 2: [C(3, 0)], 8: [C(9, 0), C(8, 1), C(7, 0)], 9: [C(10, 1)], 10: [C(13, 0)], 11: [C(13, 1)], 12: [C(13, 2)], 13: [C(13, 3)], 14: [C(12, 2)], 15: [C(12, 3)] }, s = { piles: piles(16, p) };
  assert.ok(!freecell.apply(s, '8.3.9')); p[2] = []; assert.ok(freecell.apply({ piles: piles(16, p) }, '8.3.9')); p[2] = [C(3, 0)]; p[15] = []; assert.ok(!freecell.apply({ piles: piles(16, p) }, '8.3.15')); assert.ok(freecell.apply({ piles: piles(16, p) }, '8.2.15')); assert.ok(!freecell.apply({ piles: piles(16, p) }, '0.1.1')); assert.ok(freecell.apply({ piles: piles(16, p) }, '0.1.4'));
});
test('spider : suite finie, pioche refusée avec un trou', () => {
  const run = Array.from({ length: 12 }, (_, i) => C(13 - i, 0)), s = { mode: 1, piles: piles(12, { 0: Array.from({ length: 10 }, (_, i) => C(i + 1, 1, false)), 2: [C(4, 2, false), ...run], 3: [C(9, 3, false), C(1, 0)], 4: [C(2, 1)] }) };
  const n = spider.apply(s, '3.1.2'); assert.equal(n.piles[1].length, 13); assert.ok(n.piles[2][0].up); assert.ok(n.piles[3][0].up); assert.equal(spider.apply(s, 'd'), null); assert.ok(spider.blocked(s));
  assert.ok(spider.apply(s, '3.1.4')); assert.ok(!spider.apply(s, '4.1.3')); assert.ok(!spider.apply(s, '2.13.5'));
});
test('bloqué : la recherche le dit', () => { const s = { piles: piles(16, { 0: [C(9, 0)], 1: [C(9, 1)], 2: [C(9, 2)], 3: [C(9, 3)], ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [8 + i, [C(2 + (i > 3), i % 4), C(5, i % 4)].map((c, k) => ({ ...c, id: 100 + i * 2 + k }))])) }) }; assert.ok(search(freecell, s, 1000).stuck); });
