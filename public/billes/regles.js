// Solitaire à billes, plateau anglais de 33 trous. Case = ligne * 7 + colonne. Coup : 'départ.arrivée' (saut de deux cases).
export const HOLES = Array.from({ length: 49 }, (_, i) => i).filter(i => (i % 7 > 1 && i % 7 < 5) || (i > 13 && i < 35));
const at = new Map(HOLES.map((h, i) => [h, i])), CENTER = 24;
export const JUMPS = HOLES.flatMap(h => [[0, 1], [0, -1], [1, 0], [-1, 0]].flatMap(([y, x]) => { const r = Math.floor(h / 7) + 2 * y, c = h % 7 + 2 * x, to = r * 7 + c; return r >= 0 && r < 7 && c >= 0 && c < 7 && at.has(to) ? [{ from: h, over: h + 7 * y + x, to }] : []; }));
const draw = t => t.flatMap((l, y) => [...l].flatMap((c, x) => c === 'o' ? [y * 7 + x] : []));
// petites figures, de la plus simple à la plus longue
export const FIGURES = [
  ['La croix', ['', '   o', '  ooo', '   o', '   o']], ['Le plus', ['', '   o', '   o', ' ooooo', '   o', '   o']],
  ['La cheminée', ['  ooo', '  ooo', '  ooo', '  o o']], ['La pyramide', ['', '   o', '  ooo', ' ooooo', 'ooooooo']],
  ['La flèche', ['   o', '  ooo', ' ooooo', '   o', '   o', '  ooo', '  ooo']], ['Le losange', ['   o', '  ooo', ' ooooo', 'ooo ooo', ' ooooo', '  ooo', '   o']],
].map(([name, t]) => ({ name, cells: draw(t) }));
export const FULL = HOLES.filter(h => h !== CENTER);
export const start = mode => new Set(mode === 'full' ? FULL : FIGURES[mode].cells);
export const jump = (from, to) => JUMPS.find(j => j.from === from && j.to === to);
export const legal = s => JUMPS.filter(j => s.has(j.from) && s.has(j.over) && !s.has(j.to));
export function apply(s, v) { const m = /^(\d+)\.(\d+)$/.exec(v), j = m && jump(+m[1], +m[2]); if (!j || !s.has(j.from) || !s.has(j.over) || s.has(j.to)) return null; const n = new Set(s); n.delete(j.from); n.delete(j.over); n.add(j.to); return n; }

// Recherche d'une fin à une seule bille : { path }, { stuck: true } si c'est devenu impossible, {} si trop long.
const J = JUMPS.map(j => [at.get(j.from), at.get(j.over), at.get(j.to)]), COUNT = 33;
// les huit symétries du plateau : deux positions miroir comptent pour une
const SYM = [(y, x) => [y, x], (y, x) => [x, y], (y, x) => [6 - y, x], (y, x) => [y, 6 - x], (y, x) => [6 - y, 6 - x], (y, x) => [6 - x, y], (y, x) => [x, 6 - y], (y, x) => [6 - x, 6 - y]].map(f => HOLES.map(h => { const [y, x] = f(Math.floor(h / 7), h % 7); return 2 ** at.get(y * 7 + x); }));
// distance au centre : garder les billes groupées marche bien
const FAR = HOLES.map(h => { const y = Math.abs(Math.floor(h / 7) - 3), x = Math.abs(h % 7 - 3); return y * y + x * x; });
export function solve(s, cap = 60000) {
  const b = HOLES.map(h => s.has(h) ? 1 : 0), seen = new Set(), path = []; let n = 0, left = s.size;
  const key = () => { let k = Infinity; for (const m of SYM) { let v = 0; for (let i = 0; i < COUNT; i++) if (b[i]) v += m[i]; if (v < k) k = v; } return k; };
  const go = () => {
    if (left === 1) return true; const k = key(); if (seen.has(k)) return false; seen.add(k); if (++n > cap) return null;
    const l = []; for (const j of J) if (b[j[0]] && b[j[1]] && !b[j[2]]) l.push([FAR[j[2]] - FAR[j[0]] - FAR[j[1]], j]); l.sort((x, y) => x[0] - y[0]);
    for (const [, [f, o, t]] of l) { b[f] = b[o] = 0; b[t] = 1; left--; path.push(`${HOLES[f]}.${HOLES[t]}`); const r = go(); if (r !== false) return r; path.pop(); b[f] = b[o] = 1; b[t] = 0; left++; }
    return false;
  };
  const r = go(); return r ? { path } : r === false ? { stuck: true } : {};
}
