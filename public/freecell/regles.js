// FreeCell. Piles : 0-3 cases libres, 4-7 as, 8-15 colonnes. Toutes les cartes sont visibles.
import { shuffle, card, flip, top, parse, alternate, run } from '../commun/paquet.js';
const CELL = [0, 1, 2, 3], ACE = [4, 5, 6, 7], COL = [8, 9, 10, 11, 12, 13, 14, 15];
const room = (s, to) => (CELL.filter(p => !s.piles[p].length).length + 1) * 2 ** COL.filter(p => p !== to && !s.piles[p].length).length;
const game = {
  deal(seed) { const piles = Array.from({ length: 16 }, () => []); shuffle(52, seed).forEach((id, i) => piles[8 + i % 8].push(flip(card(id)))); return { piles }; },
  take: (s, p) => p < 4 ? s.piles[p].length : p < 8 ? 0 : Math.min(run(s.piles[p], alternate), room(s)),
  fits(s, from, n, to) {
    const c = s.piles[from].at(-n), t = top(s.piles[to]);
    if (to < 4) return n === 1 && !t; if (to < 8) return n === 1 && (t ? t.s === c.s && c.r === t.r + 1 : c.r === 1);
    return n <= room(s, to) && (!t || alternate(t, c));
  },
  apply(s, v) {
    const m = parse(v); if (!m) return null; const [f, n, t] = m; if (f > 15 || t > 15 || f === t || n < 1 || n > game.take(s, f) || !game.fits(s, f, n, t)) return null;
    const piles = [...s.piles]; piles[t] = [...piles[t], ...piles[f].slice(-n)]; piles[f] = piles[f].slice(0, -n); return { ...s, piles };
  },
  won: s => ACE.every(p => s.piles[p].length === 13),
  moves(s) {
    const l = [], P = s.piles, from = [...CELL, ...COL].filter(p => P[p].length);
    for (const f of from) for (const t of ACE) if (game.fits(s, f, 1, t)) { l.push(`${f}.1.${t}`); break; }
    const hole = COL.find(p => !P[p].length), cell = CELL.find(p => !P[p].length);
    for (const f of from) { const n = game.take(s, f);
      for (const t of COL) if (t !== f && P[t].length) for (let k = 1; k <= n; k++) if (game.fits(s, f, k, t)) { l.push(`${f}.${k}.${t}`); break; }
      if (hole !== undefined && (f < 4 || P[f].length > n)) for (let k = n; k >= 1; k--) if (game.fits(s, f, k, hole)) { l.push(`${f}.${k}.${hole}`); break; }
      if (f > 7 && cell !== undefined) l.push(`${f}.1.${cell}`); }
    return l;
  },
  key: s => [s.piles.slice(0, 4).map(p => p[0]?.id ?? '').sort().join(), ...s.piles.slice(4, 8).map(p => p.length + '' + (p[0]?.s ?? '')).sort(), ...s.piles.slice(8).map(p => p.map(c => c.id).join()).sort()].join('|'),
  cost(s) { let c = 0; for (const p of ACE) c -= s.piles[p].length * 5; for (const p of CELL) c += s.piles[p].length * 2; for (const p of COL) { const l = s.piles[p]; if (!l.length) c -= 3; let min = 99; l.forEach((x, i) => { if (x.r > min) c += 2; min = Math.min(min, x.r); if (i && !alternate(l[i - 1], x)) c += 1; }); } return c; },
  finish(s) { const l = []; while (!game.won(s)) { const v = game.moves(s)[0]; if (!v || !ACE.some(a => v.endsWith('.1.' + a))) return null; s = game.apply(s, v); l.push(v); } return l; },
};
export default game;
