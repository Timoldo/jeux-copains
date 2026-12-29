// Cherche des donnes gagnables et affiche leurs numéros : node tools/graines.mjs klondike 1 400 [effort] [début] [secondes]
// Le résultat est rangé à la main dans public/<jeu>/graines.js.
import { search } from '../public/commun/paquet.js';
const [, , id, mode, count, cap = 4000, from = 1, secs = 50] = process.argv, game = (await import(`../public/${id}/regles.js`)).default, l = [], t = Date.now();
for (let k = +from; l.length < +count && Date.now() - t < secs * 1000; k++) if (search(game, game.deal(k, +mode), +cap).path) l.push(k);
console.log(JSON.stringify(l));
