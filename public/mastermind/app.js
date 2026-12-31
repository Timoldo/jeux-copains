import rules from './aide.js';
import { TRIES, SIZE, COLORS, valid, replay, randomCode, botMove } from './regles.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, room, foeName, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';
import { equipe, passer, bilan } from '../commun/passe.js';

const store = makeStore('mastermind-');
// Partie en cours : { me, starter, moves, secrets, name, bot?, hard?, shown, draft = essai en préparation, ended }
let G = null, busy = false, epoch = 0;

/* ---------- affichage : une bille = une couleur et un signe, pour ceux qui confondent les couleurs ---------- */
const TINTS = [['#e5352b', '#8f130f', 'rouge'], ['#2f7fe6', '#123f86', 'bleue'], ['#ffc928', '#a87404', 'jaune'], ['#2fa84f', '#125a26', 'verte'], ['#f4f1ea', '#a39a88', 'blanche'], ['#8a4fd0', '#472080', 'violette']];
const SIGNS = ['<path d="M50 34l15 27H35z"/>', '<circle cx="50" cy="51" r="13"/>', '<path d="M38 39h24v24H38z"/>', '<path d="M50 35l15 16-15 16-15-16z"/>', '<path d="M46 36h8v11h11v8H54v11h-8V55H35v-8h11z"/>', '<path d="M34 46h32v10H34z"/>'];
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute">${TINTS.map(([a, b], i) => `<radialGradient id="b${i}" cx=".36" cy=".3" r=".75"><stop stop-color="#fff"/><stop offset=".22" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`).join('')}</svg>`);
const ball = c => `<svg viewBox="0 0 100 100"><ellipse cx="50" cy="88" rx="34" ry="8" fill="#0004"/><circle cx="50" cy="50" r="41" fill="url(#b${c})"/><g fill="${c === '4' || c === '2' ? '#0005' : '#fff8'}">${SIGNS[c]}</g></svg>`;
const hole = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="15" fill="#0006"/><path d="M39 60a15 15 0 0 0 22 0" stroke="#fff5" stroke-width="4" fill="none"/></svg>';
const pegs = (v, tag = 'span') => Array.from({ length: SIZE }, (_, i) => `<${tag} class="peg"${tag === 'button' ? ` data-s="${i}" aria-label="Place ${i + 1}, ${v[i] >= 0 && v[i] !== ' ' ? TINTS[v[i]][2] : 'vide'}"` : ''}>${v[i] === undefined || v[i] === ' ' ? hole : ball(v[i])}</${tag}>`).join('');
const keys = t => `<span class="keys" ${t ? `role="img" aria-label="${t.good} bien placés, ${t.near} mal placés"` : ''}>${Array.from({ length: SIZE }, (_, i) => `<i class="${!t ? '' : i < t.good ? 'g' : i < t.good + t.near ? 'n' : ''}"></i>`).join('')}</span>`;
$('palette').innerHTML = TINTS.map((t, i) => `<button data-c="${i}" aria-label="Bille ${t[2]}">${ball(String(i))}</button>`).join('');

function column(box, title, tries, now, last) {
  const h = document.createElement('h3'); h.textContent = title;
  box.replaceChildren(h, ...Array.from({ length: TRIES }, (_, i) => {
    const d = document.createElement('div'), t = tries[i], mine = now && i === tries.length;
    d.className = 'try' + (mine ? ' now' : '') + (t?.good === SIZE ? ' hit' : '') + (t && t === last ? ' new' : '');
    d.innerHTML = pegs(t ? t.v : mine ? G.draft : '', mine ? 'button' : 'span') + keys(t); return d;
  }));
}
const state = () => replay(G.starter, G.moves.slice(0, G.shown), G.secrets);
function draw(last) {
  const st = state(), mySecret = G.secrets[G.me], picking = !valid(mySecret);
  $('game').classList.toggle('hide', !st.ready);
  if (st.ready) {
    column($('mine'), 'Le code de ' + G.name, st.tries[G.me], !st.over && !G.ended && st.tries[G.me].length < TRIES, last);
    column($('foe'), 'Ton code', st.tries[1 - G.me], false, last);
    const own = document.createElement('div'); own.className = 'try'; own.innerHTML = pegs(mySecret); $('foe').children[0].after(own);
  } else $('secret').innerHTML = pegs(picking ? G.draft : mySecret, picking ? 'button' : 'span');
  $('erase').textContent = picking && !G.draft.trim() ? 'Au hasard' : 'Effacer';
  $('palette').style.visibility = $('acts').style.visibility = picking || (st.ready && !st.over) ? '' : 'hidden';
  $('ok').disabled = !valid(G.draft) || (!picking && (busy || st.turn !== G.me || st.over));
}

