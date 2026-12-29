import rules from './aide.js';
import { MIN, MAX, LOCAL, TEXTE, replay, propre } from './regles.js';
import { IDEES, panier } from './idees.js';
import { cadran, carton, pion, ton } from './images.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, closeSheet, say, bubble, room, spy, nameOf, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';

const store = makeStore('dix-');
// Partie : { me, n, starter, seed, round, moves, st = état déduit, seen = tours déjà révélés, draft = brouillon du juge, local?, names?, open? }
// local : un seul téléphone. `open` = le bon joueur a le téléphone en main ; me = ce joueur.
let G = null, epoch = 0, timer = 0, sending = false;
const el = (tag, cls = '', ...kids) => { const e = document.createElement(tag); e.className = cls; e.append(...kids); return e; };
const btn = (text, fn, cls = '') => { const b = el('button', 'btn ' + cls, text); b.type = 'button'; b.onclick = fn; return b; };
const all = () => Array.from({ length: G.n }, (_, i) => i), others = () => all().filter(p => p !== G.me);
const real = p => G.local ? G.names[p] : nameOf(p), name = p => !G.local && p === G.me ? 'Toi' : real(p);
const et = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' et ' + l.at(-1) : l[0] || '';
const here = p => G.local ? 'on' : room?.data?.presence?.[p];
const pts = x => `${x} point${x > 1 ? 's' : ''}`;

/* ---------- morceaux d'écran ---------- */
const debut = fem => `C’est ${fem ? 'une' : 'un'} 10 mais…`;
const phrase = (t, who) => { const oral = !t.text; return el('div', 'phrase' + (oral ? ' oral' : t.text.length > 70 ? ' long' : ''), el('small', '', debut(t.fem)), el('p', '', oral ? who : t.text)); };
// carton secret : se retourne au toucher
function secret(note, open, seen) {
  const b = el('button', 'secret'); b.type = 'button';
  const paint = () => {
    b.classList.toggle('open', open); b.setAttribute('aria-pressed', open); if (open) seen?.();
    b.replaceChildren(open ? carton(note) : carton('?'), el('span', '', ...(open ? [el('b', '', 'Ta note secrète'), 'Touche pour la cacher'] : [el('b', '', 'Ta note est cachée'), 'Touche pour la voir'])));
  };
  b.onclick = () => { open = !open; fx.play('tap'); paint(); }; paint(); return b;
}
function people() {
  const st = G.st, view = G.view?.[0]; $('people').hidden = view === 'r' || (G.local && view !== 'q' && view !== 'j' && view !== 'P'); $('people').dataset.n = G.n;
  $('people').replaceChildren(...all().map(p => {
    const judge = !st.over && st.judge === p && st.phase !== 'm', ok = st.phase === 'g' && st.guesses[p] !== null;
    const e = el('span', (judge ? 'judge ' : '') + (ok ? 'ok ' : '') + (here(p) === 'left' ? 'gone' : ''), pion(p, real(p)), el('u', '', name(p)), el('b', '', st.scores[p]));
    e.setAttribute('aria-label', `${name(p)} : ${pts(st.scores[p])}${judge ? ', juge' : ok ? ', a répondu' : ''}`); return e;
  }));
}

