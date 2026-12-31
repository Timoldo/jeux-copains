import rules from './aide.js';
import { W, H, PIECES, SLOTS, COLORS, label, names, entry, grid, shoot, check, encode, decode, valid, randomMine, replay, known } from './regles.js';
import { U, LIGHT, crystal } from './cristaux.js';
import { botMove } from './ordi.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, room, foeName, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';
import { equipe, passer, bilan } from '../commun/passe.js';

const store = makeStore('laser-');
// Partie en cours : { me, starter, moves, secrets, name, bot?, hard?, shown, plan = cristaux à placer (sa mine, puis sa carte), view, sel, ended }
let G = null, busy = false, epoch = 0, drag = null;
const empty = () => PIECES.map(() => null), svg = $('board');

/* ---------- plateau : cases de 40, bords de 40 autour, réserve en dessous ---------- */
const spot = s => { const [r, c] = entry(s); return [(c + 1.5) * U, (r + 1.5) * U]; }; // centre du bord s
svg.innerHTML = `<rect x="37" y="37" width="406" height="326" rx="6" fill="#0b0716"/>${Array.from({ length: W * H }, (_, k) => `<rect x="${41 + k % W * U}" y="${41 + Math.floor(k / W) * U}" width="38" height="38" rx="4" fill="${(k + Math.floor(k / W)) % 2 ? '#33264f' : '#382a57'}"/>`).join('')}
<g id="slots">${Array.from({ length: SLOTS }, (_, s) => { const [x, y] = spot(s); return `<g class="slot" data-s="${s}" role="button" tabindex="0"><rect x="${x - 17}" y="${y - 16}" width="34" height="32" rx="8"/><text x="${x}" y="${y + 1}">${label(s)}</text></g>`; }).join('')}</g>
<rect id="tray" x="6" y="406" width="468" height="62" rx="14" fill="#0b0716"/><g id="gems"></g><g id="light" pointer-events="none"></g>`;
const trayAt = i => [54 + 93 * i, 437];
const state = () => replay(G.starter, G.moves.slice(0, G.shown), G.secrets);
const picking = () => !valid(G.secrets[G.me]);
const editing = () => picking() || (G.view === 'foe' && !G.ended);
const size = (i, o) => { const s = PIECES[i].turns[o]; return [s.length, s[0].length]; };

