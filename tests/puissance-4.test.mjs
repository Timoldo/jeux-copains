import test from 'node:test';
import assert from 'node:assert/strict';
import { replay, botMove } from '../public/puissance-4/regles.js';
const seq = (starter, s) => [...s].map((v, i) => ({ p: (starter + i) % 2, v }));

test('victoires : colonne, ligne, diagonales', () => {
  assert.deepEqual(replay(0, seq(0, '3434343')).line.sort((a, b) => a - b), [17, 24, 31, 38]);
  assert.equal(replay(1, seq(1, '0011223')).winner, 1);
  assert.equal(replay(0, seq(0, '01122323363')).winner, 0);
  assert.equal(replay(0, seq(0, '65544343303')).winner, 0);
});
test('égalité', () => { const st = replay(0, seq(0, '010101101010232323323232454545545454666666')); assert.equal(st.winner, null); assert.equal(st.played.length, 42); assert.ok(st.over); });
test('coups invalides, colonne pleine ou hors tour ignorés', () => {
  assert.equal(replay(0, [{ p: 1, v: '0' }, { p: 0, v: '7' }, { p: 0, v: '<b>' }, { p: 0, v: 3 }, { p: 0 }]).played.length, 1);
  assert.equal(replay(0, seq(0, '0000000')).played.length, 6);
});
test("l'ordinateur ne joue que des coups permis, et le difficile bat le facile", () => {
  let wins = 0; const N = 12;
  for (let g = 0; g < N; g++) {
    const moves = []; let st;
    while (!(st = replay(g % 2, moves)).over) { moves.push({ p: st.turn, v: botMove(st.board, st.turn, st.turn === 1) }); assert.equal(replay(g % 2, moves).played.length, moves.length); }
    if (st.winner === 1) wins++;
  }
  assert.ok(wins >= N - 2, `${wins}/${N}`);
});
