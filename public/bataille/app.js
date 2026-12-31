import rules from './aide.js';
import { N, SHIPS, randomFleet, encode, decode, canPlace, cellsOf, replay, botShot } from './engine.js';
import { shipSvg } from './ships.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, closeSheet, say, room, foeName as friendName, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';
import { equipe, passer, bilan } from '../commun/passe.js';

const store = makeStore('bn-');
// Partie en cours. G.fleets/shots = vérité ; `shown` = nombre de tirs déjà animés.
let G = null, busy = false, epoch = 0;

/* ---------- grilles ---------- */
function put(el, c) { el.style.setProperty('--x', c % N); el.style.setProperty('--y', Math.floor(c / N)); }
function shipEl(i, s, cls = '') {
  const el = document.createElement('div');
  el.className = `ship ${s.v ? 'v' : ''} ${cls}`; el.dataset.i = i; el.style.setProperty('--s', SHIPS[i].size);
  put(el, s.c); el.innerHTML = shipSvg(i, SHIPS[i].size); return el;
}
const aim = document.createElement('div'), beamH = document.createElement('div'), beamW = document.createElement('div');
aim.className = 'aim'; beamH.className = 'beam h'; beamW.className = 'beam w';
function drawFleet(fleet) { $('mine').replaceChildren(...fleet.map((s, i) => shipEl(i, s))); }
function mark(board, c, m, isNew) {
  let el = board.querySelector(`.mark[data-c="${c}"]`);
  if (!el) { el = document.createElement('div'); el.dataset.c = c; put(el, c); board.append(el); }
  el.className = `mark m${m}${isNew ? ' new' : ''}`;
  if (isNew) { board.querySelector('.last')?.classList.remove('last'); el.classList.add('last'); }
}
// Reconstruit l'affichage complet après `n` tirs.
function drawGame(n) {
  const st = replay(G.fleets, G.starter, G.shots.slice(0, n));
  const foe = 1 - G.me;
  drawFleet(G.fleets[G.me]);
  $('foe').replaceChildren(aim, beamH, beamW);
  st.sunk[foe].forEach(i => $('foe').append(shipEl(i, G.fleets[foe][i], 'wreck')));
  st.sunk[G.me].forEach(i => $('mine').children[i].classList.add('wreck'));
  st.marks[foe].forEach((m, c) => m && mark($('foe'), c, m));
  st.marks[G.me].forEach((m, c) => m && mark($('mine'), c, m));
  $('todo').innerHTML = SHIPS.map((s, i) => `<li class="${st.sunk[foe].includes(i) ? 'down' : ''}" title="${s.name}">${shipSvg(i, s.size)}</li>`).join('');
  return st;
}
function centre(board, c) {
  const r = board.getBoundingClientRect(), u = r.width / N;
  return [r.left + (c % N + 0.5) * u, r.top + (Math.floor(c / N) + 0.5) * u, u];
}

