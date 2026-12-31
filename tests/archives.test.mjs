import test from 'node:test';
import assert from 'node:assert/strict';
import { finie, manche } from '../public/tricheur/fini.js';
import * as bn from '../public/bataille/engine.js';
import * as p4 from '../public/puissance-4/regles.js';
import * as ech from '../public/echecs/regles.js';
import * as oth from '../public/othello/regles.js';
import * as mm from '../public/mastermind/regles.js';
import * as qui from '../public/qui-est-ce/regles.js';
import * as las from '../public/laser/regles.js';
import * as des from '../public/dessin/regles.js';
import * as dek from '../public/dekal/regles.js';
import * as mini from '../public/miniville/regles.js';
import { JEUX } from '../public/jeux.js';
const CODE = 'ABCDE', who = n => Array.from({ length: n }, (_, i) => ({ id: 'x' + i, name: 'J' + i }));
// joue jusqu'au bout : state(coups) relit les règles, choose(état) donne [place, coup]
function finish(state, choose, moves = []) { let st; while (!(st = state(moves)).over) { const [p, v] = choose(st); moves.push({ p, v }); assert.ok(moves.length < 3000); } return moves; }
// chaque fabrique donne une manche r finie, pour un salon où `starter` commence la manche 0
const duo = (game, setup, play) => ({ game, n: 2, make: (r, s) => { const S = setup?.(), moves = play((s + r) % 2, S); return { ...S && { setup: S }, moves }; } });
const group = (game, n, play) => ({ game, n, make: (r, s) => ({ moves: play(n, (s + r) % n, `${CODE}-${r}`) }) });
const ALL = [
  { game: undefined, n: 2, make(r, s) {
    const f = [bn.randomFleet(), bn.randomFleet()], shots = []; let st;
    while ((st = bn.replay(f, (s + r) % 2, shots)).winner === null) shots.push({ p: st.turn, c: bn.botShot(st.marks[1 - st.turn], st.sunk[1 - st.turn], true) });
    return { fleets: f.map(bn.encode), shots };
  } },
  duo('puissance-4', null, s => finish(m => p4.replay(s, m), st => [st.turn, String(p4.botMove(st.board, st.turn))])),
  duo('echecs', null, s => finish(m => ech.replay(s, m), st => { const l = Object.entries(ech.permis(st.fen).l).flatMap(([a, b]) => b.map(c => a + c)), v = l[Math.floor(Math.random() * l.length)]; return [st.turn, Math.random() < .01 ? 'x' : v + (ech.permis(st.fen).promo.has(v) ? 'q' : '')]; })),
  duo('othello', null, s => finish(m => oth.replay(s, m), st => [st.turn, String(oth.botMove(st.board, st.turn))])),
  duo('mastermind', () => [mm.randomCode(), mm.randomCode()], (s, S) => finish(m => mm.replay(s, m, S), st => [st.turn, mm.botMove(st.tries[st.turn], true)])),
  duo('qui-est-ce', () => ['3', '17'], (s, S) => finish(m => qui.replay(s, m, S), st => [st.turn, qui.botMove(st.up[st.turn], true)])),
  duo('laser', () => [las.encode(las.randomMine()), las.encode(las.randomMine())], (s, S) => finish(m => las.replay(s, m, S), st => [st.turn, st.count < 6 ? 's' + st.count : 'g' + S[1 - st.turn]])),
  ...[2, 3, 8].map(n => group('dessin', n, (n, s, seed) => finish(m => des.replay(n, s, seed, m), st => st.phase === 'choose' ? [st.drawer, 'w0'] : [(st.drawer + st.found.length + 1) % n, `g${st.turn}:40:${st.word}`]))),
  ...[2, 5].map(n => group('dekal', n, (n, s, seed) => finish(m => dek.replay(n, s, seed, m), st => { const p = st.phase === 't' ? st.player : st.holes.indexOf(null); return [p, dek.botMove(st, p)]; }))),
  ...[2, 4].map(n => group('miniville', n, (n, s) => finish(m => mini.replay(n, s, m), st => [st.player, mini.botMove(st, true)]))),
];
const room = (g, starter, rounds) => { if (g.game && ['dessin', 'dekal', 'miniville'].includes(g.game)) rounds = { ...rounds, 0: { ...rounds[0], setup: { 0: String(g.n) } } }; return { ...g.game && { game: g.game }, starter, players: who(g.n), createdAt: 1, rounds }; };
const cut = R => { const k = R.shots ? 'shots' : 'moves'; return { ...R, [k]: R[k].slice(0, -1) }; };

