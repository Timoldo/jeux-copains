import test from 'node:test';
import assert from 'node:assert/strict';
import { score, replay, randomCode, botMove, valid } from '../public/mastermind/regles.js';
const seq = (starter, l) => l.map((v, i) => ({ p: (starter + i) % 2, v }));

test('indices, avec couleurs répétées', () => {
  assert.deepEqual(score('0123', '0123'), [4, 0]); assert.deepEqual(score('0123', '3210'), [0, 4]);
  assert.deepEqual(score('0011', '0101'), [2, 2]); assert.deepEqual(score('0012', '0555'), [1, 0]); assert.deepEqual(score('0001', '1110'), [0, 2]);
});
test('autant d’essais pour chacun', () => {
  const S = ['0000', '1111'];
  let st = replay(0, seq(0, ['1111']), S); assert.equal(st.over, false); // l'autre a encore sa chance
  st = replay(0, seq(0, ['1111', '2222']), S); assert.ok(st.over); assert.equal(st.winner, 0);
  st = replay(0, seq(0, ['1111', '0000']), S); assert.ok(st.over); assert.equal(st.winner, null);
  st = replay(0, seq(0, ['2222', '0000']), S); assert.equal(st.winner, 1);
  st = replay(0, seq(0, Array(25).fill('2222')), S); assert.ok(st.over); assert.equal(st.count, 20); assert.equal(st.winner, null);
});
test('rien sans les deux codes ; coups invalides ou hors tour ignorés', () => {
  assert.equal(replay(0, seq(0, ['1111']), ['0000', undefined]).count, 0); assert.equal(replay(0, seq(0, ['1111']), ['0000', '9<b>']).ready, false);
  assert.equal(replay(0, [{ p: 1, v: '1111' }, { p: 0, v: '6666' }, { p: 0, v: '11' }, { p: 0, v: 1111 }], ['0000', '1111']).count, 0);
});
test("l'ordinateur trouve, sans répéter d'essai", () => {
  let sum = 0;
  for (let g = 0; g < 200; g++) for (const hard of [true, false]) {
    const code = randomCode(), tries = [];
    for (;;) { const v = botMove(tries, hard); assert.ok(valid(v)); assert.ok(!tries.some(t => t.v === v)); const [good, near] = score(code, v); tries.push({ v, good, near }); if (good === 4) break; }
    if (hard) { assert.ok(tries.length <= 10); sum += tries.length; }
  }
  assert.ok(sum / 200 < 5.2);
});
