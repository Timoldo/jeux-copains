// Table de cartes commune aux solitaires : dessin, glisser, toucher, annuler, indice, fin automatique, reprise.
// Un jeu donne ses règles (voir paquet.js), ses donnes gagnables et la place de ses piles.
import * as fx from './fx.js';
import { search, top } from './paquet.js';
import { $, wait, makeStore, show, say, bubble, start } from './coque.js';
import { clock, ticking, record, askNew, endSheet } from './solo.js';

const SUIT = ['M12 2C9 7 3 10 3 15a4.500 4.500 0 0 0 8 2.800Q11 21 9 22.500h6Q13 21 13 17.800A4.500 4.500 0 0 0 21 15C21 10 15 7 12 2z', 'M12 22C5 16 2 12.500 2 8.500A5 5 0 0 1 12 6a5 5 0 0 1 10 2.500C22 12.500 19 16 12 22z', 'M12 1.500Q15.500 7.500 20 12q-4.500 4.500-8 10.500Q8.500 16.500 4 12q4.500-4.500 8-10.500z', 'M12 2a4.800 4.800 0 0 1 4 7.400 4.800 4.800 0 1 1-3 8.200Q13 21 15 22.500H9Q11 21 11 17.600a4.800 4.800 0 1 1-3-8.200A4.800 4.800 0 0 1 12 2z'];
const RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'], NAME = ['pique', 'cœur', 'carreau', 'trèfle'], LONG = { A: 'As', V: 'Valet', D: 'Dame', R: 'Roi' };
const suit = s => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SUIT[s]}"/></svg>`;
// coiffes des figures : béret à plume, diadème, couronne
const HAT = { 11: '<path fill="#3d7fc4" d="M5 17q-3-9 8-9t12 8l-3 2H7z"/><path fill="#e9b22c" d="M6 16h19v4H6z"/><path fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" d="M20 9q2-7 8-7"/><path fill="none" stroke="#d3422f" stroke-width="2.500" stroke-linecap="round" d="M20 9q2-7 8-7"/>', 12: '<path fill="#e9b22c" d="M3 20q-1-8 1-12l6 6 6-12 6 12 6-6q2 4 1 12z"/><g fill="#d3422f"><circle cx="4" cy="7" r="2"/><circle cx="16" cy="3" r="2.500"/><circle cx="28" cy="7" r="2"/><circle cx="16" cy="15" r="2.500"/></g>', 13: '<path fill="#e9b22c" d="M4 20L2 7l7 5 4-9 3 5 3-5 4 9 7-5-2 13z"/><path fill="#b9811a" d="M4 17h24v4H4z"/><g fill="#3d7fc4"><circle cx="10" cy="19" r="1.600"/><circle cx="22" cy="19" r="1.600"/></g><circle cx="16" cy="19" r="1.600" fill="#d3422f"/>' };
export function face(c) { const p = c.r > 10; return `<b>${RANK[c.r]}</b><i>${suit(c.s)}</i><span class="${p ? 'fig' : ''}">${p ? `<svg viewBox="0 0 32 22" class="hat">${HAT[c.r]}</svg>` : ''}${suit(c.s)}</span>`; }
const label = c => c.up ? `${LONG[RANK[c.r]] || RANK[c.r]} de ${NAME[c.s]}` : 'Carte cachée';

