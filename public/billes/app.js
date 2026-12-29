import rules from './aide.js';
import { HOLES, FIGURES, start as setup, jump, legal, apply, solve } from './regles.js';
import { marbles, wood } from './matiere.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, say, sheet, bubble, goHome, start } from '../commun/coque.js';
import { clock, ticking, record } from '../commun/solo.js';

const store = makeStore('billes-'), board = $('board');
// place d'un trou, et place dans la rigole de la n-ième bille sortie (de 0 à 1)
const spot = h => [.5 + (h % 7 - 3) * .104, .5 + (Math.floor(h / 7) - 3) * .104];
const gutter = k => { const a = Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .196; return [.5 + Math.cos(a) * .4375, .5 + Math.sin(a) * .4375]; };
// G : { mode, moves, states, balls: [{ e, at: trou ou null }], out: billes sorties, pick, time, over }
let G = null, epoch = 0, drag = null, skins = null;
const S = () => G.states.at(-1), full = () => G.mode === 'full', put = (e, [x, y]) => { const b = board.clientWidth; e.style.transform = `translate(${x * b}px,${y * b}px)`; };
const targets = h => legal(S()).filter(j => j.from === h).map(j => j.to), dots = new Map();

function draw() {
  for (const b of G.balls) { const k = G.out.indexOf(b); b.e.className = (k >= 0 ? 'out' : '') + (G.pick !== null && b.at === G.pick ? ' pick' : ''); put(b.e, k >= 0 ? gutter(k) : spot(b.at)); }
  const can = G.pick === null || G.over ? [] : targets(G.pick); for (const [h, e] of dots) { e.className = can.includes(h) ? 'can' : ''; put(e, spot(h)); }
  $('undo').disabled = !G.moves.length; $('hint').disabled = G.over; line();
}
function line() { if (!G.over) $('status').textContent = `${S().size} billes  ·  ${clock(G.time)}`; $('versus').textContent = full() ? 'Plateau complet' : FIGURES[G.mode].name; }
const save = () => { if (G && !G.over && G.moves.length) store.set('bot', { mode: G.mode, moves: G.moves, time: G.time }); };
function step(v) { // fait bouger les billes sans affichage
  const n = apply(S(), v); if (!n) return false; const [f, t] = v.split('.').map(Number), o = jump(f, t).over, ball = G.balls.find(b => b.at === f), gone = G.balls.find(b => b.at === o);
  ball.at = t; gone.at = null; G.out.push(gone); G.moves.push(v); G.states.push(n); return true;
}
function play(v) {
  if (!step(v)) return false; G.plan = G.plan?.[0] === v ? G.plan.slice(1) : null; G.pick = null; fx.play('tap'); setTimeout(() => fx.play('turn'), 300); draw(); save();
  const l = legal(S()); if (!l.length) finish(); else if (l.every(j => j.from === l[0].from) && G.moves.length) { G.pick = l[0].from; draw(); } return true;
}
async function finish() {
  G.over = true; store.set('bot', null); ticking(null); const run = ++epoch, n = S().size, won = n === 1, centre = full() && S().has(24), mode = G.mode; draw();
  say(won ? centre ? 'Parfait !' : 'Gagné !' : `Il reste ${n} billes`); fx.play(won ? 'win' : 'lose'); const text = won ? record(store, mode, G.moves.length, G.time) : ''; await wait(1300); if (run !== epoch) return;
  const again = ['Recommencer', () => begin({ mode })], menu = ['Menu', goHome], back = ['Annuler le dernier coup', undo];
  if (!won) return sheet(`Il reste ${n} billes`, n < 4 ? 'Tout près ! Une seule, et c’est gagné.' : 'Plus aucun saut possible.', [[...back, 1], again, menu]);
  sheet(centre ? 'Parfait !' : 'Gagné !', (centre ? 'La dernière bille est au centre.\n' : full() ? 'Essaie maintenant de finir au centre.\n' : '') + text, full() ? [[...again, 1], menu] : [G.mode + 1 < FIGURES.length ? ['Figure suivante', () => begin({ mode: mode + 1 }), 1] : ['Plateau complet', () => begin({ mode: 'full' }), 1], again, menu]);
}
function undo() {
  if (!G?.moves.length) return; epoch++; const [f, t] = G.moves.pop().split('.').map(Number); G.states.pop(); G.balls.find(b => b.at === t).at = f; G.out.pop().at = jump(f, t).over;
  G.pick = null; G.plan = null; if (G.over) { G.over = false; run(); } fx.play('tap'); draw(); if (G.moves.length) save(); else store.set('bot', null);
}
const run = () => ticking(() => { G.time++; line(); if (G.time % 5 === 0) save(); });
function begin({ mode, moves = [], time = 0 }) {
  epoch++; drag = null; show('game');
  if (!skins) { skins = marbles(); wood($('wood'), HOLES, spot); for (const h of HOLES) { const e = document.createElement('i'); dots.set(h, e); $('holes').append(e); } }
  const s = setup(mode); let last = -1; G = { mode, moves: [], states: [s], out: [], pick: null, time, over: false, plan: null };
  G.balls = [...s].map(at => { const e = document.createElement('i'); let k; do k = Math.floor(Math.random() * skins.length); while (k === last); last = k; e.style.backgroundImage = `url(${skins[k]})`; return { e, at }; });
  $('balls').replaceChildren(...G.balls.map(b => b.e)); for (const v of moves) if (!step(v)) break;
  if (!moves.length) store.set('bot', null); draw(); if (!legal(S()).length) finish(); else run();
}

