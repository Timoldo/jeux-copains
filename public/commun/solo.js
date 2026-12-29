// Ce que tous les jeux solo partagent : chronomètre, records, nouvelle partie.
import { $, sheet, goHome, resultat } from './coque.js';
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
let timer = 0;
export function ticking(fn) { clearInterval(timer); if (fn) timer = setInterval(() => { if (!document.hidden && !$('game').hidden && $('rules').hidden) fn(); }, 1000); }
// enregistre une victoire et renvoie les lignes à afficher
export function record(store, mode, moves, time) {
  resultat(true); // compte du joueur
  const all = store.get('scores') || {}, r = all[mode] || { won: 0, best: null }, best = r.best === null || time < r.best;
  all[mode] = { won: r.won + 1, best: best ? time : r.best }; store.set('scores', all);
  return `${moves} coups en ${clock(time)}.\n${best ? r.best === null ? '' : 'Nouveau record !\n' : `Ton record : ${clock(r.best)}.\n`}Parties gagnées : ${r.won + 1}.`;
}
export function askNew(played, fresh, same) {
  if (!played) return fresh();
  sheet('Nouvelle partie ?', 'La partie en cours sera perdue.', [['Continuer à jouer', null, 1], ['Recommencer la même', same], ['Nouvelle partie', fresh]]);
}
export const endSheet = (title, text, fresh, same) => sheet(title, text, [['Nouvelle partie', fresh, 1], ['Rejouer la même', same], ['Menu', goHome]]);
