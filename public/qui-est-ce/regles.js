// Personnages, questions et règles pures : ni affichage, ni réseau, ni hasard dans replay().
// peau (jamais demandée), cheveux (brun, blond, roux, gris, chauve), longs, haut (couleur du vêtement),
// puis les signes : l lunettes, c chapeau, b barbe, m moustache, o boucles d'oreilles, t taches de rousseur, s grand sourire, e écharpe, y yeux bleus
const P = (name, skin, hair, long, top, marks) => ({ name, skin, hair, long: !!long, top, marks });
export const PEOPLE = [
  P('Zélie', 1, 'brun', 1, 'rouge', 'los'), P('Oscar', 2, 'brun', 0, 'bleu', 'bs'), P('Maya', 4, 'brun', 1, 'vert', 'cos'), P('Félix', 0, 'blond', 0, 'rouge', 'lty'),
  P('Ines', 2, 'brun', 1, 'bleu', 'ey'), P('Gaspard', 1, 'gris', 0, 'vert', 'lmc'), P('Rose', 0, 'roux', 1, 'vert', 'ts'), P('Moussa', 5, 'chauve', 0, 'rouge', 'bl'),
  P('Lina', 3, 'blond', 1, 'bleu', 'co'), P('Hugo', 1, 'roux', 0, 'bleu', 'bty'), P('Jeanne', 0, 'gris', 1, 'rouge', 'loe'), P('Tom', 1, 'blond', 0, 'vert', 'cs'),
  P('Awa', 5, 'brun', 1, 'rouge', 'eos'), P('Basile', 2, 'chauve', 0, 'vert', 'ms'), P('Clara', 1, 'roux', 1, 'rouge', 'lcy'), P('Karim', 3, 'brun', 0, 'vert', 'mbe'),
  P('Nina', 0, 'blond', 1, 'vert', 'loty'), P('Paul', 1, 'gris', 0, 'bleu', 'bmy'), P('Sacha', 2, 'roux', 0, 'vert', 'ces'), P('Diego', 3, 'brun', 0, 'rouge', 'mc'),
  P('Suzie', 0, 'gris', 1, 'bleu', 'sty'), P('Marcel', 1, 'chauve', 0, 'bleu', 'mly'), P('Elsa', 0, 'blond', 1, 'rouge', 'es'), P('Noé', 4, 'roux', 0, 'bleu', 'lsc'),
];
const has = k => x => x.marks.includes(k);
// [identifiant, étiquette du bouton, test]. Les identifiants ne changent plus : ils sont dans les parties.
export const QUESTIONS = [
  ['brun', 'Cheveux bruns', x => x.hair === 'brun'], ['blond', 'Cheveux blonds', x => x.hair === 'blond'],
  ['roux', 'Cheveux roux', x => x.hair === 'roux'], ['gris', 'Cheveux gris', x => x.hair === 'gris'],
  ['chauve', 'Chauve', x => x.hair === 'chauve'], ['long', 'Cheveux longs', x => x.long],
  ['lunettes', 'Lunettes', has('l')], ['chapeau', 'Chapeau', has('c')],
  ['boucles', 'Boucles d’oreilles', has('o')], ['echarpe', 'Écharpe', has('e')],
  ['barbe', 'Barbe', has('b')], ['moustache', 'Moustache', has('m')],
  ['taches', 'Taches de rousseur', has('t')], ['sourire', 'Grand sourire', has('s')],
  ['yeux', 'Yeux bleus', has('y')], ['rouge', 'Habit rouge', x => x.top === 'rouge'],
  ['bleu', 'Habit bleu', x => x.top === 'bleu'], ['vert', 'Habit vert', x => x.top === 'vert'],
].map(([id, label, test]) => ({ id, label, test }));
const Q = new Map(QUESTIONS.map(q => [q.id, q]));
export const N = PEOPLE.length;
export const valid = v => typeof v === 'string' && /^([0-9]|1[0-9]|2[0-3])$/.test(v);

// secrets[p] = personnage de p, que l'autre cherche. Coup « q:lunettes » = question, « g:12 » = accusation.
// Accuser à tort fait perdre son tour. up[p] = personnages encore possibles pour le joueur p.
export function replay(starter, moves, secrets) {
  const up = [0, 1].map(() => PEOPLE.map((_, i) => i)), asked = [[], []], ready = valid(secrets?.[0]) && valid(secrets?.[1]);
  let turn = starter, winner = null, last = null, count = 0;
  if (ready) for (const { p, v } of moves) {
    if (winner !== null || p !== turn || typeof v !== 'string') continue;
    const target = +secrets[1 - p], q = v.startsWith('q:') && Q.get(v.slice(2)), g = v.startsWith('g:') && valid(v.slice(2)) ? +v.slice(2) : -1;
    if (q) { const yes = q.test(PEOPLE[target]); up[p] = up[p].filter(i => q.test(PEOPLE[i]) === yes); asked[p].push(q.id); last = { p, q, yes }; }
    else if (g >= 0) { const yes = g === target; if (yes) winner = p; up[p] = yes ? [g] : up[p].filter(i => i !== g); last = { p, g, yes }; }
    else continue;
    count++; turn = 1 - p;
  }
  return { ready, up, asked, turn, winner, last, count, over: winner !== null };
}

// Une question est utile si elle élimine quelqu'un à coup sûr.
export const useful = (q, up) => { const n = up.filter(i => q.test(PEOPLE[i])).length; return n > 0 && n < up.length; };
// Facile : une question utile au hasard. Difficile : celle qui coupe le mieux en deux.
export function botMove(up, hard = false, rnd = Math.random) {
  const any = l => l[Math.floor(rnd() * l.length)];
  if (up.length <= 2) return 'g:' + any(up);
  const l = QUESTIONS.filter(q => useful(q, up)); if (!hard) return 'q:' + any(l).id;
  const gap = q => Math.abs(up.length - 2 * up.filter(i => q.test(PEOPLE[i])).length), best = Math.min(...l.map(gap));
  return 'q:' + any(l.filter(q => gap(q) === best)).id;
}
