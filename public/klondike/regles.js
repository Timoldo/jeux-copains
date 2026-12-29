// Solitaire classique (Klondike). Piles : 0 pioche, 1 retournées, 2-5 as, 6-12 colonnes. mode = cartes piochées à la fois (1 ou 3).
import { shuffle, card, flip, top, parse, alternate, run } from '../commun/paquet.js';
const COL = [6, 7, 8, 9, 10, 11, 12], ACE = [2, 3, 4, 5];
const game = {
  deal(seed, mode = 1) {
    const d = shuffle(52, seed).map(i => card(i)), piles = Array.from({ length: 13 }, () => []);
    for (let c = 0; c < 7; c++) for (let k = 0; k <= c; k++) piles[6 + c].push(flip(d.pop(), k === c));
    piles[0] = d; return { piles, mode };
  },
  take(s, p) { return p === 0 ? 0 : p < 6 ? Math.min(1, s.piles[p].length) : run(s.piles[p], alternate); }, // combien de cartes au plus
  fits(s, from, n, to) {
    const c = s.piles[from].at(-n), t = top(s.piles[to]);
    if (to < 2) return false; if (to < 6) return n === 1 && from !== to && (t ? t.s === c.s && c.r === t.r + 1 : c.r === 1);
    return t ? t.up && alternate(t, c) : c.r === 13;
  },
  apply(s, v) {
    const piles = [...s.piles];
    if (v === 'd') {
      if (piles[0].length) { const n = Math.min(s.mode, piles[0].length); piles[1] = [...piles[1], ...piles[0].slice(-n).reverse().map(c => flip(c))]; piles[0] = piles[0].slice(0, -n); }
      else if (piles[1].length) { piles[0] = piles[1].map(c => flip(c, false)).reverse(); piles[1] = []; } else return null;
      return { ...s, piles };
    }
    const m = parse(v); if (!m) return null; const [f, n, t] = m; if (f > 12 || t > 12 || f === t || n < 1 || n > game.take(s, f) || !game.fits(s, f, n, t)) return null;
    piles[t] = [...piles[t], ...piles[f].slice(-n)]; piles[f] = piles[f].slice(0, -n); if (f > 5 && piles[f].length) piles[f][piles[f].length - 1] = flip(top(piles[f]));
    return { ...s, piles };
  },
  won: s => ACE.every(p => s.piles[p].length === 13),
  // coups qui servent à quelque chose
  moves(s) {
    const l = [], P = s.piles;
    for (const f of [1, ...COL]) { const n = P[f].length; if (!n) continue; for (const t of ACE) if (game.fits(s, f, 1, t)) { l.push(`${f}.1.${t}`); break; } }
    for (const f of COL) { const n = game.take(s, f), whole = n === P[f].length; if (!n) continue; let hole = false;
      for (let k = n; k >= 1; k--) { const under = P[f].at(-k - 1); if (k < n && !(ACE.some(a => under && (top(P[a]) ? top(P[a]).s === under.s && top(P[a]).r + 1 === under.r : under.r === 1)))) continue;
        for (const t of COL) if (t !== f && game.fits(s, f, k, t)) { if (!P[t].length) { if ((whole && k === n) || hole) continue; hole = true; } l.push(`${f}.${k}.${t}`); } } }
    if (P[1].length) { let hole = false; for (const t of COL) if (game.fits(s, 1, 1, t)) { if (!P[t].length) { if (hole) continue; hole = true; } l.push(`1.1.${t}`); } }
    if (P[0].length || P[1].length) l.push('d');
    return l;
  },
  key: s => s.piles.map((p, i) => i > 5 ? p.map(c => c.up ? c.id : 'x').join() : i > 1 ? p.length : p.map(c => c.id).join()).join('|'),
  cost(s) { let c = 0; for (const p of ACE) c -= s.piles[p].length * 5; for (const p of COL) { const l = s.piles[p]; l.forEach((x, i) => { if (!x.up) c += 9; for (let k = 0; k < i; k++) if (l[k].s === x.s && l[k].r < x.r) c += 1.5; }); } return c + (s.piles[0].length + s.piles[1].length) * 2; },
  // tout est visible : la fin se joue toute seule
  finish(s) {
    if (COL.some(p => s.piles[p].some(c => !c.up))) return null; const l = []; let idle = 0;
    while (!game.won(s)) { const v = game.moves(s).find(v => ACE.some(a => v.endsWith('.1.' + a))) || 'd'; idle = v === 'd' ? idle + 1 : 0; if (idle > 60) return null; const n = game.apply(s, v); if (!n) return null; s = n; l.push(v); }
    return l;
  },
};
export default game;
