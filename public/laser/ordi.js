// L'ordinateur ne voit que le résultat de ses propres tirs. Il imagine des mines au hasard et les déforme
// jusqu'à ce qu'elles expliquent tous les tirs, puis tire là où ces mines sont le moins d'accord.
import { PIECES, W, H, SLOTS, grid, shoot, shootAll, check, known, encode } from './regles.js';
const pick = n => Math.floor(Math.random() * n);
const drop = i => { const o = pick(PIECES[i].turns.length), s = PIECES[i].turns[o]; return { o, r: pick(H - s.length + 1), c: pick(W - s[0].length + 1) }; };
function nudge(i, t) {
  if (Math.random() < .3) return drop(i);
  const o = Math.random() < .35 ? pick(PIECES[i].turns.length) : t.o, s = PIECES[i].turns[o];
  return { o, r: Math.max(0, Math.min(H - s.length, t.r + pick(3) - 1)), c: Math.max(0, Math.min(W - s[0].length, t.c + pick(3) - 1)) };
}
const BITS = Array.from({ length: 16 }, (_, m) => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3));
function gap(g, shots) { let e = 0; for (const s of shots) { const x = shoot(g, s.from); if (x.to !== s.to) e += 1; e += BITS[x.mask ^ s.mask] * .6; } return e; }

export function* searcher(shots) { // rend la main souvent ; donne une mine possible, ou null s'il cherche encore
  for (;;) {
    let m = PIECES.map((_, i) => drop(i)), g = grid(m); while (g.bad.size) { m = PIECES.map((_, i) => drop(i)); g = grid(m); }
    let e = gap(g, shots);
    for (let k = 0, N = 9000; k < N && e > 0; k++) {
      if (k % 150 === 149) yield null;
      const n = [...m], i = pick(5); n[i] = nudge(i, m[i]); if (Math.random() < .12) { const j = pick(5); n[j] = nudge(j, m[j]); }
      const ng = grid(n); if (ng.bad.size) continue;
      const ne = gap(ng, shots), T = .9 * (1 - k / N) + .12;
      if (ne <= e || Math.random() < Math.exp((e - ne) / T)) { m = n; e = ne; }
    }
    if (e === 0 && check(m).ok) yield m; else yield null;
  }
}
// pause : laisse respirer l'écran entre deux tranches de calcul
export async function botMove(shots, hard = false, { budget = hard ? 1600 : 500, pause = () => new Promise(r => setTimeout(r, 0)), stop = () => false } = {}) {
  const seen = known(shots), free = Array.from({ length: SLOTS }, (_, s) => s).filter(s => !seen.has(s)), any = () => 's' + free[pick(free.length)];
  if (shots.length < (hard ? 4 : 13) && free.length) return any(); // le facile tire longtemps au hasard
  const found = new Map(), want = hard ? 24 : 6, end = Date.now() + budget, it = searcher(shots); let hits = 0, slice = Date.now();
  while (hits < want && (Date.now() < end || !free.length)) {
    const m = it.next().value;
    if (m) { hits++; const all = shootAll(grid(m)), key = all.map(s => s.to + '.' + s.mask).join(); if (!found.has(key)) found.set(key, { m, all }); }
    if (Date.now() - slice > 10) { await pause(); if (stop()) return null; slice = Date.now(); }
  }
  const l = [...found.values()];
  if (l.length === 1 && hits >= (hard ? 8 : 4) || !free.length) return 'g' + encode(l[0].m);
  if (l.length < 2) return any();
  let best = -1, at = free[0]; // le tir qui donne le plus de réponses différentes
  for (const s of free) { const n = new Set(l.map(x => x.all[s].to + '.' + x.all[s].mask)).size + Math.random() * .5; if (n > best) { best = n; at = s; } }
  return 's' + at;
}
