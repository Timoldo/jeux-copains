import rules from './aide.js';
import { MIN, MAX, ERREURS, replay, lettres, cases, propre, coupMot, gagnant } from './regles.js';
import { hasard } from './mots.js';
import { dessine } from './dessin.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, say, room, spy, nameOf, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';
import { equipe, passer, bilan } from '../commun/passe.js';

const store = makeStore('pendu-'), CRAIE = '<svg viewBox="0 0 16 16"><path d="M3 10.500L10.500 3l2.500 2.500L5.500 13z" fill="#fff" stroke="#33241a" stroke-width=".9"/><path d="M3 10.500L5.500 13L2 14z" fill="#ffd968"/></svg>';
// Partie : { me, n, starter, moves, st = état affiché, vus = coups déjà montrés, brouillon = lettres tapées pour le mot entier (ou null), bot?, dur?, compte = victoire déjà notée }
let G = null, epoch = 0, timer = 0, sending = false;
const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const alone = () => G.bot || G.local, name = p => G.local ? G.names[p] : p === G.me ? 'Toi' : G.bot ? 'L’ordi' : nameOf(p), here = p => alone() ? 'on' : room?.data?.presence?.[p];
const de = p => (/^[aeiouyhàâéèêîôû]/i.test(name(p)) ? 'd’' : 'de ') + name(p);
const all = () => Array.from({ length: G.n }, (_, p) => p), real = () => replay(G.n, G.starter, G.moves);
const myTurn = () => !!G && !G.st.over && G.st.player === G.me && G.vus.length === G.moves.length && !sending;
const cle = m => m.p + m.v;

/* ---------- affichage ---------- */
function histoire() {
  const { last: l, mot, auto } = G.st, n = mot && lettres(mot).length; if (!l) return '';
  if (l.type === 'mot') return auto ? `Un mot pris au hasard : ${n} lettres.` : l.p === G.me ? 'Ton mot est prêt, à eux de deviner.' : `${name(l.p)} a choisi : ${n} lettres.`;
  if (l.type === 'passe') return `${name(l.p)} : absent, son tour passe.`;
  const qui = G.bot ? '' : name(l.p) + ' : ';
  return l.type === 'lettre' ? `${qui}${l.x}, ${l.bon ? 'oui !' : 'non.'}` : l.bon ? `${qui}c’est le bon mot !` : `${qui}${l.x}, raté.`;
}
function mot(avant) {
  const st = G.st, box = $('mot'); box.className = '';
  if (!st.mot) { box.removeAttribute('aria-label'); return box.replaceChildren(el('p', st.player === G.me ? '' : 'wait', G.bot || st.player === G.me ? '' : `${name(st.player)} choisit un mot…`)); }
  const l = cases(st), secret = G.me === st.choix && !G.bot, dit = G.brouillon; let k = 0;
  const mots = [[]]; for (const x of l) x.c === ' ' ? mots.push([]) : mots.at(-1).push(x);
  const poids = m => m.reduce((s, x) => s + (x.l ? 1 : .5), 0), long = Math.max(...mots.map(poids)), total = mots.reduce((s, m) => s + poids(m) + .5, 0), W = (box.clientWidth || 280) - 2;
  let c = Math.min(total < 10 ? 34 : total < 15 ? 27 : 22, W / long); if (c < 16) c = 19; box.style.setProperty('--c', Math.floor(c * 10) / 10 + 'px');
  box.replaceChildren(...mots.map(m => {
    const g = el('span', 'm');
    g.append(...m.map(x => {
      if (!x.l) return el('i', 's', x.c);
      if (x.vu) return el('i', 'l' + (avant && !avant.includes(x.l) ? ' neuf' : ''), x.c);
      if (st.over) return el('i', 'l ' + (st.trouve ? 'neuf' : 'rate'), x.c);
      if (dit !== null) { const i = k++; return el('i', i < dit.length ? 'l brouillon' : i === dit.length ? 'l ici' : 'l', dit[i] || ''); }
      return el('i', secret ? 'l cache' : 'l', secret ? x.c : '');
    })); return g;
  }));
  box.setAttribute('aria-label', secret || st.over ? `Le mot : ${st.mot}` : 'Le mot : ' + l.map(x => x.vu ? x.c : '_').join(' '));
}
const trous = () => cases(G.st).filter(x => !x.vu).length;
function gens() {
  $('people').hidden = !!G.bot; if (G.bot) return; const st = G.st;
  $('people').replaceChildren(...all().map(p => {
    const d = el('div', (st.player === p && !st.over ? 'tour ' : '') + (here(p) === 'left' ? 'parti' : '')); d.dataset.p = p; if (p === st.choix) { d.innerHTML = CRAIE; d.title = 'Choisit le mot'; }
    d.append(el('b', '', name(p))); return d;
  }));
}
function touches() {
  const st = G.st, mien = myTurn() && st.phase === 'g', but = st.mot ? lettres(st.mot) : ''; if (!mien) G.brouillon = null;
  const dit = G.brouillon; $('clavier').classList.toggle('attente', !mien);
  for (const b of $('clavier').children) {
    const k = b.dataset.k, essai = st.essais.includes(k); let off = !mien || essai || (dit !== null && dit.length >= trous());
    if (k.length > 1) { b.hidden = (k === 'mot') !== (dit === null); off = !mien || (k === 'ok' && dit?.length !== trous()); if (k === 'efface') b.firstChild.textContent = dit ? 'Effacer' : 'Annuler'; }
    else { b.classList.toggle('bon', essai && but.includes(k)); b.classList.toggle('faux', essai && !but.includes(k)); }
    b.setAttribute('aria-disabled', off);
  }
}
function titre() {
  const st = G.st; if (st.over) return;
  if (G.local) return say(st.phase === 'w' ? `${name(st.player)}, choisis un mot` : G.brouillon !== null ? 'Complète le mot' : `${name(st.player)}, une lettre !`);
  if (st.phase === 'w') return say(st.player === G.me ? 'À toi de choisir !' : `Au tour ${de(st.player)}`);
  say(st.player !== G.me ? `Au tour ${de(st.player)}` : G.brouillon !== null ? 'Complète le mot' : 'À toi, une lettre !');
}
function draw(avant, vite) {
  const st = G.st, choisir = st.phase === 'w' && st.player === G.me; gens(); touches(); titre();
  $('choisir').hidden = !choisir; $('ardoise').hidden = $('clavier').hidden = choisir; if (choisir) return;
  $('indice').textContent = st.indice ? `Indice : ${st.indice}` : ''; $('info').textContent = histoire();
  $('reste').replaceChildren(el('b', '', `${st.erreurs}/${ERREURS}`)); $('reste').setAttribute('aria-label', `${st.erreurs} erreurs sur ${ERREURS}`);
  $('rates').replaceChildren(...st.rates.slice(-6).map(x => el('li', '', x)));
  mot(avant); dessine($('dessin'), st.erreurs, { fin: st.over ? (st.trouve ? 'gagne' : 'perdu') : '', vite });
}

