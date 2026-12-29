import test from 'node:test';
import assert from 'node:assert/strict';
import { PEOPLE, QUESTIONS, N, replay, botMove } from '../public/qui-est-ce/regles.js';

test('24 personnages tous différents, et chaque question en désigne plusieurs', () => {
  assert.equal(N, 24); assert.equal(new Set(PEOPLE.map(x => QUESTIONS.map(q => +q.test(x)).join(''))).size, N);
  for (const q of QUESTIONS) { const n = PEOPLE.filter(q.test).length; assert.ok(n >= 3 && n <= 12, `${q.id} ${n}`); }
});
test('question, accusation ratée puis réussie', () => {
  const S = ['0', '3'], l = [{ p: 0, v: 'q:lunettes' }, { p: 1, v: 'g:5' }, { p: 0, v: 'g:3' }];
  let st = replay(0, l.slice(0, 1), S); assert.equal(st.last.yes, true); assert.ok(st.up[0].includes(3)); assert.ok(st.up[0].length < N); assert.equal(st.turn, 1);
  st = replay(0, l.slice(0, 2), S); assert.equal(st.winner, null); assert.ok(!st.up[1].includes(5)); assert.equal(st.turn, 0);
  st = replay(0, l, S); assert.equal(st.winner, 0); assert.ok(st.over);
});
test('coups invalides ou hors tour ignorés', () => assert.equal(replay(0, [{ p: 1, v: 'q:roux' }, { p: 0, v: 'q:rien' }, { p: 0, v: 'g:24' }, { p: 0, v: 7 }, { p: 0, v: 'g:' }], ['0', '1']).count, 0));
test("l'ordinateur finit toujours, et n'écarte jamais le bon personnage", () => {
  for (let g = 0; g < 200; g++) {
    const S = [String(g % 24), String((g * 7) % 24)], moves = []; let st;
    while (!(st = replay(g % 2, moves, S)).over) { for (const p of [0, 1]) assert.ok(st.up[p].includes(+S[1 - p])); moves.push({ p: st.turn, v: botMove(st.up[st.turn], st.turn === 0) }); assert.ok(moves.length < 60); assert.equal(replay(g % 2, moves, S).count, moves.length); }
  }
});
