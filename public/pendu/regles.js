// Règles du Pendu, sans affichage ni réseau. Tout se rejoue à partir des coups ; un coup invalide est ignoré.
// Coups : « w<mot>|<indice> » (choix du mot), « l<A-Z> » (lettre), « m<LETTRES> » (mot entier),
// « a<nombre de coups valables>.<coup> » joué pour un absent : un mot au hasard, ou « p » (son tour passe).
export const MIN = 2, MAX = 6, ERREURS = 10, COURT = 2, LONG = 24;
const base = c => c.normalize('NFD')[0]; // É → E, Ç → C
const estLettre = c => /^[A-Z]$/.test(base(c));
export const lettres = mot => [...mot].map(base).filter(c => /[A-Z]/.test(c)).join('');

// met un mot tapé en forme : { mot } en majuscules avec ses accents, ou { erreur }
export function propre(texte) {
  const mot = String(texte ?? '').normalize('NFC').replace(/[’‘´`]/g, "'").replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim().toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').normalize('NFC');
  if (![...mot].every(c => estLettre(c) || " '-".includes(c))) return { erreur: 'Que des lettres : ni chiffre, ni autre signe.' };
  const n = lettres(mot).length;
  if (n < COURT) return { erreur: `Il faut au moins ${COURT} lettres.` };
  if (n > LONG || mot.length > 36) return { erreur: `${LONG} lettres au plus.` };
  return { mot };
}
export const propreIndice = t => String(t ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 40);
export const coupMot = (mot, indice = '') => `w${propre(mot).mot}|${propreIndice(indice)}`;

// une case par signe : { c = signe affiché, l = lettre à trouver ou '' si affiché d'office, vu }
export const cases = st => [...(st.mot || '')].map(c => { const l = estLettre(c) ? base(c) : ''; return { c, l, vu: !l || st.essais.includes(l) }; });

export function replay(n, starter, moves) {
  const choix = starter % n, st = { n, choix, phase: 'w', player: choix, mot: null, indice: '', auto: false, essais: [], rates: [], erreurs: 0, over: false, trouve: false, par: null, count: 0, last: null };
  for (const m of Array.isArray(moves) ? moves : []) { if (st.over) break; jouer(st, m); }
  return st;
}
function jouer(st, m) {
  if (!m || typeof m.v !== 'string' || !Number.isInteger(m.p) || m.p < 0 || m.p >= st.n) return;
  let { p, v } = m; const a = /^a(\d{1,4})\.([^]+)$/.exec(v);
  if (a) { if (+a[1] !== st.count || p === st.player) return; v = a[2]; p = st.player; } else if (p !== st.player) return;
  const k = v[0], x = v.slice(1);
  if (st.phase === 'w') {
    if (k !== 'w') return; const i = x.indexOf('|'), { mot } = propre(i < 0 ? x : x.slice(0, i)); if (!mot) return;
    Object.assign(st, { mot, indice: i < 0 ? '' : propreIndice(x.slice(i + 1)), auto: !!a, phase: 'g', last: { type: 'mot', p } });
  } else if (a) { if (v !== 'p') return; st.last = { type: 'passe', p }; } // on ne propose rien à la place d'un absent
  else {
    const but = lettres(st.mot); let bon;
    if (k === 'l') { if (!/^[A-Z]$/.test(x) || st.essais.includes(x)) return; st.essais.push(x); bon = but.includes(x); if ([...but].every(c => st.essais.includes(c))) st.trouve = true; }
    else if (k === 'm') { if (!/^[A-Z]+$/.test(x) || x.length !== but.length || st.rates.includes(x)) return; bon = st.trouve = x === but; if (!bon) st.rates.push(x); }
    else return;
    st.last = { type: k === 'l' ? 'lettre' : 'essai', p, x, bon };
    if (!bon) st.erreurs++; if (st.trouve) st.par = p; st.over = st.trouve || st.erreurs >= ERREURS;
  }
  st.count++;
  if (!st.over) do st.player = (st.player + 1) % st.n; while (st.player === st.choix);
}
// Le joueur p a-t-il gagné ? Un mot pris au hasard (absent) et jamais trouvé ne fait pas de gagnant.
export const gagnant = (st, p) => st.over && (st.trouve ? p !== st.choix : p === st.choix && !st.auto);

// Données complètes d'un salon → true si la dernière manche commencée est finie. Ne lève jamais d'erreur.
export function finie(d) {
  try {
    const R = d.rounds, n = Number(R[0].setup[0]); if (!Number.isInteger(n) || n < MIN || n > MAX) return false;
    const r = Math.max(...Object.keys(R).filter(k => /^\d+$/.test(k) && R[k] && (R[k].moves || R[k].setup)).map(Number)), moves = [];
    for (let i = 0; R[r].moves?.[i]; i++) moves.push(R[r].moves[i]);
    return replay(n, ((+d.starter || 0) + r) % n, moves).over;
  } catch { return false; }
}