/* ---------- jouer ---------- */
const save = () => store.set('bot', { moves: G.moves, dur: G.dur, ...(G.local && { local: true, names: G.names, wins: G.wins, starter: G.starter }) });
// Le coup s'affiche aussitôt : Firebase nous le rend sans attendre le réseau. Si le serveur le refuse, onRound le retire.
function send(v) {
  if (!myTurn()) return; G.brouillon = null;
  if (alone()) { G.moves.push({ p: G.me, v }); save(); return pump(); }
  const run = epoch; sending = true; room.link.move(G.round, G.moves.length, v); setTimeout(() => { if (run === epoch && sending) { sending = false; touches(); } }, 80);
}
// montre les coups l'un après l'autre
async function pump() {
  if (G.busy) return; const run = epoch; G.busy = true;
  while (G.vus.length < G.moves.length) {
    const tard = G.moves.length - G.vus.length > 5, old = G.st; G.vus = G.moves.slice(0, tard ? undefined : G.vus.length + 1).map(cle);
    const st = replay(G.n, G.starter, G.moves.slice(0, G.vus.length)); sending = false; G.st = st; if (G.local && !st.over) G.me = st.player; if (st.count === old.count) { touches(); titre(); continue; }
    G.depuis = Date.now(); const l = st.last; draw(old.essais);
    if (!st.over) son(l, st);
    if (G.vus.length < G.moves.length) await wait(tard ? 0 : 650); if (run !== epoch) return;
  }
  G.busy = false; if (G.st.over) return finish();
  if (G.local && G.st.last?.type === 'mot') passer(name(G.me), 'Le mot est prêt !', G.n > 2 ? 'Vous pouvez tous regarder.' : '');
}
function son(l, st) { if (l.type === 'lettre' || l.type === 'essai') fx.play(l.bon ? 'turn' : 'splash'); else if (st.player === G.me) fx.play('turn'); }
async function finish(vite) {
  if (G.fini) return; G.fini = true; const run = epoch, st = G.st, moi = gagnant(st, G.me), dur = G.dur;
  if (alone()) store.set('bot', null);
  if (G.local) for (const p of all()) if (gagnant(st, p)) G.wins[p]++;
  if (!G.compte && !spy && !G.local) { G.compte = true; resultat(moi); }
  const title = G.local ? st.trouve ? `${name(st.par)} a trouvé !` : 'Pendu !' : moi ? 'Victoire !' : st.trouve ? 'Mot trouvé !' : 'Pendu !'; say(title); if (!vite) fx.play(moi || (G.local && st.trouve) ? 'win' : 'lose'); await wait(vite ? 500 : 2000); if (run !== epoch) return;
  const text = `Le mot était : ${st.mot}\n` + (st.trouve ? (st.par === G.me && !G.local ? 'Tu l’as trouvé' : `${name(st.par)} l’a trouvé`) + (st.erreurs ? ` avec ${st.erreurs} erreur${st.erreurs > 1 ? 's' : ''}.` : ' sans aucune erreur !') : moi ? 'Personne ne l’a trouvé.' : 'Dix erreurs, le dessin est fini.');
  if (G.local) { const { names, wins, starter } = G; return sheet(title, `${text}\n${bilan(names, wins)}`, [['Revanche', () => local({ names, wins, starter: (starter + 1) % names.length, moves: [] }), 1], ['Menu', goHome]]); }
  sheet(title, text, G.bot ? [['Rejouer', () => newBot(dur), 1], ['Menu', goHome]] : [['Revanche', rematch, 1], ['Menu', leaveRoom]]);
}

