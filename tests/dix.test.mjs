import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN, MAX, LOCAL, TEXTE, passages, gain, notes, propre, replay, finie } from '../public/dix/regles.js';
import { IDEES, panier } from '../public/dix/idees.js';
import rules from '../public/dix/aide.js';

// joue des coups [joueur, texte] depuis le début, à l'écrit
const jeu = (n, coups, starter = 0, mode = 'mE') => replay(n, starter, 'g', [[0, mode], ...coups].map(([p, v]) => ({ p, v })));
// partie entière : chaque joueur répond note + ecart(joueur), ramené entre 0 et 10
function entiere(n, seed, starter = 0, ecart = () => 0, mode = 'mE') {
  const moves = [{ p: 0, v: mode }]; let st;
  for (let k = 0; k < 500; k++) {
    st = replay(n, starter, seed, moves); if (st.over) return { st, moves };
    if (st.phase === 's') moves.push({ p: st.judge, v: `s${st.turn}.u.${mode === 'mE' ? 'il ronfle' : ''}` });
    else { const p = st.guesses.findIndex((v, i) => v === null && i !== st.judge); moves.push({ p, v: `g${st.turn}.${Math.max(0, Math.min(10, st.note + ecart(p)))}` }); }
  }
  throw new Error('partie sans fin');
}

