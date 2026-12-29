// Bois et billes de pierre, calculés une fois au lancement (aucune image à télécharger).
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }
const cloud = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .27 + noise(x * 4.3, y * 4.3) * .15 + noise(x * 9, y * 9) * .08;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
const canvas = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n); for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) { const p = f(x / n, y / n); d.data[k] = p[0]; d.data[k + 1] = p[1]; d.data[k + 2] = p[2]; d.data[k + 3] = p[3] ?? 255; } g.putImageData(d, 0, 0); return c; };
// pierres : fond, seconde teinte, veine, finesse des veines, grain
const STONES = [[[228, 226, 220], [205, 203, 198], [180, 178, 176], .05, 6], [[34, 35, 38], [16, 17, 19], [96, 98, 104], .03, 10], [[196, 208, 194], [120, 150, 132], [238, 242, 234], .1, 8], [[38, 66, 54], [18, 38, 31], [120, 160, 138], .05, 8], [[233, 184, 142], [214, 152, 108], [246, 214, 184], .07, 16], [[92, 66, 36], [44, 34, 26], [186, 122, 52], .1, 6], [[158, 156, 158], [120, 119, 124], [206, 204, 204], .06, 26], [[84, 92, 106], [48, 54, 66], [168, 176, 190], .07, 7], [[214, 216, 178], [176, 184, 128], [242, 242, 222], .08, 7]];
export function marbles(n = 112) {
  return STONES.map(([a, b, vein, thin, grain], k) => canvas(n, (u, v) => {
    const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y); if (r > 1) return [0, 0, 0, 0];
    const z = Math.sqrt(1 - r * r), q = 1 / (1 + z * .8), sx = x * q * 3 + k * 17, sy = y * q * 3 + k * 9, w = cloud(sx + 3, sy + 7) * 3, m = cloud(sx + w, sy + w * .7);
    let c = mix(a, b, (m - .35) * 3); c = mix(c, vein, 1 - Math.abs(cloud(sx * 1.3 + w, sy * 1.3) - .5) / thin); c = mix(c, b, (noise(sx * grain, sy * grain) - .6) * .9);
    const l = .42 + .72 * Math.max(0, -x * .42 - y * .6 + z * .68), hl = Math.max(0, -x * .36 - y * .52 + z * .775) ** 70 * 210, rim = Math.max(0, y * .5 + x * .3) * (1 - z) * 38;
    return [...c.map(v => v * l + hl + rim), Math.min(1, (1 - r) * n * .5) * 255];
  }).toDataURL());
}
export function wood(el, holes, spot) {
  const n = 760, c = canvas(n, (u, v) => {
    const x = u * 2 - 1, y = v * 2 - 1, r = Math.hypot(x, y); if (r > 1) return [0, 0, 0, 0];
    const g = noise(u * 5 + cloud(u * 2, v * 9) * 2, v * 64) * .5 + noise(u * 14, v * 190) * .3 + cloud(u * 3, v * 14) * .5; let p = mix([112, 66, 42], [58, 31, 20], g * 1.35 - .25);
    // relief : bord arrondi, puis rigole creusée entre .80 et .95
    const d = (r - .875) / .075, slope = Math.abs(d) < 1 ? d * 1.15 : r > .95 ? -(r - .95) * 16 : r > .775 ? .25 : 0, light = -(x * .5 + y * .85) / (r || 1); let l = 1 - slope * light * .5; if (Math.abs(d) < 1) l *= .72 + .2 * d * d; l += (1 - r) * .12;
    return [...p.map(v => v * l), Math.min(1, (1 - r) * n * .5) * 255];
  }), g = el.getContext('2d'); el.width = el.height = n; g.drawImage(c, 0, 0);
  for (const h of holes) { const [x, y] = spot(h).map(v => v * n), r = n * .034, a = g.createRadialGradient(x - r * .15, y - r * .3, r * .1, x, y, r); a.addColorStop(0, '#1a0c06'); a.addColorStop(.75, '#2c160d'); a.addColorStop(1, '#4b2a1b'); g.fillStyle = a; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#c08a6166'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r, .3, 2.6); g.stroke(); }
}
