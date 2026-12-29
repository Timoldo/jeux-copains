import test from 'node:test';
import assert from 'node:assert/strict';
import { MOTS } from '../public/dessin/mots.js';
import { replay, choices, plain, pack, unpack, laps } from '../public/dessin/regles.js';
const m = (p, v) => ({ p, v });

test('mots : pas de doublon, trois choix jamais répétés dans une partie', () => {
  assert.equal(new Set(MOTS.map(plain)).size, MOTS.length); assert.ok(MOTS.every(plain));
  for (let n = 2; n <= 8; n++) { const l = Array.from({ length: n * laps(n) }, (_, t) => choices('ABCDE-0', t)).flat(); assert.equal(new Set(l).size, l.length); assert.ok(l.every(Boolean)); }
  assert.notDeepEqual(choices('ABCDE-0', 0), choices('ABCDE-1', 0));
});
test('réponses : accents, articles, pluriels', () => {
  for (const [a, b] of [['Une Étoile', 'étoile'], ['ETOILES', 'étoile'], ['l’œuf', 'œuf'], ['arc en ciel', 'arc-en-ciel'], ['le père noel', 'père noël'], ["l'ours", 'ours']]) assert.equal(plain(a), plain(b));
  assert.notEqual(plain('chat'), plain('chien'));
});
test('points du dessin', () => { for (const [x, y] of [[0, 0], [511, 511], [37, 402]]) assert.deepEqual(unpack(pack(1, 2) + pack(x, y), 1), [x, y]); });
test('un tour : dessin, propositions, points, dessinateur suivant', () => {
  const S = 'ABCDE-0', w = choices(S, 0)[1], P = pack(5, 5), l = [m(0, 'w1'), m(1, 'w0'), m(0, 's00' + P), m(1, 's00' + P), m(0, 'c' + P + P), m(0, 's31' + P), m(0, 'u'), m(0, 'c<b'), m(0, 'g0:80:' + w), m(1, 'g0:80:zzz'), m(1, 'g1:80:' + w)];
  let st = replay(3, 0, S, l); assert.equal(st.phase, 'draw'); assert.equal(st.strokes.length, 1); assert.equal(st.strokes[0].d.length, 9); assert.equal(st.feed.length, 1); assert.equal(st.resets, 1);
  l.push(m(2, 'g0:40:' + w.toUpperCase())); st = replay(3, 0, S, l); assert.deepEqual(st.scores, [0, 0, 10]);
  st = replay(3, 0, S, [...l, m(1, 'g0:999:' + w)]); assert.deepEqual(st.scores, [10, 15, 10]); assert.equal(st.turn, 1); assert.equal(st.drawer, 1); assert.equal(st.last.word, w);
  st = replay(3, 0, S, [...l, m(0, 'f0'), m(1, 'f0')]); assert.deepEqual(st.scores, [5, 0, 10]); assert.equal(st.turn, 1); // fin annoncée deux fois : une seule compte
});
test('fin de partie, messages abîmés', () => {
  for (let n = 2; n <= 8; n++) { const l = Array.from({ length: n * laps(n) }, (_, t) => m(0, 'f' + t)); const st = replay(n, 1, 'X', l); assert.ok(st.over); assert.equal(replay(n, 1, 'X', l.slice(1)).turn, 0); }
  assert.equal(replay(2, 0, 'X', [m(9, 'w0'), m('0', 'w0'), m(0, 'w3'), m(0, ''), { p: 0 }]).phase, 'choose');
});
