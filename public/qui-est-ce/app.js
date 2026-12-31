import rules from './aide.js';
import { PEOPLE, QUESTIONS, N, valid, replay, useful, botMove } from './regles.js';
import { portrait } from './visages.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, closeSheet, say, room, foeName, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';
import { equipe, passer, bilan } from '../commun/passe.js';

const store = makeStore('qui-est-ce-');
// Partie en cours : { me, starter, moves, secrets, name, bot?, hard?, shown = coups déjà affichés, ended }
let G = null, busy = false, epoch = 0;
const draw24 = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % N);

/* ---------- affichage ---------- */
const card = i => `<div class="card"><svg viewBox="0 0 100 110" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${portrait(PEOPLE[i], i)}</svg><b>${PEOPLE[i].name}</b></div>`;
$('board').innerHTML = PEOPLE.map((x, i) => `<button data-i="${i}" style="--d:${(i % 6) * 35}ms">${card(i)}</button>`).join('');
$('questions').innerHTML = QUESTIONS.map(q => `<button data-q="${q.id}">${q.label}</button>`).join('');
const state = () => replay(G.starter, G.moves.slice(0, G.shown), G.secrets);
function draw(st) {
  const mine = !busy && !G.ended && st.ready && !st.over && st.turn === G.me;
  [...$('board').children].forEach((b, i) => { const on = st.up[G.me].includes(i); b.classList.toggle('out', !on); b.classList.toggle('found', st.winner === G.me && on); b.setAttribute('aria-label', `${PEOPLE[i].name}${on ? '' : ', éliminé'}`); });
  if ($('me').dataset.i !== G.secrets[G.me]) { $('me').dataset.i = G.secrets[G.me]; $('me').innerHTML = valid(G.secrets[G.me]) ? card(+G.secrets[G.me]) : ''; }
  for (const b of $('questions').children) { const q = QUESTIONS.find(x => x.id === b.dataset.q); b.disabled = st.asked[G.me].includes(q.id) || !useful(q, st.up[G.me]); }
  $('ask').disabled = !mine; if (!mine) $('panel').hidden = true;
  const l = st.last, a = st.up[G.me].length, b = st.up[1 - G.me].length;
  $('log').textContent = l && l.p !== G.me ? l.q ? `${G.name} : « ${l.q.label} ? » ${l.yes ? 'Oui' : 'Non'}. Il lui reste ${b} visage${b > 1 ? 's' : ''}.` : `${G.name} a accusé ${PEOPLE[l.g].name}${l.yes ? '.' : ', raté !'}`
    : `À gauche, ton personnage : ${G.name} le cherche. Il te reste ${a} visage${a > 1 ? 's' : ''}, ${b} à l’autre.`;
}

