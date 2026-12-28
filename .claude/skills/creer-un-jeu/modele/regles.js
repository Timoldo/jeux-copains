// Règles pures : ni affichage, ni réseau, ni hasard dans replay().
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

// moves = [{ p: joueur, v: texte du coup }]. Les coups invalides sont ignorés.
export function replay(starter, moves) {
  const board = new Array(9).fill(null), played = [];
  let turn = starter, winner = null, line = null;
  for (const { p, v } of moves) {
    const c = /^[0-8]$/.test(v) ? +v : -1;
    if (winner !== null || p !== turn || c < 0 || board[c] !== null) continue;
    board[c] = p; played.push(c); turn = 1 - p;
    line = LINES.find(l => l.every(k => board[k] === p)) || null;
    if (line) winner = p;
  }
  return { board, played, turn, winner, line, over: winner !== null || played.length === 9 };
}

// Gagne s'il peut, bloque s'il le faut, sinon au hasard.
export function botMove(board, me, rnd = Math.random) {
  const free = board.flatMap((b, c) => b === null ? [c] : []);
  const wins = p => free.find(c => LINES.some(l => l.includes(c) && l.every(k => k === c || board[k] === p)));
  return String(wins(me) ?? wins(1 - me) ?? free[Math.floor(rnd() * free.length)]);
}
