// Règles pures : ni affichage, ni réseau, ni hasard dans replay(). Un code = 4 chiffres de 0 à 5 (les couleurs).
export const TRIES = 10, COLORS = 6, SIZE = 4;
export const valid = v => typeof v === 'string' && /^[0-5]{4}$/.test(v);

// [bien placés, bonne couleur mal placée]
export function score(secret, guess) {
  let good = 0, common = 0;
  for (let i = 0; i < SIZE; i++) if (secret[i] === guess[i]) good++;
  for (let c = 0; c < COLORS; c++) { const n = s => [...s].filter(x => +x === c).length; common += Math.min(n(secret), n(guess)); }
  return [good, common - good];
}

// secrets[p] = code choisi par p, que l'autre cherche. Chacun a autant d'essais :
// si celui qui commence trouve, l'autre joue encore son dernier essai.
export function replay(starter, moves, secrets) {
  const tries = [[], []], found = [false, false], ready = valid(secrets?.[0]) && valid(secrets?.[1]);
  let turn = starter, over = false, last = null;
  if (ready) for (const { p, v } of moves) {
    if (over || p !== turn || !valid(v)) continue;
    const [good, near] = score(secrets[1 - p], v);
    last = { p, v, good, near }; tries[p].push(last); found[p] = good === SIZE; turn = 1 - p;
    over = tries[0].length === tries[1].length && (found[0] || found[1] || tries[0].length === TRIES);
  }
  return { ready, tries, found, turn, over, last, count: tries[0].length + tries[1].length, winner: over && found[0] !== found[1] ? (found[0] ? 0 : 1) : null };
}

const ALL = Array.from({ length: COLORS ** SIZE }, (_, i) => i.toString(COLORS).padStart(SIZE, '0'));
export const randomCode = (rnd = Math.random) => ALL[Math.floor(rnd() * ALL.length)];
// L'ordinateur ne connaît que ses propres indices. Facile : il ne se sert que des deux derniers.
export function botMove(tries, hard = false, rnd = Math.random) {
  const used = hard ? tries : tries.slice(-2), done = new Set(tries.map(t => t.v));
  const l = ALL.filter(c => !done.has(c) && used.every(t => { const [g, n] = score(c, t.v); return g === t.good && n === t.near; }));
  return l[Math.floor(rnd() * l.length)];
}
