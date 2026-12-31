// Règles pures : ni affichage, ni réseau. Les blancs sont au joueur `starter`. Coup : « e2e4 », « e7e8q » (promotion), « x » (abandon).
import { Chess } from './moteur/chess.js';
export const DEBUT = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const COUP = /^([a-h][1-8])([a-h][1-8])([qrbn]?)$/;

// moves = [{ p: joueur, v: coup }]. Les coups invalides ou hors tour sont ignorés. fen : départ d'une partie suivie.
export function replay(starter, moves, fen) {
  const c = new Chess(typeof fen === 'string' ? fen : DEBUT), sans = [], faits = [], tour = () => c.turn() === 'w' ? starter : 1 - starter; let quitte = null;
  for (const { p, v } of moves) {
    if (v === 'x' && (p === 0 || p === 1) && !c.isGameOver()) { quitte = p; break; }
    const m = COUP.exec(v || ''); if (!m || p !== tour() || c.isGameOver()) continue;
    try { sans.push(c.move({ from: m[1], to: m[2], promotion: m[3] || undefined }).san); faits.push(v); } catch { /* coup interdit */ }
  }
  const mat = c.isCheckmate(), winner = quitte !== null ? 1 - quitte : mat ? 1 - tour() : null, over = quitte !== null || c.isGameOver();
  const raison = !over ? '' : quitte !== null ? 'abandon' : mat ? 'mat' : c.isStalemate() ? 'pat' : c.isInsufficientMaterial() ? 'materiel' : c.isThreefoldRepetition() ? 'repetition' : 'cinquante';
  const pieces = {}; for (const l of c.board()) for (const x of l) if (x) pieces[x.square] = x.color + x.type;
  return { fen: c.fen(), pieces, turn: tour(), couleur: c.turn(), over, winner, raison, echec: c.inCheck(), sans, faits, dernier: faits.at(-1) || '' };
}
// coups permis : { e2: ['e3', 'e4'], … }, et les promotions : Set de « e7e8 »
export function permis(fen) {
  const l = {}, promo = new Set(); for (const m of new Chess(fen).moves({ verbose: true })) { const d = l[m.from] ||= []; if (!d.includes(m.to)) d.push(m.to); if (m.promotion) promo.add(m.from + m.to); } return { l, promo };
}
const LETTRE = { K: 'R', Q: 'D', R: 'T', B: 'F', N: 'C' };
export const enFrancais = san => san.replace(/[KQRBN]/g, x => LETTRE[x]);
// suite de coups « e2e4 e7e5 … » écrite en français, à partir d'une position
export function traduire(fen, coups) { const c = new Chess(fen), l = []; for (const v of coups) { const m = COUP.exec(v); try { l.push(enFrancais(c.move({ from: m[1], to: m[2], promotion: m[3] || undefined }).san)); } catch { break; } } return l; }

/* ---------- position lue sur des photos ou posée à la main ---------- */
export const CASES = Array.from({ length: 64 }, (_, i) => 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1)); // a1, b1 … h8
export function depuisPlacement(t) { const p = {}; t.split('/').forEach((l, i) => { let x = 0; for (const k of l) if (/\d/.test(k)) x += +k; else { p['abcdefgh'[x] + (8 - i)] = (k === k.toUpperCase() ? 'w' : 'b') + k.toLowerCase(); x++; } }); return p; }
export function versFen(pieces, couleur) {
  const l = []; for (let r = 8; r; r--) { let s = '', vide = 0; for (const f of 'abcdefgh') { const x = pieces[f + r]; if (!x) { vide++; continue; } if (vide) s += vide; vide = 0; s += x[0] === 'w' ? x[1].toUpperCase() : x[1]; } l.push(s + (vide || '')); }
  // roque : on le croit encore possible si le roi et la tour sont à leur place
  let roque = ''; for (const [c, r] of [['w', 1], ['b', 8]]) if (pieces['e' + r] === c + 'k') for (const [f, k] of [['h', 'k'], ['a', 'q']]) if (pieces[f + r] === c + 'r') roque += c === 'w' ? k.toUpperCase() : k;
  return `${l.join('/')} ${couleur} ${roque || '-'} - 0 1`;
}
export function tourner(pieces) { const p = {}; for (const [k, x] of Object.entries(pieces)) { const f = 'abcdefgh'.indexOf(k[0]), r = +k[1] - 1; p['abcdefgh'[r] + (8 - f)] = x; } return p; } // un quart de tour
// '' si la position est jouable, sinon ce qui ne va pas
export function probleme(pieces, couleur) {
  const V = Object.values(pieces), n = x => V.filter(y => y === x).length;
  if (n('wk') !== 1 || n('bk') !== 1) return 'Il faut un roi blanc et un roi noir.';
  if (Object.entries(pieces).some(([k, x]) => x[1] === 'p' && /[18]/.test(k[1]))) return 'Un pion ne peut pas être sur la première ou la dernière rangée.';
  for (const c of 'wb') if (V.filter(x => x[0] === c).length > 16 || n(c + 'p') > 8) return `Il y a trop de pièces ${c === 'w' ? 'blanches' : 'noires'}.`;
  const roi = Object.keys(pieces).find(k => pieces[k] === (couleur === 'w' ? 'bk' : 'wk'));
  try { if (new Chess(versFen(pieces, couleur)).isAttacked(roi, couleur)) return couleur === 'w' ? 'Le roi noir est en échec : c’est donc aux Noirs de jouer.' : 'Le roi blanc est en échec : c’est donc aux Blancs de jouer.'; } catch { return 'Cette position n’est pas possible.'; }
  return '';
}
