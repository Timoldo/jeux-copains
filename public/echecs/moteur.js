// Stockfish dans un ouvrier à part, chargé seulement quand on en a besoin.
let w = null, suite = Promise.resolve(), ecoute = null, courant = null;
function ouvrir() {
  if (w) return; w = new Worker(new URL('./moteur/stockfish-19-lite-single.js', import.meta.url));
  w.onmessage = e => ecoute?.(String(e.data)); w.onerror = e => { console.warn('Stockfish', e.message); w = null; ecoute?.('panne'); }; w.postMessage('uci');
}
// Cherche dans la position. o = { temps (ms), profondeur, lignes, reglages: { nom: valeur }, info(r) } ; r = { cp ou mat (vus des blancs), coups, prof }
// Une nouvelle recherche arrête la précédente, qui rend alors ce qu'elle a trouvé.
export function chercher(fen, o = {}) {
  arreter(); const jeton = courant = {};
  return suite = suite.catch(() => {}).then(() => new Promise((ok, non) => {
    if (courant !== jeton) return ok(null); ouvrir(); const signe = fen.split(' ')[1] === 'w' ? 1 : -1, R = [];
    const garde = setTimeout(() => { ecoute = null; w?.terminate(); w = null; non(new Error('moteur')); }, 40000);
    ecoute = l => {
      if (l === 'panne') { clearTimeout(garde); ecoute = null; return non(new Error('moteur')); }
      const m = /^info .*?\bdepth (\d+).*? score (cp|mate) (-?\d+)(?! \w*bound).* pv (.+)$/.exec(l);
      if (m) { const k = +(/multipv (\d+)/.exec(l)?.[1] || 1) - 1; R[k] = { prof: +m[1], [m[2] === 'cp' ? 'cp' : 'mat']: +m[3] * signe, coups: m[4].trim().split(' ') }; if (!k && courant === jeton) o.info?.(R[0]); }
      if (l.startsWith('bestmove')) { clearTimeout(garde); ecoute = null; ok(courant === jeton || o.garder ? { coup: l.split(' ')[1], lignes: R.filter(Boolean) } : null); }
    };
    for (const [n, v] of Object.entries({ MultiPV: o.lignes || 1, UCI_LimitStrength: false, UCI_Elo: 1500, ...o.reglages })) w.postMessage(`setoption name ${n} value ${v}`);
    w.postMessage('position fen ' + fen); w.postMessage(`go${o.profondeur ? ' depth ' + o.profondeur : ''}${o.temps ? ' movetime ' + o.temps : ''}`);
  }));
}
export function arreter() { courant = null; if (ecoute) w?.postMessage('stop'); }

// L'ordinateur joue. 0 facile, 1 moyen, 2 fort.
export async function coupOrdi(fen, niveau) {
  if (niveau === 2) return (await chercher(fen, { temps: 900 }))?.coup;
  if (niveau === 1) return (await chercher(fen, { temps: 400, reglages: { UCI_LimitStrength: true, UCI_Elo: 1500 } }))?.coup;
  // facile : il voit les coups corrects, mais en choisit souvent un moyen, parfois un mauvais
  const r = await chercher(fen, { profondeur: 3, lignes: 12 }); if (!r) return null; const signe = fen.split(' ')[1] === 'w' ? 1 : -1, v = l => l.mat ? (l.mat * signe > 0 ? 9000 : -9000) : l.cp * signe, top = v(r.lignes[0]);
  if (top > 8000 && Math.random() < 0.5) return r.coup; const marge = Math.random() < 0.3 ? 450 : 170, choix = r.lignes.filter(l => v(l) > top - marge); return choix[Math.floor(Math.random() * choix.length)].coups[0];
}
export const chances = r => r.mat !== undefined ? (r.mat > 0 ? 100 : r.mat < 0 ? 0 : 50) : 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * r.cp)) - 1); // % pour les blancs
export const note = r => r.mat !== undefined ? 'M' + Math.abs(r.mat) : (r.cp > 0 ? '+' : r.cp < 0 ? '−' : '') + (Math.abs(r.cp) / 100).toFixed(1).replace('.', ',');
