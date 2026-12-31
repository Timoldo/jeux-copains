import rules from './aide.js';
import { W, H, replay, landing, botMove } from './regles.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, room, foeName, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';

const store = makeStore('puissance-4-');
// Partie en cours : { me, starter, moves, name, bot?, hard?, local?, score?, shown = coups déjà affichés, ended }
let G = null, busy = false, epoch = 0, aim = -1;

/* ---------- affichage ---------- */
const DISC = ['<circle cx="50" cy="53" r="43" fill="#a51f2c"/><circle cx="50" cy="50" r="43" fill="#ee4a45"/><circle cx="50" cy="50" r="30" fill="#d93a3c"/><path d="M50 20a30 30 0 0 1 30 30" stroke="#a51f2c" stroke-width="4" fill="none" transform="rotate(180 50 50)"/><path d="M19 40a33 33 0 0 1 22-21" stroke="#ffb3a6" stroke-width="7" stroke-linecap="round" fill="none"/>',
  '<circle cx="50" cy="53" r="43" fill="#c07a10"/><circle cx="50" cy="50" r="43" fill="#ffcb3d"/><circle cx="50" cy="50" r="30" fill="#f3b326"/><path d="M50 32l5.500 11.500 12.500 1.700-9.200 8.700 2.300 12.500L50 60.300l-11.100 6.100 2.300-12.500-9.200-8.700 12.500-1.700z" fill="#ffdf7d"/><path d="M19 40a33 33 0 0 1 22-21" stroke="#fff3c4" stroke-width="7" stroke-linecap="round" fill="none"/>'];
const scores = () => { $('versus').innerHTML = `<span class="score" role="img" aria-label="Rouge ${+G.score[0]}, Jaune ${+G.score[1]}"><i></i>${+G.score[0]} – ${+G.score[1]}<i></i></span>`; };
const holes = f => Array.from({ length: W * H }, (_, i) => f(65 + i % W * 100, 60 + Math.floor(i / W) * 100)).join('');
$('discs').insertAdjacentHTML('beforebegin', `<svg class="back" viewBox="0 0 730 650"><rect x="8" y="4" width="714" height="620" rx="34" fill="#15266e"/></svg>`);
$('discs').insertAdjacentHTML('afterend', `<svg class="front" viewBox="0 0 730 650"><defs><mask id="m"><rect width="730" height="650" fill="#fff"/>${holes((x, y) => `<circle cx="${x}" cy="${y}" r="39"/>`)}</mask><linearGradient id="g" x2="0" y2="1"><stop stop-color="#4c86ff"/><stop offset="1" stop-color="#2a55d8"/></linearGradient></defs>
<path d="M20 600h60l14 50H0zM650 600h60l20 50h-94z" fill="#1b3697"/><g mask="url(#m)"><rect y="6" width="730" height="624" rx="38" fill="#1b3697"/><rect width="730" height="616" rx="38" fill="url(#g)"/><path d="M38 5h654" stroke="#a9c5ff" stroke-width="5" stroke-linecap="round"/></g>
${holes((x, y) => `<circle cx="${x}" cy="${y}" r="41" fill="none" stroke="#1f3fae" stroke-width="5"/><path d="M${x - 29} ${y + 29}a41 41 0 0 0 58 0" fill="none" stroke="#86acff" stroke-width="4"/>`)}</svg>`);
$('cols').innerHTML = Array.from({ length: W }, (_, c) => `<button data-c="${c}" aria-label="Colonne ${c + 1}"></button>`).join('');
const svg = (p, cls = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', cls); s.innerHTML = DISC[p]; return s; };
const TEAM = ['Rouge', 'Jaune']; // à deux sur le même écran : chacun garde sa couleur, « me » est celui dont c'est le tour
const color = p => G.local ? p : p === G.starter ? 0 : 1; // sinon, celui qui commence a les rouges
function disc(i, p, isNew) {
  const s = svg(color(p), isNew ? 'new' : ''), r = Math.floor(i / W);
  s.dataset.i = i; s.style.left = `calc(var(--u)*${i % W})`; s.style.top = `calc(var(--u)*${r})`;
  s.style.setProperty('--from', `calc(var(--u)*${-(r + 1.1)})`); s.style.setProperty('--t', fall(r) + 'ms');
  $('discs').append(s);
}
const fall = r => Math.round(150 * Math.sqrt(r + 1.1));
function draw() {
  $('discs').replaceChildren(); $('discs').className = '';
  replay(G.starter, G.moves.slice(0, G.shown)).board.forEach((p, i) => p !== null && disc(i, p));
}

/* ---------- partie ---------- */
function startGame(g) {
  epoch++; busy = false; point(-1); G = { ...g, ended: false, shown: Math.max(0, g.moves.length - 1) }; // au retour, on ne rejoue que le dernier coup
  if (g.local) scores(); else $('versus').textContent = 'Contre ' + g.name; delete $('status').dataset.p; show('game'); draw(); say(''); pump();
}
// Affiche les coups en attente un par un, puis passe la main.
async function pump() {
  if (busy || !G) return;
  busy = true; const run = epoch, alive = () => run === epoch;
  while (G.shown < G.moves.length) {
    const before = replay(G.starter, G.moves.slice(0, G.shown)).played.length, st = replay(G.starter, G.moves.slice(0, ++G.shown));
    if (st.played.length === before) continue; // coup ignoré par les règles
    const i = st.played.at(-1), t = fall(Math.floor(i / W)); disc(i, st.board[i], true); if (!G.local && !st.over && st.turn !== G.me) say(`${G.name} réfléchit…`);
    await wait(t); if (!alive()) return;
    fx.play('tap'); await wait(120); if (!alive()) return;
  }
  busy = false;
  const st = replay(G.starter, G.moves); if (G.local && !st.over) G.me = st.turn;
  const mine = st.turn === G.me;
  if (st.over) return finish(st);
  if (G.local) $('status').dataset.p = st.turn;
  say(G.local ? `${TEAM[st.turn]}, à toi !` : mine ? 'À toi de jouer' : `${G.name} réfléchit…`);
  if (!mine && G.bot) { await wait(450 + Math.random() * 350); if (alive() && !busy) add(botMove(st.board, st.turn, G.hard), st.turn); }
}
function add(v, p) { G.moves.push({ p, v }); store.set('bot', { starter: G.starter, moves: G.moves, hard: G.hard, local: G.local, score: G.score }); pump(); }
const canPlay = c => { if (!G || busy || G.ended) return false; const st = replay(G.starter, G.moves); return !st.over && st.turn === G.me && landing(st.board, c) >= 0; };
function play(c) { point(-1); if (!canPlay(c)) return; if (G.bot || G.local) add(String(c), G.me); else room.link.move(room.round, G.moves.length, String(c)); }

// Viser : le jeton suit le doigt au-dessus du plateau et tombe quand on relâche.
function point(c) {
  if (c >= 0 && !canPlay(c)) c = -1;
  if (c === aim) return;
  $('cols').children[aim]?.classList.remove('aim'); $('cols').children[c]?.classList.add('aim'); aim = c;
  let g = document.getElementById('ghost');
  if (c < 0) return g?.remove();
  if (!g) { g = svg(color(G.me)); g.id = 'ghost'; g.style.top = 'calc(var(--u)*-1.1)'; $('discs').append(g); }
  g.style.transform = `translateX(${c * 100}%)`;
}
const under = e => { const b = $('cols').getBoundingClientRect(), c = Math.floor((e.clientX - b.left) / b.width * W); return e.clientY > b.top - 60 && e.clientY < b.bottom + 60 ? Math.max(0, Math.min(W - 1, c)) : -1; };
let down = false;
$('cols').onpointerdown = e => { down = true; $('cols').setPointerCapture(e.pointerId); point(under(e)); };
$('cols').onpointermove = e => { if (down || e.pointerType === 'mouse') point(under(e)); };
$('cols').onpointerup = e => { if (down) play(under(e)); down = false; };
$('cols').onpointercancel = () => { down = false; point(-1); };
$('cols').onpointerleave = () => { if (!down) point(-1); };
$('cols').onkeydown = e => { const c = e.target.dataset.c; if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); play(+c); } };

