import rules from './aide.js';
import { DRAW, MIN, MAX, choices, replay, pack, unpack } from './regles.js';
import * as fx from '../commun/fx.js';
import { $, makeStore, show, sheet, say, room, nameOf as remoteName, spy, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';
import { equipe, passer } from '../commun/passe.js';

const store = makeStore('dessin-');
const COLORS = ['#1d1b22', '#e2342d', '#ffb81c', '#2f9e4f', '#2673dd', '#8a4a22', '#ef7fb0', '#fffdf8'], NAMES = ['Noir', 'Rouge', 'Jaune', 'Vert', 'Bleu', 'Marron', 'Rose', 'Gomme'], SIZES = [10, 22, 46];
const REVEAL = 4500, CHOOSE = 25; // durée d'affichage de la réponse (ms), temps pour choisir (s)
const PEN = '<svg viewBox="0 0 24 24"><path fill="#ffcf33" d="M4 20l1-5L16 4l4 4L9 19z"/><path fill="#fff" d="M4 20l1-5 4 4z"/></svg>';
// Partie en cours : { me, n, starter, round, moves, st = état déduit, at = début de l'étape, key }
let G = null, epoch = 0, timer = 0;
const nameOf = i => G.local ? G.names[i] : remoteName(i);

/* ---------- feuille ---------- */
const ctx = $('paper').getContext('2d'); ctx.lineCap = ctx.lineJoin = 'round';
const seg = (t, i) => { const a = unpack(t.d, Math.max(0, i - 1)), b = unpack(t.d, i); ctx.strokeStyle = COLORS[t.c]; ctx.lineWidth = SIZES[t.s]; ctx.beginPath(); ctx.moveTo(a[0] * 2, a[1] * 2); ctx.lineTo(b[0] * 2 + .01, b[1] * 2); ctx.stroke(); };
const points = t => t.d.length / 3;
let seen = { key: '', s: 0, p: 0 }, frame = 0; // où en est l'affichage du dessin de l'autre
function wipe() { ctx.clearRect(0, 0, 1024, 1024); }
function redraw(strokes) { wipe(); for (const t of strokes) for (let i = 0; i < points(t); i++) seg(t, i); }
// Les points arrivent par paquets : on les étale sur quelques images pour que le trait coule.
function follow(strokes, key, now) {
  if (seen.key !== key) { redraw(now ? strokes : []); seen = { key, s: now ? strokes.length : 0, p: 0 }; if (now && strokes.length) seen = { key, s: strokes.length - 1, p: points(strokes.at(-1)) }; }
  if (!frame) frame = requestAnimationFrame(step);
}
function step() {
  frame = 0; if (!G || drawing() || G.st.phase !== 'draw') return;
  const l = G.st.strokes; let left = -seen.p; for (let i = seen.s; i < l.length; i++) left += points(l[i]);
  for (let k = Math.max(1, Math.ceil(left / 10)); k > 0 && seen.s < l.length;) {
    if (seen.p < points(l[seen.s])) { seg(l[seen.s], seen.p++); k--; } else if (seen.s < l.length - 1) { seen.s++; seen.p = 0; } else break;
  }
  if (left > 0) frame = requestAnimationFrame(step);
}

/* ---------- envoi : un message à la fois, réessayé si un autre a pris le numéro ---------- */
let queue = [], sending = false, lastInk = 0;
function post(v, stroke = null) {
  if (G.local) { if ('wf'.includes(v[0])) { G.moves.push({ p: G.me, v }); update(G.moves, false); } return; } // les traits restent sur la feuille
  queue.push({ v, stroke, turn: G.st.turn }); flush(); }
async function flush() {
  if (sending || !G || !room) return;
  const run = epoch, m = queue[0]; if (!m) return;
  if (m.turn !== G.st.turn) { queue.shift(); return flush(); } // trop tard, le tour est fini
  sending = true;
  if (m.stroke) { const pause = lastInk + 220 - Date.now(); if (pause > 0) await new Promise(r => setTimeout(r, pause)); if (run !== epoch) return; lastInk = Date.now(); }
  m.sealed = true;
  const i = G.moves.length, ok = await room.link.move(G.round, i, m.v);
  if (run !== epoch) return;
  const there = G.moves[i];
  // refusé mais déjà en place : l'envoi était passé juste avant une coupure
  if (ok || (there?.p === G.me && there.v === m.v) || (m.tries = (m.tries || 0) + 1) > 40) queue.shift();
  else { await new Promise(r => setTimeout(r, 30 + Math.random() * 90)); if (run !== epoch) return; }
  sending = false; flush();
}

/* ---------- dessiner ---------- */
let ink = { turn: -1, strokes: [] }, color = 0, size = 0, pen = null;
const drawing = () => G && G.st.phase === 'draw' && G.st.drawer === G.me;
$('tools').innerHTML = `<div>${COLORS.map((c, i) => `<button data-c="${i}" aria-label="${NAMES[i]}">${i < 7 ? `<i style="background:${c}"></i>` : '<svg viewBox="0 0 24 24"><path d="M8 20l-5-5L14 4l7 7-9 9zM8 9.500l7 7M8 20h13"/></svg>'}</button>`).join('')}</div>
<div>${['fin', 'moyen', 'épais'].map((t, i) => `<button data-s="${i}" aria-label="Trait ${t}"><i style="width:${[7, 14, 24][i]}px;height:${[7, 14, 24][i]}px"></i></button>`).join('')}<button data-a="u" aria-label="Annuler le dernier trait"><svg viewBox="0 0 24 24"><path d="M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2" transform="translate(0 -2)"/></svg></button><button data-a="x" aria-label="Tout effacer"><svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button></div>`;
const tools = () => { for (const b of $('tools').querySelectorAll('button')) if (!b.dataset.a) b.setAttribute('aria-pressed', b.dataset.c ? +b.dataset.c === color : +b.dataset.s === size); };
tools();
$('tools').onclick = e => {
  const d = e.target.closest('button')?.dataset; if (!d || !drawing()) return;
  if (d.c) color = +d.c; else if (d.s) size = +d.s;
  else if (ink.strokes.length) { pen = null; if (d.a === 'u') ink.strokes.pop(); else ink.strokes = []; redraw(ink.strokes); post(d.a); }
  tools();
};
function dot(e) {
  const b = $('paper').getBoundingClientRect(), at = (v, o, l) => Math.max(0, Math.min(511, Math.round((v - o) / l * 512)));
  const x = at(e.clientX, b.left, b.width), y = at(e.clientY, b.top, b.height), t = pen.stroke;
  if (t.d && Math.hypot(x - pen.x, y - pen.y) < 4) return;
  pen.x = x; pen.y = y; const p = pack(x, y), fresh = !t.d; t.d += p; seg(t, points(t) - 1);
  const m = queue.at(-1);
  if (!fresh && m && m.stroke === t && !m.sealed && m.v.length < 195) m.v += p; else post((fresh ? `s${t.c}${t.s}` : 'c') + p, t);
}
$('paper').onpointerdown = e => {
  if (!drawing() || pen || !e.isPrimary) return; e.preventDefault();
  $('paper').setPointerCapture(e.pointerId); pen = { id: e.pointerId, stroke: { c: color, s: size, d: '' } }; ink.strokes.push(pen.stroke); dot(e);
};
$('paper').onpointermove = e => { if (!pen || e.pointerId !== pen.id || !drawing()) return; const l = e.getCoalescedEvents?.() || []; for (const c of l.length ? l : [e]) dot(c); };
$('paper').onpointerup = $('paper').onpointercancel = e => { if (pen?.id === e.pointerId) pen = null; };

/* ---------- deviner ---------- */
$('guess').onsubmit = e => {
  e.preventDefault(); const t = $('text').value.replace(/\s+/g, ' ').trim(); $('text').value = '';
  if (t && G?.st.phase === 'draw' && !drawing()) post(`g${G.st.turn}:${Math.max(0, Math.ceil(left()))}:${t}`);
};
// Le clavier du téléphone réduit la place : on serre l'écran au-dessus.
const vv = window.visualViewport, fit = () => { const k = vv.height < innerHeight - 80, s = $('game').style; s.height = k ? vv.height + 'px' : ''; s.top = k ? vv.offsetTop + 'px' : ''; s.bottom = k ? 'auto' : ''; $('game').classList.toggle('kb', vv.height < 430); };
vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);

