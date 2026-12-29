// Règles pures : ni affichage, ni réseau, ni hasard, ni horloge dans replay().
// Coups à distance : 'me' | 'mo' (écrit ou oral, par le créateur), 'i<tour>.<indice>', 'p<tour>' (j'ai parlé),
// 'v<tour>.<place>' (vote), 'a<tour>.<étape>.<place>' (on passe pour un absent).
import { PAIRS } from './mots.js';
export const MIN = 3, MAX = 8, LOCAL = 10, LONG = 60; // LOCAL : joueurs sur un seul téléphone ; LONG : longueur d'un indice
export const impostors = n => n < 6 ? 1 : 2;

/* ---------- tirage : la même graine donne la même partie sur tous les téléphones ---------- */
function dice(seed) {
  let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(l, r) { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(r() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; }
// graine = <salon>-<manche>. Les paires sont mélangées une fois par salon : pas de répétition d'une manche à l'autre.
export function deal(n, seed) {
  seed = String(seed); const cut = seed.lastIndexOf('-'), round = Math.abs(parseInt(seed.slice(cut + 1), 10)) || 0, seats = Array.from({ length: n }, (_, i) => i);
  const pair = PAIRS[shuffle(PAIRS.keys(), dice('paires ' + seed.slice(0, cut)))[round % PAIRS.length]], r = dice('manche ' + seed), swap = r() < .5;
  const [good, odd] = swap ? [pair[1], pair[0]] : pair, chosen = shuffle(seats, r).slice(0, impostors(n)), order = shuffle(seats, r);
  return { good, odd, bad: seats.map(p => chosen.includes(p)), order };
}

/* ---------- un indice ne doit pas contenir son propre mot ---------- */
const plain = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('œ', 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
export function betrays(text, word) {
  const t = ` ${plain(text)} `, w = plain(word); // mot court (« thé ») : seulement entier, pour laisser passer « théâtre »
  return w.length > 3 ? new RegExp(w.replaceAll(' ', '[sx]? ')).test(t) : t.split(' ').some(x => x === w || x === w + 's' || x === w + 'x');
}
export const tidy = t => String(t).replace(/\s+/g, ' ').trim();

/* ---------- état commun aux deux façons de jouer ---------- */
function fresh(n, seed, phase) {
  const d = deal(n, seed);
  return { n, ...d, words: d.bad.map(b => b ? d.odd : d.good), phase, mode: null, tour: 0, spoken: 0, out: d.bad.map(() => false), clues: [], votes: {}, log: [], over: false, win: null, count: 0, queue: [], player: null, wait: [] };
}
const alive = S => S.order.filter(p => !S.out[p]);
function open(S) { const k = S.tour % S.n; S.phase = 'i'; S.spoken = 0; S.votes = {}; S.queue = [...S.order.slice(k), ...S.order.slice(0, k)].filter(p => !S.out[p]); }
// fin d'un vote : out = place éliminée, ou null si personne ne sort
function close(S, out) {
  S.log.push({ tour: S.tour, votes: S.votes, out }); if (out !== null) S.out[out] = true;
  const left = alive(S), bad = left.filter(p => S.bad[p]).length;
  if (!bad || bad * 2 >= left.length) { S.over = true; S.phase = 'f'; S.win = bad ? 'imposteurs' : 'innocents'; } else { S.tour++; open(S); }
}
function settle(S) { // à qui de jouer
  S.player = S.phase === 'i' ? S.queue[S.spoken] ?? null : null;
  S.wait = S.phase === 'm' ? [0] : S.phase === 'i' ? [S.player] : S.phase === 'v' ? alive(S).filter(p => !(p in S.votes)) : [];
}
export const won = (S, p) => S.over && (S.win === 'imposteurs') === S.bad[p];

/* ---------- à distance ---------- */
export function replay(n, seed, moves) {
  const S = fresh(n, seed, 'm'); settle(S);
  const spoke = (p, text) => { S.clues.push({ p, tour: S.tour, text }); if (++S.spoken === S.queue.length) S.phase = 'v'; };
  const voted = (p, q) => {
    S.votes[p] = q; if (alive(S).some(x => !(x in S.votes))) return;
    const sum = {}; for (const x of Object.values(S.votes)) if (x !== null) sum[x] = (sum[x] || 0) + 1;
    const top = Math.max(0, ...Object.values(sum)), first = Object.keys(sum).filter(x => sum[x] === top); close(S, first.length === 1 ? +first[0] : null);
  };
  const act = (p, v) => {
    let m;
    if (/^m[eo]$/.test(v)) { if (S.phase !== 'm' || p !== 0) return false; S.mode = v[1]; open(S); return true; }
    if ((m = /^a(\d+)\.([miv])\.(\d)$/.exec(v))) {
      const q = +m[3]; if (+m[1] !== S.tour || m[2] !== S.phase || q === p || !S.wait.includes(q)) return false;
      if (S.phase === 'm') { S.mode = 'e'; open(S); } else if (S.phase === 'i') spoke(q, null); else voted(q, null); return true;
    }
    if ((m = /^i(\d+)\.(.+)$/s.exec(v))) {
      const text = tidy(m[2]); if (S.phase !== 'i' || S.mode !== 'e' || +m[1] !== S.tour || p !== S.player || !text || text.length > LONG || betrays(text, S.words[p])) return false; spoke(p, text); return true;
    }
    if ((m = /^p(\d+)$/.exec(v))) { if (S.phase !== 'i' || S.mode !== 'o' || +m[1] !== S.tour || p !== S.player) return false; spoke(p, ''); return true; }
    if ((m = /^v(\d+)\.(\d)$/.exec(v))) { const q = +m[2]; if (S.phase !== 'v' || +m[1] !== S.tour || q >= n || q === p || S.out[q] || !S.wait.includes(p)) return false; voted(p, q); return true; }
    return false;
  };
  for (const x of moves || []) {
    if (S.over) break; const { p, v } = x || {}; if (!Number.isInteger(p) || p < 0 || p >= n || typeof v !== 'string') continue;
    if (act(p, v)) { S.count++; settle(S); }
  }
  return S;
}

/* ---------- un seul téléphone : 's' (mot vu), 'd' (tour de parole fini), 'x<place>' ou 'x-' (éliminé, ou personne) ---------- */
export function local(n, seed, moves) {
  const S = fresh(n, seed, 's'); S.mode = 'o'; S.seen = 0;
  for (const v of moves || []) {
    if (S.over) break; const m = /^x(\d|-)$/.exec(v);
    if (v === 's' && S.phase === 's') { if (++S.seen === n) open(S); } else if (v === 'd' && S.phase === 'i') S.phase = 'v';
    else if (m && S.phase === 'v' && (m[1] === '-' || (+m[1] < n && !S.out[m[1]]))) close(S, m[1] === '-' ? null : +m[1]); else continue;
    S.count++;
  }
  S.player = S.phase === 's' ? S.seen : null; return S;
}

/* ---------- écran admin : la dernière manche commencée de ce salon est-elle finie ? ---------- */
export function finie(d, code) {
  try {
    const n = +d.rounds[0].setup[0]; if (!Number.isInteger(n) || n < MIN || n > MAX) return false;
    const r = Math.max(...Object.keys(d.rounds).filter(k => d.rounds[k]?.moves || d.rounds[k]?.setup).map(Number)), moves = [];
    for (let i = 0; d.rounds[r].moves?.[i]; i++) moves.push(d.rounds[r].moves[i]);
    return replay(n, `${code}-${r}`, moves).over;
  } catch { return false; }
}
