// Règles pures : ni affichage, ni réseau, ni hasard, ni horloge dans replay(). Version de base, de 2 à 4 joueurs.
export const MIN = 2, MAX = 4;
// c : bleu = tour de tout le monde, vert = son tour, rouge = tour des autres, violet = son tour et une seule par joueur
export const CARDS = [
  { id: 'ble', name: 'Champ de blé', c: 'bleu', on: [1], cost: 1, gain: 1, kind: 'ble' },
  { id: 'ferme', name: 'Ferme', c: 'bleu', on: [2], cost: 1, gain: 1, kind: 'vache' },
  { id: 'boulangerie', name: 'Boulangerie', c: 'vert', on: [2, 3], cost: 1, gain: 1, kind: 'commerce' },
  { id: 'cafe', name: 'Café', c: 'rouge', on: [3], cost: 2, gain: 1, kind: 'tasse' },
  { id: 'superette', name: 'Supérette', c: 'vert', on: [4], cost: 2, gain: 3, kind: 'commerce' },
  { id: 'foret', name: 'Forêt', c: 'bleu', on: [5], cost: 3, gain: 1, kind: 'roue' },
  { id: 'stade', name: 'Stade', c: 'violet', on: [6], cost: 6 },
  { id: 'tele', name: 'Chaîne de télé', c: 'violet', on: [6], cost: 7 },
  { id: 'affaires', name: 'Centre d’affaires', c: 'violet', on: [6], cost: 8 },
  { id: 'fromagerie', name: 'Fromagerie', c: 'vert', on: [7], cost: 5, gain: 3, per: 'vache' },
  { id: 'meubles', name: 'Fabrique de meubles', c: 'vert', on: [8], cost: 3, gain: 3, per: 'roue' },
  { id: 'mine', name: 'Mine', c: 'bleu', on: [9], cost: 6, gain: 5, kind: 'roue' },
  { id: 'restaurant', name: 'Restaurant', c: 'rouge', on: [9, 10], cost: 3, gain: 2, kind: 'tasse' },
  { id: 'verger', name: 'Verger', c: 'bleu', on: [10], cost: 3, gain: 3, kind: 'ble' },
  { id: 'marche', name: 'Marché', c: 'vert', on: [11, 12], cost: 2, gain: 2, per: 'ble' },
];
export const MONUMENTS = [
  { id: 'gare', name: 'Gare', cost: 4 }, { id: 'commercial', name: 'Centre commercial', cost: 10 },
  { id: 'parc', name: 'Parc d’attractions', cost: 16 }, { id: 'radio', name: 'Tour radio', cost: 22 },
];
const [GARE, MALL, PARC, RADIO] = [0, 1, 2, 3], N = CARDS.length, STADE = 6, TELE = 7, AFFAIRES = 8;
export const cardIndex = id => CARDS.findIndex(c => c.id === id);
export const purple = i => CARDS[i].c === 'violet';

// ce que rapporte une carte i du joueur p quand elle s'active
function worth(cards, mon, i) {
  const c = CARDS[i]; if (c.per) return c.gain * cards.reduce((s, n, k) => s + (CARDS[k].kind === c.per ? n : 0), 0);
  return c.gain + (mon[MALL] && (c.kind === 'tasse' || c.kind === 'commerce') ? 1 : 0);
}
// argent échangé pour un lancer : rouges d'abord (en remontant l'ordre du tour), puis bleues et vertes, puis le stade
export function resolve(S, sum) {
  const { n, player: a } = S, coins = [...S.coins], on = i => CARDS[i].on.includes(sum);
  for (let k = 1; k < n; k++) { const p = (a - k + n) % n; for (let i = 0; i < N; i++) if (CARDS[i].c === 'rouge' && on(i)) { const x = Math.min(coins[a], S.cards[p][i] * worth(S.cards[p], S.mon[p], i)); coins[a] -= x; coins[p] += x; } }
  for (let p = 0; p < n; p++) for (let i = 0; i < N; i++) if (on(i) && (CARDS[i].c === 'bleu' || (CARDS[i].c === 'vert' && p === a))) coins[p] += S.cards[p][i] * worth(S.cards[p], S.mon[p], i);
  if (sum === 6 && S.cards[a][STADE]) for (let p = 0; p < n; p++) if (p !== a) { const x = Math.min(2, coins[p]); coins[p] -= x; coins[a] += x; }
  return coins;
}

/* ---------- déroulement ----------
   Phases : r lancer, k garder ou relancer (tour radio), v choisir qui paie la télé, x échange du centre d'affaires, b construire
   r35 ou r4      lancer (deux dés avec la gare)        k            garder
   v<place>       télé : prend 5 pièces à ce joueur     x<place>.<ma carte>.<sa carte>   ou   n : pas d'échange
   b<0-14>        construire    m<0-3>  monument        p            ne rien construire
   a<nombre de coups>.<coup>    coup joué pour un absent, envoyé par n'importe qui */
