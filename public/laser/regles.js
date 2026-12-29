// Règles pures : ni affichage, ni réseau, ni hasard dans replay().
// Mine de 10 × 8. Une case est vide, pleine (5) ou à moitié pleine ; dans ce cas on note le coin plein :
// 1 haut-gauche, 2 haut-droite, 3 bas-droite, 4 bas-gauche.
export const W = 10, H = 8, SLOTS = 36;
export const ROUGE = 1, JAUNE = 2, BLEU = 4, BLANC = 8;
const turn90 = s => s[0].map((_, c) => s.map((_, r) => { const v = s[s.length - 1 - r][c]; return v && v < 5 ? v % 4 + 1 : v; }));
const mirror = s => s.map(l => [...l].reverse().map(v => [0, 2, 1, 4, 3, 5][v]));
function turns(shape, flip) { // toutes les positions différentes d'une pièce
  const out = [], seen = new Set();
  for (let s of flip ? [shape, mirror(shape)] : [shape]) for (let i = 0; i < 4; i++, s = turn90(s)) { const k = JSON.stringify(s); if (!seen.has(k)) { seen.add(k); out.push(s); } }
  return out;
}
const BIG = [[0, 3, 4, 0], [3, 5, 5, 4]];
export const PIECES = [
  { name: 'rouge', color: ROUGE, turns: turns([[3, 5, 1]], true) }, { name: 'jaune', color: JAUNE, turns: turns([[2, 5], [0, 2]]) },
  { name: 'bleu', color: BLEU, turns: turns(BIG) }, { name: 'blanc', color: BLANC, turns: turns(BIG) }, { name: 'losange blanc', color: BLANC, turns: turns([[3, 4], [2, 1]]) },
];
export const COLORS = ['Transparent', 'Rouge', 'Jaune', 'Orange', 'Bleu', 'Violet', 'Vert', 'Noir', 'Blanc', 'Rose', 'Citron', 'Abricot', 'Bleu ciel', 'Lilas', 'Vert clair', 'Gris'];
export const label = s => s < 18 ? String(s + 1) : String.fromCharCode(47 + s); // 1-18 en haut et à droite, A-R à gauche et en bas
export const names = mask => PIECES.slice(0, 4).filter(p => p.color & mask).map(p => p.name).join(' + ');

/* ---------- placement : une mine = [{ o: position, r, c } ou null] × 5 ---------- */
export const inside = (i, t) => t && Number.isInteger(t.o) && !!PIECES[i].turns[t.o] && t.r >= 0 && t.c >= 0 && t.r + PIECES[i].turns[t.o].length <= H && t.c + PIECES[i].turns[t.o][0].length <= W;
export const encode = mine => mine.map(t => `${t.o}${t.r}${t.c}`).join('');
export function decode(v) {
  if (typeof v !== 'string' || !/^\d{15}$/.test(v)) return null;
  const m = PIECES.map((_, i) => ({ o: +v[i * 3], r: +v[i * 3 + 1], c: +v[i * 3 + 2] })); return m.every((t, i) => inside(i, t)) ? m : null;
}
// côtés pleins d'une case, par coin : haut 1, droite 2, bas 4, gauche 8
const SIDES = [0, 9, 3, 6, 12, 15];
// { cell, owner } ; `bad` = pièces qui se chevauchent ou se touchent par un côté
export function grid(mine) {
  const cell = new Uint8Array(W * H), owner = new Int8Array(W * H).fill(-1), bad = new Set();
  mine.forEach((t, i) => t && PIECES[i].turns[t.o].forEach((l, r) => l.forEach((v, c) => {
    if (!v) return; const k = (t.r + r) * W + t.c + c;
    if (owner[k] >= 0) { bad.add(i); bad.add(owner[k]); } cell[k] = v; owner[k] = i;
  })));
  for (let k = 0; k < W * H; k++) if (cell[k]) {
    if (k % W < W - 1 && owner[k + 1] !== owner[k] && SIDES[cell[k]] & 2 && SIDES[cell[k + 1]] & 8) { bad.add(owner[k]); bad.add(owner[k + 1]); }
    if (k + W < W * H && owner[k + W] !== owner[k] && SIDES[cell[k]] & 4 && SIDES[cell[k + W]] & 1) { bad.add(owner[k]); bad.add(owner[k + W]); }
  }
  return { cell, owner, bad };
}

