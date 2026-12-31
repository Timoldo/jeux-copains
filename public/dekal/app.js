import rules from './aide.js';
import { MIN, MAX, SIDES, replay, matched, botMove } from './regles.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, room, spy, nameOf, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';
import { equipe, bilan } from '../commun/passe.js';

const store = makeStore('dekal-');
const TINT = ['', '#8be0c8', '#ffd84a', '#ff9a4d', '#7cc4ff', '#ff8fb3', '#b9a2ff', '#a5dd55', '#ff6f61', '#4fb6c9', '#e8e2d0'];
const ARROW = '<svg viewBox="0 0 24 24"><path d="M4 12h15M13 6l6 6-6 6"/></svg>', FROM = { L: 'la gauche', R: 'la droite', U: 'le haut', D: 'le bas' };
// Partie en cours : { me, n, starter, seed, moves, st = état déduit, pick = carte choisie au centre, since, bot?, hard?, ended }
let G = null, epoch = 0, timer = 0, sending = false;
const alone = () => G.bot || G.local, name = p => G.local ? G.names[p] : G.bot ? 'L’ordinateur' : nameOf(p), here = p => alone() ? 'on' : room?.data?.presence?.[p];
const others = () => Array.from({ length: G.n - 1 }, (_, k) => (G.me + 1 + k) % G.n);

/* ---------- affichage ---------- */
const els = new Map(); // carte de ma grille -> bouton, pour qu'elle glisse au lieu de sauter
const place = (e, x, y) => { e.style.setProperty('--x', x); e.style.setProperty('--y', y); };
function paint(e, c, pair) { e.className = 'card' + (c.up ? '' : ' back') + (pair ? ' pair' : ''); e.style.setProperty('--k', TINT[c.v]); if (!c.up) e.style.removeProperty('--k'); e.firstChild.firstChild.textContent = c.up ? c.v : ''; }
const newCard = tag => { const e = document.createElement(tag); e.innerHTML = '<span class="face"><b></b></span>'; return e; };
function board() {
  const st = G.st, g = st.grids[G.me], pair = matched(g), keep = new Set();
  g.forEach((c, i) => {
    if (!c) return; keep.add(c.id); let e = els.get(c.id); const x = i % 4, y = i >> 2;
    if (!e) {
      e = newCard('button'); els.set(c.id, e); const side = st.last?.card?.id === c.id && st.last.side;
      place(e, x + (side === 'L' ? -1 : side === 'R' ? 1 : 0), y + (side === 'U' ? -1 : side === 'D' ? 1 : 0)); paint(e, c, false); $('cards').append(e); void e.offsetWidth;
    }
    place(e, x, y); paint(e, c, pair[i]); e.dataset.i = i; e.setAttribute('aria-label', `Ligne ${y + 1}, colonne ${x + 1} : ${c.up ? c.v : 'cachée'}`);
  });
  for (const [id, e] of els) if (!keep.has(id)) { e.remove(); els.delete(id); }
  $('board').className = st.over ? 'end' : canFlip() ? 'flip' : '';
  for (const e of $('board').querySelectorAll('.arrow')) e.remove();
  const h = st.holes[G.me];
  if (st.phase === 't' && st.player === G.me && h !== null) for (const s of SIDES) {
    const b = document.createElement('button'); b.className = 'arrow ' + s; b.innerHTML = ARROW; b.dataset.s = s; b.disabled = G.pick === null; b.style.setProperty('--n', s === 'L' || s === 'R' ? h >> 2 : h % 4); b.setAttribute('aria-label', 'Glisser par ' + FROM[s]); $('board').append(b);
  }
}
function foes() {
  const st = G.st;
  $('foes').replaceChildren(...others().map(p => {
    const d = document.createElement('div'), t = document.createElement('p'), s = document.createElement('p'), m = document.createElement('div'), pair = matched(st.grids[p]);
    d.className = 'foe' + (st.phase === 'f' ? st.holes[p] === null && !st.over ? ' on' : '' : st.player === p ? ' on' : '') + (here(p) === 'left' ? ' gone' : '');
    t.textContent = name(p); s.textContent = `${st.scores[p].points} pts`; m.className = 'mini';
    m.append(...st.grids[p].map((c, i) => { const e = document.createElement('i'); e.className = !c ? 'none' : c.up ? 'up' + (pair[i] ? ' pair' : '') : ''; if (c?.up) { e.textContent = c.v; e.style.setProperty('--k', TINT[c.v]); } return e; }));
    d.append(t, m, s); return d;
  }));
}
function center() {
  const st = G.st, open = st.phase === 't', mine = open && st.player === G.me; $('center').className = mine ? '' : 'wait';
  $('center').replaceChildren(...st.center.flatMap((c, k) => {
    if (!c) return []; const b = newCard('button'); b.dataset.k = k; b.disabled = !mine; b.className = (open ? '' : 'back') + (G.pick === k ? ' pick' : '');
    if (open) { b.style.setProperty('--k', TINT[c.v]); b.querySelector('b').textContent = c.v; } b.setAttribute('aria-label', open ? `Prendre le ${c.v}` : 'Carte retournée'); return [b];
  }));
}
const canFlip = () => !G.ended && !G.st.over && G.st.phase === 'f' && G.st.holes[G.me] === null && !sending;
function draw() {
  const st = G.st, mine = st.phase === 't' && st.player === G.me; if (!mine || !st.center[G.pick]) G.pick = null;
  board(); foes(); center();
  if (st.over) { $('info').textContent = `Il te reste ${st.scores[G.me].points} points.`; return; }
  const slow = others().filter(p => st.holes[p] === null).map(name);
  say(G.local && (mine || canFlip()) ? `${name(G.me)}, ${mine ? 'à toi de jouer' : 'retourne une carte'}` : G.local && st.phase === 'f' ? 'Au suivant !' : mine ? 'À toi de jouer' : st.phase === 't' ? `${name(st.player)} choisit…` : canFlip() ? 'Retourne une carte' : slow.length === 1 ? `On attend ${name(others().find(p => st.holes[p] === null))}…`.replace('L’ord', 'l’ord') : 'On attend les autres…');
  $('info').textContent = mine ? G.pick === null ? 'Prends une carte au centre.' : 'Touche une flèche pour la glisser.' : `Tour ${st.turn + 1} sur 16. Tu as ${st.scores[G.me].points} point${st.scores[G.me].points > 1 ? 's' : ''}.`;
}

