// Règles pures : ni affichage, ni réseau, ni hasard, ni horloge dans replay(). Grille de 4 × 4, case = ligne * 4 + colonne.
export const MIN = 2, MAX = 6, SIDES = ['L', 'R', 'U', 'D']; // la carte entre par la gauche, la droite, le haut, le bas

// 100 cartes, dix de chaque valeur, mélangées à partir d'un texte : le même paquet sur tous les téléphones
export function deck(seed) {
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => { h = h + 0x6d2b79f5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const d = Array.from({ length: 100 }, (_, i) => i % 10 + 1);
  for (let i = 99; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  return d;
}
const around = Array.from({ length: 16 }, (_, i) => [[i > 3, -4], [i < 12, 4], [i % 4 > 0, -1], [i % 4 < 3, 1]].filter(x => x[0]).map(x => i + x[1]));
// glisse une carte vers le trou depuis un bord : les cartes entre les deux se décalent d'un cran
export function push(grid, hole, side, card) {
  const g = [...grid], step = { L: -1, R: 1, U: -4, D: 4 }[side], n = { L: hole % 4, R: 3 - hole % 4, U: hole >> 2, D: 3 - (hole >> 2) }[side];
  let at = hole; for (let k = 0; k < n; k++, at += step) g[at] = g[at + step];
  g[at] = card; return g;
}
// cartes visibles qui touchent une carte visible de même valeur : elles s'annulent
export const matched = g => g.map((x, i) => !!x?.up && around[i].some(k => g[k]?.up && g[k].v === x.v));
export function score(g) { const m = matched(g); let points = 0, cards = 0; g.forEach((x, i) => { if (x?.up && !m[i]) { points += x.v; cards++; } }); return { points, cards }; }

/* ---------- déroulement : 16 tours ----------
   f<0-15>              retourne une de ses cartes cachées ; elle part au centre et laisse un trou (tous en même temps)
   t<place><L|R|U|D>    prend au centre la carte retournée par ce joueur, et la glisse vers son trou (chacun son tour)
   a<tour>.<phase>.<place>   coup automatique pour un joueur absent, envoyé par n'importe qui */
export function replay(n, starter, seed, moves) {
  const d = deck(seed), S = { n, turn: 0, phase: 'f', grids: [], holes: new Array(n).fill(null), center: new Array(n).fill(null), first: starter % n, player: null, taken: 0, count: 0, last: null, over: false };
  for (let p = 0; p < n; p++) S.grids.push(Array.from({ length: 16 }, (_, i) => ({ id: p * 16 + i, v: d[p * 16 + i], up: false })));
  const flip = (p, i) => {
    if (S.phase !== 'f' || S.holes[p] !== null || !S.grids[p][i] || S.grids[p][i].up) return false;
    S.center[p] = { ...S.grids[p][i], up: true }; S.grids[p] = S.grids[p].map((x, k) => k === i ? null : x); S.holes[p] = i; S.last = { p, flip: i };
    if (S.holes.every(h => h !== null)) { S.phase = 't'; S.taken = 0; S.player = S.first; }
    return true;
  };
  const take = (p, k, side) => {
    if (S.phase !== 't' || p !== S.player || !S.center[k]) return false;
    S.last = { p, card: S.center[k], side }; S.grids[p] = push(S.grids[p], S.holes[p], side, S.center[k]); S.center[k] = null; S.holes[p] = null;
    if (++S.taken < n) { S.player = (S.player + 1) % n; return true; }
    S.turn++; S.first = (starter + S.turn) % n; S.player = null; S.phase = 'f'; S.over = S.turn === 16; return true;
  };
  for (const { p, v } of moves) {
    if (S.over || !Number.isInteger(p) || p < 0 || p >= n || typeof v !== 'string') continue;
    let m, ok = false;
    if ((m = /^f(\d|1[0-5])$/.exec(v))) ok = flip(p, +m[1]);
    else if ((m = /^t([0-5])([LRUD])$/.exec(v))) ok = take(p, +m[1], m[2]);
    else if ((m = /^a(\d+)\.([ft])\.([0-5])$/.exec(v)) && +m[1] === S.turn && m[2] === S.phase && +m[3] < n) {
      const q = +m[3];
      if (S.phase === 'f') ok = flip(q, S.grids[q].findIndex(x => x && !x.up)); else if (q === S.player) { const b = best(S, q); ok = take(q, b.k, b.side); }
    }
    if (ok) S.count++;
  }
  S.scores = S.grids.map(score);
  // moins de points d'abord, puis moins de cartes restantes
  S.order = S.scores.map((_, i) => i).sort((a, b) => S.scores[a].points - S.scores[b].points || S.scores[a].cards - S.scores[b].cards || a - b);
  S.rank = S.scores.map(x => 1 + S.scores.filter(y => y.points < x.points || (y.points === x.points && y.cards < x.cards)).length);
  return S;
}

/* ---------- ordinateur : il ne regarde jamais une carte cachée ---------- */
// valeur d'une grille : les points visibles, un peu moins si une voisine cachée ou à deux pas peut encore les annuler
function outlook(g) {
  const m = matched(g); let s = 0;
  g.forEach((x, i) => { if (!x?.up || m[i]) return; const hope = around[i].filter(k => g[k] && !g[k].up).length * .08 + (g.some((y, k) => k !== i && y?.up && y.v === x.v && !m[k]) ? .15 : 0); s += x.v * (1 - hope); });
  return s;
}
function options(S, p) { const l = []; S.center.forEach((c, k) => { if (c) for (const side of SIDES) l.push({ k, side, s: outlook(push(S.grids[p], S.holes[p], side, c)) }); }); return l; }
function best(S, p) { return options(S, p).reduce((a, b) => b.s < a.s ? b : a); }
export function botMove(S, p, hard = false, rnd = Math.random) {
  const any = l => l[Math.floor(rnd() * l.length)];
  if (S.phase === 't') {
    if (hard) { const b = best(S, p); return `t${b.k}${b.side}`; }
    const low = S.center.map((c, k) => [c?.v, k]).filter(x => x[0]).sort((a, b) => a[0] - b[0])[0][1]; return `t${low}${any(SIDES)}`; // facile : la plus petite, n'importe où
  }
  const hidden = S.grids[p].flatMap((x, i) => x && !x.up ? [i] : []); if (!hard) return 'f' + any(hidden);
  const worth = i => { const g = S.grids[p].map((x, k) => k === i ? null : x); let s = 0; for (let v = 1; v <= 10; v++) s += Math.min(...SIDES.map(d => outlook(push(g, i, d, { v, up: true })))); return s + rnd() * .5; };
  return 'f' + hidden.map(i => [worth(i), i]).sort((a, b) => a[0] - b[0])[0][1];
}
