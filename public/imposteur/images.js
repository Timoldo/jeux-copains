// Dix invités masqués, un par place. Dessins en 64 × 64, sans identifiant : on peut les répéter à volonté.
const HATS = {
  feutre: (a, b) => `<path fill="${a}" d="M17 21Q17 6 25 7q7 3 14 0 8-1 8 14z"/><path fill="${b}" d="M17 17h30v5H17z"/><ellipse cx="32" cy="22" rx="24" ry="4.500" fill="${a}"/>`,
  haut: (a, b) => `<path fill="${a}" d="M19 1h26l-2 20H21z"/><path fill="${b}" d="M20.500 14h23l-.6 6H21z"/><ellipse cx="32" cy="21" rx="20" ry="3.500" fill="${a}"/>`,
  melon: (a, b) => `<path fill="${a}" d="M17 21q0-16 15-16t15 16z"/><path fill="${b}" d="M17 17h30v4H17z"/><ellipse cx="32" cy="21.500" rx="19" ry="3.500" fill="${a}"/>`,
  beret: (a, b) => `<path fill="${a}" d="M14 20Q8 8 30 7q24 1 20 13-18 4-36 0z"/><path fill="${b}" d="M17 19q15 4 30 0v3q-15 4-30 0z"/><path stroke="${a}" stroke-width="2.500" d="M31 8l2-5"/>`,
  capeline: (a, b) => `<ellipse cx="32" cy="20" rx="30" ry="6" fill="${a}"/><path fill="${a}" d="M18 19q0-14 14-14t14 14z"/><path fill="${b}" d="M18 15q14 4 28 0v4q-14 4-28 0z"/><circle cx="44" cy="17" r="4.500" fill="${b}"/>`,
  bicorne: (a, b) => `<path fill="${a}" d="M4 22Q14 16 18 9q14-9 28 0 4 7 14 13-28-7-56 0z"/><path fill="none" stroke="${b}" stroke-width="2.200" d="M6 21q26-7 52 0"/><circle cx="32" cy="11" r="3.500" fill="${b}"/>`,
};
const HAIR = {
  court: h => `<path fill="${h}" d="M17 34V22q0-10 15-10t15 10v12l-3-9H20z"/>`,
  long: h => `<path fill="${h}" d="M15 52V24q0-13 17-13t17 13v28q-6 2-9-2H24q-3 4-9 2z"/>`,
  chignon: h => `<circle cx="32" cy="8" r="7" fill="${h}"/><path fill="${h}" d="M16 36V24q0-13 16-13t16 13v12l-4-10H20z"/>`,
  boucles: h => `<g fill="${h}"><circle cx="18" cy="24" r="7"/><circle cx="24" cy="15" r="7"/><circle cx="33" cy="12" r="7"/><circle cx="42" cy="16" r="7"/><circle cx="47" cy="25" r="7"/><circle cx="16" cy="34" r="6"/><circle cx="49" cy="35" r="6"/></g>`,
};
const EYES = '<g fill="#fff"><ellipse cx="25.500" cy="31" rx="3.600" ry="2.700"/><ellipse cx="38.500" cy="31" rx="3.600" ry="2.700"/></g><g fill="#22101a"><circle cx="26.300" cy="31" r="1.700"/><circle cx="39.300" cy="31" r="1.700"/></g>';
const MASKS = {
  loup: (a, b) => `<path fill="${a}" d="M13 24q9 1 19 3 10-2 19-3 0 15-12 15-5 0-7-4-2 4-7 4-12 0-12-15z"/><path fill="none" stroke="${b}" stroke-width="1.300" d="M15.500 26q8 1 16.500 3 8.500-2 16.500-3"/>`,
  domino: (a, b) => `<path fill="${a}" d="M16 26q16-4 32 0 2 12-8 12-6 0-8-4-2 4-8 4-10 0-8-12z"/><circle cx="32" cy="28" r="1.800" fill="${b}"/>`,
  plume: (a, b) => `<path fill="${b}" d="M45 27Q50 10 60 7q1 12-8 19z"/><path fill="none" stroke="${a}" stroke-width="1.200" d="M46 27q5-11 12-18"/><path fill="${a}" d="M14 25q18-3 36 0-1 14-11 14-5 0-7-4-2 4-7 4-10 0-11-14z"/>`,
  bec: (a, b) => `<path fill="${a}" d="M15 25q17-4 34 0-1 12-9 12-3 9-8 13-5-4-8-13-8 0-9-12z"/><path fill="none" stroke="${b}" stroke-width="1.500" d="M32 36v10"/>`,
};
//        fond       peau       cheveux              chapeau                        masque                       habit
const WHO = [
  ['#d9a441', '#f1c7a3', ['court', '#3a2418'], ['feutre', '#2b2433', '#c8323f'], ['loup', '#1c1720', '#f2b632'], '#2b2433'],
  ['#3f8f86', '#c98d62', ['long', '#23140f'], null, ['plume', '#f4ead6', '#e2583e'], '#8c1f3c'],
  ['#c9596b', '#f6d5b8', ['court', '#a4532a'], ['haut', '#1f1a2b', '#f2b632'], ['domino', '#2f6f9f', '#fff'], '#1f1a2b'],
  ['#6c5aa8', '#8a5a3c', ['boucles', '#1d1210'], null, ['loup', '#f2b632', '#fff'], '#1d6f63'],
  ['#e58a3c', '#f3cfae', ['chignon', '#7b2d1a'], null, ['bec', '#7a1f4b', '#f6c5d8'], '#34315c'],
  ['#4d86c4', '#eebd96', ['court', '#d8a23a'], ['beret', '#b32638', '#7c1626'], ['domino', '#1c1720', '#f2b632'], '#f0e3cb'],
  ['#7f9d3f', '#b47a50', ['long', '#4b2a1a'], ['capeline', '#f4ead6', '#c8323f'], ['loup', '#c8323f', '#ffd9a0'], '#f4ead6'],
  ['#b98a68', '#f1c7a3', ['court', '#8d8d95'], ['melon', '#46342c', '#d9a441'], ['bec', '#f4ead6', '#a88f6c'], '#46342c'],
  ['#58606e', '#70462f', ['court', '#140d0b'], ['bicorne', '#1d2f5e', '#f2b632'], ['domino', '#e2583e', '#fff'], '#1d2f5e'],
  ['#d978a6', '#f6d5b8', ['boucles', '#e0632d'], null, ['plume', '#1d6f63', '#f2b632'], '#5a2d6d'],
];
export function guest(p) { // le personnage seul, sans fond
  const [, skin, [hair, h], hat, [mask, a, b], coat] = WHO[p % WHO.length], light = coat[1] > 'd';
  return `${hair === 'long' ? HAIR.long(h) : ''}<path fill="${coat}" d="M6 66q1-15 18-17h16q17 2 18 17z"/><path fill="${light ? '#c8323f' : '#f4ead6'}" d="M25 49l7 9 7-9z"/><path fill="${skin}" d="M27 42h10v8l-5 5-5-5z"/><ellipse cx="32" cy="32" rx="14.500" ry="16" fill="${skin}"/>${hair === 'long' ? `<path fill="${h}" d="M17 30q0-17 15-17t15 17q-6-8-15-9-9 1-15 9z"/>` : HAIR[hair](h)}
<path fill="none" stroke="#5a2520" stroke-width="1.600" stroke-linecap="round" d="M28 43q4 2.500 8 0"/>${MASKS[mask](a, b)}${EYES}${hat ? HATS[hat[0]](hat[1], hat[2]) : ''}`;
}
export const tint = p => WHO[p % WHO.length][0];
export const avatar = p => `<svg class="face" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="${tint(p)}"/><path fill="#fff3" d="M0 40Q34 32 48 0H14Q0 0 0 14z"/>${guest(p)}</svg>`;