/* ---------- placement ---------- */
let fleet = null, locked = false;
function placing(done, who = '') { // who : sur un seul téléphone, on part d'une flotte au hasard pour ne pas montrer celle de l'autre
  epoch++; G = null; busy = false; locked = false;
  fleet = (!who && decode(store.get('fleet'))) || randomFleet();
  $('game').classList.add('place'); show('game'); drawFleet(fleet); say(who ? `${who}, place ta flotte` : 'Place ta flotte');
  $('ready').disabled = $('shuffle').disabled = false; $('ready').textContent = 'Prêt';
  $('ready').onclick = () => {
    if (locked) return;
    locked = true; fx.play('tap'); if (!who) store.set('fleet', encode(fleet));
    $('ready').disabled = $('shuffle').disabled = true; done(fleet);
  };
}
function lockPlacement(mine) {
  locked = true; fleet = mine; drawFleet(mine); $('ready').disabled = $('shuffle').disabled = true;
  $('ready').textContent = 'Flotte prête'; say(`${foeName()} place sa flotte…`);
}
$('shuffle').onclick = () => {
  if (locked) return;
  fleet = randomFleet(); fx.play('tap');
  fleet.forEach((s, i) => { const el = $('mine').querySelector(`[data-i="${i}"]`); put(el, s.c); el.classList.toggle('v', s.v); });
};
let drag = null;
$('mine').addEventListener('pointerdown', e => {
  if (!$('game').classList.contains('place') || locked || drag) return;
  const r = $('mine').getBoundingClientRect(), u = r.width / N;
  const px = (e.clientX - r.left) / u, py = (e.clientY - r.top) / u;
  // le bateau le plus proche du doigt : les petits restent faciles à attraper
  let best = -1, dist = 1.1;
  fleet.forEach((s, i) => cellsOf(s, i).forEach(c => { const d = Math.hypot(c % N + 0.5 - px, Math.floor(c / N) + 0.5 - py); if (d < dist) { dist = d; best = i; } }));
  if (best < 0) return;
  const s = fleet[best], el = $('mine').querySelector(`[data-i="${best}"]`);
  drag = { id: e.pointerId, i: best, el, u, r, dx: px - s.c % N, dy: py - Math.floor(s.c / N), sx: e.clientX, sy: e.clientY, moved: false, to: s };
  try { $('mine').setPointerCapture(e.pointerId); } catch { /* pointeur déjà levé */ }
});
$('mine').addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 7) return;
  drag.moved = true; drag.el.classList.add('drag');
  const v = fleet[drag.i].v, s = SHIPS[drag.i].size, clamp = (a, m) => Math.max(0, Math.min(m, a));
  const x = clamp((e.clientX - drag.r.left) / drag.u - drag.dx, v ? N - 1 : N - s), y = clamp((e.clientY - drag.r.top) / drag.u - drag.dy, v ? N - s : N - 1);
  drag.el.style.setProperty('--x', x); drag.el.style.setProperty('--y', y);
  drag.to = { c: Math.round(y) * N + Math.round(x), v };
  drag.el.classList.toggle('bad', !canPlace(fleet, drag.to, drag.i));
});
function drop(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return;
  const { i, el, moved, to } = drag; drag = null; el.classList.remove('drag', 'bad');
  if (moved) { if (!cancel && canPlace(fleet, to, i)) { fleet[i] = to; fx.play('tap'); } }
  else if (!cancel) {
    // tourne autour de l'avant, en décalant le bateau s'il le faut pour qu'il tienne
    const o = fleet[i], v = !o.v, s = SHIPS[i].size; let ok = null;
    for (let k = 0; k < s && !ok; k++) for (const d of [-k, k]) {
      const x = o.c % N + (v ? 0 : d), y = Math.floor(o.c / N) + (v ? d : 0);
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const t = { c: y * N + x, v }; if (canPlace(fleet, t, i)) { ok = t; break; }
    }
    if (ok) { fleet[i] = ok; el.classList.toggle('v', v); fx.play('tap'); }
    else { el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); }
  }
  put(el, fleet[i].c);
}
$('mine').addEventListener('pointerup', e => drop(e, false));
$('mine').addEventListener('pointercancel', e => drop(e, true));

/* ---------- partie ---------- */
const foeName = () => G?.name || friendName();
function startGame(g) {
  epoch++; busy = false; G = g; G.ended = false;
  $('game').classList.remove('place'); show('game');
  $('versus').textContent = 'Contre ' + g.name;
  // au retour dans une partie, on ne rejoue que le tout dernier tir
  G.shown = Math.max(0, g.shots.length - 1);
  if (g.local) { G.shown = g.shots.length; while (G.shown && g.shots[G.shown - 1].p !== g.me) G.shown--; } // et toute la série de l'autre quand on reçoit le téléphone
  drawGame(G.shown); say(''); pump();
}
const myTurn = () => { if (!G || busy || G.ended || G.shown < G.shots.length) return false; const s = replay(G.fleets, G.starter, G.shots); return s.winner === null && s.turn === G.me; };

