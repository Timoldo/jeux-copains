import test from 'node:test';
import assert from 'node:assert/strict';
import { replay, botMove } from '../public/__ID__/regles.js';
const seq = (starter, s) => [...s].map((v, i) => ({ p: (starter + i) % 2, v }));

test('victoire et ligne gagnante', () => {
  const st = replay(0, seq(0, '03142'));
  assert.equal(st.winner, 0); assert.deepEqual(st.line, [0, 1, 2]);
});
test('égalité', () => { const st = replay(1, seq(1, '012435768')); assert.equal(st.winner, null); assert.ok(st.over); });
test('coups invalides, répétés ou hors tour ignorés', () => {
  assert.equal(replay(0, [{ p: 1, v: '0' }, { p: 0, v: '9' }, { p: 0, v: '<b>' }, { p: 0, v: '4' }, { p: 1, v: '4' }]).played.length, 1);
});
test("l'ordinateur ne joue que des coups permis", () => {
  for (let g = 0; g < 300; g++) {
    const moves = []; let st;
    while (!(st = replay(g % 2, moves)).over) { moves.push({ p: st.turn, v: botMove(st.board, st.turn) }); assert.equal(replay(g % 2, moves).played.length, moves.length); }
  }
});