async function finish(st) {
  if (G.ended) return;
  G.ended = true; const run = epoch, won = st.winner === G.me, draw = st.winner === null, title = draw ? 'Égalité' : G.local ? `${TEAM[st.winner]} gagne !` : won ? 'Victoire !' : `${G.name} gagne`;
  if (G.bot || G.local) store.set('bot', null);
  if (G.local) { delete $('status').dataset.p; if (!draw) G.score[st.winner]++; scores(); }
  if (st.line) { $('discs').classList.add('end'); for (const s of $('discs').children) if (st.line.includes(+s.dataset.i)) s.classList.add('won'); }
  if (!G.local) resultat(draw ? null : won); // sur un écran partagé, on ne sait pas à qui compter la victoire
  say(title); if (!draw) fx.play(won || G.local ? 'win' : 'lose');
  await wait(1500); if (run !== epoch) return;
  const { hard, local, starter, score } = G;
  sheet(title, `${st.played.length} jetons joués.`, local ? [['Revanche', () => duo({ starter: 1 - starter, moves: [], score }), 1], ['Menu', goHome]] : G.bot ? [['Rejouer', () => newBot(hard), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}

/* ---------- à deux sur le même écran, contre l'ordinateur, puis à distance ---------- */
const duo = g => { $('talk').hidden = true; startGame({ me: g.starter, name: '', local: true, ...g }); };
$('local').onclick = () => duo({ starter: 0, moves: [], score: [0, 0] });
const bot = g => { $('talk').hidden = true; startGame({ me: 0, name: 'l’ordinateur', bot: true, ...g }); };
const newBot = hard => bot({ starter: Math.random() < 0.5 ? 0 : 1, moves: [], hard });
$('botEasy').onclick = () => newBot(false); $('botHard').onclick = () => newBot(true);

function onRound({ first, me, starter, moves }) {
  if (first) return startGame({ me, starter, moves, name: foeName() });
  if (moves.length < G.moves.length) { epoch++; busy = false; G.moves = moves; G.shown = Math.min(G.shown, moves.length); draw(); } // coup refusé par le serveur
  G.moves = moves; pump();
}
start({ rules, id: 'puissance-4', title: 'Puissance 4', store, onRound, resumeBot: g => g.local ? duo(g) : bot(g), onHome() { epoch++; G = null; busy = false; } });
