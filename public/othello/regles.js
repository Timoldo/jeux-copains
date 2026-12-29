// Règles pures : ni affichage, ni réseau, ni hasard dans replay(). Case = ligne * 8 + colonne.
const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]];
// pour chaque case, les cases rencontrées dans chacune des huit directions
const RAYS = Array.from({ length: 64 }, (_, i) => DIRS.map(([dr, dc]) => {
  const l = []; for (let r = (i >> 3) + dr, c = i % 8 + dc; r >= 0 && r < 8 && c >= 0 && c < 8; r += dr, c += dc) l.push(r * 8 + c); return l;
}).filter(l => l.length > 1));

// pions retournés si p joue en i (liste vide = coup interdit)
export function flips(b, i, p) {
  const out = []; if (b[i] !== null) return out;
  for (const ray of RAYS[i]) {
    let n = 0; while (n < ray.length && b[ray[n]] === 1 - p) n++;
    if (n && n < ray.length && b[ray[n]] === p) for (let k = 0; k < n; k++) out.push(ray[k]);
  }
  return out;
}
export const legal = (b, p) => { const l = []; for (let i = 0; i < 64; i++) if (b[i] === null && flips(b, i, p).length) l.push(i); return l; };
export const count = b => [b.filter(x => x === 0).length, b.filter(x => x === 1).length];

// Celui qui commence a les noirs. Un joueur bloqué passe tout seul : `passed` = le dernier coup a fait passer l'autre.
export function replay(starter, moves) {
  const board = new Array(64).fill(null), played = [];
  board[28] = board[35] = starter; board[27] = board[36] = 1 - starter;
  let turn = starter, over = false, passed = false, flipped = [];
  for (const { p, v } of moves) {
    if (over || p !== turn || !/^([0-9]|[1-5][0-9]|6[0-3])$/.test(v)) continue;
    const f = flips(board, +v, p); if (!f.length) continue;
    board[+v] = p; for (const k of f) board[k] = p;
    played.push(+v); flipped = f; passed = false;
    if (legal(board, 1 - p).length) turn = 1 - p; else if (legal(board, p).length) passed = true; else over = true;
  }
  const n = count(board);
  return { board, played, flipped, turn, over, passed, count: n, winner: !over || n[0] === n[1] ? null : n[0] > n[1] ? 0 : 1 };
}

// Les coins valent de l'or, les cases qui les offrent coûtent cher.
const Q = [100, -25, 10, 6, -25, -45, 1, 1, 10, 1, 4, 2, 6, 1, 2, 1];
const PLACE = Array.from({ length: 64 }, (_, i) => { const r = i >> 3, c = i % 8; return Q[Math.min(r, 7 - r) * 4 + Math.min(c, 7 - c)]; });
function value(b, p) {
  let s = 0; for (let i = 0; i < 64; i++) if (b[i] !== null) s += b[i] === p ? PLACE[i] : -PLACE[i];
  return s + 5 * (legal(b, p).length - legal(b, 1 - p).length);
}
const diff = (b, p) => { let s = 0; for (const x of b) if (x !== null) s += x === p ? 1 : -1; return s; };
function search(b, p, depth, alpha, beta, passed) {
  if (depth <= 0) return value(b, p);
  const l = legal(b, p);
  if (!l.length) return passed ? 1000 * diff(b, p) : -search(b, 1 - p, depth, -beta, -alpha, true);
  l.sort((x, y) => PLACE[y] - PLACE[x]);
  let best = -Infinity;
  for (const i of l) {
    const f = flips(b, i, p); b[i] = p; for (const k of f) b[k] = p;
    const s = -search(b, 1 - p, depth - 1, -beta, -alpha, false);
    b[i] = null; for (const k of f) b[k] = 1 - p;
    if (s > best) best = s; if (s > alpha) alpha = s; if (alpha >= beta) break;
  }
  return best;
}
// Facile : prend un coin, sinon un coup au hasard. Difficile : quatre coups d'avance, et toute la fin de partie.
export function botMove(board, me, hard = false, rnd = Math.random) {
  const l = legal(board, me), corner = l.find(i => PLACE[i] === 100);
  if (!hard) return String(corner ?? l[Math.floor(rnd() * l.length)]);
  const left = board.filter(x => x === null).length, depth = left <= 8 ? 20 : 4, b = [...board];
  let best = -Infinity, pick = l[0];
  for (const i of l.sort((x, y) => PLACE[y] - PLACE[x])) {
    const f = flips(b, i, me); b[i] = me; for (const k of f) b[k] = me;
    const s = -search(b, 1 - me, depth - 1, -Infinity, -best, false);
    b[i] = null; for (const k of f) b[k] = 1 - me;
    if (s > best) { best = s; pick = i; }
  }
  return String(pick);
}
