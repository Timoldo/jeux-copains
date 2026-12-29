import rules from './aide.js';
import game from './regles.js';
import seeds from './graines.js';
import { table } from '../commun/cartes.js';
import { top } from '../commun/paquet.js';
const COL = Array.from({ length: 10 }, (_, i) => i + 2);
table({ id: 'spider', title: 'Spider', rules, game, seeds, cols: 10, stock: true, effort: 2500,
  piles: [{ col: 8, row: 0, pack: 10, step: .22 }, { col: 0, row: 0, pack: 13, step: .62, goal: true }, ...COL.map((_, i) => ({ col: i, row: 1, fan: 'bas' }))],
  // même couleur d'abord, puis une autre, puis une colonne vide
  targets: (s, from, n) => { const c = s.piles[from].at(-n), full = COL.filter(p => s.piles[p].length); return [...full.filter(p => top(s.piles[p]).s === c.s), ...full, ...COL.filter(p => !s.piles[p].length)]; } });