/* ---------- jouer ---------- */
// À distance, plusieurs joueurs écrivent en même temps : si le numéro est déjà pris, on réessaie avec le suivant.
async function send(v) {
  if (sending || !G) return; const run = epoch;
  if (alone()) { G.moves.push({ p: G.me, v }); return update(); }
  const step = G.st.count; sending = true; draw();
  for (let k = 0; k < 40; k++) {
    const i = G.moves.length, ok = await room.link.move(G.round, i, v); if (run !== epoch) return;
    if (ok || (G.moves[i]?.p === G.me && G.moves[i].v === v) || (spy && !spy.hands)) break;
    await wait(30 + Math.random() * 120); if (run !== epoch) return;
    if (v[0] === 'a' && G.st.count !== step) break; // quelqu'un d'autre s'en est occupé
  }
  sending = false; draw();
}
$('cards').onclick = e => { const i = e.target.closest('.card')?.dataset.i; if (i !== undefined && G && canFlip() && !G.st.grids[G.me][i].up) { fx.play('tap'); send('f' + i); } };
$('center').onclick = e => { const k = e.target.closest('button')?.dataset.k; if (k === undefined || !G || G.st.player !== G.me || sending) return; G.pick = G.pick === +k ? null : +k; fx.play('tap'); draw(); };
$('board').addEventListener('click', e => { const s = e.target.closest('.arrow')?.dataset.s; if (s && G?.pick !== null && !sending) send(`t${G.pick}${s}`); });