function gems() {
  const over = G.ended && G.view === 'foe', list = over ? decode(G.secrets[1 - G.me]) : editing() ? G.plan : decode(G.secrets[G.me]);
  const { bad, hidden } = editing() ? check(list) : { bad: new Set(), hidden: new Set() };
  $('gems').innerHTML = list.map((t, i) => {
    const o = t ? t.o : G.turn[i], [h, w] = size(i, o), held = drag?.i === i && drag.moved, k = t || held ? 1 : Math.min(.5, 82 / (w * U), 52 / (h * U));
    const [x, y] = t ? [(t.c + 1) * U, (t.r + 1) * U] : held ? [drag.x - w * U / 2, drag.y - h * U / 2 - 30] : [trayAt(i)[0] - w * U * k / 2, trayAt(i)[1] - h * U * k / 2];
    return `<g data-i="${i}" class="${bad.has(i) || hidden.has(i) ? 'bad' : ''}${held ? ' held' : ''}" transform="translate(${x} ${y}) scale(${k})">${crystal(i, o)}</g>`;
  }).join('');
  $('tray').style.visibility = editing() ? '' : 'hidden';
}
function slots(st) {
  const k = picking() ? new Map() : known(st.shots[G.view === 'foe' ? G.me : 1 - G.me]), pair = k.get(G.sel)?.to;
  for (const g of $('slots').children) {
    const s = +g.dataset.s, x = k.get(s), m = x?.mask;
    g.setAttribute('class', ['slot', x && 'known', m === 0 && 'clear', x && m && ![4, 5, 7, 1].includes(m) && 'dark', G.sel === s && 'sel', pair === s && pair !== G.sel && 'pair'].filter(Boolean).join(' '));
    g.firstChild.style.fill = m ? LIGHT[m] : ''; g.setAttribute('aria-label', x ? describe(x) : `Bord ${label(s)}`);
  }
}
const describe = s => `${label(s.from)} ${s.to === s.from ? 'revient au départ' : '→ ' + label(s.to)} : ${COLORS[s.mask].toLowerCase()}${names(s.mask).includes('+') ? ` (${names(s.mask)})` : ''}`;
// chemin en segments colorés ; animé si `live`
function beam(path, live) {
  let at = 0; const xy = p => [(p.x + 1) * U, (p.y + 1) * U];
  return `<g class="${live ? 'shot' : 'ghost'}">${path.slice(1).map((b, i) => {
    const [x1, y1] = xy(path[i]), [x2, y2] = xy(b), t = (Math.abs(x2 - x1) + Math.abs(y2 - y1)) / U * 45, line = (w, c, o) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" opacity="${o}" ${live ? `pathLength="1" class="ray" style="--t:${t}ms;--d:${at}ms"` : ''}/>`;
    const c = b.mask ? LIGHT[b.mask] : '#dff6ff', s = live ? line(16, b.mask === 7 ? '#fff' : c, .3) + line(6, c, 1) + line(2, b.mask === 7 ? '#fff' : '#fff', .85) : line(4, b.mask === 7 ? '#8d8799' : c, .9); at += t; return s;
  }).join('')}</g>`;
}
const length = path => path.slice(1).reduce((n, b, i) => n + Math.abs(b.x - path[i].x) + Math.abs(b.y - path[i].y), 0) * 45;
function info(st) {
  if (picking()) {
    const c = check(G.plan); return c.bad.size ? 'Deux cristaux se touchent par un côté : écarte-les.' : c.hidden.size ? 'Aucun laser ne peut toucher ce cristal : dégage-le.' : G.plan.includes(null) ? 'Place les cinq cristaux dans ta mine.' : 'Glisse un cristal pour le déplacer, touche-le pour le tourner.';
  }
  if (!st.ready) return 'Tes cristaux sont bien cachés.';
  const k = known(st.shots[G.view === 'foe' ? G.me : 1 - G.me]).get(G.sel);
  if (G.sel !== null && k) return describe(k);
  if (G.view === 'mine') return `${G.name} cherche ces cristaux. Il a tiré ${st.shots[1 - G.me].length} fois.`;
  if (G.ended) return `Les cristaux de ${G.name} étaient là.`;
  return G.sel !== null ? 'Ce bord n’a pas encore été essayé.' : G.plan.every(Boolean) ? 'Touche un bord pour comparer le trajet avec ta carte.' : 'Touche un bord pour viser. Glisse les cristaux pour noter tes idées.';
}
const myTurn = st => !busy && !G.ended && st.ready && !st.over && st.turn === G.me;
function draw(keepLight = false) {
  const st = state(), pick = picking(), foe = G.view === 'foe';
  gems(); slots(st); $('info').textContent = info(st);
  $('tabs').hidden = pick; $('tabFoe').setAttribute('aria-pressed', foe); $('tabMine').setAttribute('aria-pressed', !foe);
  $('left').hidden = $('right').hidden = false; $('acts').style.visibility = pick || (st.ready && !G.ended && !st.over) ? '' : 'hidden';
  if (pick) { $('left').textContent = 'Au hasard'; $('left').disabled = false; $('right').textContent = 'Prêt'; $('right').disabled = !check(G.plan).ok; }
  else {
    const free = foe && G.sel !== null && !known(st.shots[G.me]).has(G.sel);
    $('left').textContent = 'Annoncer'; $('left').disabled = !myTurn(st) || !check(G.plan).ok;
    $('right').textContent = free ? `Tirer en ${label(G.sel)}` : 'Tirer'; $('right').disabled = !myTurn(st) || !free;
  }
  if (keepLight) return;
  // trajet du bord choisi : le vrai dans ma mine, une supposition en pointillés sur ma carte
  let g = null; if (!pick && G.sel !== null && st.ready) { const m = !foe ? decode(G.secrets[G.me]) : G.ended ? decode(G.secrets[1 - G.me]) : G.plan; g = grid(m); if (g.bad.size) g = null; }
  $('light').innerHTML = g ? beam(shoot(g, G.sel, true).path, false) : '';
}

/* ---------- toucher : bords pour viser, cristaux pour placer ---------- */
const at = e => { const b = svg.getBoundingClientRect(), k = 480 / b.width; return [(e.clientX - b.left) * k, (e.clientY - b.top) * k]; };
function pieceAt(x, y) {
  if (y > 402) { const i = Math.floor((x - 7) / 93); return i >= 0 && i < 5 && !G.plan[i] ? i : -1; }
  const c = Math.floor(x / U) - 1, r = Math.floor(y / U) - 1; if (r < 0 || c < 0 || r >= H || c >= W) return -1;
  const o = grid(G.plan).owner[r * W + c]; if (o >= 0) return o;
  return G.plan.findIndex((t, i) => { if (!t) return false; const [h, w] = size(i, t.o); return r >= t.r && r < t.r + h && c >= t.c && c < t.c + w; });
}
function slotAt(x, y) {
  let best = null, d = 62; for (let s = 0; s < SLOTS; s++) { const [a, b] = spot(s), n = Math.hypot(x - a, y - b); if (n < d) { d = n; best = s; } } return best;
}
const save = () => { if (!G.local) return store.set('plan', { key: G.key, plan: G.plan, turn: G.turn }); G.plans[G.me] = { plan: G.plan, turn: G.turn }; keep(); }; // un seul téléphone : chacun sa carte
const clamp = (v, m) => Math.max(0, Math.min(m, v));
svg.onpointerdown = e => {
  if (!G || drag || !e.isPrimary) return; const [x, y] = at(e), i = editing() ? pieceAt(x, y) : -1;
  if (i >= 0) { const t = G.plan[i]; drag = { id: e.pointerId, i, x, y, x0: x, y0: y, dx: t ? x - (t.c + 1) * U : null, dy: t ? y - (t.r + 1) * U : 0, moved: false }; }
  else if (!picking() && y < 402) { const s = slotAt(x, y); if (s === null) { if (G.sel !== null) { G.sel = null; draw(); } return; } drag = { id: e.pointerId, aim: true }; if (s !== G.sel) { G.sel = s; draw(); } }
  if (drag) { e.preventDefault(); svg.setPointerCapture(e.pointerId); }
};
svg.onpointermove = e => {
  if (!drag || e.pointerId !== drag.id || !G) return; const [x, y] = at(e);
  if (drag.aim) { const s = slotAt(x, y); if (s !== null && s !== G.sel) { G.sel = s; draw(); } return; }
  const { i } = drag; if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) < 12) return;
  drag.moved = true; drag.x = x; drag.y = y;
  const o = G.plan[i]?.o ?? G.turn[i], [h, w] = size(i, o), left = drag.dx === null ? x - w * U / 2 : x - drag.dx, top = drag.dx === null ? y - h * U / 2 - 30 : y - drag.dy;
  const cy = top + h * U / 2, on = cy > 20 && cy < 385, r = clamp(Math.round(top / U) - 1, H - h), c = clamp(Math.round(left / U) - 1, W - w), was = G.plan[i];
  G.turn[i] = o; if (on && was?.r === r && was.c === c) return;
  G.plan[i] = on ? { o, r, c } : null; draw();
};
function drop(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return; const { i, moved, aim } = drag; drag = null; if (aim || !G) return;
  if (!moved && !cancel) { // toucher = tourner autour du centre
    const t = G.plan[i], old = t ? t.o : G.turn[i], o = (old + 1) % PIECES[i].turns.length, [h, w] = size(i, old), [h2, w2] = size(i, o);
    G.turn[i] = o; if (t) G.plan[i] = { o, r: clamp(Math.round(t.r + (h - h2) / 2), H - h2), c: clamp(Math.round(t.c + (w - w2) / 2), W - w2) };
  }
  fx.play('tap'); save(); draw();
}
svg.onpointerup = e => drop(e); svg.onpointercancel = e => drop(e, true);
svg.onkeydown = e => { const s = e.target.closest('.slot')?.dataset.s; if (s && !picking() && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); G.sel = +s; draw(); } };
const view = v => { if (!G || G.view === v) return; G.view = v; G.sel = null; drag = null; draw(); };
$('tabFoe').onclick = () => view('foe'); $('tabMine').onclick = () => view('mine');

/* ---------- partie ---------- */
function startGame(g) {
  epoch++; busy = false; drag = null; const s = g.local ? g.plans[g.me] : store.get('plan'), mine = (g.local || s?.key === g.key) && s?.plan?.length === 5;
  G = { ...g, view: 'foe', sel: null, ended: false, shown: Math.max(0, g.moves.length - 1), turn: mine ? s.turn : [0, 0, 0, 0, 0], plan: mine ? s.plan : valid(g.secrets[g.me]) ? empty() : randomMine() };
  $('versus').textContent = 'Contre ' + g.name; $('tabFoe').textContent = 'Mine de ' + g.name; show('game'); say(''); draw(); pump();
}
// mon tir : je ne vois que l'entrée et la sortie
function ends(s) {
  const stub = (k, mask, out) => { const [r, c] = entry(k), dr = r < 0 ? 1 : r >= H ? -1 : 0, dc = c < 0 ? 1 : c >= W ? -1 : 0, a = { x: c + .5, y: r + .5, mask }, b = { x: c + .5 + dc * 1.4, y: r + .5 + dr * 1.4, mask }; return beam(out ? [b, a] : [a, b], true); };
  return [stub(s.from, 0, false), stub(s.to, s.mask, true)];
}
async function pump() {
  if (busy || !G) return;
  busy = true; const run = epoch, alive = () => run === epoch;
  while (G.shown < G.moves.length) {
    const old = state(); G.shown++; const st = state(), l = st.last; if (st.count === old.count) continue; // coup ignoré par les règles
    if (l.guess) { say(l.p === G.me ? 'Tu annonces…' : `${G.name} annonce sa solution…`); draw(); await wait(1300); if (!alive()) return; continue; }
    const s = l.shot, mine = l.p === G.me; fx.play('fire');
    if (mine) {
      G.view = 'foe'; G.shown--; draw(true); G.shown++; G.sel = s.from; const [a, b] = ends(s); $('light').innerHTML = a; say('Laser en ' + label(s.from) + '…');
      await wait(650); if (!alive()) return; $('light').innerHTML = b; draw(true); fx.play('turn'); say(s.to === s.from ? `Il revient en ${label(s.to)} !` : `Il sort en ${label(s.to)} !`);
      await wait(1000);
    } else if (drag) { say(`${G.name} tire en ${label(s.from)}`); await wait(900); } // on ne retire pas la carte des mains
    else {
      const sel = G.sel, from = G.view, path = shoot(grid(decode(G.secrets[G.me])), s.from, true).path; G.view = 'mine'; G.sel = s.from; draw(true); $('light').innerHTML = beam(path, true); say(`${G.name} tire en ${label(s.from)}`);
      await wait(length(path) + 1100); if (!alive()) return; if (!drag) { G.view = from; G.sel = sel; }
    }
    if (!alive()) return; draw();
  }
  if (G.local && !state().over && tour(G) !== G.me) { const s = state().last?.shot; if (s) await wait(900); if (alive()) local(G, s ? `${G.names[1 - tour(G)]} a tiré : ${describe(s)}` : ''); return; }
  busy = false; const st = state(), mine = st.turn === G.me; draw();
  if (picking()) return say('Cache tes cristaux');
  if (!st.ready) return say(`${G.name} cache ses cristaux…`);
  if (st.over) return finish(st);
  say(mine ? 'À toi de jouer' : `${G.name} réfléchit…`);
  if (!mine && G.bot) {
    const t = Date.now(), v = await botMove(st.shots[st.turn], G.hard, { stop: () => !alive() }); if (!alive() || !v) return;
    await wait(Math.max(0, 900 - (Date.now() - t))); if (alive() && !busy) add(v, st.turn);
  }
}
const keep = () => { if (G.bot || G.local) store.set('bot', { starter: G.starter, moves: G.moves, secrets: G.secrets, hard: G.hard, key: G.key, local: G.local, names: G.names, wins: G.wins, plans: G.plans }); };
function add(v, p) { G.moves.push({ p, v }); keep(); pump(); }
function play(v) { if (!G || !myTurn(state())) return; if (G.bot || G.local) add(v, G.me); else room.link.move(room.round, G.moves.length, v); }
$('left').onclick = () => {
  if (!G) return; if (picking()) { G.plan = randomMine(); save(); return draw(); }
  const st = state(); if (!myTurn(st) || !check(G.plan).ok) return;
  const g = grid(G.plan), wrong = st.shots[G.me].filter(s => { const x = shoot(g, s.from); return x.to !== s.to || x.mask !== s.mask; }).length;
  sheet('Annoncer ta solution ?', wrong ? `Attention : ta carte ne colle pas avec ${wrong} de tes tirs. Une erreur, et tu perds la partie.` : 'Une seule erreur, et tu perds la partie.', [['Oui, j’annonce', () => play('g' + encode(G.plan)), 1], ['Je continue à chercher', null]]);
};
$('right').onclick = () => {
  if (!G) return;
  if (!picking()) { if (G.view === 'foe' && G.sel !== null && !known(state().shots[G.me]).has(G.sel)) play('s' + G.sel); return; }
  if (!check(G.plan).ok) return; const v = encode(G.plan); G.plan = empty(); G.turn = [0, 0, 0, 0, 0]; save();
  if (G.bot || G.local) { G.secrets[G.me] = v; keep(); draw(); pump(); } else room.link.setup(room.round, v);
};
async function finish(st) {
  if (G.ended) return;
  G.ended = true; G.view = 'foe'; G.sel = null; draw(); const run = epoch, won = st.winner === G.me, title = G.local ? `${G.names[st.winner]} gagne` : won ? 'Victoire !' : `${G.name} gagne`, l = st.last;
  if (G.bot || G.local) store.set('bot', null); if (!G.local) store.set('plan', null);
  if (G.local) G.wins[st.winner]++; else resultat(won);
  say(title); fx.play(won || G.local ? 'win' : 'lose');
  await wait(2600); if (run !== epoch) return;
  const hard = G.hard, n = st.shots[G.me].length, { names, wins, starter } = G;
  if (G.local) return sheet(title, `${l.p === st.winner ? `Tout est juste, en ${st.shots[l.p].length} tirs.` : `La solution de ${names[l.p]} avait une erreur.`}\n${bilan(names, wins)}`, [['Revanche', () => newLocal(names, wins, 1 - starter), 1], ['Menu', goHome]]);
  sheet(title, l.p === G.me ? won ? `Tout est juste, en ${n} tirs.` : 'Ta solution avait une erreur.' : won ? `${G.name} s’est trompé en annonçant.` : `${G.name} a trouvé tes cristaux en ${st.shots[1 - G.me].length} tirs.`, G.bot ? [['Rejouer', () => newBot(hard), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}

/* ---------- sur un seul téléphone : « me » est celui qui l'a en main ---------- */
const tour = g => valid(g.secrets[0]) ? valid(g.secrets[1]) ? replay(g.starter, g.moves, g.secrets).turn : 1 : 0;
async function local(g, dit) { const me = tour(g); $('talk').hidden = true; await passer(g.names[me], dit); startGame({ ...g, local: true, me, name: g.names[1 - me] }); }
const newLocal = (names, wins, starter) => local({ names, wins, starter, moves: [], secrets: [null, null], plans: [null, null] });
equipe(2, 2, names => newLocal(names, [0, 0], 0));

/* ---------- contre l'ordinateur, puis à distance ---------- */
const bot = g => { $('talk').hidden = true; startGame({ me: 0, name: 'l’ordinateur', bot: true, ...g }); };
const newBot = hard => bot({ starter: Math.random() < 0.5 ? 0 : 1, moves: [], secrets: [null, encode(randomMine())], hard, key: 'bot' + Date.now() });
$('botEasy').onclick = () => newBot(false); $('botHard').onclick = () => newBot(true);

function onRound({ first, round, me, starter, moves, setup }) {
  const secrets = [setup[0], setup[1]];
  if (first) return startGame({ me, starter, moves, secrets, name: foeName(), key: `${room.code}-${round}` });
  if (moves.length < G.moves.length) { epoch++; busy = false; G.shown = Math.min(G.shown, moves.length); } // coup refusé par le serveur
  G.moves = moves; G.secrets = secrets; if (!busy) pump();
}
start({ rules, id: 'laser', title: 'Bataille laser', store, onRound, resumeBot: g => g.local ? local(g) : bot(g), onHome() { epoch++; G = null; busy = false; drag = null; } });
