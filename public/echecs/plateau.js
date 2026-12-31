// Un échiquier : pièces qui glissent, toucher ou faire glisser. Ne connaît pas les règles.
import PIECES from './pieces.js';
import { CASES } from './regles.js';
const NOM = { k: 'roi', q: 'dame', r: 'tour', b: 'fou', n: 'cavalier', p: 'pion' };
export const dessin = x => `<svg viewBox="0 0 40 40" aria-hidden="true">${PIECES[x]}</svg>`;
export const nomPiece = x => `${NOM[x[1]]} ${x[0] === 'w' ? 'blanc' : 'noir'}`;
// f = { toucher(case), glisser(de, vers), prendre(case) = peut-on la faire glisser ? }
export function plateau(el, f) {
  el.classList.add('plateau'); const B = {}, sol = document.createElement('div'), haut = document.createElement('div'); sol.className = 'sol'; haut.className = 'haut'; let sens = 'w', P = {}; const E = new Map(); // case -> élément
  const place = (e, k) => { const x = 'abcdefgh'.indexOf(k[0]), y = 8 - k[1]; e.style.setProperty('--x', sens === 'w' ? x : 7 - x); e.style.setProperty('--y', sens === 'w' ? y : 7 - y); };
  for (const k of CASES) { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.className = ('abcdefgh'.indexOf(k[0]) + +k[1]) % 2 ? 'noire' : 'claire'; B[k] = b; sol.append(b); }
  el.append(sol, haut);
  const nommer = () => { for (const k of CASES) B[k].setAttribute('aria-label', k + (P[k] ? ', ' + nomPiece(P[k]) : '')); };
  const ranger = () => { for (const k of CASES) { place(B[k], k); const x = 'abcdefgh'.indexOf(k[0]); B[k].dataset.c = +k[1] === (sens === 'w' ? 1 : 8) ? k[0] : ''; B[k].dataset.r = x === (sens === 'w' ? 0 : 7) ? k[1] : ''; } for (const [k, e] of E) place(e, k); };
  const sous = e => { const r = el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return x < 0 || y < 0 || x > 7 || y > 7 ? '' : 'abcdefgh'[sens === 'w' ? x : 7 - x] + (sens === 'w' ? 8 - y : y + 1); };
  let g = null; // { k, e, x, y, parti }
  el.onpointerdown = e => { const k = sous(e); if (!k || g) return; const p = E.get(k); g = { k, id: e.pointerId, x: e.clientX, y: e.clientY, p: p && f.prendre(k) ? p : null }; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (!g?.p || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.parti && Math.hypot(dx, dy) < 8) return; if (!g.parti) { g.parti = true; g.p.classList.add('tenue'); f.toucher(g.k, true); } g.p.style.translate = `${dx}px ${dy - 18}px`; for (const k of CASES) B[k].classList.toggle('dessous', k === sous(e)); };
  const lacher = e => { if (!g || e.pointerId !== g.id) return; const { k, p, parti } = g, v = e.type === 'pointerup' ? sous(e) : ''; g = null; for (const q of CASES) B[q].classList.remove('dessous'); if (parti) { p.classList.remove('tenue'); p.classList.add('pose'); p.style.translate = ''; setTimeout(() => p.classList.remove('pose'), 60); if (v !== k) f.glisser(k, v); } else if (v === k) f.toucher(k); };
  el.onpointerup = lacher; el.onpointercancel = lacher; el.onkeydown = e => { const k = e.target.dataset.k; if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); f.toucher(k); } };
  ranger(); nommer();
  return {
    // pieces = { e4: 'wp', … } ; une pièce déplacée glisse, une pièce prise s'efface
    mettre(n) {
      const partis = [...E].filter(([k]) => n[k] !== P[k]), arrives = Object.keys(n).filter(k => n[k] !== P[k]);
      for (const [k] of partis) E.get(k).dataset.libre = 1; const libres = partis.map(([k, e]) => ({ k, e, t: P[k] })); for (const [k] of partis) E.delete(k);
      for (const k of arrives) { const i = libres.findIndex(l => l.t === n[k]); let e; if (i >= 0) { e = libres.splice(i, 1)[0].e; delete e.dataset.libre; } else { e = document.createElement('span'); e.className = 'piece'; e.dataset.p = n[k]; e.innerHTML = dessin(n[k]); haut.append(e); } E.set(k, e); place(e, k); }
      for (const l of libres) { l.e.classList.add('prise'); setTimeout(() => l.e.remove(), 180); } P = { ...n }; nommer();
    },
    marquer(o) { for (const k of CASES) { const c = B[k].classList; c.toggle('dernier', !!o.dernier?.includes(k)); c.toggle('choisie', o.choisie === k); c.toggle('but', !!o.buts?.includes(k)); c.toggle('occupee', !!P[k]); c.toggle('echec', o.echec === k); c.toggle('doute', !!o.doutes?.includes(k)); } },
    tourner(c) { sens = c || (sens === 'w' ? 'b' : 'w'); el.classList.add('fixe'); ranger(); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('fixe'))); }, get sens() { return sens; }, get pieces() { return P; },
  };
}
