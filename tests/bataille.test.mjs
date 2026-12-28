import test from 'node:test';
import assert from 'node:assert/strict';
import { randomFleet, encode, decode, canPlace, cellsOf, replay, botShot, SUNK } from '../public/bataille/engine.js';

test('flottes au hasard valides et réversibles', () => {
  for (let i = 0; i < 500; i++) {
    const f = randomFleet();
    assert.equal(new Set(f.flatMap(cellsOf)).size, 17);
    assert.deepEqual(decode(encode(f)), f);
  }
});
test('flottes invalides refusées', () => {
  assert.equal(decode('00h00h00h00h00h'), null);
  assert.equal(decode('08h20h40h60h80h'), null);
  assert.equal(decode('<img>'), null);
  assert.equal(canPlace([], { c: 96, v: false }, 0), false);
});
const F = decode('00h10h20h30h40h');
test('raté = on passe la main, touché = on rejoue, coulé = révélé', () => {
  let s = replay([F, F], 0, [{ p: 0, c: 99 }]);
  assert.equal(s.turn, 1);
  s = replay([F, F], 0, [{ p: 0, c: 40 }]);
  assert.equal(s.turn, 0);
  s = replay([F, F], 0, [{ p: 0, c: 40 }, { p: 0, c: 41 }]);
  assert.deepEqual(s.sunk[1], [4]);
  assert.equal(s.marks[1][40], SUNK);
});
test('tirs hors tour ou répétés ignorés', () => {
  const s = replay([F, F], 0, [{ p: 1, c: 0 }, { p: 0, c: 0 }, { p: 0, c: 0 }]);
  assert.equal(s.events.length, 1);
});
test('deux ordinateurs finissent toujours, et Amiral bat Matelot en moyenne', () => {
  const avg = strong => {
    let total = 0;
    for (let g = 0; g < 150; g++) {
      const fleet = randomFleet(); const hits = []; let st, k = 0;
      // un seul tireur : après chaque raté, l'autre rate aussi
      do {
        st = replay([F, fleet], 0, hits);
        if (st.winner !== null) break;
        if (st.turn === 1) hits.push({ p: 1, c: [...Array(100).keys()].reverse().find(c => !st.marks[0][c]) });
        else { const c = botShot(st.marks[1], st.sunk[1], strong); assert.equal(st.marks[1][c], 0); hits.push({ p: 0, c }); k++; }
      } while (k < 101);
      assert.ok(k <= 100); total += k;
    }
    return total / 150;
  };
  const a = avg(true), m = avg(false);
  console.log('tirs moyens', a, m);
  assert.ok(a < m);
});