/* ---------- les écrans ---------- */
const VIEWS = {
  // façon de jouer, choisie par le premier joueur
  m() {
    const card = (v, title, text) => { const b = el('button', 'choice', carton(v === 'mE' ? 'crayon' : 'micro'), el('span', '', el('b', '', title), text)); b.dataset.v = v; b.onclick = () => send(v); return b; };
    return [el('p', 'lead', 'Comment voulez-vous jouer ?'), card('mE', 'À l’écrit', 'Le juge tape sa phrase, tout le monde la lit.'), card('mO', 'À l’oral', 'Le juge la dit à voix haute, en appel ou côte à côte.')];
  },
  M: () => [carton('micro', 'big'), el('p', 'lead wait', `${real(0)} choisit la façon de jouer…`)],
  // le juge prépare sa phrase
  j() {
    const st = G.st, d = G.draft?.turn === st.turn ? G.draft : G.draft = { turn: st.turn, text: '', fem: false, idea: null }, hide = G.local || st.oral;
    const box = el('textarea'), idea = el('p', 'idea'), go = btn(st.oral ? 'C’est dit' : 'Envoyer', () => { if (d.seen) send(`s${st.turn}.${d.fem ? 'e' : 'u'}.${st.oral ? '' : propre(box.value)}`); }, 'main');
    go.id = 'sayIt'; const pron = () => d.fem ? 'elle' : 'il', check = () => { go.disabled = !d.seen || (!st.oral && !propre(box.value)); };
    const hint = () => { idea.replaceChildren(...(d.idea ? [el('b', '', `${pron()} ${d.idea}`)] : ['Dis ta phrase à voix haute, sans jamais donner de chiffre. Puis touche « C’est dit ».'])); };
    const sex = [false, true].map(f => { const b = el('button', '', f ? 'une' : 'un'); b.type = 'button'; b.onclick = () => { d.fem = f; fx.play('tap'); if (/^(il|elle)\b/i.test(box.value)) box.value = d.text = box.value.replace(/^(il|elle)\b/i, pron()); paint(); }; return b; });
    const paint = () => { sex.forEach((b, i) => b.setAttribute('aria-pressed', d.fem === !!i)); box.placeholder = `${pron()} range ses chaussettes par date d’achat`; hint(); check(); };
    box.maxLength = TEXTE; box.rows = 3; box.value = d.text; box.enterKeyHint = 'send'; box.autocomplete = 'off'; box.setAttribute('aria-label', 'Ta phrase');
    box.oninput = () => { d.text = box.value; check(); }; box.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (!go.disabled) go.click(); } };
    const card = secret(st.note, !hide, () => { d.seen = true; check(); });
    const help = btn('Une idée ?', () => {
      const l = IDEES[panier(st.note)]; d.at = d.at === undefined ? Math.floor(Math.random() * l.length) : (d.at + 7) % l.length; d.idea = l[d.at]; fx.play('tap');
      if (!st.oral) box.value = d.text = `${pron()} ${d.idea}`; paint();
    }); help.id = 'ideaBtn';
    paint(); return [card, el('div', 'sex', 'C’est ', el('span', '', ...sex), ' 10 mais…'), st.oral ? idea : box, el('div', 'row foot', help, go)];
  },
  J: () => [carton('micro', 'big'), el('p', 'lead wait', `${real(G.st.judge)} cherche un défaut…`), el('p', 'soft', `Tour ${G.st.turn + 1} sur ${G.st.total}`)],
  // deviner
  q() {
    const st = G.st, me = G.me; let v = null; const go = btn('Choisis une note', () => { if (v !== null) send(`g${st.turn}.${v}`, me); }, 'main foot'); go.id = 'vote'; go.disabled = true;
    const grid = el('div', 'notes', ...Array.from({ length: 11 }, (_, i) => { const b = carton(i, '', 'button'); b.type = 'button'; b.dataset.g = i; b.setAttribute('aria-pressed', false); b.onclick = () => { v = i; fx.play('tap'); for (const c of grid.children) c.setAttribute('aria-pressed', c === b); go.disabled = false; go.textContent = `Valider ${i}`; }; return b; }));
    return [phrase(st, `Écoute bien ${real(st.judge)}`), el('p', 'soft', `Quelle est la note ${de(real(st.judge))} ?`), grid, go];
  },
  // réponse envoyée, ou juge qui attend
  w() {
    const st = G.st, mine = st.judge === G.me;
    return [phrase(st, mine ? 'Tu l’as dit à voix haute' : `Écoute bien ${real(st.judge)}`), ...(mine ? [secret(st.note, false)] : st.guesses[G.me] === null ? [] : [carton(st.guesses[G.me], 'big'), el('p', 'lead', 'Ta réponse')]), el('p', 'soft wait', 'La note sera révélée quand tout le monde aura répondu.')];
  },
  // révélation
  r() {
    const t = G.st.log[G.show], st = G.st, last = st.over && G.show === st.log.length - 1, order = all().filter(p => p !== t.judge).sort((a, b) => t.points[b] - t.points[a] || a - b);
    const line = (p, what) => { const x = t.points[p], e = el('li', x ? 'win' : '', pion(p, real(p)), el('u', '', name(p)), what, el('b', '', x ? '+' + x : '0')); return e; };
    const go = btn(last ? 'Voir le classement' : !G.local && st.judge === G.me ? 'À ton tour d’être juge' : 'Continuer', () => { fx.play('tap'); if (last) return finish(); G.seen = G.show + 1; G.open = false; draw(); }, 'main foot'); go.id = 'next';
    return [phrase(t, `La note ${de(real(t.judge))}`), cadran(t.note, order.filter(p => t.guesses[p] !== null).map(p => ({ p, v: t.guesses[p], name: real(p) }))),
      el('ul', 'results', line(t.judge, el('i', 'tag', 'juge')), ...order.map(p => line(p, el('i', '', t.guesses[p] ?? '–')))), go];
  },
  // un seul téléphone : on se le passe
  P() {
    const p = G.me, judge = p === G.st.judge;
    return [pion(p, real(p), 'huge'), el('p', 'lead', 'Passe le téléphone à'), el('h2', 'who', real(p)), el('p', 'soft', judge ? 'Tu es juge : ta note secrète t’attend.' : 'À toi de deviner la note, en secret.'), btn(judge ? 'C’est moi, voir ma note' : 'C’est moi, je réponds', () => { fx.play('turn'); G.open = true; draw(); }, 'main foot')];
  },
  R: () => [carton('?', 'big'), el('p', 'lead', 'Tout le monde a répondu !'), el('p', 'soft', 'Posez le téléphone au milieu, bien visible.'), btn('Révéler la note', () => { G.open = true; draw(); }, 'main foot')],
};
const de = t => (/^[aeiouyhàâéèêîôû]/i.test(t) ? 'd’' : 'de ') + t;
function mood(t) { // une phrase selon la réussite
  const d = t.guesses.filter(v => v !== null).map(v => Math.abs(v - t.note)); if (!d.length) return 'Personne n’a répondu';
  return d.every(x => !x) ? 'Tout le monde a trouvé !' : d.includes(0) ? 'Dans le mille !' : d.includes(1) ? 'Tout près !' : d.includes(2) ? 'Pas loin…' : 'Complètement à côté !';
}
function view() { // quel écran montrer maintenant
  const st = G.st; G.show = st.log.findIndex((t, i) => i >= G.seen && !t.skipped);
  if (G.show >= 0) return G.local && !G.open ? 'R' : 'r'; if (st.over) return 'o'; if (st.phase === 'm') return G.me ? 'M' : 'm';
  if (G.local) { G.me = st.phase === 's' ? st.judge : all().map(k => (st.judge + k) % G.n).find(p => p !== st.judge && st.guesses[p] === null); if (!G.open) return 'P'; return st.phase === 's' ? 'j' : 'q'; }
  return st.phase === 's' ? st.judge === G.me ? 'j' : 'J' : st.judge === G.me || st.guesses[G.me] !== null || st.out[G.me] ? 'w' : 'q';
}
function draw() {
  const st = G.st, v = view(), key = `${v}${v === 'r' || v === 'R' ? G.show : st.turn}.${G.local ? G.me : ''}`, slow = others().filter(p => p !== st.judge && st.guesses[p] === null && !st.out[p]);
  const fresh = key !== G.view; G.view = key; people();
  if (v === 'o') { if (fresh) finish(); return; }
  if (fresh) {
    $('panel').className = 'v-' + v; $('panel').replaceChildren(...VIEWS[v]()); $('panel').scrollTop = 0;
    if (v === 'r') { fx.play('tap'); const run = epoch, t = st.log[G.show]; wait(1500).then(() => { if (run !== epoch || G.view !== key) return; say(mood(t)); G.told = key; fx.play(G.local || t.points[G.me] ? 'win' : 'turn'); }); }
  }
  say({ m: 'À toi de choisir', M: 'Bientôt prêts', j: G.local ? `${real(G.me)}, tu es juge` : 'Tu es le juge', J: `Au tour ${de(real(st.judge ?? 0))}`, q: G.local ? `À toi, ${real(G.me)}` : 'Devine la note', w: slow.length > 2 ? `On attend ${slow.length} réponses…` : `On attend ${et(slow.map(real))}…`, P: `Tour ${st.turn + 1} sur ${st.total}`, R: 'Suspense…' }[v] ?? (G.told === key ? mood(st.log[G.show]) : 'Et la note est…'));
}

