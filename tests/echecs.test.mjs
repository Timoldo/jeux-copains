import test from 'node:test';
import assert from 'node:assert/strict';
import { replay, permis, enFrancais, traduire, depuisPlacement, versFen, tourner, probleme, DEBUT } from '../public/echecs/regles.js';
import { chances, note } from '../public/echecs/moteur.js';
const J = (l, s = 0) => l.map((v, i) => ({ p: (i + s) % 2, v }));
test('mat, abandon, et coups refusés', () => {
  let r = replay(1, J(['f2f3', 'e7e5', 'g2g4', 'd8h4'], 1)); assert.deepEqual([r.over, r.winner, r.raison], [true, 0, 'mat']);
  r = replay(0, [{ p: 1, v: 'e7e5' }, { p: 0, v: 'e2e5' }, { p: 0, v: null }, { p: 0, v: 'e2e4<' }, { p: 0, v: 'e2e4' }, { p: 0, v: 'd2d4' }, { p: 1, v: 'e7e5' }]); assert.deepEqual(r.faits, ['e2e4', 'e7e5']); assert.equal(r.turn, 0);
  r = replay(0, [{ p: 0, v: 'e2e4' }, { p: 0, v: 'x' }, { p: 1, v: 'e7e5' }]); assert.deepEqual([r.winner, r.raison, r.faits.length], [1, 'abandon', 1]); assert.equal(replay(0, [{ p: 5, v: 'x' }]).over, false);
});
test('égalités', () => {
  assert.equal(replay(0, J(['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8'])).raison, 'repetition');
  assert.equal(replay(0, [{ p: 0, v: 'b5b6' }], 'k7/8/8/1Q6/8/8/8/K7 w - - 0 1').raison, 'pat'); assert.equal(replay(0, [], '8/8/8/8/8/8/k7/2K5 w - - 0 1').raison, 'materiel');
});
test('promotion, roque et prise en passant', () => {
  assert.ok(permis('8/P7/8/8/8/8/k7/2K5 w - - 0 1').promo.has('a7a8')); assert.equal(replay(0, [{ p: 0, v: 'a7a8n' }], '8/P7/8/8/8/8/k7/2K5 w - - 0 1').pieces.a8, 'wn'); assert.equal(replay(0, [{ p: 0, v: 'a7a8' }], '8/P7/8/8/8/8/k7/2K5 w - - 0 1').faits.length, 0);
  assert.deepEqual(permis('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1').l.e1.filter(k => /[cg]1/.test(k)).sort(), ['c1', 'g1']); assert.equal(replay(0, J(['e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6'])).pieces.d5, undefined);
});
test('français', () => { assert.equal(enFrancais('Qxf7#'), 'Dxf7#'); assert.equal(enFrancais('a8=N+'), 'a8=C+'); assert.deepEqual(traduire(DEBUT, ['g1f3', 'b8c6', 'zzz']), ['Cf3', 'Cc6']); });
test('position posée à la main', () => {
  const p = depuisPlacement(DEBUT.split(' ')[0]); assert.equal(versFen(p, 'w'), DEBUT); assert.equal(probleme(p, 'w'), ''); let t = p; for (let i = 0; i < 4; i++) t = tourner(t); assert.deepEqual(t, p); assert.equal(tourner(p).a8, 'wr');
  assert.match(probleme({ e1: 'wk' }, 'w'), /roi/); assert.match(probleme({ e1: 'wk', e8: 'bk', a8: 'wp' }, 'w'), /pion/i); assert.match(probleme({ e1: 'wk', e8: 'bk', e5: 'wr' }, 'w'), /Noirs/); assert.equal(probleme({ e1: 'wk', e8: 'bk', e5: 'wr' }, 'b'), ''); assert.equal(versFen({ e1: 'wk', h1: 'wr', e8: 'bk' }, 'b'), '4k3/8/8/8/8/8/8/4K2R b K - 0 1');
});
test('barre', () => { assert.equal(chances({ cp: 0 }), 50); assert.ok(chances({ cp: 300 }) > 70); assert.equal(chances({ mat: -2 }), 0); assert.equal(note({ cp: -130 }), '−1,3'); assert.equal(note({ mat: -3 }), 'M3'); });