/* ---------- doigt : glisser, ou toucher puis viser ---------- */
const near = (e, list) => { const b = board.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height; let best = null, d = .085; for (const h of list) { const [p, q] = spot(h), k = Math.hypot(x - p, y - q); if (k < d) { d = k; best = h; } } return best; };
board.addEventListener('pointerdown', e => {
  if (!G || G.over || drag || !e.isPrimary) return; if (G.pick !== null) { const t = near(e, targets(G.pick)); if (t !== null) return void play(`${G.pick}.${t}`); }
  const h = near(e, S()); G.pick = h; if (h === null) return draw(); draw();
  drag = { id: e.pointerId, h, x: e.clientX, y: e.clientY, e: G.balls.find(b => b.at === h).e, far: false }; try { board.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ }
});
board.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.far && Math.hypot(dx, dy) < 7) return; drag.far = true; drag.e.classList.add('held'); const w = board.clientWidth, [x, y] = spot(drag.h); put(drag.e, [x + dx / w, y + dy / w]);
});
const drop = e => {
  if (drag?.id !== e.pointerId) return; const d = drag; drag = null; d.e.classList.remove('held');
  if (d.far) { const t = e.type === 'pointerup' ? near(e, targets(d.h)) : null; if (t === null || !play(`${d.h}.${t}`)) { G.pick = null; draw(); } return; }
  const l = targets(d.h); if (!l.length) { G.pick = null; draw(); d.e.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], 180); } // sinon la bille reste choisie et ses trous brillent
};
board.addEventListener('pointerup', drop); board.addEventListener('pointercancel', drop);

$('undo').onclick = undo;
$('hint').onclick = () => {
  if (G.over) return; if (!G.plan?.length) { const r = solve(S(), 25000); if (r.stuck) return bubble('Finir à une seule bille n’est plus possible. Annule quelques coups.', 4500); G.plan = r.path || null; if (!G.plan) bubble('Difficile à dire… Essaie ça, ou annule.', 3500); }
  const j = G.plan?.[0]?.split('.').map(Number) || (l => [l.from, l.to])(legal(S())[0]), e = G.balls.find(b => b.at === j[0]).e; G.pick = j[0]; draw(); for (const [h, d] of dots) d.className = h === j[1] ? 'can' : ''; e.classList.add('glow');
};
$('again').onclick = () => { const fresh = () => begin({ mode: G.mode }); if (!G.moves.length || G.over) return fresh(); sheet('Recommencer ?', 'La partie en cours sera perdue.', [['Continuer à jouer', null, 1], ['Recommencer', fresh]]); };
$('again').textContent = 'Rejouer';
for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => b.dataset.mode === 'full' ? begin({ mode: 'full' }) : sheet('Petites figures', '', [...FIGURES.map((f, i) => [`${f.name} (${f.cells.length} billes)` + ((store.get('scores') || {})[i] ? ' ✓' : ''), () => begin({ mode: i })]), ['Fermer', null, 1]]);
addEventListener('resize', () => { if (G) draw(); }); addEventListener('pagehide', save); document.addEventListener('visibilitychange', save);
start({ rules, id: 'billes', title: 'Solitaire à billes', store, solo: true, resumeBot: begin, onHome() { save(); epoch++; ticking(null); G = null; drag = null; } });
