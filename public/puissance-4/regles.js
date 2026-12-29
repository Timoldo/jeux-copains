// Règles pures : ni affichage, ni réseau, ni hasard dans replay(). Case = ligne * 7 + colonne, ligne 0 en haut.
export const W = 7, H = 6;
const LINES = [];
for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
  const er = r + 3 * dr, ec = c + 3 * dc;
  if (er < H && ec >= 0 && ec < W) LINES.push([0, 1, 2, 3].map(k => (r + k * dr) * W + c + k * dc));
}
const BY_CELL = Array.from({ length: W * H }, (_, i) => LINES.filter(l => l.includes(i)));
const winAt = (b, i, p) => BY_CELL[i].filter(l => l.every(k => b[k] === p));

// case où tombe un jeton lâché dans la colonne c, ou -1 si elle est pleine
export function landing(board, c) { for (let r = H - 1; r >= 0; r--) if (board[r * W + c] === null) return r * W + c; return -1; }

// moves = [{ p: joueur, v: colonne }]. Les coups invalides sont ignorés.
export function replay(starter, moves) {
  const board = new Array(W * H).fill(null), played = [];
  let turn = starter, winner = null, line = null;
  for (const { p, v } of moves) {
    const i = /^[0-6]$/.test(v) ? landing(board, +v) : -1;
    if (winner !== null || p !== turn || i < 0) continue;
    board[i] = p; played.push(i); turn = 1 - p;
    const won = winAt(board, i, p);
    if (won.length) { winner = p; line = [...new Set(won.flat())]; }
  }
  return { board, played, turn, winner, line, over: winner !== null || played.length === W * H };
}

const ORDER = [3, 2, 4, 1, 5, 0, 6];
function value(b, me) { // plus il reste de lignes ouvertes bien garnies, mieux c'est
  let s = 0;
  for (const l of LINES) {
    let a = 0, o = 0; for (const k of l) if (b[k] === me) a++; else if (b[k] !== null) o++;
    if (!o) s += [0, 1, 5, 25][a]; else if (!a) s -= [0, 1, 5, 25][o];
  }
  return s;
}
function search(b, p, depth, alpha, beta) {
  if (!depth) return value(b, p);
  let best = null;
  for (const c of ORDER) {
    const i = landing(b, c); if (i < 0) continue;
    b[i] = p; const s = winAt(b, i, p).length ? 10000 + depth : -search(b, 1 - p, depth - 1, -beta, -alpha); b[i] = null;
    if (best === null || s > best) best = s;
    if (s > alpha) alpha = s; if (alpha >= beta) break;
  }
  return best ?? 0;
}
// Facile : gagne ou bloque, sinon au hasard. Difficile : regarde six coups plus loin.
export function botMove(board, me, hard = false, rnd = Math.random) {
  const b = [...board], free = ORDER.filter(c => landing(b, c) >= 0);
  const wins = p => free.find(c => { const i = landing(b, c); b[i] = p; const w = winAt(b, i, p).length; b[i] = null; return w; });
  const now = wins(me) ?? wins(1 - me); if (now !== undefined) return String(now);
  if (!hard) return String(free[Math.floor(rnd() * free.length)]);
  const marks = free.map(c => { const i = landing(b, c); b[i] = me; const s = -search(b, 1 - me, 5, -1e6, 1e6); b[i] = null; return [s, c]; });
  const top = Math.max(...marks.map(m => m[0])), best = marks.filter(m => m[0] === top);
  return String(best[Math.floor(rnd() * best.length)][1]);
}
