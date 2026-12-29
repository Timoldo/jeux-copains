import rules from './aide.js';
import { THEMES } from './mots.js';
import { MIN, MAX, LONG, NOM, SUITE, replay, deck, shuffle, tidy, pose } from './regles.js';
import { head } from './images.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, bubble, room, spy, nameOf, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';

const store = makeStore('front-');
let G = null, epoch = 0, timer = 0, sending = false, away = {}; // G : { me, n, round, seed, starter, moves, st, guess = je propose un nom }
const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, fn, cls = '') => { const b = el('button', ('btn ' + cls).trim(), text); b.type = 'button'; b.onclick = fn; return b; };
const name = p => p === G.me ? 'Toi' : nameOf(p), here = p => room?.data?.presence?.[p], of = p => (/^[aeiouyhàâéèêîôû]/i.test(nameOf(p)) ? 'd’' : 'de ') + nameOf(p);
const seats = () => Array.from({ length: G.n }, (_, p) => p), YES = { o: 'Oui', n: 'Non', s: 'Je ne sais pas' };
// une rangée de choix ; on() est appelé avec la valeur touchée
function chips(box, list, value, on) { box.classList.add('chips'); box.replaceChildren(...list.map(([t, v]) => { const b = el('button', v === value ? 'on' : '', t); b.type = 'button'; b.setAttribute('aria-pressed', v === value); b.onclick = () => { fx.play('tap'); on(v); chips(box, list, v, on); }; return b; })); return box; }
const themes = [['Tout mélangé', -1], ...THEMES.map((t, i) => [t.nom, i])];

