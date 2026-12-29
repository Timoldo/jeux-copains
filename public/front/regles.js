// Règles pures : ni affichage, ni réseau, ni hasard, ni horloge dans replay().
// Coups : 'm<h|c><e|o><thème>' (réglages du créateur : hasard ou choisi par un ami, écrit ou oral), 'c<nom>' (personnage pour le voisin),
// puis, k étant le numéro d'étape : 'q<k>.<question>', 'g<k>.<proposition>', 'r<k>.<o|n|s>' (réponse d'un ami), 'n<k>' (au suivant, à l'oral),
// 'f<k>' (il a trouvé, dit par un ami, à l'oral), 'x<k>' (j'abandonne), 'a<k>.<place>' (on passe un absent).
import { THEMES } from './mots.js';
export const MIN = 2, MAX = 8, LONG = 90, NOM = 32, SUITE = 3; // SUITE : questions de suite au plus
export const ALL = THEMES.flatMap(t => t.l);
export const deck = t => THEMES[t]?.l || ALL; // thème inconnu ou -1 = tout

function dice(seed) {
  let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(l, r = Math.random) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; }
// graine = <salon>-<manche> : mélangé une fois par salon, donc pas de répétition d'une manche à l'autre
export function deal(n, seed, theme) {
  seed = String(seed); const cut = seed.lastIndexOf('-'), round = Math.abs(parseInt(seed.slice(cut + 1), 10)) || 0, l = shuffle(deck(theme), dice(`perso ${theme} ${seed.slice(0, cut)}`));
  return Array.from({ length: n }, (_, p) => l[(round * n + p) % l.length]);
}
export const tidy = t => String(t).replace(/\s+/g, ' ').trim();

/* ---------- la proposition est-elle la bonne ? En cas de doute, ce sont les amis qui jugent. ---------- */
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('œ', 'oe').replace(/^(le|la|les|un|une|des) |^l['’]/, '').replace(/['’.-]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function gap(a, b) { let row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1])); row = next; } return row.at(-1); }
export function same(guess, name) { const a = plain(guess), b = plain(name); return !!a && (a === b || (b.length > 5 && gap(a, b) <= (b.length > 10 ? 2 : 1))); }

export function replay(n, seed, starter, moves) {
  const S = { n, phase: 'm', by: 'h', mode: 'e', theme: -1, cards: Array(n).fill(null), player: null, k: 0, streak: 0, ask: null, log: [], found: [], out: Array(n).fill(false), skips: Array(n).fill(0), over: false, winner: null, count: 0, wait: [0] };
  const free = p => !S.out[p] && !S.found.includes(p), prev = p => (p + n - 1) % n, luck = () => deal(n, seed, S.theme);
  const begin = () => { S.phase = 'j'; S.player = starter % n; S.wait = [S.player]; };
  const check = () => { if (S.player !== null && Array.from({ length: n }, (_, p) => p).filter(free).length <= 1) { S.over = true; S.phase = 'f'; S.winner = S.found[0] ?? null; S.player = null; S.ask = null; S.wait = []; return true; } return false; };
  const next = () => { S.ask = null; S.streak = 0; if (check()) return; do S.player = (S.player + 1) % n; while (!free(S.player)); S.wait = [S.player]; };
  const won = () => { S.log.push({ p: S.player, text: S.cards[S.player], a: 'f' }); S.found.push(S.player); next(); };
  const dealt = () => { if (S.cards.every(Boolean)) begin(); else S.wait = S.cards.flatMap((c, p) => c ? [] : [prev(p)]); };
  const act = (p, v) => {
    let m;
    if ((m = /^m([hc])([eo])(-1|\d)$/.exec(v))) {
      if (S.phase !== 'm' || p !== 0 || +m[3] >= THEMES.length) return false; S.by = m[1]; S.mode = m[2]; S.theme = +m[3];
      if (S.by === 'h') { S.cards = luck(); begin(); } else { S.phase = 'c'; dealt(); } return true;
    }
    if (v[0] === 'c') { const t = tidy(v.slice(1)), q = (p + 1) % n; if (S.phase !== 'c' || S.cards[q] || !t || t.length > NOM) return false; S.cards[q] = t; dealt(); return true; }
    if (!(m = /^([qgrnfxa])(\d+)(?:\.(.+))?$/s.exec(v)) || +m[2] !== S.k || S.over) return false;
    const [, c, , rest] = m, text = tidy(rest || ''), mine = p === S.player;
    if (c === 'a') { // absent
      const q = +text; if (!/^\d$/.test(text) || q === p || !S.wait.includes(q)) return false;
      if (S.phase === 'm') { S.cards = luck(); begin(); } else if (S.phase === 'c') { S.cards[(q + 1) % n] = luck()[(q + 1) % n]; dealt(); }
      else { if (++S.skips[q] > 1) S.out[q] = true; S.log.push({ p: q, text: '', a: 'a' }); next(); } return true;
    }
    if (S.phase !== 'j') return false; if (mine) S.skips[p] = 0;
    if (c === 'q') { if (!mine || S.mode !== 'e' || S.ask || !text || text.length > LONG) return false; S.ask = { text, guess: false }; S.wait = []; return true; }
    if (c === 'g') { if (!mine || S.ask || !text || text.length > LONG) return false; if (same(text, S.cards[p])) won(); else { S.ask = { text, guess: true }; S.wait = []; } return true; }
    if (c === 'r') {
      if (mine || !S.ask || !/^[ons]$/.test(text) || (S.ask.guess && text === 's')) return false; const { guess } = S.ask; if (guess && text === 'o') { won(); return true; }
      S.log.push({ p: S.player, text: S.ask.text, a: text, guess }); S.ask = null; S.wait = [S.player]; if (text === 'n' || (text === 'o' && ++S.streak >= SUITE)) next(); return true;
    }
    if (c === 'n') { if (!mine || S.mode !== 'o' || S.ask) return false; next(); return true; }
    if (c === 'f') { if (mine || S.mode !== 'o' || S.ask) return false; won(); return true; }
    if (c === 'x') { if (!mine) return false; S.out[p] = true; S.log.push({ p, text: S.cards[p], a: 'x' }); next(); return true; }
    return false;
  };
  for (const x of moves || []) {
    if (S.over) break; const { p, v } = x || {}; if (!Number.isInteger(p) || p < 0 || p >= n || typeof v !== 'string') continue;
    if (act(p, v)) { S.count++; S.k++; }
  }
  return S;
}

/* ---------- un seul téléphone, sur le front ---------- */
// Orientation du téléphone : haut = part du « vers le haut » qui sort de l'écran (1 : écran vers le ciel, −1 : vers le sol) ; x, y : bord droit ou haut du téléphone en l'air.
export function pose(beta, gamma) { const b = beta * Math.PI / 180, g = gamma * Math.PI / 180; return { haut: Math.cos(b) * Math.cos(g), x: -Math.cos(b) * Math.sin(g), y: Math.sin(b) }; }

/* ---------- écran admin : la dernière manche commencée de ce salon est-elle finie ? ---------- */
export function finie(d, code) {
  try {
    const n = +d.rounds[0].setup[0]; if (!Number.isInteger(n) || n < MIN || n > MAX) return false;
    const r = Math.max(...Object.keys(d.rounds).filter(k => d.rounds[k]?.moves || d.rounds[k]?.setup).map(Number)), moves = [];
    for (let i = 0; d.rounds[r].moves?.[i]; i++) moves.push(d.rounds[r].moves[i]);
    return replay(n, `${code}-${r}`, (d.starter + r) % n, moves).over;
  } catch { return false; }
}
