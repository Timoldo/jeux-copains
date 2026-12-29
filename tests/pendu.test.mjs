import test from 'node:test';
import assert from 'node:assert/strict';
import { ERREURS, replay, lettres, propre, coupMot, cases, gagnant, finie } from '../public/pendu/regles.js';
import { FACILES, DIFFICILES, hasard } from '../public/pendu/mots.js';
const m = (p, v) => ({ p, v }), run = (n, s, ...l) => replay(n, s, l.map(([p, v]) => m(p, v)));
const vu = st => cases(st).map(x => x.vu ? x.c : '_').join('');

test('mots : accents, œ, signes, longueurs', () => {
  assert.equal(propre('  Œuf   à la coque ').mot, 'OEUF À LA COQUE'); assert.equal(lettres('ÇÀ ET LÀ'), 'CAETLA');
  assert.equal(propre('arc–en‑ciel').mot, 'ARC-EN-CIEL'); assert.equal(propre('l’été').mot, "L'ÉTÉ"); assert.equal(propre('e\u0301te').mot, 'ÉTE');
  for (const x of ['', 'a', "-'", 'abc1', 'a|b', 'été!', 'мир', '<b>', null, undefined, 'a'.repeat(25), 'a' + ' b'.repeat(30)]) assert.ok(propre(x).erreur, String(x));
  assert.ok(propre('a'.repeat(24)).mot); assert.ok(coupMot('é'.repeat(24), 'x'.repeat(300)).length <= 200); assert.equal(coupMot('chat', ' un\nanimal '), 'wCHAT|un animal');
});
test('liste : assez de mots, tous valides, sans doublon', () => {
  assert.ok(FACILES.length >= 300 && DIFFICILES.length >= 200, `${FACILES.length} ${DIFFICILES.length}`);
  const all = [...FACILES.map(x => x.mot), ...DIFFICILES]; for (const x of all) assert.ok(propre(x).mot, x);
  assert.equal(new Set(all.map(x => lettres(propre(x).mot))).size, all.length); const moy = l => l.reduce((s, x) => s + x.length, 0) / l.length; assert.ok(moy(DIFFICILES) > moy(FACILES.map(x => x.mot)) + 2);
  assert.equal(hasard(false, () => 0).mot, 'chat'); assert.equal(hasard(false, () => 0, ['chat']).mot, 'chien'); assert.equal(hasard(true, () => .999, DIFFICILES).mot, 'zodiaque');
});
test('choix du mot : seulement par celui dont c’est le tour', () => {
  let st = run(3, 1, [0, 'wCHAT|'], [2, 'wCHAT|'], [1, 'lA'], [1, 'w1|'], [1, 'wCHAT']); assert.equal(st.mot, 'CHAT'); assert.equal(st.count, 1); assert.equal(st.player, 2);
  st = run(3, 1, [1, 'wété|une saison | chaude'], [1, 'wCHAT|']); assert.equal(st.mot, 'ÉTÉ'); assert.equal(st.indice, 'une saison | chaude');
});
test('chacun son tour, sans celui qui a choisi', () => {
  const st = run(4, 2, [2, 'wARC-EN-CIEL|'], [3, 'lE'], [0, 'lZ'], [2, 'lC'], [0, 'lC'], [1, 'lE'], [1, 'lC'], [1, 'le'], [1, 'lEN'], [1, 'x']);
  assert.equal(st.player, 3); assert.equal(st.erreurs, 1); assert.deepEqual(st.essais, ['E', 'Z', 'C']); assert.equal(vu(st), '__C-E_-C_E_');
});
test('les accents se trouvent avec la lettre simple', () => { const st = run(2, 0, [0, 'wGARÇON FÊTÉ|'], [1, 'lC'], [1, 'lE']); assert.equal(vu(st), '___Ç__ _Ê_É'); assert.equal(st.erreurs, 0); });
test('mot trouvé, lettre par lettre ou d’un coup', () => {
  let st = run(3, 0, [0, 'wÎLE|'], [1, 'lI'], [2, 'lL'], [1, 'lE'], [2, 'lA']); assert.ok(st.over && st.trouve); assert.equal(st.par, 1); assert.deepEqual([0, 1, 2].map(p => gagnant(st, p)), [false, true, true]); assert.equal(st.count, 4);
  st = run(3, 0, [0, 'wÎLE|'], [1, 'mILES'], [1, 'mAILE'], [1, 'mÎLE'], [1, 'mILS'], [2, 'mILS'], [2, 'mILE']); assert.ok(st.trouve); assert.equal(st.erreurs, 1); assert.deepEqual(st.rates, ['ILS']); assert.equal(st.par, 2);
});
test('dix erreurs : pendu', () => {
  const l = [...'BCDFGHJKMN'].map(x => [1, 'l' + x]), av = run(2, 0, [0, 'wÎLE|'], ...l.slice(0, 9)), st = run(2, 0, [0, 'wÎLE|'], ...l, [1, 'lI']);
  assert.equal(ERREURS, 10); assert.ok(!av.over && !gagnant(av, 0)); assert.ok(st.over && !st.trouve); assert.equal(st.count, 11); assert.ok(gagnant(st, 0) && !gagnant(st, 1));
});
test('absents : mot au hasard, tour passé, une seule fois', () => {
  let st = run(3, 0, [1, 'a0.p'], [0, 'a0.wCHAT|'], [2, 'a0.wCHAT|Animal'], [1, 'a0.wCHIEN|'], [1, 'a1.lC'], [2, 'a1.p'], [0, 'a1.p'], [2, 'a2.p']);
  assert.ok(st.auto); assert.equal(st.mot, 'CHAT'); assert.equal(st.count, 2); assert.equal(st.player, 2); assert.equal(st.erreurs, 0); assert.equal(run(3, 0, [0, 'wCHAT|'], [1, 'p']).count, 1);
  st = run(2, 0, [1, 'a0.wÎLE|'], ...[...'BCDFGHJKMN'].map(x => [1, 'l' + x])); assert.ok(st.over); assert.ok(!gagnant(st, 0) && !gagnant(st, 1));
});
test('coups abîmés : jamais d’erreur', () => {
  const bad = [null, undefined, 3, 'x', {}, { p: 0 }, { p: '0', v: 'wCHAT|' }, { p: 9, v: 'wCHAT|' }, { p: -1, v: 'l' }, { p: 0, v: 5 }, { p: 0, v: '' }, { p: 0, v: 'w' }, { p: 0, v: 'a0.' }];
  assert.equal(replay(2, 0, bad).count, 0); assert.equal(replay(2, 0, null).count, 0); assert.equal(replay(2, 0, [...bad, m(0, 'wCHAT|'), ...bad, m(1, 'lC')]).count, 2);
});
test('finie : dernière manche commencée', () => {
  const fin = [m(0, 'wÎLE|'), m(1, 'mILE')], s = { 0: '2' }, d = r => ({ starter: 0, players: [{}, {}], rounds: r });
  assert.equal(finie(d({ 0: { setup: s, moves: fin } })), true); assert.equal(finie(d([{ setup: ['2'], moves: fin }])), true); assert.equal(finie({ ...d({ 0: { setup: s, moves: { ...fin } } }), want: { 0: 1 } }), true);
  assert.equal(finie(d({ 0: { setup: s, moves: fin }, 1: { moves: { 0: m(1, 'wCHAT|') } } })), false); assert.equal(finie(d({ 0: { setup: s, moves: fin }, 1: { moves: { 0: m(1, 'wÎLE|'), 1: m(0, 'mILE') } } })), true);
  for (const x of [null, undefined, 1, {}, { rounds: null }, d({}), d({ 0: null }), d({ 0: { setup: { 0: '9' }, moves: fin } }), d({ 0: { setup: s } }), d({ 0: { setup: s, moves: 'x' } }), d({ 0: { moves: fin } })]) assert.equal(finie(x), false);
});
