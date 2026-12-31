import rules from './aide.js';
import { MIN, MAX, CARDS, MONUMENTS, replay, botMove, roll, canBuy, canBuyAny, purple, sumOf } from './regles.js';
import { pic } from './images.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, room, spy, nameOf, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';
import { equipe, bilan } from '../commun/passe.js';

const store = makeStore('miniville-'), COIN = '<i class="coin"></i>', PIPS = ['', [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
// Partie : { me, n, starter, moves, st = état affiché, shown = coups déjà montrés, see = ville regardée, pick = carte lue ('b3', 'm0'), swap, bot?, hard?, ended }
let G = null, epoch = 0, timer = 0, sending = false;
const alone = () => G.bot || G.local, name = p => G.local ? G.names[p] : p === G.me ? 'Toi' : G.bot ? 'Ordi ' + 'AB'[p - 1] : nameOf(p), here = p => alone() ? 'on' : room?.data?.presence?.[p];
const of = p => (/^[aeiouyhàâéèêîôû]/i.test(name(p)) ? 'd’' : 'de ') + name(p);
const all = () => G.st.coins.map((_, p) => p), pieces = n => `${n} pièce${n > 1 ? 's' : ''}`;
const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const myTurn = () => !!G && !G.ended && !G.st.over && G.st.player === G.me && G.shown === G.moves.length && !G.busy && !sending;

/* ---------- textes ---------- */
const GROUPS = { vache: 'ferme', roue: 'forêt ou mine', ble: 'champ de blé ou verger' };
const SPECIAL = { stade: 'Chaque autre joueur te donne 2 pièces.', tele: 'Prends 5 pièces au joueur de ton choix.', affaires: 'Échange un de tes bâtiments avec celui d’un autre.' };
const WHEN = { bleu: 'Au tour de tout le monde', vert: 'À ton tour', rouge: 'Au tour d’un autre', violet: 'À ton tour' };
const effect = c => `${c.on.join(' ou ')}. ${WHEN[c.c]} : ` + (SPECIAL[c.id] ? SPECIAL[c.id][0].toLowerCase() + SPECIAL[c.id].slice(1) : c.per ? `+${c.gain} par ${GROUPS[c.per]} que tu as.` : c.c === 'rouge' ? `celui qui lance te donne ${pieces(c.gain)}.` : `+${pieces(c.gain)}.`);
const MARK = ['Tu peux lancer deux dés.', '+1 pièce par boulangerie, supérette, café et restaurant.', 'Si tu fais un double, tu rejoues.', 'Une fois par tour, tu peux relancer les dés.'];
const label = v => v[0] === 'b' ? CARDS[+v.slice(1)] : MONUMENTS[+v.slice(1)];
function story() { // ce qui vient de se passer
  const { last: l, dice } = G.st; if (!l) return 'Trois pièces chacun. Bonne chance !';
  if (l.type === 'build') return `${name(l.p)} : ${label(l.v).name}.`; if (l.type === 'pass') return `${name(l.p)} : rien de plus.`;
  if (l.type === 'swap') return `${name(l.p)} : ${CARDS[l.i].name} contre ${CARDS[l.k].name} de ${name(l.q)}.`.replace('de Toi', 'à toi');
  if (l.type === 'tele') return `Télé : ${pieces(l.x)} de ${name(l.q)} pour ${name(l.p)}.`.replaceAll('Toi', 'toi');
  const s = sumOf(dice); if (!l.gains) return `${s} ! Garder ou relancer ?`;
  return `${s} ! ` + (l.gains.some(Boolean) ? l.gains.flatMap((g, p) => g ? [`${name(p)} ${g > 0 ? '+' : '−'}${Math.abs(g)}`] : []).join(', ') : 'Personne ne gagne rien.');
}

/* ---------- affichage ---------- */
function tile(v, own) {
  const c = label(v), b = el('button', 'tile'), i = +v.slice(1), st = G.st, me = myTurn() && st.phase === 'b' && G.see === G.me; b.dataset.v = v;
  if (v[0] === 'b') { b.style.setProperty('--k', `var(--${c.c})`); b.innerHTML = `<span class="on">${c.on.length > 1 ? c.on[0] + '-' + c.on.at(-1) : c.on[0]}</span><span class="cost">${st.stock[i] ? c.cost + COIN : 'Fini'}</span>${pic(c.id)}${own ? `<span class="own">${own}</span>` : ''}`; }
  else { b.classList.add('mark'); if (own) b.classList.add('ok'); b.innerHTML = `${own ? '' : `<span class="cost">${c.cost}${COIN}</span>`}${pic(c.id)}`; }
  if (me) b.classList.add(canBuy(st, G.me, v) ? 'can' : own ? 'have' : 'no');
  if (G.pick === v) b.classList.add('pick');
  if (G.swap) { const p = G.swap.mine === undefined ? G.me : G.swap.q; b.classList.remove('can', 'no'); b.classList.add(v[0] === 'b' && !purple(i) && st.cards[p][i] ? 'can' : 'no'); }
  if (G.flash && v[0] === 'b' && own && st.last?.gains && c.on.includes(sumOf(st.dice)) && (c.c === 'bleu' || (c.c === 'rouge') === (st.last.p !== G.see))) b.classList.add('hit');
  b.setAttribute('aria-label', `${c.name}, coûte ${c.cost}${v[0] === 'b' ? `, ${name(G.see)} : ${own}` : own ? ', construit' : ', pas construit'}`); return b;
}
function people() {
  const st = G.st;
  $('people').replaceChildren(...all().map(p => {
    const b = el('button', (st.player === p && !st.over ? 'turn ' : '') + (G.see === p ? 'see ' : '') + (here(p) === 'left' ? 'gone' : '')), s = el('span'); b.dataset.p = p;
    s.innerHTML = `${COIN}${st.coins[p]}${st.mon[p].map(m => `<i class="m${m ? ' ok' : ''}"></i>`).join('')}`; b.append(el('b', '', name(p)), s); b.setAttribute('aria-label', `${name(p)} : ${pieces(st.coins[p])}, ${st.done[p]} monuments sur 4. Voir sa ville`);
    const g = G.flash && st.last?.gains?.[p]; if (g) b.append(el('em', g < 0 ? 'less' : '', (g > 0 ? '+' : '−') + Math.abs(g))); return b;
  }));
}
function dice(rolling, st = G.st) {
  const d = st.dice; $('dice').setAttribute('aria-label', d ? 'Dés : ' + d.join(' et ') : 'Dés');
  $('dice').replaceChildren(...(d || [0]).map(v => { const e = el('div', 'die' + (rolling ? ' roll' : '') + (d ? '' : ' none')); for (let i = 0; i < 9; i++) { const s = el('i'); if (!v || !PIPS[v].includes(i)) s.style.visibility = 'hidden'; e.append(s); } return e; }));
}
const btn = (text, fn, main) => { const b = el('button', 'btn' + (main ? ' main' : ''), text); b.onclick = fn; return b; };
const line = (...l) => { const r = el('div', 'row'); r.append(...l); return r; };
function actions() {
  const st = G.st, box = $('act'), mine = myTurn(), throwDice = (two, again) => btn((again ? 'Relancer ' : 'Lancer ') + (two ? '2 dés' : st.mon[G.me][0] || again ? '1 dé' : 'le dé'), () => send(roll(two, Math.random)), !again);
  if (G.pick) {
    const c = label(G.pick), i = +G.pick.slice(1), isCard = G.pick[0] === 'b', close = btn('Fermer', () => { G.pick = null; draw(); });
    const can = mine && st.phase === 'b' && canBuy(st, G.me, G.pick), v = G.pick, t = el('p'); t.append(el('b', '', c.name), ` (${isCard ? effect(c) : MARK[i]})`.replace(/^ \(|\)$/g, m => m === ')' ? '' : ' : '));
    const why = isCard && !st.stock[i] ? 'Épuisé' : (isCard ? purple(i) && st.cards[G.me][i] : st.mon[G.me][i]) ? 'Tu l’as déjà' : st.coins[G.me] < c.cost ? `Il te manque ${c.cost - st.coins[G.me]}` : '';
    const buy = btn(can ? `Construire (${c.cost})` : why || `Coûte ${c.cost}`, () => send(v), 1); buy.disabled = !can; return box.replaceChildren(t, line(close, buy));
  }
  if (!mine) return box.replaceChildren(el('p', '', st.over ? '' : 'Touche un bâtiment pour lire son effet, ou un joueur pour voir sa ville.'));
  if (G.swap) return box.replaceChildren(el('p', '', G.swap.mine === undefined ? 'Quel bâtiment donnes-tu ?' : `Lequel prends-tu à ${name(G.swap.q)} ?`), btn('Annuler', () => { G.swap = null; G.see = G.me; draw(); }));
  const foes = all().filter(p => p !== G.me);
  if (st.phase === 'r') return box.replaceChildren(st.mon[G.me][0] ? line(throwDice(false), throwDice(true)) : throwDice(false));
  if (st.phase === 'k') return box.replaceChildren(line(btn(`Garder ${sumOf(st.dice)}`, () => send('k'), 1), ...(st.mon[G.me][0] ? [throwDice(false, true), throwDice(true, true)] : [throwDice(false, true)])));
  if (st.phase === 'v') return box.replaceChildren(el('p', '', 'À qui prends-tu 5 pièces ?'), line(...foes.filter(p => st.coins[p]).map(p => btn(`${name(p)} (${st.coins[p]})`, () => send('v' + p), 1))));
  if (st.phase === 'x') return box.replaceChildren(el('p', '', 'Échanger un bâtiment avec…'), line(...foes.map(p => btn(name(p), () => { G.swap = { q: p }; G.see = G.me; draw(); }, 1)), btn('Personne', () => send('n'))));
  const any = canBuyAny(st, G.me); box.replaceChildren(el('p', '', any ? 'Touche un bâtiment qui brille pour le construire.' : 'Pas assez de pièces pour construire.'), btn(any ? 'Ne rien construire' : 'Finir mon tour', () => send('p'), !any));
}
function draw() {
  const st = G.st, p = G.see; people(); actions();
  $('town').replaceChildren(...CARDS.map((_, i) => tile('b' + i, st.cards[p][i]))); $('marks').replaceChildren(...MONUMENTS.map((_, i) => tile('m' + i, +st.mon[p][i])));
  $('info').textContent = story(); if (st.over) return;
  const t = st.player !== G.me ? '' : { r: 'À toi de lancer', k: 'Garder ou relancer ?', v: 'Ta télé rapporte', x: 'Centre d’affaires', b: 'À toi de construire' }[st.phase];
  say(!t ? `Au tour ${of(st.player)}` : G.local ? `${name(G.me)}, ${t[0].toLowerCase()}${t.slice(1)}` : t);
}

/* ---------- jouer ---------- */
// À distance, si le numéro du coup est déjà pris, on réessaie avec le suivant.
async function send(v) {
  if (sending || !G) return; const run = epoch; G.pick = G.swap = null; G.see = G.me; fx.play('tap');
  if (alone()) { G.moves.push({ p: G.me, v }); save(); return pump(); }
  sending = true; const count = real().count;
  for (let k = 0; k < 20; k++) {
    const i = G.moves.length, ok = await room.link.move(G.round, i, v); if (run !== epoch) return;
    if (ok || (spy && !spy.hands) || real().count !== count) break; await wait(60 + Math.random() * 120); if (run !== epoch) return;
  }
  sending = false; draw(); pump();
}
const save = () => store.set('bot', { starter: G.starter, moves: G.moves, hard: G.hard, local: G.local, names: G.names, wins: G.wins });
const real = () => replay(G.n, G.starter, G.moves);
// montre les coups l'un après l'autre : les dés roulent, puis les pièces tombent
async function pump() {
  if (G.busy) return; const run = epoch; G.busy = true;
  while (G.shown < G.moves.length) {
    const late = G.moves.length - G.shown > 6, old = G.st; G.shown = late ? G.moves.length : G.shown + 1; const st = replay(G.n, G.starter, G.moves.slice(0, G.shown)); G.since = Date.now();
    if (st.count === old.count) continue;
    G.flash = false; if (st.player !== G.me || st.phase !== old.phase) { G.swap = null; }
    if (!late && st.rolls > old.rolls) { G.st = { ...old, dice: st.dice }; G.pick = null; dice(true); actions(); $('info').textContent = `${name(old.player)} : les dés roulent…`; fx.play('tap'); await wait(850); if (run !== epoch) return; }
    if (late && st.dice) dice(false, st);
    G.st = st; G.flash = !late && !!st.last?.gains; const g = st.last?.gains?.[G.me] || 0; fx.play(g < 0 ? 'splash' : g > 0 ? 'hit' : 'tap');
    if (G.flash && !G.swap && !G.pick) G.see = G.me;
    draw(); if (!late && !st.over && (G.shown < G.moves.length || st.player !== G.me || old.player !== G.me)) await wait(G.flash && st.last.gains.some(Boolean) ? 1100 : 500); if (run !== epoch) return;
  }
  if (G.local && !G.st.over && G.st.player !== G.me) { G.me = G.see = G.st.player; G.pick = G.swap = null; } // au suivant
  G.busy = false;
  G.flash = false; if (!$('people').querySelector('em')) draw(); else actions();
  for (const b of $('game').querySelectorAll('.tile')) if (myTurn() && G.st.phase === 'b' && G.see === G.me && !G.swap) b.classList.add(canBuy(G.st, G.me, b.dataset.v) ? 'can' : b.querySelector('.own') || b.classList.contains('ok') ? 'have' : 'no');
  if (G.st.over) return finish();
  if (myTurn() && G.st.phase === 'r' && G.told !== G.st.turn) { G.told = G.st.turn; fx.play('turn'); }
  if (G.bot && G.st.player !== G.me) { await wait(G.st.phase === 'b' ? 900 : 500); if (run !== epoch || G.shown < G.moves.length) return; G.moves.push({ p: G.st.player, v: botMove(G.st, G.hard) }); save(); pump(); }
}
$('people').onclick = e => { const p = e.target.closest('button')?.dataset.p; if (p === undefined || !G || G.swap) return; G.see = +p; G.flash = false; fx.play('tap'); draw(); };
$('game').addEventListener('click', e => {
  const v = e.target.closest('.tile')?.dataset.v; if (!v || !G) return; const i = +v.slice(1);
  if (G.swap) {
    if (v[0] !== 'b' || purple(i) || !G.st.cards[G.swap.mine === undefined ? G.me : G.swap.q][i]) return; fx.play('tap');
    if (G.swap.mine === undefined) { G.swap.mine = i; G.see = G.swap.q; draw(); } else send(`x${G.swap.q}.${G.swap.mine}.${i}`); return;
  }
  G.pick = G.pick === v ? null : v; G.flash = false; fx.play('tap'); draw();
});
// Un joueur parti (ou coupé depuis une minute) ne bloque personne : le premier présent joue pour lui.
function tick() {
  if (!G || alone() || !room?.online || sending || G.busy || G.ended || G.shown < G.moves.length) return;
  const p = G.st.player; if (p === G.me) return;
  const rank = all().filter(q => q < G.me && q !== p && here(q) === 'on').length, t = Date.now() - G.since - rank * 1500;
  if ((here(p) === 'left' && t > 1500) || (here(p) === 'off' && t > 60000)) absent();
}
async function absent() { // sans toucher à ce que je suis en train de lire
  const run = epoch; sending = true; await room.link.move(G.round, G.moves.length, `a${G.st.count}.${botMove(G.st, true)}`); if (run !== epoch) return; sending = false; G.since = Date.now(); pump();
}
async function finish() {
  if (G.ended) return; G.ended = true; const run = epoch, st = G.st, w = st.winner, title = w === G.me && !G.local ? 'Victoire !' : `${name(w)} gagne`, hard = G.hard;
  if (alone()) store.set('bot', null);
  G.see = w; G.pick = null; draw(); if (G.local) G.wins[w]++; else resultat(w === G.me); say(title); fx.play(w === G.me || G.local ? 'win' : 'lose'); await wait(1800); if (run !== epoch) return;
  const order = [w, ...st.order.filter(p => p !== w)];
  const { names, wins, starter, n } = G; sheet(title, order.map((p, k) => `${k + 1}. ${name(p)} : ${st.done[p]} monument${st.done[p] > 1 ? 's' : ''}, ${pieces(st.coins[p])}`).join('\n') + (names ? '\n' + bilan(names, wins) : ''), names ? [['Revanche', () => local({ names, wins, starter: (starter + 1) % n, moves: [] }), 1], ['Menu', goHome]] : G.bot ? [['Rejouer', () => newBot(hard), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}
function startGame(g) {
  epoch++; sending = false; clearInterval(timer); G = { pick: null, swap: null, see: g.me, since: Date.now(), ended: false, busy: false, flash: false, ...g }; G.shown = G.moves.length; G.st = real(); timer = setInterval(tick, 500);
  if (alone()) $('versus').textContent = G.local ? `Partie à ${G.n}` : 'Contre les ordis'; show('game'); say(''); dice(); draw(); pump();
}

/* ---------- sur un seul téléphone : « me » est toujours celui dont c'est le tour ---------- */
const local = g => { $('talk').hidden = true; const n = g.names.length; startGame({ ...g, local: true, n, me: replay(n, g.starter, g.moves).player }); };
equipe(MIN, MAX, names => local({ names, wins: names.map(() => 0), starter: 0, moves: [] }));

/* ---------- contre deux ordinateurs, puis à distance ---------- */
const bot = g => { $('talk').hidden = true; startGame({ me: 0, n: 3, bot: true, ...g }); };
const newBot = hard => bot({ starter: Math.floor(Math.random() * 3), moves: [], hard });
$('botEasy').onclick = () => newBot(false); $('botHard').onclick = () => newBot(true);
function onRound({ first, round, me, players, starter, moves }) {
  if (first) return startGame({ me, n: players, round, starter, moves });
  G.moves = moves; if (G.busy || G.shown < moves.length) pump(); else people();
}
start({ rules, id: 'miniville', title: 'Miniville', store, players: MAX, min: MIN, onRound, resumeBot: g => g.local ? local(g) : bot(g), onHome() { epoch++; G = null; sending = false; clearInterval(timer); } });
