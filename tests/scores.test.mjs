import test from 'node:test';
import assert from 'node:assert/strict';
import { total, ranking, reached, hold, calc, propose, clean, summary } from '../public/scores/regles.js';
const g = (log = [], o = {}) => ({ players: [{ n: 'A', c: 0 }, { n: 'B', c: 1 }, { n: 'C', c: 2 }], start: 0, target: 0, low: false, step: 1, log: log.map(([p, v]) => ({ p, v })), ...o }), vals = (...a) => propose(g(...a), 0).map(x => x.v);
test('totaux et classement, ex æquo, moins de points gagne', () => { const x = g([[0, 5], [1, 7], [0, 2], [2, -3]]); assert.equal(total(x, 0), 7); assert.deepEqual(ranking(x).map(r => [r.p, r.rank]), [[0, 1], [1, 1], [2, 3]]); assert.equal(ranking({ ...x, low: true })[0].p, 2); assert.equal(summary(x), '1. A : 7\n1. B : 7\n3. C : -3'); });
test('appui long : de plus en plus vite, sur des comptes ronds', () => { const l = []; let s = 0; for (let k = 0; k < 40; k++) l.push(s = hold(s, k, 1)); assert.deepEqual(l.slice(0, 11), [1, 2, 3, 4, 5, 6, 7, 8, 10, 15, 20]); assert.ok(l.at(-1) > 500); assert.ok(l.slice(8).every(x => x % 5 === 0)); assert.equal(hold(0, 0, 100), 100); });
test('propositions : habitudes, objectif, ordre de grandeur', () => {
  for (const x of [[], [[[0, 1]]], [[[1, 40], [2, 40], [1, 25]], { target: 500 }]]) { const v = vals(...x); assert.equal(v.length, 8); assert.equal(new Set(v).size, 8); assert.ok(!v.includes(0)); }
  assert.ok(vals([[1, 162], [2, 162], [1, 82]]).includes(162)); assert.ok(vals([[1, 162], [2, 162], [1, 82]]).includes(82)); assert.ok(Math.max(...vals([[1, 1], [2, 2], [1, 1]])) <= 25); assert.ok(vals([[1, 1000], [2, 500]]).filter(v => v >= 100).length >= 7);
  assert.deepEqual(propose(g([[0, 63]], { target: 100 }), 0)[0], { v: 37, label: 'Arriver à 100' }); assert.ok(!propose(g([[0, 120]], { target: 100 }), 0).some(x => x.label)); assert.ok(vals([], { start: 501, target: 0 }).length === 8);
  const dart = propose(g([[0, -60]], { start: 501, target: 1 }), 0); assert.equal(dart[0].v, -440); assert.ok(dart.every(x => x.v < 0));
});
test('objectif dans les deux sens, calcul, données abîmées', () => { assert.ok(reached({ start: 0, target: 10 }, 12)); assert.ok(!reached({ start: 0, target: 0 }, 12)); assert.ok(reached({ start: 20, target: 1 }, 0)); assert.equal(calc('10+5+3'), 18); assert.equal(calc('10+'), 10); assert.equal(calc(''), 0); for (const x of [null, {}, { players: [] }, { players: 3, log: [] }]) assert.equal(clean(x), null); assert.deepEqual(clean({ players: [{}], log: [{ p: 0, v: 2 }, { p: 4, v: 1 }, { p: 0, v: 'x' }, null] }).log, [{ p: 0, v: 2 }]); });
