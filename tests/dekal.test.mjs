import test from 'node:test';
import assert from 'node:assert/strict';
import { deck, push, matched, score, replay, botMove } from '../public/dekal/regles.js';
const m = (p, v) => ({ p, v }), up = l => l.map(v => v ? { v, up: true } : null);

test('paquet : dix cartes de chaque valeur, identique pour tous', () => {
  const d = deck('ABCDE-0'); for (let v = 1; v <= 10; v++) assert.equal(d.filter(x => x === v).length, 10);
  assert.deepEqual(d, deck('ABCDE-0')); assert.notDeepEqual(d, deck('ABCDE-1'));
});
test('glisser par les quatre bords', () => {
  const g = Array.from({ length: 16 }, (_, i) => i); g[6] = null;
  assert.deepEqual(push(g, 6, 'L', 'X').slice(4, 8), ['X', 4, 5, 7]); assert.deepEqual(push(g, 6, 'R', 'X').slice(4, 8), [4, 5, 7, 'X']);
  assert.deepEqual([2, 6, 10, 14].map(i => push(g, 6, 'U', 'X')[i]), ['X', 2, 10, 14]); assert.deepEqual([2, 6, 10, 14].map(i => push(g, 6, 'D', 'X')[i]), [2, 10, 14, 'X']);
  g[6] = 6; g[4] = null; assert.equal(push(g, 4, 'L', 'X')[4], 'X'); // trou au bord : la carte y entre directement
});
test('annulation : côte à côte, jamais en diagonale ni d’une ligne à l’autre', () => {
  const g = up([5, 5, 1, 7, 7, 2, 5, 1, 1, 2, 3, 9, 4, 6, 3, 10]), x = matched(g).flatMap((b, i) => b ? [i] : []);
  assert.deepEqual(x, [0, 1, 5, 9, 10, 14]); assert.deepEqual(score(g), { points: 1 + 7 + 7 + 5 + 1 + 1 + 9 + 4 + 6 + 10, cards: 10 });
  assert.equal(score(up(Array(16).fill(8))).points, 0);
});
test('un tour : retourner ensemble, prendre chacun son tour, premier joueur suivant', () => {
  const l = [m(2, 'f3'), m(2, 'f4'), m(0, 't2L'), m(0, 'f0'), m(1, 'f15')]; let st = replay(3, 1, 'S', l);
  assert.equal(st.count, 3); assert.equal(st.phase, 't'); assert.equal(st.player, 1); assert.equal(st.center.filter(Boolean).length, 3);
  st = replay(3, 1, 'S', [...l, m(0, 't0L'), m(1, 't2R'), m(2, 't2L'), m(2, 't0U'), m(0, 't1D')]); assert.equal(st.turn, 1); assert.equal(st.phase, 'f'); assert.equal(st.first, 2);
  assert.ok(st.grids.every(g => g.every(Boolean) && g.filter(x => x.up).length === 1));
  for (const v of ['f16', 'f<b>', 't9L', 't0X', 'a0.t.0', 'a5.f.1', '', 7, null]) assert.equal(replay(3, 1, 'S', [m(0, v)]).count, 0);
});
test('joueur absent : le coup automatique marche une seule fois', () => {
  let l = [m(0, 'f0'), m(0, 'a0.f.1'), m(0, 'a0.f.1')], st = replay(2, 1, 'S', l); assert.equal(st.phase, 't'); assert.equal(st.count, 2);
  l = [...l, m(0, 'a0.t.0'), m(0, 'a0.t.1'), m(0, 'a0.t.1')]; st = replay(2, 1, 'S', l); assert.equal(st.count, 3); assert.equal(st.player, 0);
});
test('parties complètes de 2 à 6, et le difficile bat le facile', () => {
  let wins = 0;
  for (let g = 0; g < 60; g++) {
    const n = 2 + g % 5, moves = []; let st;
    while (!(st = replay(n, g % 2, 'P' + g, moves)).over) { const p = st.phase === 't' ? st.player : st.holes.indexOf(null); moves.push(m(p, botMove(st, p, p === 0))); assert.ok(moves.length <= n * 32); }
    assert.equal(st.count, n * 32); assert.ok(st.grids.flat().every(x => x.up)); assert.equal(new Set(st.grids.flat().map(x => x.id)).size, n * 16); assert.equal(st.rank[st.order[0]], 1); if (st.rank[0] === 1) wins++;
  }
  assert.ok(wins >= 48, `${wins}/60`);
});
