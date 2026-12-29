// Spider. Piles : 0 pioche (5 donnes de 10), 1 suites finies, 2-11 colonnes. mode = nombre de couleurs (1, 2 ou 4).
import { shuffle, card, flip, top, parse, follows, run } from '../commun/paquet.js';
const COL = Array.from({ length: 10 }, (_, i) => i + 2), SUITS = { 1: [0, 0, 0, 0], 2: [0, 1, 0, 1], 4: [0, 1, 2, 3] };
function tidy(piles, p) { // une suite complète du roi à l'as de la même couleur s'en va
  if (run(piles[p], follows) >= 13 && top(piles[p]).r === 1) { piles[1] = [...piles[1], ...piles[p].slice(-13)]; piles[p] = piles[p].slice(0, -13); }
  if (piles[p].length) { const c = top(piles[p]); if (!c.up) piles[p] = [...piles[p].slice(0, -1), flip(c)]; }
}
const game = {
  deal(seed, mode = 1) {
    const d = shuffle(104, seed).map(i => card(i, SUITS[mode][Math.floor(i / 13) % 4])), piles = Array.from({ length: 12 }, () => []);
    for (let i = 0; i < 54; i++) piles[2 + i % 10].push(flip(d.pop(), i >= 44)); piles[0] = d; return { piles, mode };
  },
  take: (s, p) => p < 2 ? 0 : run(s.piles[p], follows),
  fits: (s, from, n, to) => to > 1 && (!s.piles[to].length || top(s.piles[to]).r === s.piles[from].at(-n).r + 1),
  blocked: s => s.piles[0].length && COL.some(p => !s.piles[p].length) ? 'Remplis d’abord les colonnes vides' : '',
  apply(s, v) {
    const piles = [...s.piles];
    if (v === 'd') { if (!piles[0].length || game.blocked(s)) return null; const d = piles[0].slice(-10); piles[0] = piles[0].slice(0, -10); COL.forEach((p, i) => { piles[p] = [...piles[p], flip(d[9 - i])]; }); for (const p of COL) tidy(piles, p); return { ...s, piles }; }
    const m = parse(v); if (!m) return null; const [f, n, t] = m; if (f > 11 || t > 11 || f === t || n < 1 || n > game.take(s, f) || !game.fits(s, f, n, t)) return null;
    piles[t] = [...piles[t], ...piles[f].slice(-n)]; piles[f] = piles[f].slice(0, -n); tidy(piles, t); tidy(piles, f); return { ...s, piles };
  },
  won: s => s.piles[1].length === 104,
  moves(s) {
    const l = [], P = s.piles, hole = COL.find(p => !P[p].length);
    for (const f of COL) { const n = game.take(s, f); if (!n) continue;
      for (const t of COL) if (t !== f && P[t].length) { const k = top(P[t]).r - P[f].at(-1).r; if (k >= 1 && k <= n && (k === n || top(P[t]).s === P[f].at(-1).s)) l.push(`${f}.${k}.${t}`); }
      if (hole !== undefined && P[f].length > n) l.push(`${f}.${n}.${hole}`); }
    if (P[0].length && hole === undefined) l.push('d'); return l;
  },
  key: s => s.piles[0].length + '|' + s.piles.slice(2).map(p => p.map(c => c.up ? c.r * 4 + c.s : 'x' + c.id).join()).sort().join('|'),
  cost(s) { let c = -s.piles[1].length * 6 + s.piles[0].length * .8; for (const p of COL) { const l = s.piles[p]; if (!l.length) c -= 8; l.forEach((x, i) => { if (!x.up) c += 7; else if (i && l[i - 1].up) c += follows(l[i - 1], x) ? -2 : l[i - 1].r === x.r + 1 ? 1 : 4; }); } return c; },
  finish: () => null,
};
export default game;
