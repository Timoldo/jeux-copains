// Compteur de points : calculs purs. Partie : { players: [{ n: nom, c: couleur }], start, target, low, step, log: [{ p, v }] }
export const MAX = 12, STEPS = [1, 5, 10, 50, 100];
export const total = (g, p) => g.log.reduce((s, e) => s + (e.p === p ? e.v : 0), g.start);
export const totals = g => g.players.map((_, p) => total(g, p));
// places : les ex æquo ont le même rang
export function ranking(g) {
  const t = totals(g), better = (a, b) => g.low ? a < b : a > b;
  return t.map((v, p) => ({ p, v, rank: 1 + t.filter(x => better(x, v)).length })).sort((a, b) => a.rank - b.rank || a.p - b.p);
}
export const reached = (g, v) => !!g.target && (g.target > g.start ? v >= g.target : v <= g.target);
// appui long : de plus en plus vite, en tombant sur des comptes ronds. k = nombre de battements, sum = total déjà ajouté
export function hold(sum, k, step) { const size = step * (k < 8 ? 1 : k < 18 ? 5 : k < 32 ? 10 : 50); return (Math.floor(sum / size) + 1) * size; }
// calcul tapé au clavier : « 10+5+3 »
export const calc = t => t.split('+').reduce((s, x) => s + (parseInt(x, 10) || 0), 0);
const LADDER = [1, 2, 3, 5, 10, 15, 20, 25, 30, 50, 100, 150, 200, 250, 500, 1000, 2000, 5000, 10000];

// Propositions pour un joueur : ce qui revient souvent dans cette partie, ce qu'il faut pour atteindre l'objectif,
// puis des valeurs rondes du même ordre de grandeur. Renvoie [{ v, label? }], huit au plus.
export function propose(g, p) {
  const now = total(g, p), seen = new Map(), out = [];
  g.log.slice(-60).reverse().forEach((e, age) => seen.set(e.v, (seen.get(e.v) || 0) + .93 ** age * (e.p === p ? 1.4 : 1)));
  const usual = [...seen].filter(([v]) => v).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([v]) => v), left = g.target ? g.target - now : 0;
  if (left && !reached(g, now)) out.push({ v: left, label: `Arriver à ${g.target}` });
  const has = v => out.some(x => x.v === v), add = v => { if (v && !has(v) && out.length < 8) out.push({ v }); };
  usual.forEach(add);
  const sizes = g.log.slice(-30).map(e => Math.abs(e.v)).filter(Boolean).sort((a, b) => a - b), way = g.target && g.target < g.start ? -1 : 1;
  const mid = sizes.length ? sizes[sizes.length >> 1] : Math.max(5, Math.round(Math.abs(g.target ? g.target - g.start : 0) / 15) || 5);
  [...LADDER].sort((a, b) => Math.abs(Math.log(a / mid)) - Math.abs(Math.log(b / mid))).forEach(v => add(v * way));
  const [first, ...rest] = out[0]?.label ? out : [null, ...out]; rest.sort((a, b) => a.v - b.v); return first ? [first, ...rest] : rest;
}
// ce qui sort du téléphone est relu avec prudence
export function clean(g) {
  if (!g || !Array.isArray(g.players) || !g.players.length || !Array.isArray(g.log)) return null; const num = (v, d) => Number.isFinite(v) ? v : d, n = Math.min(MAX, g.players.length);
  return { players: g.players.slice(0, n).map((x, i) => ({ n: String(x?.n || `Joueur ${i + 1}`).slice(0, 14), c: num(x?.c, i) % MAX })), start: num(g.start, 0), target: num(g.target, 0), low: !!g.low, step: num(g.step, 1) || 1, log: g.log.filter(e => Number.isInteger(e?.p) && e.p >= 0 && e.p < n && Number.isFinite(e.v)) };
}
export const summary = g => ranking(g).map(r => `${r.rank}. ${g.players[r.p].n} : ${r.v}`).join('\n');
