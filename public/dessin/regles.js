// Règles pures : ni affichage, ni réseau, ni hasard, ni horloge dans replay().
import { MOTS } from './mots.js';
export const DRAW = 80, MIN = 2, MAX = 8;
export const laps = n => n === 2 ? 3 : n <= 4 ? 2 : 1; // dessins par joueur

/* ---------- mots ---------- */
const decks = new Map();
// mélange propre à la manche, identique sur tous les téléphones
function deck(seed) {
  if (decks.has(seed)) return decks.get(seed);
  let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => { h = h + 0x6d2b79f5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const d = [...MOTS]; for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
  decks.set(seed, d); return d;
}
export const choices = (seed, turn) => deck(seed).slice(turn * 3, turn * 3 + 3);

// « Une Étoile » = « etoiles »
export const plain = s => s.toLowerCase().replaceAll('œ', 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
  .replace(/^(les|des|une|un|la|le)\s+|^l['’]\s*/, '').split(/[^a-z0-9]+/).filter(Boolean).map(w => w.length > 3 ? w.replace(/[sx]$/, '') : w).join('');
function near(a, b) { // une seule lettre d'écart
  if (Math.abs(a.length - b.length) > 1 || b.length < 4) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/* ---------- traits : feuille de 512 × 512, trois caractères par point ---------- */
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', V = Object.fromEntries([...A].map((c, i) => [c, i]));
export const pack = (x, y) => { const n = x * 512 + y; return A[n >> 12] + A[n >> 6 & 63] + A[n & 63]; };
export const unpack = (d, i) => { const n = V[d[i * 3]] * 4096 + V[d[i * 3 + 1]] * 64 + V[d[i * 3 + 2]]; return [n >> 9, n & 511]; };
const PTS = /^([A-Za-z0-9_-]{3})+$/;

/* ---------- déroulement ----------
   w<0-2>            le dessinateur choisit un mot
   s<couleur><taille><points>, c<points>, u, x   nouveau trait, suite du trait, annuler, tout effacer
   g<tour>:<secondes restantes>:<texte>          proposition
   f<tour>           fin du tour (temps écoulé, ou dessinateur parti) */
export function replay(n, starter, seed, moves) {
  const total = n * laps(n), scores = new Array(n).fill(0);
  const S = { n, total, scores, turn: 0, phase: 'choose', drawer: starter % n, word: null, found: [], strokes: [], resets: 0, feed: [], last: null, over: false };
  const end = () => {
    if (S.word) scores[S.drawer] += Math.round(10 * S.found.length / (n - 1));
    S.last = { turn: S.turn, drawer: S.drawer, word: S.word, found: S.found, strokes: S.strokes };
    S.turn++; S.word = null; S.found = []; S.strokes = []; S.resets = 0; S.feed = [];
    S.drawer = (starter + S.turn) % n; S.phase = S.turn >= total ? 'over' : 'choose'; S.over = S.turn >= total;
  };
  for (const { p, v } of moves) {
    if (S.over || !Number.isInteger(p) || p < 0 || p >= n || typeof v !== 'string') continue;
    const k = v[0];
    if (k === 'f') { if (v === 'f' + S.turn) end(); continue; }
    if (S.phase === 'choose') { if (p === S.drawer && /^w[0-2]$/.test(v)) { S.word = choices(seed, S.turn)[+v[1]]; S.phase = 'draw'; } continue; }
    if (k === 'g') {
      const m = /^g(\d+):(\d+):(.+)$/.exec(v);
      if (!m || +m[1] !== S.turn || p === S.drawer || S.found.some(f => f.p === p)) continue;
      const a = plain(m[3]), b = plain(S.word); if (!a) continue;
      if (a !== b) { S.feed.push({ p, text: m[3].slice(0, 30), near: near(a, b) }); continue; }
      const points = 5 + Math.ceil(10 * Math.min(+m[2], DRAW) / DRAW);
      S.found.push({ p, points }); scores[p] += points; S.feed.push({ p, ok: true });
      if (S.found.length === n - 1) end();
    } else if (p === S.drawer) {
      if (k === 's' && /^[0-7][0-2]$/.test(v.slice(1, 3)) && PTS.test(v.slice(3))) S.strokes.push({ c: +v[1], s: +v[2], d: v.slice(3) });
      else if (k === 'c' && S.strokes.length && PTS.test(v.slice(1))) S.strokes.at(-1).d += v.slice(1);
      else if (v === 'u' && S.strokes.length) { S.strokes.pop(); S.resets++; }
      else if (v === 'x') { S.strokes = []; S.resets++; }
    }
  }
  return S;
}
