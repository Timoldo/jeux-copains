// Dessin des cristaux et couleurs de la lumière. Unité : 40 par case.
import { PIECES } from './regles.js';
export const U = 40;
export const LIGHT = ['transparent', '#ff3348', '#ffd21f', '#ff8a1c', '#2f7dff', '#a24bff', '#27c456', '#0b0910', '#ffffff', '#ff8fbd', '#fff27a', '#ffbe85', '#86d2ff', '#cfa6ff', '#a4f29b', '#9b9ba8'];
const TINT = { 1: ['#ff9aa0', '#f0334a', '#a80f2c'], 2: ['#fff0a0', '#ffc81f', '#bf7d00'], 4: ['#9fd0ff', '#2f7dff', '#1540ab'], 8: ['#ffffff', '#dfe8f5', '#93a6c4'] };
const CORNERS = [[], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[1, 0], [1, 1], [0, 1]], [[0, 0], [1, 1], [0, 1]], [[0, 0], [1, 0], [1, 1], [0, 1]]];
// contour : on assemble les cases et on efface les côtés communs
function outline(shape) {
  const edges = new Map();
  shape.forEach((l, r) => l.forEach((v, c) => { const p = CORNERS[v].map(([x, y]) => [c + x, r + y]); p.forEach((a, i) => { const b = p[(i + 1) % p.length], back = `${b}>${a}`; if (edges.has(back)) edges.delete(back); else edges.set(`${a}>${b}`, [a, b]); }); }));
  const next = new Map([...edges.values()].map(([a, b]) => [String(a), b])); const first = edges.values().next().value[0], pts = [first];
  for (let p = next.get(String(first)); String(p) !== String(first); p = next.get(String(p))) pts.push(p);
  const n = pts.length; return pts.filter((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); });
}
// facettes taillées autour du centre, éclairées par le haut à gauche
export function crystal(i, o) {
  const p = outline(PIECES[i].turns[o]).map(([x, y]) => [x * U, y * U]), n = p.length, [hi, mid, lo] = TINT[PIECES[i].color];
  const cx = p.reduce((s, a) => s + a[0], 0) / n, cy = p.reduce((s, a) => s + a[1], 0) / n, q = p.map(([x, y]) => [cx + (x - cx) * .5, cy + (y - cy) * .5]);
  const poly = (l, fill, more = '') => `<polygon points="${l.map(a => a.map(v => +v.toFixed(1)).join()).join(' ')}" fill="${fill}" ${more}/>`;
  const sides = p.map((a, k) => { const b = p[(k + 1) % n], nx = b[1] - a[1], ny = a[0] - b[0], l = (-nx * .6 - ny * .8) / Math.hypot(nx, ny); return poly([a, b, q[(k + 1) % n], q[k]], l > .35 ? hi : l > -.35 ? mid : lo); }).join('');
  return `<g class="gem">${poly(p, '#0007', 'transform="translate(0 5)"')}${poly(p, mid)}${sides}${poly(q, hi, 'opacity=".55"')}${poly(p, 'none', `stroke="${hi}" stroke-width="1.500" stroke-linejoin="round" class="rim"`)}</g>`;
}
