import test from 'node:test';
import assert from 'node:assert/strict';
import { replay, legal, botMove } from '../public/othello/regles.js';

test('départ et premier coup', () => {
  const st = replay(1, []); assert.deepEqual(legal(st.board, 1), [19, 26, 37, 44]);
  const s2 = replay(1, [{ p: 1, v: '19' }]); assert.deepEqual(s2.flipped, [27]); assert.deepEqual(s2.count, [1, 4]); assert.equal(s2.turn, 0);
});
test('coups invalides ou hors tour ignorés', () => assert.equal(replay(0, [{ p: 1, v: '19' }, { p: 0, v: '0' }, { p: 0, v: '64' }, { p: 0, v: 'x' }, { p: 0, v: '27' }]).played.length, 0));
test('partie éclair : plus un pion blanc, fin avant que le plateau soit plein', () => {
  const st = replay(0, ['e6', 'f4', 'e3', 'f6', 'g5', 'd6', 'e7', 'f5', 'c5'].map((v, i) => ({ p: i % 2, v: String((v[1] - 1) * 8 + v.charCodeAt(0) - 97) })));
  assert.equal(st.played.length, 9); assert.ok(st.over); assert.equal(st.winner, 0); assert.equal(st.count[1], 0);
});
test("parties complètes : coups permis, passes, score juste, et le difficile bat le facile", () => {
  let wins = 0, passes = 0; const N = 10;
  for (let g = 0; g < N; g++) {
    const moves = []; let st, slow = 0;
    while (!(st = replay(g % 2, moves)).over) { if (st.passed) passes++; const t = Date.now(); moves.push({ p: st.turn, v: botMove(st.board, st.turn, st.turn === 1) }); slow = Math.max(slow, Date.now() - t); assert.equal(replay(g % 2, moves).played.length, moves.length); }
    assert.equal(st.count[0] + st.count[1], st.board.filter(x => x !== null).length); assert.ok(slow < 1500, `${slow} ms`);
    if (st.winner === 1) wins++;
  }
  assert.ok(wins >= N - 2, `${wins}/${N}`); assert.ok(passes > 0);
});