/* ---------- à plusieurs : affichage ---------- */
const seen = p => { const st = G.st, own = p === G.me && !st.over && !st.found.includes(p) && !st.out[p]; return own ? '?' : st.cards[p] ?? '…'; };
function heads() {
  const st = G.st, box = $('heads'); box.className = G.n > 2 ? 'many' : '';
  const order = [...seats().slice(G.me + 1), ...seats().slice(0, G.me), G.me];
  box.replaceChildren(...order.map(p => {
    const d = el('div', 'seat' + (p === st.player ? ' now' : '') + (st.out[p] || here(p) === 'left' ? ' out' : '')), rank = st.found.indexOf(p); d.dataset.p = p;
    d.append(el('div', 'note', seen(p))); d.insertAdjacentHTML('beforeend', head(p)); d.append(el('span', 'who', name(p)));
    if (rank >= 0) d.append(el('i', '', rank ? `${rank + 1}e à trouver` : 'Trouvé en premier')); else if (here(p) === 'left') d.append(el('i', '', 'Absent')); else if (st.out[p]) d.append(el('i', '', 'Abandon')); return d;
  }));
  // à l'écrit, mes réponses restent sous les yeux ; ensuite, celles du joueur en cours
  const who = !st.found.includes(G.me) && !st.out[G.me] ? G.me : st.player, l = st.log.filter(x => x.p === who && YES[x.a]), notes = $('notes');
  notes.replaceChildren(...(l.length ? [el('h3', '', who === G.me ? 'Tes réponses' : `Les réponses ${of(who)}`), ...l.map(x => { const r = el('div'); r.append(el('span', '', x.guess ? `Suis-je ${x.text} ?` : x.text), el('b', x.a, YES[x.a])); return r; }).reverse()] : []));
}
function form(id, hint, max, label, done) {
  const f = el('form'), i = el('input'), b = el('button', 'btn main', label); Object.assign(i, { id, maxLength: max, placeholder: hint, autocomplete: 'off', enterKeyHint: 'send', disabled: sending }); i.setAttribute('aria-label', hint); b.disabled = sending; const row = el('div', 'row'); row.append(b); f.append(i, row);
  f.onsubmit = e => { e.preventDefault(); const t = tidy(i.value); if (!t) return i.focus(); i.blur(); done(t); }; return { f, i, row };
}
function act() {
  const st = G.st, k = st.k, mine = st.player === G.me, box = $('act'), key = [epoch, k, sending, G.guess, st.phase, here(st.player), st.wait.map(name)].join('/');
  if (G.key === key) return; G.key = key; const put = (...l) => box.replaceChildren(...l), lock = (...l) => { for (const b of l) b.disabled = sending; return l; }; box.className = '';
  if (st.over) { const r = el('div', 'row'); r.append(btn('Menu', leaveRoom), btn('Revanche', rematch, 'main')); return put(r); }
  if (st.phase === 'm') {
    if (G.me) return put(el('p', '', `${nameOf(0)} choisit le thème…`));
    const o = { by: 'h', mode: 'e', theme: -1, ...store.get('reglages') }, part = (t, list, k) => [el('h3', '', t), chips(el('div'), list, o[k], v => { o[k] = v; })]; box.className = 'sets';
    const go = btn('Commencer', () => { store.set('reglages', o); send(`m${o.by}${o.mode}${o.theme}`); }, 'main'); go.id = 'begin'; lock(go);
    return put(...part('Questions', [['À l’écrit', 'e'], ['À l’oral', 'o']], 'mode'), ...part('Personnages', [['Au hasard', 'h'], ['On les choisit', 'c']], 'by'), ...part('Thème du hasard', themes, 'theme'), go);
  }
  if (st.phase === 'c') {
    if (!st.wait.includes(G.me)) return put(el('p', '', `On attend encore : ${st.wait.map(name).join(', ')}.`));
    const q = (G.me + 1) % G.n, x = form('give', `Personnage pour ${nameOf(q)}`, NOM, 'Coller', t => send('c' + t)); x.row.prepend(btn('Au hasard', () => { x.i.value = shuffle(deck(st.theme))[0]; }));
    return put(el('p', '', `Choisis un personnage connu ${of(q)}, qui devra le deviner.`), x.f);
  }
  if (st.ask) {
    const ask = el('div', 'ask', st.ask.guess ? `Suis-je ${st.ask.text} ?` : st.ask.text); ask.prepend(el('small', '', mine ? 'Ta question' : `${nameOf(st.player)} demande`));
    if (mine) return put(ask, el('p', '', 'On attend la réponse d’un ami…'));
    const r = el('div', 'row'); r.append(...lock(...(st.ask.guess ? [btn('Non', () => send(`r${k}.n`)), btn('C’est ça !', () => send(`r${k}.o`), 'main')] : [btn('Non', () => send(`r${k}.n`)), btn('Je ne sais pas', () => send(`r${k}.s`)), btn('Oui', () => send(`r${k}.o`), 'main')])));
    return put(ask, el('p', '', st.ask.guess ? `Son personnage : ${st.cards[st.player]}` : 'Le premier qui répond décide.'), r);
  }
  if (!mine) {
    const who = nameOf(st.player), l = [el('p', '', st.mode === 'e' ? `${who} prépare une question…` : `Réponds à voix haute aux questions ${of(st.player)}.`)];
    if (st.mode === 'o') l.push(...lock(btn(`${who} a trouvé !`, () => send('f' + k), 'main'))); return put(...l);
  }
  const quit = el('button', 'link', 'J’abandonne'); quit.type = 'button'; quit.onclick = () => sheet('Abandonner ?', 'Tu découvriras ton personnage, mais tu ne pourras plus gagner.', [['Continuer', null, 1], ['Abandonner', () => send('x' + G.st.k)]]);
  if (G.guess) { const x = form('guess', 'Je suis…', NOM, 'Proposer', t => { G.guess = false; send(`g${k}.${t}`); }); x.row.prepend(btn('Retour', () => { G.guess = false; draw(); })); put(el('p', '', 'Attention : si c’est faux, c’est au suivant.'), x.f); x.i.focus(); return; }
  const know = btn('Je sais qui je suis', () => { G.guess = true; draw(); }); know.id = 'know'; lock(know);
  const last = el('div', 'row'); last.append(quit, know);
  if (st.mode === 'o') return put(el('p', '', 'Pose tes questions à voix haute. Réponse « non » : c’est au suivant.'), ...lock(btn('Au suivant', () => send('n' + k), 'main')), last);
  const x = form('question', 'Est-ce que je suis… ?', LONG, 'Demander', t => send(`q${k}.${t}`)); x.f.className = 'line'; put(x.f, last);
}
function title() {
  const st = G.st, last = st.log.at(-1); if (st.over) return st.winner === null ? 'Personne n’a trouvé' : st.winner === G.me ? 'Victoire !' : `${nameOf(st.winner)} gagne`;
  if (st.phase === 'm') return G.me ? 'Ça va commencer' : 'À toi de choisir'; if (st.phase === 'c') return 'Chacun colle un papier'; if (st.player !== G.me) return `Au tour ${of(st.player)}`;
  if (st.ask) return 'Suspense…'; return last?.p === G.me && st.streak ? `Oui ! Encore ${SUITE - st.streak > 1 ? SUITE - st.streak + ' questions' : 'une question'}` : last?.p === G.me && last.a === 's' ? 'Pose une autre question' : 'À toi de deviner';
}
function draw() { if (!G) return; if (G.st.player !== G.me || G.st.ask) G.guess = false; heads(); act(); say(title()); }

