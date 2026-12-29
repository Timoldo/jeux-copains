import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLES, JUMPS, FULL, FIGURES, start, apply, legal, solve } from '../public/billes/regles.js';
test('plateau anglais', () => { assert.equal(HOLES.length, 33); assert.equal(FULL.length, 32); assert.equal(JUMPS.length, 76); assert.equal(legal(start('full')).length, 4); });
test('saut : tout droit, par-dessus une bille, dans un trou', () => {
  const s = start('full'), n = apply(s, '22.24'); assert.deepEqual([n.has(22), n.has(23), n.has(24), n.size], [false, false, true, 31]); assert.equal(s.size, 32);
  for (const v of ['24.22', '16.24', '23.24', '2.16', '20.22', '0.2', 'x', '']) assert.equal(apply(s, v), null, v);
});
test('chaque départ peut finir à une seule bille', () => { for (const m of ['full', ...FIGURES.keys()]) { let s = start(m); assert.ok([...s].every(h => HOLES.includes(h))); const { path } = solve(s, 300000); assert.ok(path, String(m)); for (const v of path) s = apply(s, v); assert.equal(s.size, 1); } });
test('impossible : dit seulement quand c’est vrai', () => { assert.ok(solve(new Set([2, 46])).stuck); assert.ok(solve(new Set([23, 24])).path); });
