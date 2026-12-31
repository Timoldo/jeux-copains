// La manche en cours d'un salon est-elle finie ? On relit ses coups avec les règles du jeu, chargées seulement si besoin.
// Un nouveau jeu n'a rien à ajouter ici : il lui suffit d'exporter finie(d, code) dans son regles.js.
const list = o => { const l = []; for (let i = 0; o?.[i]; i++) l.push(o[i]); return l; };
const some = o => Object.values(o || {}).some(x => x != null);

// Manche à regarder : la dernière où l'on a joué, ou une plus récente si tout le monde a accepté la revanche.
// (Une revanche acceptée par un seul joueur peut déjà contenir son secret : elle n'a pas commencé.)
export function manche(d, n = 2) {
  let r = 0;
  for (const [k, R] of Object.entries(d.rounds || {})) if (+k > r && (some(R?.moves) || some(R?.shots))) r = +k;
  return Math.max(r, Math.min(...Array.from({ length: n }, (_, i) => +d.want?.[i] || 0)));
}
const read = (d, n) => { const r = manche(d, n), R = d.rounds?.[r] || {}; return { r, R, starter: (d.starter + r) % n, moves: list(R.moves) }; };

// jeux à deux : le module, puis « la partie est-elle finie ? »
const duo = (load, over) => async d => { const m = await load(); return over(m, read(d, 2)); };
const simple = load => duo(load, (m, { starter, moves, R }) => m.replay(starter, moves, [R.setup?.[0], R.setup?.[1]]).over);
// jeux à nombre variable : le nombre de joueurs est écrit dans la préparation de la manche 0
const group = (load, over) => async (d, code) => {
  const m = await load(), n = +d.rounds?.[0]?.setup?.[0];
  if (!Number.isInteger(n) || n < m.MIN || n > m.MAX || !Array.from({ length: n }).every((_, i) => d.players?.[i])) return false;
  const x = read(d, n); return over(m, n, x, `${code}-${x.r}`);
};
const seeded = load => group(load, (m, n, x, seed) => m.replay(n, x.starter, seed, x.moves).over);

const JEUX = {
  bataille: duo(() => import('../bataille/engine.js'), (m, { starter, R }) => {
    const fleets = [0, 1].map(p => m.decode(R.fleets?.[p])); return fleets.every(Boolean) && m.replay(fleets, starter, list(R.shots)).winner !== null;
  }),
  'puissance-4': simple(() => import('../puissance-4/regles.js')),
  echecs: simple(() => import('../echecs/regles.js')),
  othello: simple(() => import('../othello/regles.js')),
  mastermind: simple(() => import('../mastermind/regles.js')),
  'qui-est-ce': simple(() => import('../qui-est-ce/regles.js')),
  laser: simple(() => import('../laser/regles.js')),
  dessin: seeded(() => import('../dessin/regles.js')),
  dekal: seeded(() => import('../dekal/regles.js')),
  miniville: group(() => import('../miniville/regles.js'), (m, n, x) => m.replay(n, x.starter, x.moves).over),
};

// d = données du salon. Au moindre doute (donnée abîmée, jeu inconnu, fichier absent) : pas finie.
export async function finie(d, code) {
  try {
    const id = d.game || 'bataille'; if (!/^[a-z0-9-]{2,30}$/.test(id)) return false;
    if (Object.hasOwn(JEUX, id)) return !!await JEUX[id](d, code);
    const m = await import(`../${id}/regles.js`); return typeof m.finie === 'function' && !!await m.finie(d, code);
  } catch (e) { console.warn('Partie illisible', code, e?.message); return false; }
}