// spec : { id, title, rules, game, seeds, cols, piles: [{ col, row, fan? 'bas' | 'droite', pack?, mark?, name }], targets(état, départ) }
export function table(spec) {
  const { game, piles } = spec, store = makeStore(spec.id + '-'), box = $('table'), els = new Map();
  let G = null, W = 0, H = 0, pos = [], drag = null, epoch = 0, busy = false; // G : { seed, mode, moves, states, time, over }
  const S = () => G.states.at(-1);
  const slots = piles.map((p, i) => { const e = document.createElement('div'); e.className = 'slot' + (p.row ? ' low' : ''); e.innerHTML = p.mark === undefined ? '' : p.mark === '↻' ? '<svg viewBox="0 0 24 24"><path class="turn" d="M19 12a7 7 0 1 1-2-5M17.500 2.500V7H13"/></svg>' : `<em>${p.mark}</em>`; e.dataset.p = i; box.append(e); return e; });

  /* ---------- mise en place ---------- */
  function measure() {
    const b = box.getBoundingClientRect(), gap = b.width < 500 ? 3 : 8; W = Math.min(84, (b.width - gap * (spec.cols + 1)) / spec.cols, b.height / 5); H = W * (W < 60 ? 1.5 : 1.42);
    const left = (b.width - spec.cols * (W + gap) + gap) / 2; pos = piles.map(p => ({ x: left + p.col * (W + gap), y: p.row ? H + 14 : 4 })); box.style.setProperty('--w', W + 'px'); box.style.setProperty('--h', H + 'px');
    slots.forEach((e, i) => { e.style.transform = `translate(${pos[i].x}px,${pos[i].y}px)`; });
  }
  // place de chaque carte d'une pile
  function spread(i, cards) {
    const { x, y } = pos[i], p = piles[i];
    if (p.fan === 'bas') {
      const room = box.clientHeight - y - H - 4, down = H * .2, up = H * .44, want = cards.slice(0, -1).reduce((s, c) => s + (c.up ? up : down), 0), k = Math.min(1, room / (want || 1)); let t = y;
      return cards.map(c => { const r = { x, y: t }; t += (c.up ? up : down) * k; return r; });
    }
    if (p.fan === 'droite') { const n = cards.length; return cards.map((_, k) => ({ x: x + Math.max(0, k - Math.max(0, n - 3)) * W * .42, y })); }
    if (p.pack) return cards.map((_, k) => ({ x: x + Math.floor(k / p.pack) * W * p.step, y }));
    return cards.map(() => ({ x, y }));
  }
  const move = (e, x, y) => { e.style.transform = `translate(${x}px,${y}px)`; };
  function draw() {
    const s = S(); let z = 0;
    s.piles.forEach((cards, i) => { const at = spread(i, cards); cards.forEach((c, k) => {
      let e = els.get(c.id); if (!e) { e = document.createElement('div'); e.className = 'card'; e.dataset.id = c.id; e.innerHTML = '<div class="in"></div>'; els.set(c.id, e); box.append(e); move(e, pos[0].x, pos[0].y); void e.offsetWidth; }
      if (e.dataset.up !== String(c.up)) { if (e.dataset.up !== undefined) { e.firstChild.classList.remove('turn'); void e.offsetWidth; e.firstChild.classList.add('turn'); } e.dataset.up = c.up; e.firstChild.innerHTML = c.up ? face(c) : ''; e.classList.toggle('back', !c.up); e.classList.toggle('red', c.up && (c.s === 1 || c.s === 2)); e.setAttribute('aria-label', label(c)); }
      e.dataset.p = i; e.dataset.k = k; e.style.zIndex = ++z; move(e, at[k].x, at[k].y);
      e.style.visibility = !piles[i].fan && !piles[i].pack && k < cards.length - 3 ? 'hidden' : ''; // le dessous d'un paquet ne se voit pas
    }); });
    $('undo').disabled = !G.moves.length || G.over; $('hint').disabled = G.over; $('finish').hidden = G.over || !G.moves.length || !game.finish(s); line();
  }
  const line = () => { $('status').textContent = `${clock(G.time)}  ·  ${G.moves.length} coup${G.moves.length > 1 ? 's' : ''}`; };
  const save = () => { if (G && !G.over && G.moves.length) store.set('bot', { seed: G.seed, mode: G.mode, moves: G.moves, time: G.time }); };

  /* ---------- coups ---------- */
  function play(v, quiet) {
    const n = game.apply(S(), v); if (!n) return false;
    G.moves.push(v); G.states.push(n); G.plan = G.plan?.[0] === v ? G.plan.slice(1) : null; if (!quiet) fx.play(n.piles.some((p, i) => piles[i].goal && p.length > G.states.at(-2).piles[i].length) ? 'turn' : 'tap'); draw(); save(); if (game.won(n)) win(); return true;
  }
  function pioche() { if (!play('d')) { const why = game.blocked?.(S()); if (why) bubble(why); } }
  const shake = list => { for (const e of list) e.firstChild.animate([{ transform: 'none' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], 180); };
  // toucher une carte : elle va d'elle-même au meilleur endroit
  function auto(from, n) {
    const s = S(), whole = n === s.piles[from].length;
    for (const to of spec.targets(s, from, n)) { if (to === from || (whole && !s.piles[to].length && piles[to].row && piles[from].row)) continue; if (play(`${from}.${n}.${to}`)) return true; }
    return false;
  }
  async function win() {
    G.over = true; store.set('bot', null); ticking(null); const run = ++epoch, text = record(store, G.mode, G.moves.length, G.time); draw(); say('Gagné !'); fx.play('win'); await wait(350);
    if (run !== epoch) return; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { let k = 0; for (const e of els.values()) if (e.style.visibility !== 'hidden' || k < 52) { e.style.visibility = ''; const x = (Math.random() - .5) * box.clientWidth * 1.4, y = box.clientHeight * (.7 + Math.random() * .5); e.firstChild.animate([{ transform: 'none' }, { transform: `translate(${x * .5}px,${-H * (.4 + Math.random())}px) rotate(${Math.random() * 200 - 100}deg)`, offset: .35, easing: 'ease-in' }, { transform: `translate(${x}px,${y}px) rotate(${Math.random() * 500 - 250}deg)`, opacity: 0 }], { duration: 1500, delay: k++ * 14, fill: 'both', easing: 'ease-out' }); } }
    await wait(2100); if (run === epoch) endSheet('Gagné !', text, () => fresh(G.mode), () => begin({ seed: G.seed, mode: G.mode }));
  }

  /* ---------- doigt ---------- */
  box.addEventListener('pointerdown', e => {
    if (!G || G.over || busy || drag || !e.isPrimary) return; const c = e.target.closest('.card'), p = c ? +c.dataset.p : e.target.closest('.slot') ? +e.target.closest('.slot').dataset.p : -1; if (p < 0) return;
    if (p === 0 && spec.stock) return pioche(); if (!c) return;
    const n = S().piles[p].length - c.dataset.k, group = S().piles[p].slice(-n).map(x => els.get(x.id)); if (n > game.take(S(), p)) { if (c.dataset.up === 'true') shake(group); return; }
    drag = { id: e.pointerId, p, n, x: e.clientX, y: e.clientY, group, at: spread(p, S().piles[p]).slice(-n), far: false }; try { box.setPointerCapture(e.pointerId); } catch { /* doigt déjà levé */ }
  });
  box.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.far && Math.hypot(dx, dy) < 7) return;
    if (!drag.far) { drag.far = true; drag.group.forEach((g, i) => { g.classList.add('held'); g.style.zIndex = 900 + i; }); } drag.dx = dx; drag.dy = dy;
    drag.group.forEach((g, i) => move(g, drag.at[i].x + dx, drag.at[i].y + dy));
  });
  const drop = e => {
    if (drag?.id !== e.pointerId) return; const d = drag; drag = null; d.group.forEach(g => g.classList.remove('held'));
    if (!d.far) { if (e.type === 'pointerup' && !auto(d.p, d.n)) shake(d.group); return; }
    // la pile autorisée que la carte recouvre le plus
    const x = d.at[0].x + d.dx, y = d.at[0].y + d.dy; let best = -1, area = 0;
    if (e.type === 'pointerup') piles.forEach((_, i) => { if (i === d.p || !game.fits(S(), d.p, d.n, i)) return; const l = spread(i, S().piles[i]).at(-1) || pos[i], w = Math.min(x, l.x) + W - Math.max(x, l.x), h = Math.min(y, l.y) + H - Math.max(y, pos[i].y); if (w > 0 && h > 0 && w * h > area) { area = w * h; best = i; } });
    if (best < 0 || !play(`${d.p}.${d.n}.${best}`)) draw();
  };
  box.addEventListener('pointerup', drop); box.addEventListener('pointercancel', drop);

  /* ---------- boutons ---------- */
  $('undo').onclick = () => { if (!G.moves.length || G.over || busy) return; G.moves.pop(); G.states.pop(); G.plan = null; fx.play('tap'); draw(); if (G.moves.length) save(); else store.set('bot', null); };
  $('hint').onclick = () => {
    if (G.over || busy) return; const s = S();
    if (!G.plan?.length) { const r = search(game, s, spec.effort || 5000); if (r.stuck) return bubble('C’est bloqué. Annule quelques coups.', 4000); G.plan = r.path || null; }
    let v = G.plan?.[0]; if (!v) { bubble('Difficile à dire… Tu peux aussi annuler.', 3500); v = game.moves(s).map(v => [v, game.apply(s, v)]).filter(x => x[1]).sort((a, b) => game.cost(a[1]) - game.cost(b[1]))[0]?.[0]; } if (!v) return;
    const [f, n, t] = v === 'd' ? [0, 1, -1] : v.split('.').map(Number), glow = [...s.piles[f].slice(-n).map(c => els.get(c.id)), ...(s.piles[f].length ? [] : [slots[f]]), ...(t < 0 ? [] : [s.piles[t].length ? els.get(top(s.piles[t]).id) : slots[t]])];
    for (const e of glow) { e.classList.remove('glow'); void e.offsetWidth; e.classList.add('glow'); setTimeout(() => e.classList.remove('glow'), 2200); }
  };
  $('finish').onclick = async () => { const l = game.finish(S()); if (!l || busy) return; busy = true; const run = epoch; $('finish').hidden = true; for (const v of l) { if (run !== epoch) return; play(v, true); fx.play('tap'); await wait(70); } busy = false; };
  const fresh = mode => { const l = spec.seeds[mode]; let seed; do seed = l[Math.floor(Math.random() * l.length)]; while (l.length > 1 && seed === G?.seed); begin({ seed, mode }); };
  $('again').onclick = () => { if (!busy) askNew(G.moves.length && !G.over, () => fresh(G.mode), () => begin({ seed: G.seed, mode: G.mode })); };
  function begin({ seed, mode, moves = [], time = 0 }) {
    epoch++; busy = false; drag = null; const old = G; G = { seed, mode, moves: [], states: [game.deal(seed, mode)], time, over: false, plan: null };
    for (const v of moves) { const n = game.apply(S(), v); if (!n) break; G.moves.push(v); G.states.push(n); }
    if (!moves.length) store.set('bot', null); for (const e of els.values()) e.remove(); els.clear(); $('versus').textContent = spec.title; show('game'); measure(); draw();
    if (!old || !moves.length) fx.play('turn'); ticking(() => { G.time++; line(); if (G.time % 5 === 0) save(); });
  }
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => { const go = () => fresh(+b.dataset.mode); go(); };
  addEventListener('resize', () => { if (G && !$('game').hidden) { drag = null; measure(); draw(); } }); addEventListener('pagehide', save); document.addEventListener('visibilitychange', save);
  start({ rules: spec.rules, id: spec.id, title: spec.title, store, solo: true, resumeBot: begin, onHome() { save(); epoch++; busy = false; ticking(null); G = null; } });
}
