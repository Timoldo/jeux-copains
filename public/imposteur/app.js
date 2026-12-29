import rules from './aide.js';
import { MIN, MAX, LOCAL, LONG, impostors, replay, local, betrays, tidy, won } from './regles.js';
import { avatar } from './images.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, say, room, spy, nameOf, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';

const store = makeStore('imposteur-');
const EYE = '<svg viewBox="0 0 24 24"><path d="M2 12q10-13 20 0-10 13-20 0z"/><circle cx="12" cy="12" r="3"/></svg>', SHUT = '<svg viewBox="0 0 24 24"><path d="M2 11q10 10 20 0M6 15l-2 3M12 16.500V20M18 15l2 3"/></svg>';
// Partie : { me (null sur un seul téléphone), n, seed, moves, st = état déduit, pick = suspect choisi, hide = mot caché,
//            seen = votes déjà montrés, reveal = vote à l'écran, names? (un seul téléphone), peek, open }
let G = null, epoch = 0, timer = 0, sending = false, curtain = 0, away = {};
const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const btn = (text, fn, main) => { const b = el('button', 'btn' + (main ? ' main' : ''), text); b.type = 'button'; b.onclick = fn; return b; };
const face = p => { const t = document.createElement('template'); t.innerHTML = avatar(p); return t.content.firstChild; };
const name = p => G.names ? G.names[p] : p === G.me ? 'Toi' : nameOf(p), real = p => G.names ? G.names[p] : nameOf(p);
const of = p => (/^[aeiouyhàâéèêîôû]/i.test(name(p)) ? 'd’' : 'de ') + name(p), here = p => G.names ? 'on' : room?.data?.presence?.[p];
const seats = () => Array.from({ length: G.n }, (_, p) => p), many = () => impostors(G.n) > 1;
const list = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l.at(-1) : l[0] || '';
const canVote = () => G.st.phase === 'v' && (G.names || (!sending && G.st.wait.includes(G.me)));

