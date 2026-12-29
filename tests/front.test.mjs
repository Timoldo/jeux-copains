import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES } from '../public/front/mots.js';
import { ALL, NOM, deal, same, replay, finie, pose } from '../public/front/regles.js';
const S = 'ABCDE-0', R = (n, l, seed = S, s = 0) => replay(n, seed, s, l.map(([p, v]) => ({ p, v })));
test('personnages : pas de doublon, noms assez courts, thèmes fournis', () => { const k = ALL.map(x => x.toLowerCase()); assert.deepEqual(k.filter((x, i) => k.indexOf(x) !== i), []); for (const x of ALL) assert.ok(x.length <= NOM && x === x.trim() && x, x); for (const t of THEMES) assert.ok(t.l.length >= 40, t.nom + t.l.length); });
test('tirage : le même partout, sans répétition d’une manche à l’autre', () => { const all = [0, 1, 2, 3, 4].flatMap(r => deal(8, 'ABCDE-' + r, 5)); assert.equal(new Set(all).size, 40); assert.deepEqual(deal(4, S, -1), deal(4, S, -1)); });
test('propositions : accents, articles, petites fautes', () => { for (const [a, b] of [['napoleon bonaparte', 'Napoléon Bonaparte'], ['schtroumpfette', 'La Schtroumpfette'], ['Zinedine Zidanne', 'Zinédine Zidane'], ['et', 'E.T.'], ['jeanne darc', "Jeanne d'Arc"], ['spiderman', 'Spider-Man']]) assert.ok(same(a, b), a); for (const [a, b] of [['Thor', 'Néron'], ['', 'Thor'], ['Mario', 'Wario'], ['Ken', 'Yen']]) assert.ok(!same(a, b), a); });
test('écrit : oui garde la main, trois de suite au plus, non la passe', () => {
  let l = [[0, 'mhe-1']]; assert.equal(R(3, [[1, 'mhe-1']]).phase, 'm'); let s = R(3, l); assert.deepEqual([s.phase, s.player, s.k], ['j', 0, 1]);
  assert.equal(R(3, [...l, [1, 'q1.moi ?']]).count, 1, 'hors tour'); l.push([0, 'q1.Vivant ?']); assert.equal(R(3, [...l, [0, 'r2.o']]).count, 2, 'on ne se répond pas'); assert.equal(R(3, [...l, [0, 'q2.Encore ?']]).count, 2);
  l.push([1, 'r2.o'], [2, 'r2.n']); s = R(3, l); assert.deepEqual([s.player, s.streak, s.count], [0, 1, 3]); // la deuxième réponse arrive trop tard
  l.push([0, 'q3.A'], [1, 'r4.s']); assert.equal(R(3, l).player, 0); l.push([0, 'q5.B'], [2, 'r6.o'], [0, 'q7.C'], [2, 'r8.o']); assert.equal(R(3, l).player, 1); l.push([1, 'q9.D'], [0, 'r10.n']); assert.equal(R(3, l).player, 2);
});
test('trouver, se tromper, jugement des amis, fin et gagnant', () => {
  const c = deal(3, S, -1); let l = [[0, 'mhe-1'], [0, 'g1.Personne du tout']]; assert.equal(R(3, l).ask.guess, true); assert.equal(R(3, [...l, [1, 'r2.s']]).count, 2); l.push([1, 'r2.n']); assert.equal(R(3, l).player, 1);
  l.push([1, 'g3.' + c[1]]); let s = R(3, l); assert.deepEqual([s.found, s.player, s.over], [[1], 2, false]); l.push([2, 'g4.surnom'], [1, 'r5.o']); s = R(3, l); assert.deepEqual([s.found, s.over, s.winner], [[1, 2], true, 1]);
  assert.equal(finie({ starter: 0, rounds: { 0: { setup: ['3'], moves: l.map(([p, v]) => ({ p, v })) } } }, 'ABCDE'), true); assert.equal(finie({ starter: 0, rounds: { 0: { setup: ['3'], moves: [{ p: 0, v: 'mhe-1' }] } } }, 'ABCDE'), false); for (const x of [null, {}, { rounds: 3 }, { rounds: [{ setup: ['99'] }] }]) assert.equal(finie(x, 'ABCDE'), false);
  s = R(2, [[0, 'mhe-1'], [0, 'x1']]); assert.deepEqual([s.over, s.winner], [true, null]);
});
test('oral, et personnages choisis pour le voisin', () => {
  let l = [[0, 'mco2'], [2, 'cTata Jeanne'], [0, 'c  Le  prof ']]; let s = R(3, l); assert.deepEqual([s.phase, s.cards, s.wait], ['c', ['Tata Jeanne', 'Le prof', null], [1]]); assert.equal(R(3, [...l, [0, 'cAutre']]).count, 3); l.push([1, 'cZorro']); s = R(3, l, S, 1); assert.deepEqual([s.phase, s.player, s.k], ['j', 1, 4]);
  assert.equal(R(3, [...l, [1, 'q4.écrit ?']], S, 1).count, 4); l.push([1, 'n4'], [2, 'f5'], [0, 'f5']); s = R(3, l, S, 1); assert.deepEqual([s.found, s.player], [[2], 0]);
});
test('absents : tour passé, sortis au bout de deux fois, la partie finit toujours', () => {
  let l = [[0, 'mhe-1'], [0, 'n1'], [1, 'a1.0']]; let s = R(3, l); assert.deepEqual([s.player, s.out[0]], [1, false]); l.push([1, 'q2.x'], [2, 'r3.n'], [2, 'q4.x'], [1, 'r5.n'], [1, 'a6.0']); s = R(3, l); assert.deepEqual([s.out[0], s.player], [true, 1]); assert.equal(R(3, [[1, 'a0.0']]).phase, 'j'); assert.equal(R(3, [[0, 'mce-1'], [1, 'a1.0']]).cards.filter(Boolean).length, 1);
  assert.equal(R(2, [[0, 'mhe-1'], [1, 'a1.0'], [1, 'a2.1'], [1, 'q2.x'], [1, 'x3']]).over, true);
});
test('coups abîmés sans effet', () => { assert.equal(replay(2, S, 0, [null, 3, {}, { p: 9, v: 'x' }, { p: 0, v: '' }, { p: 0, v: 'mzz9' }, { p: 0, v: 'mhe9' }, { p: 0, v: 7 }]).count, 0); assert.equal(R(3, [[0, 'mhe-1'], [0, 'q1.' + 'a'.repeat(91)], [0, 'q1'], [0, 'c'], [1, 'a1.1'], [1, 'a1.7']]).count, 1); });
test('inclinaison : sol, plafond, droit, sens de lecture', () => { const z = (b, g) => Math.round(pose(b, g).haut * 10) / 10; assert.equal(z(0, 0), 1); assert.equal(z(180, 0), -1); assert.equal(z(90, 0), 0); assert.ok(pose(0, -89).x > .9); assert.ok(pose(0, 89).x < -.9); });