export function replay(n, starter, moves) {
  const S = { n, coins: Array(n).fill(3), cards: [], mon: [], stock: CARDS.map((_, i) => purple(i) ? n : 6), player: starter % n, phase: 'r', dice: null, rerolled: false, again: false, turn: 1, count: 0, rolls: 0, last: null, over: false, winner: null };
  for (let p = 0; p < n; p++) { S.cards.push(CARDS.map(c => +(c.id === 'ble' || c.id === 'boulangerie'))); S.mon.push([false, false, false, false]); }
  const others = () => S.coins.map((_, p) => p).filter(p => p !== S.player);
  const afterTele = () => { S.phase = sumOf(S.dice) === 6 && S.cards[S.player][AFFAIRES] ? 'x' : 'b'; };
  const settle = () => {
    const coins = resolve(S, sumOf(S.dice)); S.last.gains = coins.map((c, p) => c - S.coins[p]); S.coins = coins;
    S.again = S.mon[S.player][PARC] && S.dice.length === 2 && S.dice[0] === S.dice[1];
    if (sumOf(S.dice) === 6 && S.cards[S.player][TELE] && others().some(p => S.coins[p])) S.phase = 'v'; else afterTele();
  };
  const next = () => { if (!S.again) S.player = (S.player + 1) % n; S.turn++; S.phase = 'r'; S.rerolled = false; S.again = false; };
  const act = v => {
    const p = S.player, mine = S.cards[p]; let m;
    if ((m = /^r([1-6])([1-6])?$/.exec(v)) && (S.phase === 'r' || (S.phase === 'k' && !S.rerolled))) {
      if (m[2] && !S.mon[p][GARE]) return false;
      S.rerolled = S.phase === 'k'; S.dice = m[2] ? [+m[1], +m[2]] : [+m[1]]; S.rolls++; S.last = { type: 'roll', p, gains: null };
      if (S.mon[p][RADIO] && !S.rerolled) S.phase = 'k'; else settle(); return true;
    }
    if (v === 'k' && S.phase === 'k') { S.last = { type: 'roll', p, gains: null }; settle(); return true; }
    if ((m = /^v([0-3])$/.exec(v)) && S.phase === 'v') {
      const q = +m[1]; if (q >= n || q === p || !S.coins[q]) return false;
      const x = Math.min(5, S.coins[q]); S.coins[q] -= x; S.coins[p] += x; S.last = { type: 'tele', p, q, x, gains: S.coins.map((_, k) => k === p ? x : k === q ? -x : 0) }; afterTele(); return true;
    }
    if (S.phase === 'x' && v === 'n') { S.last = { type: 'pass', p }; S.phase = 'b'; return true; }
    if ((m = /^x([0-3])\.(\d|1[0-4])\.(\d|1[0-4])$/.exec(v)) && S.phase === 'x') {
      const [q, i, k] = m.slice(1).map(Number); if (q >= n || q === p || purple(i) || purple(k) || !mine[i] || !S.cards[q][k]) return false;
      mine[i]--; S.cards[q][i]++; S.cards[q][k]--; mine[k]++; S.last = { type: 'swap', p, q, i, k }; S.phase = 'b'; return true;
    }
    if (S.phase !== 'b') return false;
    if (v === 'p') { S.last = { type: 'pass', p }; next(); return true; }
    if (!canBuy(S, p, v)) return false;
    const k = +v.slice(1);
    if (v[0] === 'b') { S.coins[p] -= CARDS[k].cost; mine[k]++; S.stock[k]--; } else { S.coins[p] -= MONUMENTS[k].cost; S.mon[p][k] = true; }
    S.last = { type: 'build', p, v }; if (S.mon[p].every(Boolean)) { S.over = true; S.winner = p; } else next(); return true;
  };
  for (const { p, v } of moves) {
    if (S.over || !Number.isInteger(p) || p < 0 || p >= n || typeof v !== 'string') continue;
    const m = /^a(\d+)\.(.+)$/.exec(v); if (m ? +m[1] === S.count && act(m[2]) : p === S.player && act(v)) S.count++;
  }
  // classement : monuments finis, puis pièces
  const done = p => S.mon[p].filter(Boolean).length; S.done = S.mon.map((_, p) => done(p));
  S.order = S.coins.map((_, p) => p).sort((a, b) => S.done[b] - S.done[a] || S.coins[b] - S.coins[a] || a - b);
  return S;
}
export const sumOf = d => d.reduce((a, b) => a + b, 0);
export function canBuy(S, p, v) {
  const m = /^(b)(\d|1[0-4])$|^(m)([0-3])$/.exec(v); if (!m) return false;
  if (m[3]) return !S.mon[p][m[4]] && S.coins[p] >= MONUMENTS[m[4]].cost;
  const i = +m[2]; return S.stock[i] > 0 && S.coins[p] >= CARDS[i].cost && !(purple(i) && S.cards[p][i]);
}
export const canBuyAny = (S, p) => CARDS.some((_, i) => canBuy(S, p, 'b' + i)) || MONUMENTS.some((_, i) => canBuy(S, p, 'm' + i));

