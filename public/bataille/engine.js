// Règles de la bataille navale. Aucun affichage ni réseau ici : tout se déduit
// des deux flottes, de qui commence et de la liste des tirs.
export const N = 10;
export const SHIPS = [
  { size: 5, name: 'Porte-avions' },
  { size: 4, name: 'Croiseur' },
  { size: 3, name: 'Contre-torpilleur' },
  { size: 3, name: 'Sous-marin' },
  { size: 2, name: 'Torpilleur' },
];
export const MISS = 1, HIT = 2, SUNK = 3;

// Un bateau posé = { c: case de l'avant (0-99), v: vertical ? }
export function cellsOf(ship, i) {
  const out = [];
  for (let k = 0; k < SHIPS[i].size; k++) out.push(ship.c + k * (ship.v ? N : 1));
  return out;
}
export function inside(ship, i) {
  const x = ship.c % N, y = Math.floor(ship.c / N), s = SHIPS[i].size;
  return ship.c >= 0 && ship.c < N * N && (ship.v ? y + s <= N : x + s <= N);
}
export function canPlace(fleet, ship, i) {
  if (!inside(ship, i)) return false;
  const taken = new Set();
  fleet.forEach((s, j) => { if (s && j !== i) cellsOf(s, j).forEach(c => taken.add(c)); });
  return cellsOf(ship, i).every(c => !taken.has(c));
}
export function randomFleet(rnd = Math.random) {
  const fleet = [];
  SHIPS.forEach((_, i) => {
    let s;
    do s = { c: Math.floor(rnd() * N * N), v: rnd() < 0.5 }; while (!canPlace(fleet, s, i));
    fleet.push(s);
  });
  return fleet;
}
export const encode = fleet => fleet.map(s => String(s.c).padStart(2, '0') + (s.v ? 'v' : 'h')).join('');
export function decode(text) {
  if (!/^(\d\d[hv]){5}$/.test(text || '')) return null;
  const fleet = text.match(/.{3}/g).map(t => ({ c: +t.slice(0, 2), v: t[2] === 'v' }));
  return fleet.every((s, i) => canPlace(fleet, s, i)) ? fleet : null;
}

// Rejoue la partie. marks[p] = ce qu'a subi la grille du joueur p.
export function replay(fleets, starter, shots) {
  const marks = [new Array(N * N).fill(0), new Array(N * N).fill(0)];
  const sunk = [[], []];
  const events = [];
  let turn = starter, winner = null;
  for (const { p, c } of shots) {
    const foe = 1 - p;
    if (winner !== null || p !== turn || !(c >= 0 && c < N * N) || marks[foe][c]) continue;
    const i = fleets[foe].findIndex((s, j) => cellsOf(s, j).includes(c));
    const ev = { p, c, hit: i >= 0, sunk: null };
    if (i < 0) { marks[foe][c] = MISS; turn = foe; }
    else {
      marks[foe][c] = HIT;
      const cells = cellsOf(fleets[foe][i], i);
      if (cells.every(k => marks[foe][k])) {
        cells.forEach(k => { marks[foe][k] = SUNK; });
        sunk[foe].push(i);
        ev.sunk = i;
        if (sunk[foe].length === SHIPS.length) winner = p;
      }
    }
    events.push(ev);
  }
  return { marks, sunk, turn, winner, events };
}

// L'ordinateur ne voit que les marques et les bateaux coulés, jamais la flotte.
export function botShot(marks, sunk, strong, rnd = Math.random) {
  const free = [], score = new Array(N * N).fill(0);
  marks.forEach((m, c) => { if (!m) free.push(c); });
  const wounded = marks.some(m => m === HIT);
  if (!wounded && !strong && rnd() < 0.6) return free[Math.floor(rnd() * free.length)];
  SHIPS.forEach((_, i) => {
    if (sunk.includes(i)) return;
    for (let c = 0; c < N * N; c++) for (const v of [false, true]) {
      if (!inside({ c, v }, i)) continue;
      const cells = cellsOf({ c, v }, i);
      if (cells.some(k => marks[k] === MISS || marks[k] === SUNK)) continue;
      const hits = cells.filter(k => marks[k] === HIT).length;
      if (wounded && !hits) continue;
      cells.forEach(k => { if (!marks[k]) score[k] += 50 ** hits; });
    }
  });
  const best = Math.max(...free.map(c => score[c]));
  const top = free.filter(c => score[c] === best);
  return top[Math.floor(rnd() * top.length)];
}