function update() {
  const old = G.st, st = G.st = replay(G.n, G.starter, G.seed, G.moves);
  if (old?.count !== st.count) { G.since = Date.now(); if (old) fx.play(st.phase === 't' && old.phase === 'f' ? 'turn' : 'tap'); }
  if (alone() && !st.over) store.set('bot', { starter: G.starter, moves: G.moves, seed: G.seed, hard: G.hard, local: G.local, names: G.names, wins: G.wins });
  draw(); if (st.over) finish(); else if (G.bot) think(); else if (G.local) next();
}
const seat = st => st.phase === 't' ? st.player : st.holes.indexOf(null);
async function next() { // un seul téléphone : on laisse voir le coup, puis on montre la grille du suivant
  const p = seat(G.st), run = epoch; if (p === G.me || p < 0) return;
  sending = true; await wait(G.st.phase === 'f' ? 600 : 1000); if (run !== epoch) return;
  sending = false; G.me = p; G.pick = null; els.clear(); $('cards').replaceChildren(); draw();
}
async function think() { // l'ordinateur retourne sa carte ou joue son tour
  const st = G.st, p = 1 - G.me, run = epoch; if (G.busy || (st.phase === 'f' ? st.holes[p] !== null : st.player !== p)) return;
  G.busy = true; await wait(st.phase === 'f' ? 500 : 1100); if (run !== epoch) return; G.busy = false;
  G.moves.push({ p, v: botMove(G.st, p, G.hard) }); update();
}
// Un joueur parti (ou coupé depuis une minute) ne bloque personne : le premier présent joue pour lui.
function tick() {
  if (!G || alone() || G.st.over || !room?.online || sending) return;
  const st = G.st, wanted = st.phase === 'f' ? others().filter(p => st.holes[p] === null) : st.player === G.me ? [] : [st.player];
  const rank = others().filter(p => p < G.me && here(p) === 'on').length, t = Date.now() - G.since - rank * 1500;
  const p = wanted.find(p => (here(p) === 'left' && t > 1500) || (here(p) === 'off' && t > 60000)); if (p !== undefined) send(`a${st.turn}.${st.phase}.${p}`);
}
async function finish() {
  if (G.ended) return; G.ended = true; const run = epoch, st = G.st, top = st.order.filter(p => st.rank[p] === 1), won = st.rank[G.me] === 1, title = top.length > 1 ? won || G.local ? 'Égalité' : 'Égalité en tête' : won && !G.local ? 'Victoire !' : `${name(top[0])} gagne`;
  if (alone()) store.set('bot', null);
  if (G.local) { if (top.length === 1) G.wins[top[0]]++; $('info').textContent = ''; } else resultat(won && top.length > 1 ? null : won);
  say(title); fx.play(won || G.local ? 'win' : 'lose'); await wait(2400); if (run !== epoch) return;
  const hard = G.hard, { names, wins, starter, n } = G;
  sheet(title, st.order.map(p => `${st.rank[p]}. ${p === G.me && !names ? 'Toi' : name(p)} : ${st.scores[p].points} point${st.scores[p].points > 1 ? 's' : ''}`).join('\n') + (names ? '\n' + bilan(names, wins) : ''), names ? [['Revanche', () => local({ names, wins, starter: (starter + 1) % n, moves: [], seed: 'loc' + Math.random() }), 1], ['Menu', goHome]] : G.bot ? [['Rejouer', () => newBot(hard), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}
function startGame(g) {
  epoch++; sending = false; clearInterval(timer); els.clear(); $('cards').replaceChildren(); G = { pick: null, since: Date.now(), ended: false, busy: false, ...g }; timer = setInterval(tick, 500);
  if (alone()) $('versus').textContent = G.local ? `Partie à ${G.n}` : 'Contre l’ordinateur'; show('game'); say(''); update();
}

/* ---------- sur un seul téléphone : « me » est celui dont on voit la grille ---------- */
const local = g => { $('talk').hidden = true; const n = g.names.length; startGame({ ...g, local: true, n, me: Math.max(0, seat(replay(n, g.starter, g.seed, g.moves))) }); };
equipe(MIN, MAX, names => local({ names, wins: names.map(() => 0), starter: 0, moves: [], seed: 'loc' + Math.random() }));

/* ---------- contre l'ordinateur, puis à distance ---------- */
const bot = g => { $('talk').hidden = true; startGame({ me: 0, n: 2, bot: true, ...g }); };
const newBot = hard => bot({ starter: Math.random() < 0.5 ? 0 : 1, moves: [], seed: 'bot' + Math.random(), hard });
$('botEasy').onclick = () => newBot(false); $('botHard').onclick = () => newBot(true);
function onRound({ first, round, me, players, starter, moves }) {
  if (first) return startGame({ me, n: players, round, starter, seed: `${room.code}-${round}`, moves });
  G.moves = moves; update();
}
start({ rules, id: 'dekal', title: 'Dékal', store, players: MAX, min: MIN, onRound, resumeBot: g => g.local ? local(g) : bot(g), onHome() { epoch++; G = null; sending = false; clearInterval(timer); } });