test('notes : variées, de 0 à 10, identiques sur tous les téléphones', () => {
  const seen = new Set();
  for (let n = MIN; n <= LOCAL; n++) for (let s = 0; s < 60; s++) {
    const l = notes(n, `K7PX2-${s}`); assert.deepEqual(l, notes(n, `K7PX2-${s}`)); assert.equal(l.length, n * passages(n));
    l.forEach((v, i) => { assert.ok(Number.isInteger(v) && v >= 0 && v <= 10); seen.add(v); if (i) assert.notEqual(v, l[i - 1]); if (i >= n) assert.notEqual(v, l[i - n]); });
  }
  assert.equal(seen.size, 11);
});
test('points : 3, 2, 1, 0, et un point au juge par joueur à un près', () => {
  assert.deepEqual([0, 1, 2, 3, 10].map(gain), [3, 2, 1, 0, 0]);
  const N = notes(5, 'g')[0], s = N <= 5 ? 1 : -1, st = jeu(5, [[0, 's0.e.elle ronfle'], [1, 'g0.' + N], [2, 'g0.' + (N + s)], [3, 'g0.' + (N + 2 * s)], [4, 'g0.' + (N + 3 * s)]]);
  assert.deepEqual(st.scores, [2, 3, 2, 1, 0]); assert.equal(st.turn, 1); assert.equal(st.judge, 1); assert.deepEqual(st.rank, [2, 1, 2, 4, 5]); assert.deepEqual(st.order, [1, 0, 2, 3, 4]);
  assert.deepEqual(st.log[0], { judge: 0, note: N, text: 'elle ronfle', fem: true, guesses: [null, N, N + s, N + 2 * s, N + 3 * s], points: [2, 3, 2, 1, 0], skipped: false });
});
test('de 2 à 10 joueurs : chacun est juge autant de fois, la partie finit', () => {
  for (let n = MIN; n <= LOCAL; n++) for (const starter of [0, n - 1]) {
    const { st } = entiere(n, 'p' + n, starter), t = passages(n); assert.equal(st.log.length, n * t); assert.equal(st.log[0].judge, starter);
    for (let p = 0; p < n; p++) assert.equal(st.log.filter(l => l.judge === p).length, t);
    assert.deepEqual(st.scores, Array(n).fill(t * (n - 1) * 4)); assert.ok(st.rank.every(r => r === 1));
  }
  assert.deepEqual([2, 3, 4, 5, 8].map(passages), [3, 2, 2, 1, 1]);
});
test('mode : seul le premier joueur choisit ; à l’oral la phrase reste vide', () => {
  assert.equal(replay(3, 0, 'g', [{ p: 1, v: 'mO' }]).phase, 'm'); assert.equal(replay(3, 0, 'g', [{ p: 0, v: 'a0.m' }]).phase, 'm');
  assert.equal(jeu(3, [[0, 's0.u.']]).phase, 's'); // à l'écrit, il faut une phrase
  const o = jeu(3, [[0, 's0.u.blabla']], 0, 'mO'); assert.equal(o.phase, 'g'); assert.equal(o.text, '');
  const a = replay(3, 0, 'g', [{ p: 2, v: 'a0.m' }]); assert.equal(a.phase, 's'); assert.equal(a.oral, false); assert.ok(a.missed[0]);
});
test('coups invalides ou hors tour : ignorés', () => {
  const st = jeu(3, [[1, 's0.u.non'], [0, 'g0.5'], [0, 's1.u.trop tôt'], [0, 's0.x.non'], [0, 's0.u.' + 'a'.repeat(TEXTE + 1)], [0, 's0.u.   ']]); assert.equal(st.phase, 's'); assert.equal(st.count, 1);
  const g = jeu(3, [[0, 's0.u. il   ronfle\n fort '], [0, 'g0.5'], [1, 'g0.11'], [1, 'g0.-1'], [1, 'g1.4'], [1, 'g0.05'], [1, 'g0.4'], [1, 'g0.6'], [0, 's0.u.encore']]);
  assert.equal(g.text, 'il ronfle fort'); assert.deepEqual(g.guesses, [null, 4, null]); assert.equal(g.count, 3); assert.equal(propre(' a \n b '), 'a b');
  for (const m of [null, undefined, 5, 'x', {}, { p: 9, v: 'mE' }, { p: -1, v: 'mE' }, { p: 0.5, v: 'mE' }, { p: '0', v: 'mE' }, { p: 0 }, { p: 0, v: 3 }, { p: 0, v: 'a99999999999999999999.j' }]) assert.equal(replay(3, 0, 'g', [m]).count, 0);
  for (const l of [null, undefined, {}, 'abc']) assert.equal(replay(2, 1, 'g', l).phase, 'm');
  const { st: fin, moves } = entiere(3, 'z'); assert.equal(replay(3, 0, 'z', [...moves, { p: 0, v: 'g6.3' }, { p: 1, v: 'a6.j' }]).count, fin.count); // après la fin
});
test('absent : son tour et sa réponse sont sautés, sans bloquer', () => {
  assert.equal(jeu(3, [[0, 'a0.j']]).turn, 0); // pas soi-même
  let st = jeu(3, [[1, 'a0.j']]); assert.equal(st.turn, 1); assert.equal(st.judge, 1); assert.deepEqual(st.scores, [0, 0, 0]); assert.ok(st.log[0].skipped);
  st = jeu(3, [[1, 'a0.j'], [2, 'a0.j']]); assert.equal(st.turn, 1); // annoncé deux fois : une seule compte
  const N = notes(3, 'g')[0];
  st = jeu(3, [[0, 's0.u.il ronfle'], [2, 'a0.0'], [2, 'a0.2'], [2, 'a0.7'], [2, 'a0.1'], [1, 'g0.3'], [2, 'g0.' + N]]);
  assert.equal(st.turn, 1); assert.deepEqual(st.scores, [1, 0, 3]); assert.ok(st.missed[1]); assert.deepEqual(st.log[0].guesses, [null, null, N]);
  st = jeu(2, [[0, 's0.u.il ronfle'], [0, 'a0.1']]); assert.equal(st.turn, 1); assert.deepEqual(st.scores, [0, 0]);
});
test('finie : dernière manche commencée, sans jamais lever d’erreur', () => {
  const room = r => { const { moves } = entiere(4, `ABCDE-${r}`, (1 + r) % 4); return { setup: r ? undefined : ['4'], moves }; };
  const d = { starter: 1, players: {}, rounds: { 0: room(0) } }; assert.equal(finie(d, 'ABCDE'), true);
  assert.equal(finie({ ...d, want: { 0: 1 } }, 'ABCDE'), true);
  assert.equal(finie({ ...d, rounds: { 0: { setup: { 0: '4' }, moves: { ...d.rounds[0].moves } } } }, 'ABCDE'), true); // objets au lieu de listes
  assert.equal(finie({ ...d, rounds: [room(0), { moves: room(1).moves.slice(0, 5) }] }, 'ABCDE'), false); assert.equal(finie({ ...d, rounds: [room(0), room(1)] }, 'ABCDE'), true);
  assert.equal(finie({ ...d, rounds: { 0: { setup: ['4'] } } }, 'ABCDE'), false);
  for (const x of [null, undefined, 3, {}, { rounds: null }, { rounds: {} }, { rounds: { 0: {} } }, { rounds: { 0: { setup: ['99'], moves: 4 } } }, { starter: 'x', rounds: { 0: { setup: ['3'], moves: [null, 2] } } }]) assert.equal(finie(x, 'ABCDE'), false);
});
test('idées : nombreuses, uniques, au bon format', () => {
  const l = IDEES.flat(); assert.ok(l.length >= 120, l.length); assert.equal(new Set(l).size, l.length); assert.equal(IDEES.length, 3); assert.ok(IDEES.every(p => p.length >= 40));
  for (const t of l) { assert.ok(t.length + 5 <= TEXTE && t === propre(t) && !/^(il|elle)\b|[.'0-9]/.test(t), t); }
  assert.deepEqual([10, 7, 6, 4, 3, 0].map(panier), [0, 0, 1, 1, 2, 2]);
});
test('aide : commence par le but', () => assert.ok(rules.startsWith('<h3>Le but</h3>')));