/* ---------- affichage ---------- */
function word() {
  const st = G.st; $('word').hidden = !!G.names || st.over; $('both').hidden = !st.over;
  if (st.over) { const card = (t, w) => { const d = el('div'); d.append(el('small', '', t), el('b', '', w)); return d; }; return $('both').replaceChildren(card('Mot des innocents', st.good), card(many() ? 'Mot des imposteurs' : 'Mot de l’imposteur', st.odd)); }
  if (G.names) return;
  $('word').innerHTML = G.hide ? SHUT : EYE; $('word').prepend(el('small', '', G.hide ? 'Touche pour voir ton mot' : 'Ton mot'), ...(G.hide ? [] : [el('b', '', st.words[G.me])]));
}
function rows() {
  const st = G.st, box = $('list'), write = st.mode === 'e' || st.over, top = box.scrollTop, vote = canVote();
  box.className = (write ? 'write' : '') + (vote ? ' vote' : '') + (G.n < 6 ? ' few' : '') + (st.over ? ' end' : '');
  box.replaceChildren(...st.order.map(p => {
    const b = el('button'), who = el('span', 'who', name(p)); b.type = 'button'; b.dataset.p = p; b.append(face(p), who);
    if (st.over) { // fin : votes et rôles
      const v = st.log.filter(l => p in l.votes).map(l => l.votes[p] === null ? 'personne' : real(l.votes[p])); const gone = st.log.find(l => l.out === p);
      b.append(el('span', 'said', G.names ? gone ? `Sorti au tour ${gone.tour + 1}` : 'Jamais sorti' : v.length ? 'A voté : ' + v.join(', ') : ''), el('span', 'tag ' + (st.bad[p] ? 'bad' : 'ok'), st.bad[p] ? 'Imposteur' : 'Innocent')); return b;
    }
    if (write) { const said = el('span', 'said'); for (const c of st.clues.filter(c => c.p === p)) { if (said.firstChild) said.append(' · '); said.append(el(c.tour === st.tour ? 'span' : 'i', '', c.text ?? '(passé)')); } b.append(said); }
    const side = write ? who : b; // à l'écrit, l'étiquette va sous le nom pour laisser la place à l'indice
    if (st.out[p]) { b.classList.add('out'); side.append(el('span', 'tag' + (st.bad[p] ? ' bad' : ''), st.bad[p] ? 'Imposteur' : 'Innocent')); }
    else if (st.phase === 'i' && st.player === p) { b.classList.add('now'); if (!write) b.append(el('span', 'tag ok', 'parle')); }
    else if (st.phase === 'i' && !G.names && !write && st.clues.some(c => c.p === p && c.tour === st.tour && c.text !== null)) b.append(el('span', 'tag', 'a parlé'));
    else if (st.phase === 'i' && G.names) { b.classList.add('can'); b.append(el('span', 'tag', st.queue[0] === p ? 'commence' : `n° ${st.queue.indexOf(p) + 1}`)); }
    else if (st.phase === 'v') { if (p in st.votes) { const t = el('span', 'tag ok', '✓'); t.setAttribute('aria-label', 'a voté'); side.append(t); } if (vote && p !== G.me) b.classList.add('can'); if (G.pick === p) { b.classList.add('pick'); b.setAttribute('aria-pressed', true); } }
    if (here(p) === 'left' && !st.out[p]) { b.classList.add('out'); side.append(el('span', 'tag', 'absent')); }
    return b;
  }));
  box.scrollTop = top; if (st.phase === 'i' && st.player !== null && G.at !== st.count) { G.at = st.count; box.querySelector('.now')?.scrollIntoView({ block: 'nearest' }); }
}
function act() {
  const st = G.st, mine = st.player === G.me && !G.names, out = !G.names && st.out[G.me];
  const key = [epoch, st.phase, st.tour, mine, out, sending, st.over || st.phase === 'v' ? G.pick + '|' + st.wait.map(name) : st.player !== null ? name(st.player) : '', st.phase === 'm' ? name(0) : ''].join('/');
  if (G.key === key) return; G.key = key; // ne pas effacer un indice en train d'être tapé
  const box = $('act'), put = (...l) => box.replaceChildren(...l);
  if (st.over) {
    const bad = seats().filter(p => st.bad[p]), row = el('div', 'row'); row.append(...(G.names ? [btn('Rejouer', () => again(G.names), 1), btn('Menu', goHome)] : [btn('Revanche', rematch, 1), btn('Menu', leaveRoom)]));
    const me = !G.names && st.bad[G.me], rest = bad.filter(p => p !== G.me).map(name);
    return put(el('p', '', me ? rest.length ? `Les imposteurs, c’était toi et ${rest[0]} !` : 'L’imposteur, c’était toi !' : bad.length > 1 ? `Les imposteurs étaient ${list(rest)}.` : `L’imposteur était ${rest[0]}.`), row);
  }
  if (st.phase === 'm') {
    if (G.me) return put(el('p', '', `${name(0)} choisit : indices à l’écrit ou à l’oral.`));
    const d = el('div', 'two'), way = (id, t, s) => { const b = el('button', 'way'); b.id = id; b.append(el('b', '', t), s); b.onclick = () => send('m' + id[4]); return b; };
    d.append(way('way-e', 'À l’écrit', 'On tape ses indices'), way('way-o', 'À l’oral', 'En appel ou côte à côte')); return put(el('p', '', 'Comment donner les indices ?'), d);
  }
  if (st.phase === 'i') {
    if (G.names) return put(el('p', '', 'Chacun décrit son mot à voix haute, sans le dire. Touche ton nom pour revoir ton mot.'), btn('Passer au vote', () => step('d'), 1));
    if (!mine) return put(el('p', '', out ? 'Tu es hors jeu : tu regardes la suite.' : st.mode === 'e' ? `${name(st.player)} cherche un indice…` : `Écoute bien ${name(st.player)}.`));
    if (st.mode === 'o') { const b = btn('J’ai parlé', () => send('p' + st.tour), 1); b.disabled = sending; return put(el('p', '', 'Décris ton mot à voix haute, sans le dire.'), b); }
    const f = el('form'), i = el('input'), b = el('button', 'btn main', 'Envoyer'), msg = el('p', '', 'Décris ton mot en quelques mots, sans le dire.'); msg.setAttribute('role', 'alert');
    Object.assign(i, { id: 'clue', maxLength: LONG, placeholder: 'Ton indice', autocomplete: 'off', enterKeyHint: 'send', disabled: sending }); i.setAttribute('aria-label', 'Ton indice'); b.disabled = sending; f.append(i, b);
    f.onsubmit = e => { e.preventDefault(); const t = tidy(i.value); if (!t) return i.focus(); if (betrays(t, st.words[G.me])) { msg.textContent = 'Oups, ton mot est dedans ! Trouve une autre façon de le dire.'; msg.className = 'oops'; return; } i.blur(); send(`i${st.tour}.${t}`); };
    return put(msg, f);
  }
  if (G.names) { const b = btn(G.pick === null ? 'Éliminer…' : `Éliminer ${name(G.pick)}`, () => step('x' + G.pick), 1); b.disabled = G.pick === null; return put(el('p', '', 'Comptez jusqu’à trois et montrez un suspect !'), b, btn('Égalité, personne ne sort', () => step('x-'))); }
  if (canVote()) { const b = btn(G.pick === null ? 'Touche un suspect' : `Voter contre ${name(G.pick)}`, () => send(`v${st.tour}.${G.pick}`), 1); b.id = 'cast'; b.disabled = G.pick === null; return put(b); }
  const slow = st.wait.filter(p => p !== G.me).map(name); put(el('p', '', (out ? 'Tu es hors jeu : tu ne votes pas. ' : '') + (slow.length ? slow.length > 3 ? `Encore ${slow.length} votes à venir.` : `On attend encore : ${list(slow)}.` : 'Un instant…')));
}
function title() {
  const st = G.st; if (st.over) return !G.names && won(st, G.me) ? 'Victoire !' : st.win === 'innocents' ? 'Les innocents gagnent' : many() ? 'Les imposteurs gagnent' : 'L’imposteur gagne';
  if (st.phase === 's') return `Joueur ${st.seen + 1} sur ${G.n}`; if (st.phase === 'v') return st.bad.filter((b, p) => b && !st.out[p]).length > 1 ? 'Qui sont les imposteurs ?' : 'Qui est l’imposteur ?';
  if (st.phase === 'm') return G.me ? 'Ça va commencer' : 'À toi de choisir'; if (G.names) return `Tour ${st.tour + 1} : les indices`;
  return st.player === G.me ? st.mode === 'e' ? 'À toi : un indice' : 'À toi de parler' : `Au tour ${of(st.player)}`;
}
// Rideau : passage du téléphone, ou résultat d'un vote.
function cover() {
  const st = G.st, look = G.names ? st.phase === 's' ? st.seen : G.peek : null;
  if (look !== null && look !== undefined && !G.reveal) {
    const key = `s${look}.${!!G.open}`; if (G.cover === key) return; G.cover = key; const done = () => { G.open = false; if (st.phase === 's') step('s'); else { G.peek = null; draw(); } };
    const l = G.open ? [face(look), el('p', '', `Le mot ${of(look)}`), el('div', 'secret', st.words[look]), el('p', '', 'Retiens-le bien, et ne montre rien.'), btn('C’est bon, cacher', done, 1)]
      : [face(look), el('h2', '', `Passe le téléphone à ${name(look)}`), el('p', '', `${name(look)}, vérifie que personne ne regarde.`), btn('Voir mon mot', () => { G.open = true; fx.play('tap'); draw(); }, 1), ...(st.phase === 's' ? [] : [btn('Annuler', done)])];
    $('cover').replaceChildren(...l); $('cover').hidden = false; $('cover').scrollTop = 0; return;
  }
  const r = G.reveal; if (!r) { G.cover = ''; $('cover').hidden = true; $('cover').replaceChildren(); return; }
  if (G.cover === 'r' + r.tour) return; G.cover = 'r' + r.tour; const votes = el('ul', 'votes'), by = q => st.order.filter(p => p in r.votes && r.votes[p] === q);
  for (const q of [...seats().filter(q => by(q).length).sort((a, b) => by(b).length - by(a).length), ...(by(null).length ? [null] : [])]) { const l = el('li'); l.append(el('b', '', q === null ? 'Pas de vote' : `Contre ${q === G.me ? 'toi' : name(q)}`), ` : ${by(q).map(name).join(', ')}`); votes.append(l); }
  const go = btn(st.over ? 'Voir la fin' : 'Continuer', lift, 1); go.id = 'lift';
  $('cover').replaceChildren(...(r.out === null ? [el('h2', '', 'Égalité !'), el('p', '', 'Personne ne sort. On refait un tour d’indices.')] : [face(r.out), el('h2', '', r.out === G.me ? 'Tu sors du jeu' : `${name(r.out)} sort du jeu`), el('div', 'stamp' + (st.bad[r.out] ? ' bad' : ''), st.bad[r.out] ? 'Imposteur' : 'Innocent')]), ...(votes.firstChild ? [votes] : []), go); $('cover').hidden = false; $('cover').scrollTop = 0;
}
function lift() { clearTimeout(curtain); G.reveal = null; fx.play('tap'); draw(); ending(); }
function draw() { if (!G) return; if (!canVote() || G.st.out[G.pick]) G.pick = null; word(); rows(); act(); cover(); say(title()); }

