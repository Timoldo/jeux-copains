import test from 'node:test';
import assert from 'node:assert/strict';
import { PAIRS } from '../public/imposteur/mots.js';
import { MIN, MAX, LONG, impostors, deal, replay, local, betrays, won, finie } from '../public/imposteur/regles.js';
const A = 'ABCDE-0', range = n => Array.from({ length: n }, (_, i) => i);
// rejoue jusqu'à la fin ; vote(st, p) choisit la cible de p, tour après tour
function game(n, seed, vote, mode = 'e') {
  const moves = [{ p: 0, v: 'm' + mode }]; let st;
  while (!(st = replay(n, seed, moves)).over) { assert.ok(moves.length < 900); const p = st.wait[0]; moves.push({ p, v: st.phase === 'v' ? `v${st.tour}.${vote(st, p)}` : mode === 'e' ? `i${st.tour}.zzz ${p}` : `p${st.tour}` }); }
  return { st, moves };
}
const target = bad => (st, p) => st.order.find(q => q !== p && !st.out[q] && st.bad[q] === bad) ?? st.order.find(q => q !== p && !st.out[q]);
const same = q => (st, p) => p === q ? st.order.find(x => x !== p && !st.out[x]) : q;

test('mots : au moins 200 paires, propres, sans doublon', () => {
  assert.ok(PAIRS.length >= 200, String(PAIRS.length)); const seen = new Set();
  for (const pair of PAIRS) { assert.equal(pair.length, 2, String(pair)); for (const w of pair) { assert.ok(w && w === w.trim() && w.length <= 20 && /^[A-ZÀ-ÖŒÂ]/.test(w), w); assert.ok(!seen.has(w.toLowerCase()), 'doublon : ' + w); seen.add(w.toLowerCase()); } assert.ok(!betrays(pair[0], pair[1]) && !betrays(pair[1], pair[0]), String(pair)); }
});
test('tirage : le même partout, sans répétition de paire dans un salon, imposteur et premier variés', () => {
  for (const n of [3, 5, 6, 8, 10]) {
    const pairs = new Set(), bad = new Set(), first = new Set(); let start = 0, swap = 0;
    for (let r = 0; r < PAIRS.length; r++) {
      const d = deal(n, `K7PX2-${r}`); assert.deepEqual(d, deal(n, `K7PX2-${r}`)); assert.deepEqual([...d.order].sort((a, b) => a - b), range(n)); assert.equal(d.bad.filter(Boolean).length, n < 6 ? 1 : 2); assert.notEqual(d.good, d.odd);
      pairs.add([d.good, d.odd].sort().join()); d.bad.forEach((b, p) => b && bad.add(p)); first.add(d.order[0]); start += d.bad[d.order[0]]; swap += PAIRS.some(p => p[0] === d.good);
    }
    assert.equal(pairs.size, PAIRS.length); assert.equal(bad.size, n); assert.equal(first.size, n); const share = start / PAIRS.length, fair = impostors(n) / n; assert.ok(Math.abs(share - fair) < .12, `${n} : ${share}`); assert.ok(swap > PAIRS.length * .35 && swap < PAIRS.length * .65);
  }
  assert.notDeepEqual(range(5).map(r => deal(4, 'AAAAA-' + r).good), range(5).map(r => deal(4, 'BBBBB-' + r).good));
});
test('fins de partie de 3 à 8 joueurs', () => {
  for (let n = MIN; n <= MAX; n++) for (const seed of ['ABCDE-0', 'ABCDE-1', 'ZZ9ZZ-4']) {
    const k = impostors(n); let g = game(n, seed, target(true)); assert.equal(g.st.win, 'innocents'); assert.equal(g.st.log.length, k); range(n).forEach(p => assert.equal(won(g.st, p), !g.st.bad[p]));
    g = game(n, seed, target(false), 'o'); assert.equal(g.st.win, 'imposteurs'); assert.equal(g.st.log.length, n - 2 * k); assert.equal(g.st.out.filter(Boolean).length, n - 2 * k); range(n).forEach(p => assert.equal(won(g.st, p), g.st.bad[p]));
    const extra = replay(n, seed, [...g.moves, { p: 0, v: 'v0.1' }]); assert.equal(extra.count, g.st.count);
  }
});
test('coups invalides, hors tour, doublés : ignorés', () => {
  const o = deal(4, A).order, w = replay(4, A, []).words; let l = [null, 3, {}, { p: 0 }, { p: 0, v: 4 }, { p: 9, v: 'me' }, { p: 1, v: 'me' }, { p: 0, v: 'mx' }, { p: o[0], v: 'i0.trop tôt' }, { p: 0, v: 'v0.1' }]; assert.equal(replay(4, A, l).count, 0); assert.equal(replay(4, A, null).phase, 'm');
  l = [{ p: 0, v: 'me' }]; const no = (p, v) => assert.equal(replay(4, A, [...l, { p, v }]).count, replay(4, A, l).count, v), yes = (p, v) => { const c = replay(4, A, l).count; l.push({ p, v }); assert.equal(replay(4, A, l).count, c + 1, v); };
  no(0, 'mo'); no(o[1], 'i0.salut'); no(o[0], 'i1.salut'); no(o[0], 'i0.   '); no(o[0], 'p0'); no(o[0], 'i0.' + 'x'.repeat(LONG + 1)); no(o[0], `i0.un ${w[o[0]].toUpperCase()} !`); no(o[0], `v0.${o[1]}`); no(o[0], `a0.i.${o[0]}`); no(o[1], `a0.i.${o[2]}`); no(o[1], `a0.v.${o[0]}`); no(o[1], `a1.i.${o[0]}`);
  yes(o[0], 'i0.  bleu\n clair '); assert.equal(replay(4, A, l).clues[0].text, 'bleu clair'); yes(o[0], `a0.i.${o[1]}`); assert.equal(replay(4, A, l).clues[1].text, null); yes(o[2], 'i0.b'); no(o[2], 'i0.b'); yes(o[3], 'i0.<b>c</b>');
  const st = replay(4, A, l); assert.equal(st.phase, 'v'); assert.equal(st.wait.length, 4); no(o[0], `v0.${o[0]}`); no(o[0], 'v0.7'); no(o[0], `v1.${o[1]}`); no(o[0], 'i0.d'); yes(o[0], `v0.${o[1]}`); no(o[0], `v0.${o[2]}`); yes(o[1], `a0.v.${o[2]}`); no(o[2], `v0.${o[1]}`); yes(o[1], `v0.${o[0]}`); yes(o[3], `v0.${o[2]}`);
  const tie = replay(4, A, l); assert.equal(tie.tour, 1); assert.equal(tie.log[0].out, null); assert.equal(tie.phase, 'i'); assert.equal(tie.player, o[1]); assert.ok(tie.out.every(x => !x)); no(o[3], `v0.${o[1]}`);
});
test('un éliminé ne parle ni ne vote plus ; tous absents : personne ne sort', () => {
  const d = deal(5, A), q = d.bad.indexOf(false), l = [{ p: 0, v: 'mo' }]; let st; const go = v => { while ((st = replay(5, A, l)).tour === 0) l.push({ p: st.wait[0], v: st.phase === 'i' ? 'p0' : `v0.${v(st, st.wait[0])}` }); }; go(same(q));
  assert.equal(st.out[q], true); assert.equal(st.over, false); assert.equal(st.queue.length, 4); assert.ok(!st.queue.includes(q)); while ((st = replay(5, A, l)).phase === 'i') l.push({ p: st.player, v: 'p1' }); assert.ok(!st.wait.includes(q)); const c = st.count; assert.equal(replay(5, A, [...l, { p: q, v: `v1.${st.wait[0]}` }, { p: st.wait[0], v: `v1.${q}` }]).count, c);
  const m = [{ p: 1, v: 'a0.m.0' }]; while ((st = replay(3, A, m)).tour === 0) m.push({ p: (st.wait[0] + 1) % 3, v: `a0.${st.phase}.${st.wait[0]}` }); assert.equal(st.mode, 'e'); assert.equal(st.log[0].out, null);
});
test('indice qui contient le mot', () => {
  for (const [t, w] of [['Un café noir', 'Café'], ['CAFE', 'Café'], ['les thés', 'Thé'], ['oeufs durs', 'Œuf dur'], ['du pain-de-mie', 'Pain de mie'], ['des pommes', 'Pomme']]) assert.ok(betrays(t, w), t);
  for (const [t, w] of [['au théâtre', 'Thé'], ['ça se boit', 'Café'], ['le matin', 'Mer'], ['', 'Thé'], ['dormir', 'Or']]) assert.ok(!betrays(t, w), t);
});
test('un seul téléphone : 3 à 10 joueurs', () => {
  for (let n = 3; n <= 10; n++) {
    const s = Array(n).fill('s'), d = deal(n, A), bad = range(n).filter(p => d.bad[p]); let st = local(n, A, ['d', 'x0', ...s.slice(1)]); assert.equal(st.phase, 's'); assert.equal(st.player, n - 1);
    st = local(n, A, [...s, 's', 'd', 'x-', 'zz', null, 'd']); assert.equal(st.tour, 1); assert.equal(st.phase, 'v'); assert.equal(st.log[0].out, null);
    st = local(n, A, [...s, ...bad.flatMap(p => ['d', 'x' + p])]); assert.equal(st.win, 'innocents'); const l = [...s]; while (!(st = local(n, A, l)).over) l.push('d', 'x' + st.order.find(p => !st.out[p] && !st.bad[p])); assert.equal(st.win, 'imposteurs'); assert.equal(st.log.length, n - 2 * bad.length);
  }
});
test('finie : pour l’écran admin', () => {
  const { moves } = game(4, 'QWERT-0', target(true)), players = range(4).map(i => ({ id: 'x' + i, name: 'N' + i })), d = { starter: 0, players, rounds: { 0: { setup: { 0: '4' }, moves } } };
  assert.equal(finie(d, 'QWERT'), true); assert.equal(finie({ ...d, rounds: [{ setup: ['4'], moves: { ...moves } }] }, 'QWERT'), true); assert.equal(finie({ ...d, rounds: { 0: { setup: { 0: '4' }, moves: moves.slice(0, -1) } } }, 'QWERT'), false);
  assert.equal(finie({ ...d, want: { 0: 1 } }, 'QWERT'), true); assert.equal(finie({ ...d, rounds: { ...d.rounds, 1: { moves: [{ p: 0, v: 'mo' }] } } }, 'QWERT'), false); assert.equal(finie({ ...d, rounds: { ...d.rounds, 1: { moves: game(4, 'QWERT-1', target(false)).moves } } }, 'QWERT'), true);
  for (const x of [null, undefined, 3, {}, { rounds: null }, { rounds: {} }, { rounds: { 0: { setup: { 0: 'x' } } } }, { rounds: { 0: { setup: { 0: '4' } } } }, { rounds: { 0: { setup: { 0: '4' }, moves: 'abc' } } }]) assert.equal(finie(x, 'QWERT'), false);
});