/* ---------- jouer ---------- */
// À distance, plusieurs joueurs écrivent en même temps : si le numéro est déjà pris, on réessaie avec le suivant,
// tant que le coup a encore un sens.
async function send(v, p = G?.me) {
  if (!G || (sending && v[0] === 'a')) return; const run = epoch, valid = () => replay(G.n, G.starter, G.seed, [...G.moves, { p, v }]).count > G.st.count;
  if (!valid()) return; if (v[0] !== 'a') fx.play('tap');
  if (G.local) { G.moves.push({ p, v }); G.open = false; return update(); }
  while (sending) { await wait(40); if (run !== epoch) return; } // un « absent » est en train de partir
  if (!valid()) return; sending = true;
  for (let k = 0; k < 40 && valid(); k++) {
    const ok = await room.link.move(G.round, G.moves.length, v); if (run !== epoch) return;
    if (ok || (spy && !spy.hands)) break; await wait(40 + Math.random() * 140); if (run !== epoch) return;
  }
  sending = false;
}
function update() {
  const old = G.st, st = G.st = replay(G.n, G.starter, G.seed, G.moves);
  if (!old || old.count !== st.count) G.since = Date.now();
  if (G.local) store.set('bot', st.over ? null : { names: G.names, starter: G.starter, seed: G.seed, moves: G.moves });
  if (old && !G.local) {
    for (const t of st.log.slice(old.log.length)) if (t.skipped) bubble(t.judge === G.me ? 'Ton tour a été sauté' : `${real(t.judge)} n’est pas là : tour sauté`);
    if (old.phase === 's' && st.phase === 'g' && st.judge !== G.me) fx.play('turn');
    // compté dès la fin, une seule fois, même si le tricheur rejoue le dernier coup
    if (st.over && !old.over && !spy && store.get('compte') !== G.seed) { store.set('compte', G.seed); resultat(st.rank[G.me] === 1); }
  }
  draw();
}
// Un joueur parti, coupé depuis une minute, ou resté sur l'ancienne partie ne bloque personne : le premier présent passe son tour.
const late = p => (room.data.want?.[p] || 0) < G.round;
const gone = p => here(p) === 'left' || Date.now() - (G.off[p] ?? Infinity) > 60000 || (late(p) && (G.st.missed[p] || Date.now() - G.begin > 30000));
function tick() {
  if (!G || G.local || !room?.online) return; const st = G.st;
  for (const p of others()) if (here(p) === 'off') G.off[p] ??= Date.now(); else delete G.off[p];
  const alone = others().every(p => here(p) === 'left');
  if (alone !== !!G.alone) { G.alone = alone; if (alone && !st.over) sheet('Tout le monde est parti', 'Tu peux attendre ici ou revenir au menu.', [['Attendre', null, 1], ['Menu', leaveRoom]]); else if ($('sheetTitle').textContent === 'Tout le monde est parti') closeSheet(); }
  if (st.over || sending || others().every(gone)) return;
  const p = (st.phase === 'm' ? [0] : st.phase === 's' ? [st.judge] : all().filter(q => q !== st.judge && st.guesses[q] === null && !st.out[q])).find(q => q !== G.me && gone(q)); if (p === undefined) return;
  const rank = others().filter(q => q < G.me && here(q) === 'on' && !late(q)).length;
  if (Date.now() - G.since > 1500 + rank * 1500) send(`a${st.turn}.${st.phase === 'm' ? 'm' : st.phase === 's' ? 'j' : p}`);
}
function finish() {
  const st = G.st, top = st.order.filter(p => st.rank[p] === 1), won = !G.local && st.rank[G.me] === 1, names = G.names;
  if (!G.ended) { G.ended = true; say('Classement final'); if (!G.back) fx.play(won || G.local ? 'win' : 'lose'); }
  sheet(top.length > 1 ? won ? 'Égalité' : 'Égalité en tête' : won ? 'Victoire !' : `${name(top[0])} gagne`, st.order.map(p => `${st.rank[p]}. ${name(p)} : ${pts(st.scores[p])}`).join('\n'), G.local ? [['Rejouer', () => newLocal(names), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}
function startGame(g) {
  epoch++; sending = false; clearInterval(timer); G = { since: Date.now(), begin: Date.now(), off: {}, seen: 0, ...g }; $('panel').replaceChildren(); $('panel').className = '';
  const st = replay(G.n, G.starter, G.seed, G.moves); G.back = st.over;
  G.seen = !st.over && st.phase === 's' ? Math.max(0, st.log.length - 1) : st.log.length; // au retour, on revoit la dernière révélation si la suite n'a pas commencé
  if (!G.local) timer = setInterval(tick, 500); show('game'); update();
}

// Le clavier du téléphone réduit la place : on serre l'écran au-dessus.
const vv = window.visualViewport, fit = () => { const k = vv.height < innerHeight - 80, s = $('game').style; s.height = k ? vv.height + 'px' : ''; s.top = k ? vv.offsetTop + 'px' : ''; s.bottom = k ? 'auto' : ''; $('game').classList.toggle('kb', k); };
vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit);

/* ---------- un seul téléphone ---------- */
const local = g => { $('talk').hidden = true; $('versus').textContent = 'Un seul téléphone'; startGame({ local: true, n: g.names.length, me: 0, ...g }); };
const newLocal = names => local({ names, starter: Math.floor(Math.random() * names.length), seed: 'local' + Math.random(), moves: [{ p: 0, v: 'mO' }] });
function row(value = '') {
  const i = el('input'), x = el('button', 'icon', '×'), r = el('div', '', el('span', 'pion'), i, x); x.type = 'button'; x.setAttribute('aria-label', 'Retirer ce joueur');
  i.maxLength = 14; i.value = value; i.autocomplete = 'off'; i.placeholder = 'Prénom'; i.setAttribute('aria-label', 'Prénom du joueur'); i.enterKeyHint = 'next';
  i.oninput = rows; i.onkeydown = e => { if (e.key !== 'Enter') return; e.preventDefault(); const next = r.nextElementSibling?.querySelector('input'); if (next) next.focus(); else if (i.value.trim()) add(); };
  x.onclick = () => { r.remove(); rows(); }; return r;
}
function rows() {
  const l = [...$('namesList').children]; l.forEach((r, p) => { r.firstChild.style.background = ton(p); r.firstChild.textContent = p + 1; r.lastChild.style.visibility = l.length > 2 ? '' : 'hidden'; });
  $('namesAdd').hidden = l.length >= LOCAL; $('namesMsg').textContent = '';
}
function add() { if ($('namesList').children.length >= LOCAL) return; const r = row(); $('namesList').append(r); rows(); r.querySelector('input').focus(); r.scrollIntoView({ block: 'nearest' }); }
$('local').onclick = () => { const l = store.get('noms') || []; while (l.length < 3) l.push(''); $('namesList').replaceChildren(...l.slice(0, LOCAL).map(row)); rows(); show('names'); };
$('namesBack').onclick = () => show('home'); $('namesAdd').onclick = add;
$('namesForm').onsubmit = e => {
  e.preventDefault(); const l = [...$('namesList').querySelectorAll('input')].map(i => propre(i.value)).filter(Boolean), msg = t => { $('namesMsg').textContent = t; };
  if (l.length < 2) return msg('Il faut au moins deux prénoms.'); if (new Set(l.map(t => t.toLowerCase())).size < l.length) return msg('Deux joueurs ont le même prénom.');
  document.activeElement?.blur(); store.set('noms', l); newLocal(l);
};

/* ---------- à distance ---------- */
function onRound({ first, round, me, players, starter, moves }) {
  if (first) return startGame({ me, n: players, round, starter, seed: `${room.code}-${round}`, moves });
  G.moves = moves; update();
}
start({ rules, id: 'dix', title: "C'est un 10 mais", store, players: MAX, min: MIN, onRound, resumeBot: local, onHome() { epoch++; G = null; sending = false; clearInterval(timer); } });