/* ---------- clavier ---------- */
for (const k of [...'AZERTYUIOPQSDFGHJKLMWXCVBN', 'mot', 'efface', 'ok']) {
  const b = el('button', { mot: 'tout', efface: 'large', ok: 'large', A: 'premier', Q: 'premier', W: 'premier', P: 'dernier', M: 'dernier' }[k] || ''); b.type = 'button'; b.dataset.k = k; b.append(el('span', '', { mot: 'Le mot…', efface: 'Annuler', ok: 'OK' }[k] || k)); $('clavier').append(b);
}
function touche(k) {
  if (!myTurn() || G.st.phase !== 'g') return; const b = $('clavier').querySelector(`[data-k="${k}"]`); if (!b || b.hidden || b.getAttribute('aria-disabled') === 'true') return;
  if (k === 'mot') G.brouillon = ''; else if (k === 'efface') G.brouillon = G.brouillon ? G.brouillon.slice(0, -1) : null;
  else if (k === 'ok') { let i = 0; const dit = G.brouillon; return send('m' + cases(G.st).filter(x => x.l).map(x => x.vu ? x.l : dit[i++]).join('')); }
  else if (G.brouillon !== null) G.brouillon += k; else return send('l' + k);
  fx.play('tap'); touches(); titre(); mot();
}
let vise = null, doigt = null;
const cible = b => { if (vise !== b) { vise?.classList.remove('vise'); vise = b; b?.classList.add('vise'); } };
const sous = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('#clavier button') || null;
$('clavier').onpointerdown = e => { if (doigt !== null && doigt !== e.pointerId) { const k = vise?.dataset.k; cible(null); if (k) touche(k); } doigt = e.pointerId; cible(sous(e)); };
addEventListener('pointermove', e => { if (e.pointerId === doigt) cible(sous(e)); });
addEventListener('pointerup', e => { if (e.pointerId !== doigt) return; const k = vise?.dataset.k; doigt = null; cible(null); if (k && G) touche(k); });
addEventListener('pointercancel', e => { if (e.pointerId === doigt) { doigt = null; cible(null); } });
$('clavier').onclick = e => { const b = e.target.closest('button'); if (b && !e.detail) touche(b.dataset.k); }; // clavier physique ou lecteur d'écran
addEventListener('keydown', e => {
  if (!G || e.ctrlKey || e.metaKey || e.altKey || $('game').hidden || !$('rules').hidden || !$('shade').hidden || e.target.matches('input')) return;
  if (G.brouillon !== null && (e.key === 'Backspace' || e.key === 'Enter')) { if (e.key === 'Enter' && e.target.closest('button')) return; e.preventDefault(); return touche(e.key === 'Enter' ? 'ok' : 'efface'); }
  const k = e.key.length === 1 ? lettres(e.key.toUpperCase()) : ''; if (k.length === 1) touche(k);
});