test('tous les jeux à plusieurs sont vérifiés', () => {
  const known = new Set(ALL.map(g => g.game || 'bataille')); for (const j of JEUX) if (!j.solo && !['pendu', 'imposteur', 'dix', 'front'].includes(j.id)) assert.ok(known.has(j.id), j.id);
});
for (const g of ALL) test(`${g.game || 'bataille'} à ${g.n} : finie, pas finie, revanche`, async () => {
  const is = (d, v, why) => finie(d, CODE).then(x => assert.equal(x, v, why));
  for (const s of [0, 1]) {
    const a = g.make(0, s), b = g.make(1, s), all = Object.fromEntries(who(g.n).map((_, i) => [i, 1]));
    await is(room(g, s, { 0: a }), true, 'finie'); await is(room(g, s, { 0: cut(a) }), false, 'un coup manque'); await is(room(g, s, {}), false, 'vide');
    await is(room(g, s, [a, b]), true, 'manche 1 finie'); await is(room(g, s, { 0: a, 1: cut(b) }), false, 'manche 1 en cours');
    const half = { ...b.setup && { setup: { 0: b.setup[0] } }, ...b.fleets && { fleets: { 0: b.fleets[0] } } };
    await is({ ...room(g, s, { 0: a, 1: half }), want: { 0: 1 } }, true, 'revanche voulue par un seul');
    await is({ ...room(g, s, { 0: a, 1: half }), want: all }, false, 'revanche acceptée par tous');
    await is({ ...room(g, s, { 0: a, 1: b }), want: all }, true, 'revanche finie');
    // hors tour ou inventé : ignoré, comme dans le jeu
    const k = a.shots ? 'shots' : 'moves', junk = a.shots ? { p: 5, c: 999 } : { p: 7, v: '<b>' }; await is(room(g, s, { 0: { ...a, [k]: [junk, ...a[k]] } }), true, 'coup inventé');
  }
});
test('les jeux de groupe disent eux-mêmes si la partie est finie', async () => { for (const id of ['pendu', 'imposteur', 'dix', 'front']) assert.equal(typeof (await import(`../public/${id}/regles.js`)).finie, 'function', id); });
test('données bizarres : jamais d’erreur, jamais finie', async () => {
  const warn = console.warn; console.warn = () => {};
  for (const d of [null, undefined, 3, 'x', {}, { game: '../../x' }, { game: 'inconnu' }, { game: 'constructor' }, { game: 7 }, { game: 'klondike', players: who(2) }]) assert.equal(await finie(d, CODE), false);
  for (const g of ALL) for (const rounds of [null, 'x', 5, [null], { 0: 'x' }, { 0: { moves: 'abc', shots: 'abc', setup: 'zz', fleets: 4 } }, { 0: { moves: [null, 1], shots: [1], setup: { 0: 99 } } }, { x: { moves: [1] } }, { 0: { setup: { 0: '2' }, moves: [{}, { p: 'a', v: {} }] } }])
    for (const players of [undefined, [], who(g.n)]) assert.equal(await finie({ game: g.game, starter: 0, players, rounds }, CODE), false, `${g.game} ${JSON.stringify(rounds)}`);
  console.warn = warn;
});
test('manche regardée', () => {
  assert.equal(manche({}), 0); assert.equal(manche({ rounds: [{ moves: [1] }, null, { moves: [1] }] }), 2); assert.equal(manche({ rounds: { 0: { moves: [1] }, 1: { setup: ['a'] } }, want: { 1: 1 } }), 0);
  assert.equal(manche({ want: [2, 2, 1] }, 3), 1);
});