/* ---------- ordinateur ---------- */
const ONE = Array.from({ length: 6 }, (_, i) => [i + 1, 1 / 6]), TWO = Array.from({ length: 11 }, (_, i) => [i + 2, (6 - Math.abs(5 - i)) / 36]);
// gain moyen du joueur p au tour du joueur a, avec ces dés (vol compris, borné par ce que les autres ont d'habitude)
function mean(S, p, a, dist) {
  const cards = S.cards[p], mon = S.mon[p]; let s = 0;
  for (const [sum, q] of dist) {
    for (let i = 0; i < N; i++) if (cards[i] && CARDS[i].on.includes(sum)) {
      const c = CARDS[i].c;
      if (c === 'bleu' || (c === 'vert' && a === p)) s += q * cards[i] * worth(cards, mon, i);
      else if (c === 'rouge' && a !== p) s += q * Math.min(cards[i] * worth(cards, mon, i), 5) * .8;
    }
    if (sum === 6 && a === p) s += q * ((cards[STADE] ? 2 * (S.n - 1) * .9 : 0) + (cards[TELE] ? 4.5 : 0) + (cards[AFFAIRES] ? 2 : 0));
  }
  return s;
}
// gain moyen sur un tour de table
function income(S, p) {
  const mine = S.mon[p][GARE] ? Math.max(mean(S, p, p, ONE), mean(S, p, p, TWO)) : mean(S, p, p, ONE); let s = mine * (S.mon[p][PARC] && S.mon[p][GARE] ? 1.15 : 1) * (S.mon[p][RADIO] ? 1.3 : 1);
  for (let a = 0; a < S.n; a++) if (a !== p) s += mean(S, p, a, S.mon[a][GARE] ? TWO : ONE); return s;
}
const withCards = (S, p, f) => { const T = { ...S, cards: S.cards.map(c => [...c]), mon: S.mon.map(m => [...m]) }; f(T.cards, T.mon); return income(T, p); };
const roll = (two, rnd) => 'r' + (1 + Math.floor(rnd() * 6)) + (two ? 1 + Math.floor(rnd() * 6) : '');
export { roll };
export function botMove(S, hard = false, rnd = Math.random) {
  const p = S.player, foes = S.coins.map((_, q) => q).filter(q => q !== p), any = l => l[Math.floor(rnd() * l.length)], net = c => c[p] - S.coins[p];
  const two = () => S.mon[p][GARE] && (hard ? mean(S, p, p, TWO) > mean(S, p, p, ONE) : rnd() < .6);
  if (S.phase === 'r') return roll(two(), rnd);
  if (S.phase === 'k') return net(resolve(S, sumOf(S.dice))) + (S.dice[0] === S.dice[1] && S.mon[p][PARC] ? 3 : 0) >= (hard ? Math.max(mean(S, p, p, ONE), mean(S, p, p, TWO)) * .9 : 1) ? 'k' : roll(two(), rnd);
  if (S.phase === 'v') return 'v' + foes.reduce((a, b) => S.coins[b] > S.coins[a] ? b : a);
  if (S.phase === 'x') {
    if (!hard) return 'n'; const now = income(S, p); let best = 'n', top = .15;
    for (const q of foes) for (let i = 0; i < N; i++) for (let k = 0; k < N; k++) if (i !== k && !purple(i) && !purple(k) && S.cards[p][i] && S.cards[q][k]) { const g = withCards(S, p, c => { c[p][i]--; c[q][i]++; c[q][k]--; c[p][k]++; }) - now; if (g > top) { top = g; best = `x${q}.${i}.${k}`; } }
    return best;
  }
  const cards = CARDS.flatMap((_, i) => canBuy(S, p, 'b' + i) ? ['b' + i] : []), mons = MONUMENTS.flatMap((_, i) => canBuy(S, p, 'm' + i) ? ['m' + i] : []);
  if (!hard) return mons.length ? any(mons) : cards.length && rnd() < .7 ? any(cards) : 'p';
  if (S.done[p] === 3 && mons.length) return mons[0];
  const now = income(S, p), left = MONUMENTS.reduce((s, m, k) => s + (S.mon[p][k] ? 0 : m.cost), 0) - S.coins[p], T = Math.min(14, Math.max(0, left) / (now + .8)); let best = 'p', top = 0;
  for (const v of cards) { const i = +v.slice(1), g = (withCards(S, p, c => c[p][i]++) - now) * (T - 1) - CARDS[i].cost; if (g > top) { top = g; best = v; } }
  for (const v of mons) { const k = +v[1], g = (withCards(S, p, (_, m) => { m[p][k] = true; }) - now) * (T - 1) + MONUMENTS[k].cost * .15 + .1; if (g > top) { top = g; best = v; } }
  return best;
}