/* ---------- choisir le mot ---------- */
function controle(dur) { // dur : on a voulu valider, on montre aussi l'erreur d'un mot trop court
  const t = $('secret').value, r = propre(t), n = r.mot && lettres(r.mot).length;
  $('secretMsg').textContent = r.mot ? `${n} lettres` : !dur && (!t.trim() || /moins/.test(r.erreur)) ? '' : r.erreur; return r.mot;
}
$('secret').oninput = () => controle();
$('secret').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('aideMot').focus(); } };
$('hasard').onclick = () => { fx.play('tap'); const m = tirer(Math.random() < .3); $('secret').value = m.mot; $('aideMot').value = m.indice; controle(); };
$('choisir').onsubmit = e => {
  e.preventDefault(); const m = controle(true); if (!m) return $('secret').focus();
  if (!myTurn() || G.st.phase !== 'w') return; document.activeElement?.blur(); fx.play('tap'); send(coupMot(m, $('aideMot').value));
};
function tirer(dur) { const recents = store.get('recents') || [], m = hasard(dur, Math.random, recents); store.set('recents', [...recents, m.mot].slice(-120)); return m; }

/* ---------- absents ---------- */
// Un joueur parti, ou coupé depuis une minute, ne bloque personne : le premier présent passe son tour ou tire un mot pour lui.
function tick() {
  if (!G || alone() || spy || !room?.online) return;
  for (const p of all()) if (here(p) === 'off') G.coupe[p] ??= Date.now(); else delete G.coupe[p];
  const st = G.st, p = st.player; if (sending || G.busy || st.over || p === G.me || G.vus.length < G.moves.length) return;
  const parti = q => here(q) === 'left' || Date.now() - G.coupe[q] > 60000; if (!parti(p)) return;
  if (st.phase === 'g' && !all().some(q => q !== st.choix && q !== p && !parti(q))) return say('Plus personne pour deviner'); // passer le tour ne servirait à rien
  const rang = all().filter(q => q < G.me && q !== p && here(q) === 'on').length; if (Date.now() - G.depuis < 1500 + rang * 1500) return;
  G.depuis = Date.now(); let v = 'p'; if (st.phase === 'w') { const m = tirer(false); v = coupMot(m.mot, m.indice); }
  room.link.move(G.round, G.moves.length, `a${st.count}.${v}`);
}

/* ---------- démarrer ---------- */
function startGame(g) {
  epoch++; sending = false; clearInterval(timer); cible(null); doigt = null;
  G = { brouillon: null, busy: false, fini: false, depuis: Date.now(), coupe: {}, ...g }; G.vus = G.moves.map(cle); G.st = real(); G.compte = G.st.over;
  $('secret').value = $('aideMot').value = $('secretMsg').textContent = ''; timer = setInterval(tick, 500);
  if (alone()) $('versus').textContent = G.local ? `Partie à ${G.n}` : G.dur ? 'Mots difficiles' : 'Mots faciles'; show('game'); draw(null, true); if (G.st.over) finish(true);
}
// sur un seul téléphone : « me » est toujours celui dont c'est le tour
async function local(g) {
  $('talk').hidden = true; const n = g.names.length, st = replay(n, g.starter, g.moves);
  if (st.phase === 'w') await passer(g.names[st.player], '', 'Tu choisis le mot secret. Les autres ne regardent pas.');
  startGame({ ...g, local: true, n, me: st.player });
}
equipe(MIN, MAX, names => local({ names, wins: names.map(() => 0), starter: 0, moves: [] }));
// contre l'ordinateur : il a la place 1 et choisit toujours le mot
const bot = g => { $('talk').hidden = true; g = { me: 0, n: 2, starter: 1, bot: true, dur: !!g.dur, moves: Array.isArray(g.moves) ? g.moves : [] }; if (!replay(2, 1, g.moves).mot) { const m = tirer(g.dur); g.moves = [{ p: 1, v: coupMot(m.mot, m.indice) }]; } startGame(g); save(); };
const newBot = dur => bot({ dur, moves: [] });
$('botEasy').onclick = () => newBot(false); $('botHard').onclick = () => newBot(true);
function onRound({ first, round, me, players, starter, moves }) {
  if (first) return startGame({ me, n: players, round, starter, moves });
  G.moves = moves;
  if (!G.vus.every((v, i) => moves[i] && cle(moves[i]) === v)) { epoch++; sending = G.busy = false; G.vus = moves.map(cle); G.st = real(); G.fini &&= G.st.over; G.brouillon = null; draw(null, true); return G.st.over ? finish() : undefined; } // un coup refusé a été retiré
  if (G.vus.length < moves.length) pump(); else gens();
}
let tw; addEventListener('resize', () => { clearTimeout(tw); tw = setTimeout(() => { if (G && !$('game').hidden) mot(); }, 120); });
start({ rules, id: 'pendu', title: 'Pendu', store, players: MAX, min: MIN, onRound, resumeBot: g => g.local ? local(g) : bot(g), onHome() { epoch++; G = null; sending = false; clearInterval(timer); cible(null); } });