/* ---------- laser ---------- */
const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1]; // haut, droite, bas, gauche
// direction après la rencontre d'un biseau, selon le coin plein et la direction ; -1 = face plate, demi-tour
const BEND = [null, [1, -1, -1, 2], [3, 2, -1, -1], [-1, 0, 3, -1], [-1, -1, 1, 0], [-1, -1, -1, -1]];
export const entry = s => s < 10 ? [-1, s, 2] : s < 18 ? [s - 10, W, 3] : s < 26 ? [s - 18, -1, 1] : [H, s - 26, 0];
const exit = (r, c) => r < 0 ? c : c >= W ? 10 + r : c < 0 ? 18 + r : 26 + c;
// { to, mask, first = première pièce touchée, path = [{ x, y, mask }] si demandé }, en cases depuis le coin haut-gauche
export function shoot({ cell, owner }, from, trace = false) {
  let [r, c, d] = entry(from), mask = 0, first = -1; const path = trace ? [{ x: c + .5, y: r + .5, mask: 0 }] : null;
  for (;;) {
    const nr = r + DR[d], nc = c + DC[d];
    if (nr < 0 || nc < 0 || nr >= H || nc >= W) { path?.push({ x: nc + .5, y: nr + .5, mask }); return { from, to: exit(nr, nc), mask, first, path }; }
    const k = nr * W + nc, v = cell[k];
    if (!v) { r = nr; c = nc; continue; }
    if (first < 0) first = owner[k];
    const b = BEND[v][d], before = mask; mask |= PIECES[owner[k]].color;
    if (b < 0) { path?.push({ x: nc + .5 - DC[d] / 2, y: nr + .5 - DR[d] / 2, mask: before }); d = (d + 2) % 4; if (r < 0 || c < 0 || r >= H || c >= W) { path?.push({ x: c + .5, y: r + .5, mask }); return { from, to: exit(r, c), mask, first, path }; }
      const u = cell[r * W + c]; if (u) { d = BEND[u][d]; path?.push({ x: c + .5, y: r + .5, mask }); } } // demi-tour juste après un biseau : il y rebondit de nouveau
    else { path?.push({ x: nc + .5, y: nr + .5, mask: before }); r = nr; c = nc; d = b; }
  }
}
export const shootAll = g => Array.from({ length: SLOTS }, (_, s) => shoot(g, s));
// pièces fautives : hors de la mine, collées, ou qu'aucun laser ne peut toucher en premier
export function check(mine) {
  const g = grid(mine), hidden = new Set(), seen = new Set(shootAll(g).map(x => x.first));
  if (!g.bad.size) mine.forEach((t, i) => { if (t && !seen.has(i)) hidden.add(i); });
  return { ok: mine.every(Boolean) && !g.bad.size && !hidden.size, bad: g.bad, hidden };
}
export const valid = v => { const m = decode(v); return !!m && check(m).ok; };
const same = (a, b) => a.to === b.to && a.mask === b.mask;
// deux mines qu'aucun laser ne distingue comptent comme la même
export const equal = (a, b) => { const x = shootAll(grid(decode(a))), y = shootAll(grid(decode(b))); return x.every((s, i) => same(s, y[i])); };
export function randomMine(rnd = Math.random) {
  for (;;) {
    const m = PIECES.map(p => { const o = Math.floor(rnd() * p.turns.length), s = p.turns[o]; return { o, r: Math.floor(rnd() * (H - s.length + 1)), c: Math.floor(rnd() * (W - s[0].length + 1)) }; });
    if (check(m).ok) return m;
  }
}

/* ---------- déroulement ----------
   s<0-35> tire depuis un bord ; g<mine> annonce la solution : juste = gagné, fausse = perdu.
   secrets[p] = mine de p, que l'autre cherche. shots[p] = tirs du joueur p. */
export function replay(starter, moves, secrets) {
  const ready = valid(secrets?.[0]) && valid(secrets?.[1]), grids = ready ? secrets.map(s => grid(decode(s))) : null, shots = [[], []];
  let turn = starter, winner = null, last = null, count = 0;
  if (ready) for (const { p, v } of moves) {
    if (winner !== null || p !== turn || typeof v !== 'string') continue;
    if (/^s([0-9]|[12][0-9]|3[0-5])$/.test(v)) { const s = shoot(grids[1 - p], +v.slice(1)); shots[p].push(s); last = { p, shot: s }; }
    else if (v[0] === 'g' && valid(v.slice(1))) { const yes = equal(v.slice(1), secrets[1 - p]); winner = yes ? p : 1 - p; last = { p, guess: v.slice(1), yes }; }
    else continue;
    count++; turn = 1 - p;
  }
  return { ready, shots, turn, winner, last, count, over: winner !== null };
}
// bords déjà connus : un laser fait le même chemin dans les deux sens
export const known = shots => { const m = new Map(); for (const s of shots) { m.set(s.from, s); m.set(s.to, { ...s, from: s.to, to: s.from }); } return m; };
