import test from 'node:test';
import assert from 'node:assert/strict';
import { PIECES, COLORS, SLOTS, W, H, label, grid, shoot, shootAll, check, valid, encode, decode, equal, randomMine, replay } from '../public/laser/regles.js';
import { botMove } from '../public/laser/ordi.js';
const PHOTO = [{ o: 0, r: 5, c: 2 }, { o: 0, r: 3, c: 6 }, { o: 1, r: 1, c: 1 }, { o: 0, r: 5, c: 4 }, { o: 0, r: 5, c: 8 }], at = l => Array.from({ length: SLOTS }, (_, s) => label(s)).indexOf(l);

test('bords : 1 à 10 en haut, 11 à 18 à droite, A à H à gauche, I à R en bas', () => { assert.equal(label(0), '1'); assert.equal(label(17), '18'); assert.equal(label(18), 'A'); assert.equal(label(26), 'I'); assert.equal(label(35), 'R'); });
test('le jeu de référence : entrée 9, quatre couleurs, sortie F', () => {
  assert.ok(check(PHOTO).ok); const s = shoot(grid(PHOTO), at('9'), true);
  assert.equal(label(s.to), 'F'); assert.equal(COLORS[s.mask], 'Gris'); assert.deepEqual(s.path.map(p => COLORS[p.mask]), ['Transparent', 'Transparent', 'Blanc', 'Blanc', 'Citron', 'Vert clair', 'Gris']);
});
test('face plate : demi-tour ; rien sur le chemin : tout droit', () => {
  const g = grid([null, null, { o: 0, r: 0, c: 0 }, null, null]); // grand triangle bleu, base en bas
  for (const l of ['I', 'J', 'K', 'L']) { const s = shoot(g, at(l)); assert.equal(s.to, at(l)); assert.equal(COLORS[s.mask], 'Bleu'); }
  assert.equal(label(shoot(g, at('H')).to), '18'); assert.equal(shoot(g, at('H')).mask, 0);
  assert.equal(label(shoot(g, at('2')).to), 'A'); assert.equal(label(shoot(g, at('3')).to), '11');
});
test('mines au hasard : tout laser ressort, et refait le même chemin à l’envers', () => {
  for (let k = 0; k < 3000; k++) { const m = randomMine(), g = grid(m); assert.ok(valid(encode(m))); assert.deepEqual(decode(encode(m)), m); for (const s of shootAll(g)) { const b = shoot(g, s.to); assert.equal(b.to, s.from); assert.equal(b.mask, s.mask); } }
});
test('placement : positions, chevauchement, côtés collés, coins permis, saisie abîmée', () => {
  assert.deepEqual(PIECES.map(p => p.turns.length), [4, 4, 4, 4, 1]);
  assert.equal(grid([{ o: 0, r: 0, c: 0 }, { o: 0, r: 0, c: 1 }, null, null, null]).bad.size, 2);
  assert.equal(grid([null, null, { o: 0, r: 0, c: 0 }, { o: 2, r: 2, c: 0 }, null]).bad.size, 2); // base contre base
  assert.equal(grid([null, null, { o: 0, r: 0, c: 0 }, { o: 2, r: 2, c: 4 }, null]).bad.size, 0); // coin à coin
  for (const v of ['', '0', null, '9'.repeat(15), '000'.repeat(5), encode(PHOTO) + '0', '<b>']) assert.equal(valid(v), false);
});
test('partie : tirs, hors tour, annonce juste ou fausse', () => {
  const a = encode(PHOTO); let b; do b = encode(randomMine()); while (equal(a, b)); const S = [a, b], shots = [{ p: 1, v: 's3' }, { p: 0, v: 's36' }, { p: 0, v: 's3' }, { p: 0, v: 's4' }, { p: 1, v: 's8' }, { p: 0, v: 'gxx' }];
  let st = replay(0, shots, S); assert.equal(st.count, 2); assert.equal(label(st.shots[1][0].to), 'F'); assert.equal(st.turn, 0); assert.equal(st.over, false);
  st = replay(0, [...shots, { p: 0, v: 'g' + b }], S); assert.equal(st.winner, 0); st = replay(0, [...shots, { p: 0, v: 'g' + a }], S); assert.equal(st.winner, 1); assert.ok(st.over);
  assert.equal(replay(0, shots, [a, undefined]).ready, false);
});
test("l'ordinateur trouve à partir de ses seuls tirs", async () => {
  for (const hard of [true, false, false]) {
    const m = randomMine(), g = grid(m), shots = []; let v;
    while ((v = await botMove(shots, hard, { pause: () => {} }))[0] === 's') { assert.ok(!shots.some(s => s.from === +v.slice(1) || s.to === +v.slice(1))); shots.push(shoot(g, +v.slice(1))); assert.ok(shots.length <= 36); }
    assert.ok(valid(v.slice(1))); assert.ok(shots.length >= (hard ? 4 : 13));
    const p = grid(decode(v.slice(1))); for (const s of shots) { const x = shoot(p, s.from); assert.equal(x.to, s.to); assert.equal(x.mask, s.mask); }
  }
});