/* ---------- jouer ---------- */
const state = moves => G.names ? local(G.n, G.seed, moves) : replay(G.n, G.seed, moves);
// Plusieurs joueurs écrivent en même temps : si le numéro est pris, on réessaie avec le suivant tant que le coup a un sens.
async function send(v) {
  if (sending || !G || G.names) return; const run = epoch; sending = true; fx.play('tap'); draw();
  for (let k = 0; k < 40; k++) {
    const i = G.moves.length; if (state([...G.moves, { p: G.me, v }]).count === G.st.count) break;
    const ok = await room.link.move(G.round, i, v); if (run !== epoch) return;
    if (ok || (G.moves[i]?.p === G.me && G.moves[i].v === v) || (spy && !spy.hands)) break; await wait(30 + Math.random() * 120); if (run !== epoch) return;
  }
  sending = false; draw();
}
function step(v) { G.moves.push(v); fx.play('tap'); update(); }
function update() {
  const old = G.st, st = G.st = state(G.moves); if (old && old.count !== st.count) G.since = Date.now();
  if (G.names) store.set('bot', st.over ? null : { names: G.names, seed: G.seed, moves: G.moves });
  if (st.log.length > G.seen) { // un vote vient de se finir : on montre le résultat
    G.reveal = st.log.at(-1); fx.play('hit'); clearTimeout(curtain); const run = epoch; if (!G.names) curtain = setTimeout(() => { if (run === epoch && G.reveal) lift(); }, 12000);
    if (st.over && !G.names && !spy && !G.counted) { G.counted = true; const id = G.seed; if (store.get('compte') !== id) { store.set('compte', id); resultat(won(st, G.me)); } }
  } else if (old && !G.names && st.phase === 'i' && st.player === G.me && old.player !== G.me) fx.play('turn'); else if (old && old.count !== st.count) fx.play('tap');
  if (st.log.length < G.seen) G.reveal = null; G.seen = st.log.length; draw();
}
function ending() { if (G.st.over && !G.ended) { G.ended = true; fx.play(G.names || won(G.st, G.me) ? 'win' : 'lose'); } }
$('word').onclick = () => { if (!G) return; G.hide = !G.hide; fx.play('tap'); word(); };
$('list').onclick = e => {
  const p = +(e.target.closest('button')?.dataset.p ?? NaN), st = G?.st; if (!st || Number.isNaN(p) || st.over || st.out[p]) return;
  if (canVote() && p !== G.me) { G.pick = G.pick === p ? null : p; fx.play('tap'); draw(); } else if (G.names && st.phase === 'i') { G.peek = p; G.open = false; fx.play('tap'); draw(); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && G?.open) { G.open = false; draw(); } }); // le mot ne reste pas affiché