// Joue les tirs en attente un par un, puis met à jour le tour.
async function pump() {
  if (busy || !G) return;
  busy = true; const mine = epoch, g = G, alive = () => mine === epoch;
  while (g.shown < g.shots.length) {
    $('foe').classList.toggle('idle', g.shots[g.shown].p !== g.me);
    const { p, c } = g.shots[g.shown], before = replay(g.fleets, g.starter, g.shots.slice(0, g.shown)).events.length;
    const st = replay(g.fleets, g.starter, g.shots.slice(0, ++g.shown));
    if (st.events.length === before) continue; // tir invalide ignoré par les règles
    const ev = st.events.at(-1), foe = 1 - p, onFoe = p === g.me, to = $(onFoe ? 'foe' : 'mine'), from = $(onFoe ? 'mine' : 'foe');
    const a = from.getBoundingClientRect(), [x, y, u] = centre(to, c);
    fx.play('fire');
    await fx.shoot(a.left + a.width / 2, a.top + a.height / 2, x, y, u);
    if (!alive()) return;
    if (ev.sunk !== null) {
      if (onFoe) { to.append(shipEl(ev.sunk, g.fleets[foe][ev.sunk], 'wreck')); $('todo').children[ev.sunk].classList.add('down'); }
      else to.querySelector(`.ship[data-i="${ev.sunk}"]`).classList.add('wreck');
      cellsOf(g.fleets[foe][ev.sunk], ev.sunk).forEach(k => { mark(to, k, 3); fx.boom(...centre(to, k), k === c); });
      mark(to, c, 3, true);
      const n = SHIPS[ev.sunk].name; say(onFoe ? `${n} coulé !` : `Ton ${n.toLowerCase()} a coulé`);
    } else { mark(to, c, ev.hit ? 2 : 1, true); say(ev.hit ? (onFoe ? 'Touché !' : 'Tu es touché !') : 'Dans l’eau'); if (ev.hit) fx.boom(x, y, u); else fx.splash(x, y, u); }
    fx.play(ev.sunk !== null ? 'sunk' : ev.hit ? 'hit' : 'splash');
    if (ev.hit) { to.classList.remove('shake'); void to.offsetWidth; to.classList.add('shake'); navigator.vibrate?.(ev.sunk !== null ? [60, 40, 120] : 40); }
    // enchaîner vite sur ses propres touches ; laisser lire le reste
    await wait(onFoe && ev.hit && st.winner === null ? 120 : 520);
    if (!alive()) return;
  }
  const st = replay(g.fleets, g.starter, g.shots);
  if (g.local && st.winner === null && st.turn !== g.me) { await wait(600); if (alive()) local(g); return; }
  busy = false;
  if (st.winner !== null) return finish(st);
  const me = st.turn === g.me; $('foe').classList.toggle('idle', !me);
  if (g.turnSaid !== st.turn) {
    g.turnSaid = st.turn; say(me ? 'À toi de tirer' : `${g.name} vise…`); if (me && g.shots.length) fx.play('turn');
  } else if (me) { await wait(700); if (alive() && myTurn()) say('Rejoue !'); }
  if (!me && g.bot) {
    await wait(450 + Math.random() * 450);
    if (alive() && !busy) addShot(botShot(st.marks[g.me], st.sunk[g.me], g.bot === 'hard'), 1 - g.me);
  }
}
function addShot(c, p) { G.shots.push({ p, c }); saveBot(); pump(); }
function saveBot() { store.set('bot', { bot: G.bot, local: G.local, names: G.names, wins: G.wins, starter: G.starter, fleets: G.fleets.map(encode), shots: G.shots }); }
function fire(c) {
  if (!myTurn() || replay(G.fleets, G.starter, G.shots).marks[1 - G.me][c]) return;
  if (G.bot || G.local) addShot(c, G.me); else room.link.shot(room.round, G.shots.length, c);
}
async function finish(st) {
  if (G.ended) return;
  G.ended = true; const won = st.winner === G.me, mine = epoch, foe = 1 - G.me;
  if (G.bot || G.local) store.set('bot', null);
  if (G.local) G.wins[st.winner]++; else resultat(won);
  $('foe').classList.remove('idle'); say(won ? 'Victoire !' : 'Défaite'); fx.play(won ? 'win' : 'lose');
  if (!won) G.fleets[foe].forEach((s, i) => { if (!st.sunk[foe].includes(i)) $('foe').append(shipEl(i, s, 'ghost')); });
  await wait(won ? 900 : 1900); if (mine !== epoch) return;
  const shots = st.events.filter(e => e.p === G.me), hits = shots.filter(e => e.hit).length, level = G.bot;
  const text = `${shots.length} tirs, ${shots.length ? Math.round(100 * hits / shots.length) : 0} % dans le mille.`;
  if (G.local) { const { names, wins, starter } = G; return sheet(`${names[st.winner]} gagne`, `${text}\n${bilan(names, wins)}`, [['Revanche', () => newLocal(names, wins, 1 - starter), 1], ['Menu', goHome]]); }
  sheet(won ? 'Victoire !' : `${G.name} gagne`, text, level
    ? [['Rejouer', () => newBot(level), 1], ['Menu', goHome]]
    : [['Revanche', rematch, 1], ['Voir les grilles', offerRematch], ['Menu', leaveRoom]]);
}
function offerRematch() { const g = G; setTimeout(() => { if (G === g) sheet('Partie terminée', '', [['Revanche', rematch, 1], ['Menu', leaveRoom]]); }, 5000); }