/* ---------- à plusieurs : jouer ---------- */
const state = moves => replay(G.n, G.seed, G.starter, moves);
// Plusieurs joueurs écrivent en même temps : si le numéro est pris, on réessaie avec le suivant tant que le coup a un sens.
async function send(v) {
  if (sending || !G) return; const run = epoch; sending = true; fx.play('tap'); draw();
  for (let k = 0; k < 40; k++) {
    const i = G.moves.length; if (state([...G.moves, { p: G.me, v }]).count === G.st.count) break;
    const ok = await room.link.move(G.round, i, v); if (run !== epoch) return;
    if (ok || (G.moves[i]?.p === G.me && G.moves[i].v === v) || (spy && !spy.hands)) break; await wait(30 + Math.random() * 120); if (run !== epoch) return;
  }
  sending = false; draw();
}
function update() {
  const old = G.st, st = G.st = state(G.moves);
  if (old && old.count !== st.count) {
    G.since = Date.now();
    for (const x of st.log.slice(old.log.length)) {
      const me = x.p === G.me;
      if (x.a === 'f') { fx.play(me ? 'win' : 'hit'); bubble(me ? `Bravo, tu es ${x.text} !` : `${nameOf(x.p)} a trouvé : ${x.text} !`, 3600); }
      else if (x.a === 'x') bubble(me ? `Tu étais ${x.text}` : `${nameOf(x.p)} abandonne`); else if (x.a === 'a') bubble(`${nameOf(x.p)} n’est pas là : tour passé`);
      else { fx.play('tap'); if (me) bubble(`${YES[x.a]}${x.guess ? ', ce n’est pas ça' : ''} !`); }
    }
    if (st.player === G.me && old.player !== G.me) fx.play('turn');
    if (st.over && !old.over) { if (!spy && store.get('compte') !== G.seed) { store.set('compte', G.seed); if (st.winner !== null) resultat(st.winner === G.me); } const run = epoch; setTimeout(() => { if (run === epoch && G.st.over) ending(); }, 1400); }
  }
  draw();
}
function ending() {
  const st = G.st, rank = [...st.found, ...seats().filter(p => !st.found.includes(p))];
  sheet(title(), rank.map(p => `${st.found.includes(p) ? st.found.indexOf(p) + 1 + '. ' : ''}${name(p)} : ${st.cards[p]}`).join('\n'), [['Revanche', rematch, 1], ['Voir la table', null], ['Menu', leaveRoom]]);
}
// Un joueur parti, ou coupé depuis une minute, ne bloque personne : le premier présent passe pour lui.
function tick() {
  if (!G || !room?.online || G.st.over || (spy && !spy.hands)) return; const now = Date.now(), st = G.st;
  for (const p of seats()) if (here(p) === 'off') away[p] ??= now; else delete away[p];
  if (sending) return; const rank = seats().filter(p => p < G.me && here(p) === 'on').length; if (now - G.since < 1500 + rank * 1500) return;
  const p = st.wait.find(p => p !== G.me && (here(p) === 'left' || (here(p) === 'off' && now - away[p] > 60000))); if (p !== undefined) send(`a${st.k}.${p}`);
}
function onRound({ first, round, me, players, starter, moves }) {
  if (first) { epoch++; sending = false; clearInterval(timer); away = {}; G = { me, n: players, round, starter, seed: `${room.code}-${round}`, moves, guess: false, since: Date.now() }; $('table').scrollTop = 0; timer = setInterval(tick, 500); show('game'); update(); if (G.st.over) ending(); return; }
  G.moves = moves; update();
}
const vv = window.visualViewport, fit = () => { const k = vv.height < innerHeight - 80, s = $('game').style; s.height = k ? vv.height + 'px' : ''; s.top = k ? vv.offsetTop + 'px' : ''; s.bottom = k ? 'auto' : ''; $('game').classList.toggle('kb', k); };
vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);

