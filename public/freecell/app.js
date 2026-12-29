import rules from './aide.js';
import game from './regles.js';
import seeds from './graines.js';
import { table } from '../commun/cartes.js';
const CELL = [0, 1, 2, 3], ACE = [4, 5, 6, 7], COL = [8, 9, 10, 11, 12, 13, 14, 15];
table({ id: 'freecell', title: 'FreeCell', rules, game, seeds, cols: 8, stock: false,
  piles: [...CELL.map((_, i) => ({ col: i, row: 0 })), ...ACE.map((_, i) => ({ col: 4 + i, row: 0, mark: 'A', goal: true })), ...COL.map((_, i) => ({ col: i, row: 1, fan: 'bas' }))],
  targets: (s, from) => [...ACE, ...COL.filter(p => s.piles[p].length), ...COL.filter(p => !s.piles[p].length), ...(from > 7 ? CELL : [])] });