/* ---------- affichage ---------- */
const here = i => room?.data?.presence?.[i], others = () => Array.from({ length: G.n }, (_, i) => i).filter(i => i !== G.me);
const who = i => i === G.me && !G.local ? 'Toi' : nameOf(i);
const left = () => (G.st.phase === 'draw' ? DRAW : CHOOSE + (G.st.last ? REVEAL / 1000 : 0)) - (Date.now() - G.at) / 1000;
const revealing = () => G.local ? G.st.last && G.st.phase !== 'draw' && !G.ready : G.st.last && G.st.phase !== 'draw' && Date.now() - G.at < REVEAL;
// Après une revanche, on attend que les autres présents arrivent aussi (15 s au plus).
const late = () => G.moves.length || !G.round ? [] : others().filter(i => here(i) !== 'left' && here(i) !== 'off' && (room.data.want?.[i] || 0) < G.round);
const waiting = () => { const l = late(); return l.length && (l.length === G.n - 1 || Date.now() - G.at < 15000) ? l : null; };
function el(tag, text, cls = '') { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; }

let shownCover = '';
function cover(key, ...nodes) { if (key === shownCover) return; shownCover = key; $('cover').hidden = !key; $('cover').className = key[0] || ''; $('cover').replaceChildren(...nodes); }
function paint() {
  const st = G.st, mine = st.drawer === G.me, found = st.found.some(f => f.p === G.me), draw = st.phase === 'draw';
  $('players').replaceChildren(...Array.from({ length: G.n }, (_, i) => {
    const s = el('span', '', [st.found.some(f => f.p === i) && 'ok', here(i) === 'left' && 'gone', !st.over && st.drawer === i && 'pen'].filter(Boolean).join(' '));
    if (!st.over && st.drawer === i) s.innerHTML = PEN; s.append(el('u', who(i)), el('b', st.scores[i])); return s;
  }));
  $('tools').hidden = !(draw && mine); $('oral').hidden = !(draw && G.local); $('guess').hidden = !draw || mine || found;
  if ($('guess').hidden && document.activeElement === $('text')) $('text').blur();
  $('feed').replaceChildren(...st.feed.filter(f => !f.near || f.p === G.me || mine || found).slice(mine ? -2 : -4).map(f => el('p', f.ok ? f.p === G.me ? 'Tu as trouvé !' : `${nameOf(f.p)} a trouvé !` : `${who(f.p)} : ${f.text}${f.near && f.p === G.me ? ' (presque !)' : ''}`, f.ok ? 'ok' : f.near ? 'near' : '')));
  if (draw) {
    cover(''); say(G.local ? `${nameOf(G.me)} dessine` : mine ? 'Dessine !' : found ? 'Bravo, trouvé !' : `${nameOf(st.drawer)} dessine`);
    if (mine) { if (spy && !pen && !queue.length) ink.turn = -1; // le vrai dessinateur est ailleurs
      if (ink.turn !== st.turn) { ink = { turn: st.turn, strokes: st.strokes.map(t => ({ ...t })) }; pen = null; redraw(ink.strokes); } }
    else follow(st.strokes, `${G.round}.${st.turn}.${st.resets}`, G.fresh || st.resets > 0);
  } else if (revealing()) {
    const l = st.last, best = l.found.map(f => `${who(f.p)} +${f.points}`).join(', ');
    say(st.over ? 'Fin de la partie' : `Dessin ${l.turn + 1} sur ${st.total}`);
    cover('r' + st.turn, ...(l.word ? [el('p', 'C’était'), el('h2', l.word), el('p', best || 'Personne n’a trouvé.'), ...(G.local ? [nextButton()] : [])] : [el('p', l.drawer === G.me ? 'Tu passes ton tour.' : `${nameOf(l.drawer)} passe son tour.`)]));
  } else if (st.over) finish();
  else {
    const w = waiting(); if (seen.key !== 'blank') { wipe(); seen = { key: 'blank', s: 0, p: 0 }; }
    if (w) { say('Revanche'); cover('w', el('h2', 'On attend les autres…')); }
    else if (mine) {
      say(G.local ? `${nameOf(G.me)}, choisis` : 'À toi de dessiner');
      cover('c' + st.turn, el('p', 'Choisis un mot :'), ...choices(G.seed, st.turn).map((m, i) => { const b = el('button', m, 'btn main'); b.onclick = () => choose(i); return b; }));
    } else { say(`Dessin ${st.turn + 1} sur ${st.total}`); cover('o' + st.turn, el('h2', `${nameOf(st.drawer)} choisit un mot…`)); }
  }
  clock();
}
function clock() {
  const st = G.st, draw = st.phase === 'draw', mine = st.drawer === G.me, s = Math.max(0, Math.ceil(left()));
  let hint = '';
  if (draw) hint = (mine && !G.local) || G.peek || st.found.some(f => f.p === G.me) ? st.word.toUpperCase()
    : [...st.word].map((c, i) => /[\s'-]/.test(c) ? c === ' ' ? ' ' : c : i === 0 && s <= 30 ? c.toUpperCase() : '_').join(' '); // première lettre à 30 secondes
  const key = draw ? hint + s : ''; if ($('word').dataset.k === key) return; $('word').dataset.k = key;
  $('word').classList.toggle('long', st.word?.length > 11); $('word').replaceChildren(...(draw ? [el('span', hint), el('b', s, s <= 10 ? 'low' : '')] : []));
}
const choose = i => { if (G.st.phase === 'choose' && !queue.length) post('w' + i); };

// Le temps n'est pas dans les règles : le téléphone du dessinateur annonce la fin,
// et si ce joueur n'est plus là, un autre le fait à sa place (le premier présent, puis le suivant…).
function tick() {
  if (G?.local) { if (G.st.phase === 'draw') { clock(); if (left() <= 0 && $('shade').hidden) post('f' + G.st.turn); } return; }
  if (!G || !room) return;
  const st = G.st; if (st.over) { if (!G.ended) paint(); return; }
  const pause = revealing() ? 'r' : waiting() ? 'w' : ''; if (pause !== G.pause) { G.pause = pause; paint(); } else clock();
  if (!G.alone && others().every(i => here(i) === 'left')) { G.alone = true; sheet('Tout le monde est parti', 'Tu peux attendre ici ou revenir au menu.', [['Menu', leaveRoom, 1], ['Attendre', null]]); }
  if (pause || !room.online) return;
  const t = left(), rank = others().filter(i => i < G.me && i !== st.drawer && here(i) === 'on').length * 2, gone = here(st.drawer) === 'left' && Date.now() - G.at > 2500;
  const all = st.phase === 'draw' && others().filter(i => here(i) !== 'left').every(i => st.found.some(f => f.p === i)) && others().some(i => here(i) !== 'left');
  if (st.drawer === G.me) { if (st.phase === 'choose' ? t <= 0 : t <= 0 || all) end(st.phase === 'choose' ? 'w0' : 'f' + st.turn); }
  else if (t < -4 - rank || (gone && Date.now() - G.at > 2500 + rank * 1000)) end('f' + st.turn);
}
function end(v) { if (G.said === G.key) return; G.said = G.key; post(v); }

/* ---------- partie ---------- */
// Sur un seul téléphone, « me » est le dessinateur ; les autres devinent à voix haute.
function nextButton() {
  const b = el('button', G.st.over ? 'Voir les scores' : 'Au suivant', 'btn main');
  b.onclick = async () => { if (!G.st.over) await passer(nameOf(G.me), '', NOTE); G.ready = true; seen.key = ''; paint(); }; return b;
}
const NOTE = 'Tu vas dessiner. Les autres ne regardent pas ton mot.';
async function local(g) {
  $('talk').hidden = true; const n = g.names.length, st = replay(n, g.starter, g.seed, g.moves);
  await passer(g.names[st.drawer], '', NOTE); begin({ ...g, local: true, n, me: st.drawer, round: 0, ended: false, ready: true }); $('versus').textContent = `Partie à ${n}`; update(g.moves, true);
}
const newLocal = (names, starter) => local({ names, starter, seed: 'loc' + Math.random(), moves: [] });
equipe(MIN, MAX, names => newLocal(names, 0));
$('found').onclick = () => {
  const { turn, word } = G.st, s = Math.max(0, Math.ceil(left()));
  const ok = p => { G.moves.push({ p, v: `g${turn}:${s}:${word}` }, { p: G.me, v: 'f' + turn }); update(G.moves, false); };
  sheet('Qui a trouvé ?', '', [...others().map(p => [nameOf(p), () => ok(p)]), ['Personne, on continue', null, 1]]);
};
const peek = on => { if (G?.local) { G.peek = on; clock(); } };
$('peek').onpointerdown = e => { $('peek').setPointerCapture(e.pointerId); peek(true); }; $('peek').onpointerup = $('peek').onpointercancel = $('peek').onblur = () => peek(false);
$('peek').onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') peek(true); }; $('peek').onkeyup = () => peek(false);

function begin(g) { epoch++; queue = []; sending = false; pen = null; ink = { turn: -1, strokes: [] }; seen.key = ''; shownCover = '-'; G = g; clearInterval(timer); timer = setInterval(tick, 200); }
function onRound({ first, round, me, players, starter, moves }) {
  if (first) begin({ me, n: players, round, starter, seed: `${room.code}-${round}`, ended: false });
  update(moves, first);
}
function update(moves, first) {
  const before = G.st; G.moves = moves; G.st = replay(G.n, G.starter, G.seed, moves); G.fresh = first;
  if (G.local) {
    if (before && G.st.turn > before.turn) G.ready = false; if (!G.st.over) G.me = G.st.drawer; G.peek = false;
    store.set('bot', G.st.over ? null : { local: true, names: G.names, starter: G.starter, seed: G.seed, moves });
  }
  const key = `${G.seed}.${G.st.turn}.${G.st.phase}`;
  if (key !== G.key) { // nouvelle étape : on lance le chrono, ou on le reprend après un rechargement
    const s = store.get('step'); G.at = s?.key === key && !G.local ? s.at : Date.now(); store.set('step', { key, at: G.at }); G.key = key;
    if (before) fx.play(G.st.phase === 'draw' ? 'turn' : 'splash');
    $('text').value = '';
  } else if (before && G.st.found.length > before.found.length) fx.play(G.st.found.at(-1).p === G.me ? 'win' : 'turn');
  if (first) show('game');
  paint(); flush();
}
function finish() {
  if (G.ended) return; G.ended = true;
  const s = G.st.scores, order = s.map((_, i) => i).sort((a, b) => s[b] - s[a]), top = s.filter(x => x === s[order[0]]).length > 1, won = s[G.me] === s[order[0]];
  if (!G.local) resultat(won && top ? null : won);
  fx.play(won || G.local ? 'win' : 'lose'); cover('end', el('h2', 'Terminé !'));
  const { names, starter, n } = G;
  sheet(top ? won && !names ? 'Égalité' : 'Égalité en tête' : won && !names ? 'Victoire !' : `${nameOf(order[0])} gagne`, order.map(i => `${s.filter(x => x > s[i]).length + 1}. ${who(i)} : ${s[i]} points`).join('\n'), names ? [['Revanche', () => newLocal(names, (starter + 1) % n), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}
start({ rules, id: 'dessin', title: 'Dessine et devine', store, players: MAX, min: MIN, onRound, resumeBot: local, onHome() { epoch++; G = null; queue = []; sending = false; clearInterval(timer); } });