/* ---------- un seul téléphone, sur le front ---------- */
let F = null, lock = null; // F : { list, i, done, end, armed, busy, stage }
const opts = { theme: -1, time: 60, ...store.get('front') };
$('local').onclick = () => { chips($('themes'), themes, opts.theme, v => { opts.theme = v; }); chips($('times'), [['1 min', 60], ['1 min 30', 90], ['2 min', 120]], opts.time, v => { opts.time = v; }); show('prep'); };
$('prepBack').onclick = goHome; $('scoreBack').onclick = goHome; $('settings').onclick = () => $('local').onclick();
async function launch() {
  store.set('front', opts); fx.play('tap');
  try { if (typeof DeviceOrientationEvent !== 'undefined') await DeviceOrientationEvent.requestPermission?.(); } catch { /* refusé : restent les boutons */ }
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* sans importance */ }
  const used = store.get('vus') || [], all = shuffle(deck(opts.theme)), fresh = all.filter(x => !used.includes(x)); // ceux déjà vus passent en dernier
  F = { list: [...fresh, ...all.filter(x => used.includes(x))], i: 0, done: [], end: 0, armed: false, busy: false, stage: 'pose', run: ++epoch };
  $('turn').className = ''; show('tilt'); let left = 4; const run = F.run;
  const count = () => { if (F?.run !== run) return; if (!left) return begin(); paint(String(left), 'Colle le téléphone sur ton front, écran vers tes amis.'); fx.play('tap'); left--; timer = setTimeout(count, 1000); }; clearTimeout(timer); count();
}
function begin() { F.stage = 'jeu'; F.end = Date.now() + opts.time * 1000; card(); clearInterval(timer); timer = setInterval(clock, 200); }
const left = () => Math.max(0, Math.ceil((F.end - Date.now()) / 1000));
function paint(big, small = '') {
  const top = el('div', 'top'), x = el('button', 'icon'), b = el('div', 'big pop', big), row = el('div', 'row'); x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>'; x.setAttribute('aria-label', 'Arrêter'); x.onclick = () => F.stage === 'jeu' ? finish() : stop();
  top.append(x, el('span', 'clock', F.stage === 'jeu' ? left() : ''), el('span', '', F.stage === 'jeu' ? F.done.filter(d => d.ok).length : '')); b.style.setProperty('--c', Math.max(4, ...big.split(/[ -]/).map(w => w.length)) + 1); if (small) b.append(el('small', '', small));
  if (F.stage === 'jeu') { row.append(btn('Passer', () => mark(false)), btn('Trouvé !', () => mark(true), 'main')); } $('turn').replaceChildren(top, b, row);
}
function card() { F.busy = false; $('tilt').className = 'screen'; if (F.i >= F.list.length) return finish(); paint(F.list[F.i]); }
function mark(ok) {
  if (!F || F.stage !== 'jeu' || F.busy) return; F.busy = true; F.armed = false; F.done.push({ t: F.list[F.i++], ok }); $('tilt').className = 'screen ' + (ok ? 'ok' : 'no'); paint(ok ? 'Trouvé !' : 'Passé'); fx.play(ok ? 'hit' : 'splash'); try { navigator.vibrate?.(ok ? 60 : 25); } catch { /* rien */ }
  const run = F.run; setTimeout(() => { if (F?.run === run && F.stage === 'jeu') card(); }, 700);
}
function clock() { if (!F) return; const s = left(), c = $('turn').querySelector('.clock'); if (c && c.textContent !== String(s)) { c.textContent = s; if (s <= 5 && s) fx.play('tap'); } if (!s) finish(); }
function stop() { clearTimeout(timer); clearInterval(timer); F = null; epoch++; lock?.release?.().catch?.(() => {}); lock = null; $('tilt').className = 'screen'; goHome(); }
function finish() {
  if (!F || F.stage === 'fin') return; clearInterval(timer); if (!F.busy && F.list[F.i]) F.done.push({ t: F.list[F.i], ok: false }); F.stage = 'fin'; lock?.release?.().catch?.(() => {}); lock = null; const n = F.done.filter(d => d.ok).length; fx.play('win'); try { navigator.vibrate?.([80, 60, 80]); } catch { /* rien */ }
  store.set('vus', [...F.done.map(d => d.t), ...(store.get('vus') || [])].slice(0, 200)); $('scoreTitle').textContent = n ? `${n} trouvé${n > 1 ? 's' : ''} !` : 'Aucun trouvé'; $('tilt').className = 'screen';
  $('results').replaceChildren(...F.done.map(d => { const l = el('li'); l.append(el('span', '', d.t), el('b', d.ok ? 'o' : 'n', d.ok ? 'Trouvé' : 'Raté')); return l; })); $('results').scrollTop = 0; show('score');
}
$('go').onclick = $('again').onclick = launch;
// Tête penchée vers le sol : trouvé. Vers le plafond : passé. Il faut se redresser entre deux personnages.
addEventListener('deviceorientation', e => {
  if (!F || F.stage === 'fin' || e.beta === null || e.gamma === null) return; const o = pose(e.beta, e.gamma);
  if (Math.abs(o.haut) < .4) { // droit : on tourne aussi le texte dans le sens de la lecture, même si la rotation de l'écran est bloquée
    F.armed = true; const want = innerWidth > innerHeight ? '' : o.x > .6 ? 'r' : o.x < -.6 ? 'l' : o.y > .6 ? '' : $('turn').className; if ($('turn').className !== want) $('turn').className = want;
  } else if (F.armed && F.stage === 'jeu' && Math.abs(o.haut) > .68) mark(o.haut < 0);
});

start({ rules, id: 'front', title: 'Qui suis-je ?', store, players: MAX, min: MIN, onRound, resumeBot: () => store.set('bot', null), onHome() { epoch++; G = null; F = null; sending = false; clearInterval(timer); clearTimeout(timer); } });
