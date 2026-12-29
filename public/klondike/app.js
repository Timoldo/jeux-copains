import rules from './aide.js';
import game from './regles.js';
import seeds from './graines.js';
import { table } from '../commun/cartes.js';
const ACE = [2, 3, 4, 5], COL = [6, 7, 8, 9, 10, 11, 12];
table({ id: 'klondike', title: 'Solitaire', rules, game, seeds, cols: 7, stock: true,
  piles: [{ col: 0, row: 0, mark: '↻' }, { col: 1, row: 0, fan: 'droite' }, ...ACE.map((_, i) => ({ col: 3 + i, row: 0, mark: 'A', goal: true })), ...COL.map((_, i) => ({ col: i, row: 1, fan: 'bas' }))],
  targets: (s, from) => [...(from > 1 && from < 6 ? [] : ACE), ...COL.filter(p => s.piles[p].length), ...COL.filter(p => !s.piles[p].length)] });