// Un joueur parti, ou coupé depuis une minute, ne bloque personne : le premier présent passe pour lui.
function tick() {
  if (!G || G.names || !room?.online || G.st.over || (spy && !spy.hands)) return; const now = Date.now();
  for (const p of seats()) if (here(p) === 'off') away[p] ??= now; else delete away[p];
  if (sending) return; const rank = seats().filter(p => p < G.me && here(p) === 'on').length; if (now - G.since < 1500 + rank * 1500) return;
  const p = G.st.wait.find(p => p !== G.me && (here(p) === 'left' || (here(p) === 'off' && now - away[p] > 60000))); if (p !== undefined) send(`a${G.st.tour}.${G.st.phase}.${p}`);
}
function startGame(g) {
  epoch++; sending = false; clearInterval(timer); clearTimeout(curtain); away = {};
  G = { me: null, pick: null, hide: false, reveal: null, peek: null, open: false, since: Date.now(), ...g }; const st = state(G.moves); G.seen = st.log.length; G.ended = G.counted = st.over;
  if (G.names) { $('talk').hidden = true; $('versus').textContent = 'Un seul téléphone'; } else timer = setInterval(tick, 500);
  $('list').scrollTop = 0; show('game'); update();
}

/* ---------- un seul téléphone ---------- */
const field = i => { const l = el('label'), n = el('input'); Object.assign(n, { maxLength: 14, placeholder: `Joueur ${i + 1}`, autocapitalize: 'words', enterKeyHint: 'next' }); n.setAttribute('aria-label', `Prénom ${i + 1}`); l.append(face(i), n); return l; };
const inputs = () => [...$('fields').querySelectorAll('input')], grow = () => { while (inputs().length < 4 || (inputs().length < LOCAL && inputs().at(-1).value.trim())) $('fields').append(field(inputs().length)); };
$('local').onclick = () => { const old = store.get('noms') || []; $('fields').replaceChildren(); $('namesMsg').textContent = ''; for (const n of old.slice(0, LOCAL)) { const f = field(inputs().length); f.querySelector('input').value = n; $('fields').append(f); } grow(); show('guests'); };
$('fields').oninput = () => { $('namesMsg').textContent = ''; grow(); }; $('guestsBack').onclick = goHome;
$('fields').onkeydown = e => { if (e.key !== 'Enter' || !e.target.value.trim()) return; const l = inputs(), next = l[l.indexOf(e.target) + 1]; if (next) { e.preventDefault(); next.focus(); } };
$('names').onsubmit = e => {
  e.preventDefault(); const l = inputs().map(i => tidy(i.value)).filter(Boolean), twin = l.find((n, i) => l.some((m, k) => k < i && m.toLowerCase() === n.toLowerCase()));
  if (l.length < MIN || twin) { $('namesMsg').textContent = twin ? `Il y a deux « ${twin} » : ajoute une initiale.` : 'Il faut au moins 3 prénoms.'; return; }
  document.activeElement?.blur(); store.set('noms', l); again(l);
};
function again(names) { // la suite des manches est gardée : une paire ne revient qu'après toutes les autres
  const s = store.get('serie') || { id: 'tel' + Math.random().toString(36).slice(2), k: -1 }; s.k++; store.set('serie', s); startGame({ names, n: names.length, seed: `${s.id}-${s.k}`, moves: [] });
}
function resumeLocal(b) { if (b?.names?.length >= MIN && Array.isArray(b.moves)) startGame({ names: b.names, n: b.names.length, seed: b.seed, moves: b.moves }); else store.set('bot', null); }

/* ---------- à distance ---------- */
function onRound({ first, round, me, players, moves }) {
  if (first) return startGame({ me, n: players, round, seed: `${room.code}-${round}`, moves });
  G.moves = moves; update();
}
// Le clavier du téléphone réduit la place : on serre l'écran au-dessus.
const vv = window.visualViewport, fit = () => { const k = vv.height < innerHeight - 80, s = $('game').style; s.height = k ? vv.height + 'px' : ''; s.top = k ? vv.offsetTop + 'px' : ''; s.bottom = k ? 'auto' : ''; $('game').classList.toggle('kb', k && vv.height < 360); };
vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);
start({ rules, id: 'imposteur', title: 'L\'imposteur', store, players: MAX, min: MIN, onRound, resumeBot: resumeLocal, onHome() { epoch++; G = null; sending = false; clearInterval(timer); clearTimeout(curtain); } });
