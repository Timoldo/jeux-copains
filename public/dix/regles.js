// Règles pures : ni affichage, ni réseau, ni horloge. À chaque tour, le juge a une note secrète et les autres la devinent.
export const MIN = 2, MAX = 8, LOCAL = 10, TEXTE = 120; // 8 téléphones au plus, 10 joueurs sur un seul téléphone
export const passages = n => n <= 2 ? 3 : n <= 4 ? 2 : 1; // nombre de fois où chacun est juge
export const gain = ecart => ecart > 2 ? 0 : 3 - ecart; // pile 3, à un près 2, à deux près 1

// notes de la partie, tirées de la graine : jamais deux fois de suite la même, ni la même deux fois de suite pour un juge
export function notes(n, seed) {
  let h = 2166136261; for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => { h = h + 0x6d2b79f5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const l = [];
  while (l.length < n * passages(n)) { const v = Math.floor(rnd() * 11); if (v !== l.at(-1) && v !== l.at(-n)) l.push(v); }
  return l;
}
export const propre = t => t.replace(/\s+/g, ' ').trim();

/* ---------- déroulement ----------
   Phases : m façon de jouer, s le juge prépare sa phrase, g les autres devinent
   mE ou mO                      le premier joueur choisit : à l'écrit ou à l'oral
   s<tour>.<u|e>.<phrase>        phrase du juge (vide à l'oral), u = « un 10 », e = « une 10 »
   g<tour>.<0-10>                réponse d'un joueur
   a0.m, a<tour>.j, a<tour>.<p>  à la place d'un absent, envoyé par un autre : choix par défaut, juge sauté, réponse sautée */
export function replay(n, starter, seed, moves) {
  const N = notes(n, seed), S = { n, total: N.length, turn: 0, phase: 'm', oral: false, judge: starter % n, note: N[0], guesses: Array(n).fill(null), out: Array(n).fill(false), text: '', fem: false, scores: Array(n).fill(0), missed: Array(n).fill(false), log: [], count: 0, over: false };
  const next = skipped => {
    const points = S.scores.map(() => 0);
    if (!skipped) S.guesses.forEach((v, p) => { if (v === null) return; const d = Math.abs(v - S.note); points[p] = gain(d); if (d <= 1) points[S.judge]++; });
    points.forEach((x, p) => { S.scores[p] += x; });
    S.log.push({ judge: S.judge, note: S.note, text: S.text, fem: S.fem, guesses: S.guesses, points, skipped });
    S.turn++; S.text = ''; S.fem = false; S.guesses = Array(n).fill(null); S.out = Array(n).fill(false);
    if (S.turn >= S.total) { S.over = true; S.phase = 'o'; S.judge = S.note = null; return; }
    S.judge = (S.judge + 1) % n; S.note = N[S.turn]; S.phase = 's';
  };
  const all = () => { if (S.guesses.every((v, p) => p === S.judge || v !== null || S.out[p])) next(false); };
  const act = (p, v) => {
    let m;
    if (S.phase === 'm') { if (v === 'a0.m' && p !== 0) { S.missed[0] = true; S.phase = 's'; return true; } if (p !== 0 || !/^m[EO]$/.test(v)) return false; S.oral = v === 'mO'; S.phase = 's'; return true; }
    if ((m = /^s(\d+)\.([ue])\.([^]*)$/.exec(v))) {
      const text = S.oral ? '' : propre(m[3]); if (S.phase !== 's' || +m[1] !== S.turn || p !== S.judge || (!S.oral && !text) || text.length > TEXTE) return false;
      S.text = text; S.fem = m[2] === 'e'; S.phase = 'g'; S.missed[p] = false; return true;
    }
    if ((m = /^g(\d+)\.(\d|10)$/.exec(v))) {
      if (S.phase !== 'g' || +m[1] !== S.turn || p === S.judge || S.guesses[p] !== null || S.out[p]) return false;
      S.guesses[p] = +m[2]; S.missed[p] = false; all(); return true;
    }
    if ((m = /^a(\d+)\.(j|\d)$/.exec(v)) && +m[1] === S.turn) {
      if (m[2] === 'j') { if (S.phase !== 's' || p === S.judge) return false; S.missed[S.judge] = true; next(true); return true; }
      const q = +m[2]; if (S.phase !== 'g' || q >= n || q === p || q === S.judge || S.guesses[q] !== null || S.out[q]) return false;
      S.out[q] = S.missed[q] = true; all(); return true;
    }
    return false;
  };
  for (const c of Array.isArray(moves) ? moves : []) {
    const { p, v } = c || {}; if (S.over) break;
    if (Number.isInteger(p) && p >= 0 && p < n && typeof v === 'string' && act(p, v)) S.count++;
  }
  S.rank = S.scores.map(x => S.scores.filter(y => y > x).length + 1);
  S.order = S.scores.map((_, p) => p).sort((a, b) => S.scores[b] - S.scores[a] || a - b);
  return S;
}

// La dernière manche commencée de ce salon est-elle finie ? (écran d'administration) Ne lève jamais d'erreur.
export function finie(d, code) {
  try {
    const n = +d.rounds[0].setup[0]; if (!Number.isInteger(n) || n < MIN || n > MAX) return false;
    const r = Math.max(...Object.keys(d.rounds).filter(k => /^\d+$/.test(k) && d.rounds[k]).map(Number)), M = d.rounds[r].moves, moves = [];
    for (let i = 0; M?.[i]; i++) moves.push(M[i]);
    return replay(n, (d.starter + r) % n, `${code}-${r}`, moves).over;
  } catch { return false; }
}
