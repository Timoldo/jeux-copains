import rules from './aide.js';
import { replay, botMove } from './regles.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, room, foeName, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';

const store = makeStore('__ID__-');
const PIECES = ['<path d="M12 12L88 88M88 12L12 88"/>', '<circle cx="50" cy="50" r="40"/>'];
// Partie en cours : { me, starter, moves, name, bot?, shown = coups déjà affichés, ended }
let G = null, busy = false, epoch = 0;

/* ---------- affichage ---------- */
$('board').innerHTML = Array.from({ length: 9 }, (_, c) => `<button data-c="${c}"></button>`).join('');
const cell = c => $('board').children[c];
function piece(c, p, isNew) {
  cell(c).innerHTML = `<svg viewBox="0 0 100 100" class="p${p}${isNew ? ' new' : ''}">${PIECES[p]}</svg>`;
  cell(c).setAttribute('aria-label', `Case ${c + 1}, ${p === G.me ? 'à toi' : 'à l’adversaire'}`);
}
function draw() {
  [...$('board').children].forEach((b, c) => { b.innerHTML = ''; b.className = ''; b.setAttribute('aria-label', `Case ${c + 1}, libre`); });
  replay(G.starter, G.moves.slice(0, G.shown)).board.forEach((p, c) => p !== null && piece(c, p));
}

/* ---------- partie ---------- */
function startGame(g) {
  epoch++; busy = false; G = { ...g, ended: false, shown: Math.max(0, g.moves.length - 1) }; // au retour, on ne rejoue que le dernier coup
  $('versus').textContent = 'Contre ' + g.name; show('game'); draw(); say(''); pump();
}
// Affiche les coups en attente un par un, puis passe la main.
async function pump() {
  if (busy || !G) return;
  busy = true; const run = epoch, alive = () => run === epoch;
  while (G.shown < G.moves.length) {
    const before = replay(G.starter, G.moves.slice(0, G.shown)).played.length, st = replay(G.starter, G.moves.slice(0, ++G.shown));
    if (st.played.length === before) continue; // coup ignoré par les règles
    const c = st.played.at(-1); piece(c, st.board[c], true); fx.play('tap');
    await wait(250); if (!alive()) return;
  }
  busy = false;
  const st = replay(G.starter, G.moves), mine = st.turn === G.me;
  $('board').classList.toggle('idle', !mine && !st.over);
  if (st.over) return finish(st);
  say(mine ? 'À toi de jouer' : `${G.name} réfléchit…`);
  if (!mine && G.bot) { await wait(500 + Math.random() * 400); if (alive() && !busy) add(botMove(st.board, st.turn), st.turn); }
}
function add(v, p) { G.moves.push({ p, v }); store.set('bot', { starter: G.starter, moves: G.moves }); pump(); }
$('board').onclick = e => {
  const c = e.target.closest('button')?.dataset.c;
  if (c === undefined || !G || busy || G.ended) return;
  const st = replay(G.starter, G.moves);
  if (st.over || st.turn !== G.me || st.board[c] !== null) return;
  if (G.bot) add(c, G.me); else room.link.move(room.round, G.moves.length, c);
};
async function finish(st) {
  if (G.ended) return;
  G.ended = true; const run = epoch, won = st.winner === G.me, draw = st.winner === null, title = draw ? 'Égalité' : won ? 'Victoire !' : `${G.name} gagne`;
  if (G.bot) store.set('bot', null);
  st.line?.forEach(c => cell(c).classList.add('won'));
  resultat(draw ? null : won); say(title); if (!draw) fx.play(won ? 'win' : 'lose');
  await wait(1200); if (run !== epoch) return;
  sheet(title, `${st.played.length} coups joués.`, G.bot ? [['Rejouer', newBot, 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}

/* ---------- contre l'ordinateur, puis à distance ---------- */
const bot = g => { $('talk').hidden = true; startGame({ me: 0, name: 'l’ordinateur', bot: true, ...g }); };
const newBot = () => bot({ starter: Math.random() < 0.5 ? 0 : 1, moves: [] });
$('bot').onclick = newBot;

function onRound({ first, me, starter, moves }) {
  if (first) return startGame({ me, starter, moves, name: foeName() });
  if (moves.length < G.moves.length) { epoch++; busy = false; G.moves = moves; G.shown = Math.min(G.shown, moves.length); draw(); } // coup refusé par le serveur
  G.moves = moves; pump();
}
start({ rules, id: '__ID__', title: "__TITRE__", store, onRound, resumeBot: bot, onHome() { epoch++; G = null; busy = false; } });
