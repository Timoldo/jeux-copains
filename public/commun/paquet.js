// Solitaires : paquet, mélange et recherche de solution. Pur : ni affichage ni horloge.
// Un jeu de cartes = { deal(graine, mode), apply(état, coup) → nouvel état ou null, moves(état), won, key, cost, … }.
// État : { piles: [[carte, …], …], mode }. Carte : { id, r: 1 à 13, s: 0 ♠ 1 ♥ 2 ♦ 3 ♣, up }. Coup : 'départ.nombre.arrivée' ou 'd' (pioche).
export const red = c => c.s === 1 || c.s === 2;
export function shuffle(n, seed) {
  let h = seed | 0; const l = Array.from({ length: n }, (_, i) => i);
  const rnd = () => { h = h + 0x6d2b79f5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
  return l;
}
export const card = (id, s = Math.floor(id / 13) % 4) => ({ id, r: id % 13 + 1, s, up: false });
export const flip = (c, up = true) => c.up === up ? c : { ...c, up };
export const top = p => p[p.length - 1];
export const parse = v => { const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v); return m && m.slice(1).map(Number); };
export const alternate = (a, b) => a.r === b.r + 1 && red(a) !== red(b); // b se pose sur a
export const follows = (a, b) => a.r === b.r + 1 && a.s === b.s;
// longueur de la suite déplaçable au bout d'une pile
export function run(p, ok) { let n = p.length ? 1 : 0; while (n < p.length && p[p.length - n - 1].up && ok(p[p.length - n - 1], p[p.length - n])) n++; return n; }

// Recherche « le plus prometteur d'abord ». Renvoie { path } si gagné, { stuck: true } si tout a été essayé sans succès, {} si trop long.
export function search(game, start, cap) {
  const seen = new Set([game.key(start)]), heap = [{ s: start, c: 0, up: null, v: null, d: 0 }]; let n = 0;
  const push = x => { let i = heap.push(x) - 1; while (i) { const p = i - 1 >> 1; if (heap[p].c <= x.c) break; heap[i] = heap[p]; i = p; } heap[i] = x; };
  const pop = () => { const r = heap[0], x = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].c < heap[k].c) k++; if (heap[k].c >= x.c) break; heap[i] = heap[k]; i = k; } heap[i] = x; } return r; };
  while (heap.length) {
    const x = pop(); if (game.won(x.s)) { const path = []; for (let y = x; y.up; y = y.up) path.push(y.v); return { path: path.reverse() }; }
    if (++n > cap) return {};
    for (const v of game.moves(x.s)) { const s = game.apply(x.s, v); if (!s) continue; const k = game.key(s); if (seen.has(k)) continue; seen.add(k); push({ s, c: game.cost(s) + (x.d + 1) * .05, up: x, v, d: x.d + 1 }); }
  }
  return { stuck: true };
}
