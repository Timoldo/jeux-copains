import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, MONUMENTS, replay, resolve, botMove, cardIndex as c, canBuy } from '../public/miniville/regles.js';
import { PICS } from '../public/miniville/images.js';
const m = (p, v) => ({ p, v }), run = (n, ...v) => replay(n, 0, v.map(([p, x]) => m(p, x)));
// un état sur mesure : villes = [{ carte: nombre }], pièces, monuments
const state = (towns, coins, player = 0, mon = []) => ({ n: towns.length, player, coins, cards: towns.map(t => CARDS.map(x => t[x.id] || 0)), mon: towns.map((_, p) => mon[p] || [false, false, false, false]) });

test('cartes : prix, réserve et dessins', () => {
  assert.equal(CARDS.length, 15); assert.deepEqual(MONUMENTS.map(x => x.cost), [4, 10, 16, 22]); for (const x of [...CARDS, ...MONUMENTS]) assert.ok(PICS[x.id], x.id);
  assert.deepEqual(Object.fromEntries(CARDS.map(x => [x.id, x.cost])), { ble: 1, ferme: 1, boulangerie: 1, cafe: 2, superette: 2, foret: 3, stade: 6, tele: 7, affaires: 8, fromagerie: 5, meubles: 3, mine: 6, restaurant: 3, verger: 3, marche: 2 });
});
test('bleu pour tous, vert à son tour', () => {
  let st = run(3, [0, 'r1']); assert.deepEqual(st.coins, [4, 4, 4]); st = run(3, [0, 'r2']); assert.deepEqual(st.coins, [4, 3, 3]); assert.equal(st.phase, 'b');
  const T = state([{ ferme: 2, fromagerie: 1, foret: 1, mine: 1, meubles: 2, ble: 2, verger: 1, marche: 1 }, { mine: 1, fromagerie: 1, ferme: 1 }], [0, 0]);
  assert.deepEqual([7, 8, 9, 10, 11, 12, 5].map(s => resolve(T, s)), [[6, 0], [12, 0], [5, 5], [3, 0], [6, 0], [6, 0], [1, 0]]);
});
test('rouge : payé avant de gagner, en remontant l’ordre, jusqu’à zéro', () => {
  assert.deepEqual(resolve(state([{ boulangerie: 1 }, { cafe: 1 }, { cafe: 2 }], [2, 0, 0]), 3), [1, 0, 2]);
  assert.deepEqual(resolve(state([{ cafe: 3 }, {}], [2, 2]), 3), [2, 2]); // rien à son propre tour
  assert.deepEqual(resolve(state([{}, { restaurant: 1 }], [9, 0], 0, [null, [false, true, false, false]]), 9), [6, 3]);
});
test('centre commercial et stade', () => {
  assert.deepEqual(resolve(state([{ superette: 2 }, {}], [0, 0], 0, [[false, true, false, false]]), 4), [8, 0]);
  assert.deepEqual(resolve(state([{ stade: 1 }, { stade: 1 }, {}], [0, 1, 5]), 6), [3, 0, 3]);
});
test('coups refusés : hors tour, trop cher, deux dés sans gare, violet en double, texte étrange', () => {
  assert.equal(run(2, [1, 'r1'], [0, 'r35'], [0, 'r7'], [0, 'b0'], [0, 'p'], [0, 'k'], [0, 'v1'], [0, 'x1.0.0'], [0, 'b99'], [0, null], [5, 'r1']).count, 0);
  const st = run(2, [0, 'r1'], [0, 'b11'], [0, 'm1'], [0, 'b15'], [0, 'm4']); assert.equal(st.count, 1); assert.equal(run(2, [0, 'r1'], [0, 'm0'], [1, 'r1'], [1, 'p'], [0, 'r11']).dice.length, 2);
  const T = { ...state([{ stade: 1 }, {}], [50, 0]), stock: CARDS.map(() => 6) }; assert.ok(!canBuy(T, 0, 'b' + c('stade'))); assert.ok(canBuy(T, 0, 'b' + c('mine'))); T.stock[c('mine')] = 0; assert.ok(!canBuy(T, 0, 'b' + c('mine')));
});
test('coup joué pour un absent : une seule fois', () => {
  const st = run(3, [1, 'a0.r1'], [2, 'a0.r1'], [2, 'a1.p'], [1, 'a1.p']); assert.equal(st.count, 2); assert.equal(st.player, 1);
});
// joue avec des choix imposés jusqu'à ce qu'une condition soit vraie
function play(n, hard, seed, spy = () => {}) {
  let h = seed + 1; const rnd = () => { h = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; const t = Math.imul(h ^ h >>> 12, 0x297a2d39); return ((t ^ t >>> 15) >>> 0) / 4294967296; };
  const moves = []; let st;
  while (!(st = replay(n, seed % n, moves)).over) { const v = st.phase === 'b' && seed % 3 === 0 && canBuy(st, st.player, 'b8') ? 'b8' : botMove(st, hard(st.player), rnd), old = st; moves.push(m(st.player, v)); const now = replay(n, seed % n, moves); assert.equal(now.count, old.count + 1, v); spy(old, v, now); assert.ok(moves.length < 1500); }
  return st;
}
test('parties entières : tout s’active, rien ne se perd, le difficile bat le facile', () => {
  let wins = 0; const seen = new Set();
  for (let g = 0; g < 45; g++) {
    const n = 2 + g % 3, st = play(n, p => p === 0 || g % 5 === 0, g, (a, v, b) => {
      seen.add(a.phase + (a.phase === 'x' ? v[0] : '')); assert.ok(b.coins.every(x => x >= 0));
      if (a.phase === 'v') { seen.add('tele'); assert.equal(b.coins.reduce((x, y) => x + y), a.coins.reduce((x, y) => x + y)); }
      if (a.phase === 'k' && v[0] === 'r') { seen.add('relance'); assert.notEqual(b.phase, 'k'); }
      if (a.phase === 'b' && !b.over) { const again = a.mon[a.player][2] && a.dice.length === 2 && a.dice[0] === a.dice[1]; assert.equal(b.player === a.player, again); if (again) seen.add('double'); }
      CARDS.forEach((x, i) => { if (x.c !== 'violet') assert.equal(b.stock[i] + b.cards.reduce((s, t) => s + t[i], 0), 6 + (x.id === 'ble' || x.id === 'boulangerie' ? n : 0)); else assert.ok(b.cards.every(t => t[i] < 2)); });
    });
    assert.ok(st.mon[st.winner].every(Boolean)); if (g % 5 && st.winner === 0) wins++;
  }
  for (const k of ['r', 'k', 'v', 'b', 'xx', 'relance', 'double']) assert.ok(seen.has(k), 'jamais vu : ' + k); assert.ok(wins >= 25, `${wins}/36`);
});
