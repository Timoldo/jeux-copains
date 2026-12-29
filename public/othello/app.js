import rules from './aide.js';
import { replay, flips, legal, botMove } from './regles.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, room, foeName, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';

const store = makeStore('othello-');
// Partie en cours : { me, starter, moves, name, bot?, hard?, shown = coups déjà affichés, ended }
let G = null, busy = false, epoch = 0;

/* ---------- affichage ---------- */
$('board').innerHTML = Array.from({ length: 64 }, (_, i) => `<button data-i="${i}"></button>`).join('');
$('scores').innerHTML = '<div><i></i><span></span><b></b></div>'.repeat(2);
const cell = i => $('board').children[i], color = p => p === G.starter ? 0 : 1; // celui qui commence a les noirs
function put(i, p, isNew) {
  let d = cell(i).firstChild;
  if (!d) { d = document.createElement('div'); cell(i).append(d); }
  d.className = `disc d${color(p)}${isNew ? ' new' : ''}`;
}
function label(st) {
  const can = !busy && !G.ended && !st.over && st.turn === G.me ? legal(st.board, G.me) : [];
  [...$('board').children].forEach((b, i) => {
    b.classList.toggle('can', can.includes(i));
    b.setAttribute('aria-label', `Ligne ${(i >> 3) + 1}, colonne ${i % 8 + 1}, ${st.board[i] === null ? can.includes(i) ? 'coup possible' : 'vide' : color(st.board[i]) ? 'blanc' : 'noir'}`);
  });
  [G.me, 1 - G.me].forEach((p, k) => { const d = $('scores').children[k]; d.children[0].className = 'd' + color(p); d.children[1].textContent = k ? G.name : 'Toi'; d.children[2].textContent = st.count[p]; d.classList.toggle('on', !st.over && st.turn === p); });
}
function draw() {
  const st = replay(G.starter, G.moves.slice(0, G.shown));
  st.board.forEach((p, i) => { cell(i).replaceChildren(); cell(i).className = ''; if (p !== null) put(i, p); });
  if (st.played.length) cell(st.played.at(-1)).classList.add('last');
  label(st);
}

/* ---------- partie ---------- */
function startGame(g) {
  epoch++; busy = false; G = { ...g, ended: false, shown: Math.max(0, g.moves.length - 1) };
  $('versus').textContent = 'Contre ' + g.name; show('game'); draw(); say(''); pump();
}
async function pump() {
  if (busy || !G) return;
  busy = true; const run = epoch, alive = () => run === epoch;
  while (G.shown < G.moves.length) {
    const before = replay(G.starter, G.moves.slice(0, G.shown)).played.length, st = replay(G.starter, G.moves.slice(0, ++G.shown));
    if (st.played.length === before) continue; // coup ignoré par les règles
    const i = st.played.at(-1), p = st.board[i];
    $('board').querySelector('.last')?.classList.remove('last'); cell(i).classList.add('last'); put(i, p, true); label(st); fx.play('tap'); if (!st.over && st.turn !== G.me) say(`${G.name} réfléchit…`);
    await wait(130); if (!alive()) return;
    // les pions se retournent en vague, du plus proche au plus loin
    const far = k => Math.max(Math.abs((k >> 3) - (i >> 3)), Math.abs(k % 8 - i % 8)), max = Math.max(...st.flipped.map(far));
    for (let d = 1; d <= max; d++) { for (const k of st.flipped) if (far(k) === d) put(k, p); await wait(60); if (!alive()) return; }
    await wait(330); if (!alive()) return;
    if (st.passed) { say(st.turn === G.me ? `${G.name} est bloqué, rejoue !` : 'Tu es bloqué, tu passes'); fx.play('turn'); await wait(1300); if (!alive()) return; }
  }
  busy = false;
  const st = replay(G.starter, G.moves), mine = st.turn === G.me; label(st);
  if (st.over) return finish(st);
  say(mine ? st.passed ? `${G.name} est bloqué, rejoue !` : 'À toi de jouer' : `${G.name} réfléchit…`);
  if (!mine && G.bot) { await wait(500 + Math.random() * 400); if (alive() && !busy) add(botMove(st.board, st.turn, G.hard), st.turn); }
}
function add(v, p) { G.moves.push({ p, v }); store.set('bot', { starter: G.starter, moves: G.moves, hard: G.hard }); pump(); }
$('board').onclick = e => {
  const i = e.target.closest('button')?.dataset.i;
  if (i === undefined || !G || busy || G.ended) return;
  const st = replay(G.starter, G.moves);
  if (st.over || st.turn !== G.me || !flips(st.board, +i, G.me).length) return;
  if (G.bot) add(i, G.me); else room.link.move(room.round, G.moves.length, i);
};
async function finish(st) {
  if (G.ended) return;
  G.ended = true; const run = epoch, won = st.winner === G.me, draw = st.winner === null, title = draw ? 'Égalité' : won ? 'Victoire !' : `${G.name} gagne`;
  if (G.bot) store.set('bot', null);
  resultat(draw ? null : won); say(title); if (!draw) fx.play(won ? 'win' : 'lose');
  await wait(1500); if (run !== epoch) return;
  const hard = G.hard;
  sheet(title, `${st.count[G.me]} pions pour toi, ${st.count[1 - G.me]} pour ${G.name}.`, G.bot ? [['Rejouer', () => newBot(hard), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}

/* ---------- contre l'ordinateur, puis à distance ---------- */
const bot = g => { $('talk').hidden = true; startGame({ me: 0, name: 'l’ordinateur', bot: true, ...g }); };
const newBot = hard => bot({ starter: Math.random() < 0.5 ? 0 : 1, moves: [], hard });
$('botEasy').onclick = () => newBot(false); $('botHard').onclick = () => newBot(true);

function onRound({ first, me, starter, moves }) {
  if (first) return startGame({ me, starter, moves, name: foeName() });
  if (moves.length < G.moves.length) { epoch++; busy = false; G.moves = moves; G.shown = Math.min(G.shown, moves.length); draw(); } // coup refusé par le serveur
  G.moves = moves; pump();
}
start({ rules, id: 'othello', title: 'Othello', store, onRound, resumeBot: bot, onHome() { epoch++; G = null; busy = false; } });