/* ---------- partie ---------- */
function startGame(g) {
  epoch++; busy = false; G = { ...g, ended: false, shown: Math.max(0, g.moves.length - 1) };
  $('versus').textContent = 'Contre ' + g.name; $('panel').hidden = true; show('game'); say(''); draw(state()); pump();
}
async function pump() {
  if (busy || !G) return;
  busy = true; const run = epoch, alive = () => run === epoch;
  while (G.shown < G.moves.length) {
    const before = state().count; G.shown++; const st = state(), l = st.last;
    if (st.count === before) continue; // coup ignoré par les règles
    draw(st); fx.play(l.p === G.me ? 'turn' : 'tap');
    if (!st.over) { say(l.p === G.me ? l.q ? `${l.q.label} ? ${l.yes ? 'Oui !' : 'Non !'}` : `Ce n’est pas ${PEOPLE[l.g].name} !` : l.q ? `« ${l.q.label} ? » ${l.yes ? 'Oui' : 'Non'}` : `${G.name} accuse ${PEOPLE[l.g].name} : raté !`); await wait(l.p === G.me ? 1500 : 1700); if (!alive()) return; }
  }
  if (G.local && !state().over && tour(G) !== G.me) { const l = state().last; local(G, l ? l.q ? `${G.names[l.p]} : « ${l.q.label} ? » ${l.yes ? 'Oui' : 'Non'}` : `${G.names[l.p]} accuse ${PEOPLE[l.g].name} : raté !` : ''); return; }
  busy = false; const st = state(), mine = st.turn === G.me; draw(st);
  if (!st.ready) return say(`En attente de ${G.name}…`);
  if (st.over) return finish(st);
  say(mine ? 'À toi de jouer' : `${G.name} réfléchit…`);
  if (!mine && G.bot) { await wait(700 + Math.random() * 500); if (alive() && !busy) add(botMove(st.up[st.turn], G.hard), st.turn); }
}
function add(v, p) { G.moves.push({ p, v }); store.set('bot', { starter: G.starter, moves: G.moves, secrets: G.secrets, hard: G.hard, local: G.local, names: G.names, wins: G.wins }); pump(); }
function play(v) {
  const st = G && state(); $('panel').hidden = true;
  if (!st || busy || G.ended || !st.ready || st.over || st.turn !== G.me) return;
  if (G.bot || G.local) add(v, G.me); else room.link.move(room.round, G.moves.length, v);
}
$('ask').onclick = () => { $('panel').hidden = false; $('panel').querySelector('button:enabled')?.focus({ preventScroll: true }); };
$('panelClose').onclick = () => { $('panel').hidden = true; };
$('questions').onclick = e => { const b = e.target.closest('button'); if (b && !b.disabled) play('q:' + b.dataset.q); };
$('board').onclick = e => {
  const i = e.target.closest('button')?.dataset.i; if (i === undefined || !G || busy || G.ended) return;
  if (!$('panel').hidden) { $('panel').hidden = true; return; }
  const st = state(); if (!st.ready || st.over || st.turn !== G.me || !st.up[G.me].includes(+i)) return;
  sheet(`C’est ${PEOPLE[i].name} ?`, 'Si tu te trompes, tu perds ton tour.', [['Oui, j’accuse !', () => play('g:' + i), 1], ['Non', closeSheet]]);
};
async function finish(st) {
  if (G.ended) return;
  G.ended = true; draw(st); const run = epoch, won = st.winner === G.me, title = G.local ? `${G.names[st.winner]} gagne` : won ? 'Victoire !' : `${G.name} gagne`;
  if (G.bot || G.local) store.set('bot', null);
  if (G.local) G.wins[st.winner]++; else resultat(won);
  say(title); fx.play(won || G.local ? 'win' : 'lose');
  await wait(1500); if (run !== epoch) return;
  const hard = G.hard, who = PEOPLE[G.secrets[1 - G.me]].name, { names, wins, starter } = G;
  if (G.local) return sheet(title, `C’était bien ${PEOPLE[G.secrets[1 - st.winner]].name}. ${names[st.winner]} avait ${PEOPLE[G.secrets[st.winner]].name}.\n${bilan(names, wins)}`, [['Revanche', () => newLocal(names, wins, 1 - starter), 1], ['Menu', goHome]]);
  sheet(title, won ? `C’était bien ${who}.` : `Tu cherchais ${who}.`, G.bot ? [['Rejouer', () => newBot(hard), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}

/* ---------- sur un seul téléphone : « me » est celui qui l'a en main ---------- */
const tour = g => replay(g.starter, g.moves, g.secrets).turn;
async function local(g, dit) { const me = tour(g); $('talk').hidden = true; await passer(g.names[me], dit); startGame({ ...g, local: true, me, name: g.names[1 - me] }); }
const newLocal = (names, wins, starter) => local({ names, wins, starter, moves: [], secrets: [draw24(), draw24()] });
equipe(2, 2, names => newLocal(names, [0, 0], 0));

/* ---------- contre l'ordinateur, puis à distance ---------- */
const bot = g => { $('talk').hidden = true; startGame({ me: 0, name: 'l’ordinateur', bot: true, ...g }); };
const newBot = hard => bot({ starter: Math.random() < 0.5 ? 0 : 1, moves: [], secrets: [draw24(), draw24()], hard });
$('botEasy').onclick = () => newBot(false); $('botHard').onclick = () => newBot(true);

function onRound({ first, round, me, starter, moves, setup }) {
  const secrets = [setup[0], setup[1]];
  if (first && !secrets[me]) { secrets[me] = draw24(); room.link.setup(round, secrets[me]); } // chacun tire son personnage
  if (first) return startGame({ me, starter, moves, secrets, name: foeName() });
  if (moves.length < G.moves.length) { epoch++; busy = false; G.shown = Math.min(G.shown, moves.length); } // coup refusé par le serveur
  G.moves = moves; G.secrets = secrets.map((s, i) => s ?? G.secrets[i]); if (!busy) pump();
}
start({ rules, id: 'qui-est-ce', title: 'Qui est-ce ?', store, onRound, resumeBot: g => g.local ? local(g) : bot(g), onHome() { epoch++; G = null; busy = false; } });