/* ---------- viser : on pose le doigt, on ajuste, on relâche pour tirer ---------- */
let aiming = null, cursor = 44;
const foeEl = $('foe');
function cellAt(e) {
  const r = foeEl.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N);
  return x < 0 || y < 0 || x >= N || y >= N ? null : y * N + x;
}
function setAim(c) { aim.classList.toggle('on', c !== null); if (c !== null) [aim, beamH, beamW].forEach(el => put(el, c)); }
foeEl.addEventListener('pointerdown', e => { if (!G || G.ended) return; aiming = e.pointerId; try { foeEl.setPointerCapture(aiming); } catch { /* déjà levé */ } setAim(cellAt(e)); });
foeEl.addEventListener('pointermove', e => { if (e.pointerId === aiming) setAim(cellAt(e)); });
foeEl.addEventListener('pointerup', e => { if (e.pointerId !== aiming) return; aiming = null; const c = cellAt(e); setAim(null); if (c !== null) fire(c); });
foeEl.addEventListener('pointercancel', () => { aiming = null; setAim(null); });
foeEl.addEventListener('blur', () => setAim(null));
foeEl.addEventListener('keydown', e => {
  const x = cursor % N, y = Math.floor(cursor / N);
  if (e.key === 'ArrowLeft') cursor -= x > 0; else if (e.key === 'ArrowRight') cursor += x < N - 1;
  else if (e.key === 'ArrowUp') cursor -= y > 0 ? N : 0; else if (e.key === 'ArrowDown') cursor += y < N - 1 ? N : 0;
  else if (e.key === 'Enter' || e.key === ' ') fire(cursor); else return;
  e.preventDefault(); setAim(cursor);
});

/* ---------- contre l'ordinateur ---------- */
const botName = b => b === 'hard' ? 'l’Amiral' : 'le Matelot';
function newBot(bot) {
  $('versus').textContent = 'Contre ' + botName(bot); $('talk').hidden = true;
  placing(f => { startGame({ bot, name: botName(bot), me: 0, starter: Math.random() < 0.5 ? 0 : 1, fleets: [f.map(s => ({ ...s })), randomFleet()], shots: [] }); saveBot(); });
}
function resumeBot(s) {
  if (s.local) { const fleets = s.fleets.map(decode); if (fleets.includes(null)) { store.set('bot', null); return goHome(); } return local({ ...s, fleets }); }
  const fleets = s.fleets.map(decode); if (fleets.includes(null)) { store.set('bot', null); return goHome(); }
  startGame({ ...s, fleets, me: 0, name: botName(s.bot) });
}
$('botEasy').onclick = () => newBot('easy'); $('botHard').onclick = () => newBot('hard');
addEventListener('contextmenu', e => { if (e.target.closest('.board')) e.preventDefault(); });

/* ---------- sur un seul téléphone : « me » est celui qui l'a en main ---------- */
async function local(g) { const me = replay(g.fleets, g.starter, g.shots).turn; $('talk').hidden = true; await passer(g.names[me]); startGame({ ...g, local: true, me, name: g.names[1 - me], turnSaid: null }); }
async function newLocal(names, wins, starter) {
  $('talk').hidden = true; const fleets = [];
  for (const p of [0, 1]) { await passer(names[p]); $('versus').textContent = 'Contre ' + names[1 - p]; fleets.push(await new Promise(ok => placing(f => ok(f.map(s => ({ ...s }))), names[p]))); }
  G = { local: true, names, wins, starter, fleets, shots: [] }; saveBot();
  if (starter) startGame({ ...G, me: 1, name: names[0], turnSaid: null }); else local(G); // celui qui vient de placer commence : il a déjà le téléphone
}
equipe(2, 2, names => newLocal(names, [0, 0], 0));

/* ---------- à distance ---------- */
let stage = ''; // 'place' puis 'play', pour la manche en cours
function onRound({ first, me, starter, raw }) {
  if (first) stage = '';
  const mine = decode(raw.fleets?.[me]), other = decode(raw.fleets?.[1 - me]);
  const shots = []; for (let i = 0; raw.shots?.[i]; i++) shots.push(raw.shots[i]);
  if (!mine || !other) {
    if (!stage) { stage = 'place'; placing(f => room.link.fleet(room.round, encode(f))); fx.play('turn'); }
    if (mine) lockPlacement(mine);
    return;
  }
  if (stage !== 'play') { stage = 'play'; return startGame({ name: friendName(), me, starter, fleets: me ? [other, mine] : [mine, other], shots }); }
  if (shots.length < G.shots.length) { G.shots = shots; G.shown = Math.min(G.shown, shots.length); epoch++; busy = false; drawGame(G.shown); } // tir refusé par le serveur
  G.shots = shots; pump();
}
start({ rules, id: 'bataille', title: 'Bataille navale', store, onRound, resumeBot, onHome() { epoch++; G = null; busy = false; } });