/* ---------- partie ---------- */
function startGame(g) {
  epoch++; busy = false; G = { ...g, draft: '', ended: false, shown: Math.max(0, g.moves.length - 1) };
  $('versus').textContent = 'Contre ' + g.name; show('game'); say(''); draw(); pump();
}
async function pump() {
  if (busy || !G) return;
  busy = true; const run = epoch, alive = () => run === epoch;
  while (G.shown < G.moves.length) {
    const before = state().count; G.shown++; const st = state();
    if (st.count === before) continue; // coup ignoré par les règles
    if (st.last.p === G.me) G.draft = '';
    draw(st.last); fx.play('tap'); if (!st.over && st.turn !== G.me) say(`${G.name} réfléchit…`); await wait(500); if (!alive()) return;
    fx.play('turn'); await wait(250); if (!alive()) return;
  }
  if (G.local && !state().over && tour(G) !== G.me) { const l = state().last; if (l) await wait(1500); if (alive()) local(G, l ? `${G.names[l.p]} : ${l.good} bien placé${l.good > 1 ? 's' : ''}, ${l.near} mal placé${l.near > 1 ? 's' : ''}` : ''); return; }
  busy = false; const st = state(), mine = st.turn === G.me; draw();
  if (!valid(G.secrets[G.me])) return say('Choisis ton code secret');
  if (!st.ready) return say(`${G.name} choisit son code…`);
  if (st.over) return finish(st);
  const lastChance = st.found[1 - st.turn];
  say(mine ? lastChance ? 'Dernière chance !' : 'À toi de deviner' : `${G.name} réfléchit…`);
  if (!mine && G.bot) { await wait(900 + Math.random() * 600); if (alive() && !busy) add(botMove(st.tries[st.turn], G.hard), st.turn); }
}
const save = () => { if (G.bot || G.local) store.set('bot', { starter: G.starter, moves: G.moves, secrets: G.secrets, hard: G.hard, local: G.local, names: G.names, wins: G.wins }); };
function add(v, p) { G.moves.push({ p, v }); save(); pump(); }
$('palette').onclick = e => {
  const c = e.target.closest('button')?.dataset.c; if (c === undefined || !G || G.ended) return;
  const a = G.draft.padEnd(SIZE).split(''), i = a.indexOf(' '); if (i < 0) return;
  a[i] = c; G.draft = a.join('').trimEnd(); fx.play('tap'); draw();
};
$('game').addEventListener('click', e => { // toucher une bille posée la retire
  const s = e.target.closest('button[data-s]')?.dataset.s; if (s === undefined || !G) return;
  const a = G.draft.padEnd(SIZE).split(''); a[s] = ' '; G.draft = a.join('').trimEnd(); draw();
});
$('erase').onclick = () => { if (!G) return; G.draft = !valid(G.secrets[G.me]) && !G.draft.trim() ? randomCode() : ''; draw(); };
$('ok').onclick = () => {
  if (!G || G.ended || !valid(G.draft)) return;
  const v = G.draft;
  if (!valid(G.secrets[G.me])) {
    G.draft = '';
    if (G.bot || G.local) { G.secrets[G.me] = v; save(); draw(); pump(); } else room.link.setup(room.round, v);
    return;
  }
  const st = state(); if (busy || st.over || st.turn !== G.me) return;
  if (G.bot || G.local) add(v, G.me); else room.link.move(room.round, G.moves.length, v);
};
async function finish(st) {
  if (G.ended) return;
  G.ended = true; draw(); const run = epoch, won = st.winner === G.me, tie = st.winner === null, title = tie ? 'Égalité' : G.local ? `${G.names[st.winner]} gagne` : won ? 'Victoire !' : `${G.name} gagne`;
  if (G.bot || G.local) store.set('bot', null);
  if (!G.local) resultat(tie ? null : won); else if (!tie) G.wins[st.winner]++;
  say(title); if (!tie) fx.play(won || G.local ? 'win' : 'lose');
  await wait(1300); if (run !== epoch) return;
  const code = p => [...G.secrets[p]].map(c => TINTS[c][2]).join(', ');
  if (G.local) { const { names, wins, starter } = G; return sheet(title, [0, 1].map(p => `${names[p]} : ${st.found[p] ? `trouvé en ${st.tries[p].length} essai${st.tries[p].length > 1 ? 's' : ''}` : `pas trouvé (${code(1 - p)})`}`).join('\n') + '\n' + bilan(names, wins), [['Revanche', () => newLocal(names, wins, 1 - starter), 1], ['Menu', goHome]]); }
  const hard = G.hard, n = st.tries[G.me].length;
  sheet(title, st.found[G.me] ? `Tu as percé le code en ${n} essai${n > 1 ? 's' : ''}${tie ? `, ${G.name} aussi` : ''}.` : `Le code était : ${code(1 - G.me)}.`, G.bot ? [['Rejouer', () => newBot(hard), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}

/* ---------- sur un seul téléphone : « me » est celui qui l'a en main ---------- */
const tour = g => valid(g.secrets[0]) ? valid(g.secrets[1]) ? replay(g.starter, g.moves, g.secrets).turn : 1 : 0;
async function local(g, dit) { const me = tour(g); $('talk').hidden = true; await passer(g.names[me], dit); startGame({ ...g, local: true, me, name: g.names[1 - me] }); }
const newLocal = (names, wins, starter) => local({ names, wins, starter, moves: [], secrets: [null, null] });
equipe(2, 2, names => newLocal(names, [0, 0], 0));

/* ---------- contre l'ordinateur, puis à distance ---------- */
const bot = g => { $('talk').hidden = true; startGame({ me: 0, name: 'l’ordinateur', bot: true, ...g }); };
const newBot = hard => bot({ starter: Math.random() < 0.5 ? 0 : 1, moves: [], secrets: [null, randomCode()], hard });
$('botEasy').onclick = () => newBot(false); $('botHard').onclick = () => newBot(true);

function onRound({ first, me, starter, moves, setup }) {
  const secrets = [setup[0], setup[1]];
  if (first) return startGame({ me, starter, moves, secrets, name: foeName() });
  if (moves.length < G.moves.length) { epoch++; busy = false; G.shown = Math.min(G.shown, moves.length); } // coup refusé par le serveur
  G.moves = moves; G.secrets = secrets; if (!busy) pump();
}
start({ rules, id: 'mastermind', title: 'Mastermind', store, onRound, resumeBot: g => g.local ? local(g) : bot(g), onHome() { epoch++; G = null; busy = false; } });
