import { MAX, STEPS, total, totals, ranking, reached, hold, calc, propose, clean, summary } from './regles.js';
import * as fx from '../commun/fx.js';
const $ = id => document.getElementById(id), COLORS = ['#d8453b', '#2f77d0', '#1f8f57', '#8a4fc4', '#c8690f', '#c23a80', '#16858c', '#6b6f1c', '#5560cf', '#9c5a34', '#4a6b7f', '#a3325b'];
const store = { get(k) { try { return JSON.parse(localStorage.getItem('scores-' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('scores-' + k, JSON.stringify(v)); } catch { /* navigation privée */ } } };
const el = (tag, cls = '', text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text }), signed = v => (v < 0 ? '−' : '+') + Math.abs(v), shown = v => String(v).replace('-', '−');
const btn = (text, fn, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
let G = null, late = null, lateT = 0, form = null; // late : { p, v } = ajout en train de se faire, pas encore dans l'historique
const save = () => store.set('partie', G), buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* rien */ } };
let bubbleT; function bubble(t) { $('bubble').textContent = t; $('bubble').hidden = false; clearTimeout(bubbleT); bubbleT = setTimeout(() => { $('bubble').hidden = true; }, 2600); }
const show = id => { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; };
try { fx.setMuted(!!JSON.parse(localStorage.getItem('bn-mute'))); } catch { /* rien */ } addEventListener('pointerdown', fx.unlock, true); addEventListener('pointerup', fx.unlock, true);

/* ---------- préparation ---------- */
function setup() {
  commit(); shut(); const last = store.get('reglages') || {}; form = G ? { players: G.players.map((x, id) => ({ ...x, id })), start: G.start, target: G.target, low: G.low } : { players: [{ n: '', c: 0 }, { n: '', c: 1 }], start: last.start || 0, target: last.target || 0, low: !!last.low };
  $('go').textContent = G ? 'Continuer' : 'Commencer'; drawForm(); show('setup');
}
function choice(box, list, value, set, hint) {
  const free = document.createElement('input'), other = !list.some(([, v]) => v === value); free.inputMode = 'numeric'; free.placeholder = 'Autre'; free.maxLength = 7; free.setAttribute('aria-label', hint); if (other) { free.value = value; free.className = 'on'; }
  free.oninput = () => { const v = parseInt(free.value, 10); set(Number.isFinite(v) ? v : 0); for (const b of box.querySelectorAll('button')) b.classList.remove('on'); free.classList.add('on'); };
  box.replaceChildren(...list.map(([t, v]) => btn(t, () => { set(v); drawForm(); }, v === value ? 'on' : '')), ...(hint ? [free] : []));
}
function drawForm(focus = -1) {
  const F = form;
  $('names').replaceChildren(...F.players.map((x, i) => {
    const d = el('div'), f = document.createElement('input'); d.style.setProperty('--k', COLORS[x.c]); f.value = x.n; f.maxLength = 14; f.placeholder = `Joueur ${i + 1}`; f.setAttribute('aria-label', `Nom du joueur ${i + 1}`); f.autocomplete = 'off';
    f.oninput = () => { x.n = f.value; known(); }; f.onkeydown = e => { if (e.key !== 'Enter') return; const next = $('names').querySelectorAll('input')[i + 1]; next ? next.focus() : f.blur(); }; d.append(f);
    if (F.players.length > 1) { const b = btn('', () => { F.players.splice(i, 1); drawForm(); }, 'icon'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'; b.setAttribute('aria-label', `Retirer le joueur ${i + 1}`); d.append(b); } return d;
  })); if (focus >= 0) $('names').querySelectorAll('input')[focus].focus();
  $('add').hidden = F.players.length >= MAX; known();
  choice($('targets'), [['Aucun', 0], ['10', 10], ['21', 21], ['100', 100], ['500', 500], ['1000', 1000]], F.target, v => { F.target = v; }, 'Autre objectif');
  choice($('starts'), [['0', 0], ['20', 20], ['100', 100], ['501', 501]], F.start, v => { F.start = v; }, 'Autre départ');
  choice($('wins'), [['Le plus de points', false], ['Le moins de points', true]], F.low, v => { F.low = v; });
}
// prénoms déjà utilisés sur ce téléphone, à toucher
function known() { const used = form.players.map(x => x.n.trim().toLowerCase()); $('known').replaceChildren(...(store.get('noms') || []).filter(n => !used.includes(n.toLowerCase())).slice(0, 6).map(n => btn(n, () => { const hole = form.players.find(x => !x.n.trim()); if (hole) hole.n = n; else if (form.players.length < MAX) newPlayer(n); drawForm(); }))); }
const newPlayer = n => { const free = COLORS.findIndex((_, c) => !form.players.some(x => x.c === c)); form.players.push({ n, c: free }); };
$('add').onclick = () => { newPlayer(''); drawForm(); $('names').lastChild.scrollIntoView({ block: 'nearest' }); };
$('go').onclick = () => {
  const F = form, old = G; F.players.forEach((x, i) => { x.n = x.n.trim() || `Joueur ${i + 1}`; });
  G = { players: F.players.map(({ n, c }) => ({ n, c })), start: F.start, target: F.target === F.start ? 0 : F.target, low: F.low, step: old?.step || 1, log: old ? old.log.flatMap(e => { const p = F.players.findIndex(x => x.id === e.p); return p < 0 ? [] : [{ p, v: e.v }]; }) : [] };
  store.set('noms', [...new Set([...G.players.map(x => x.n).filter(n => !/^Joueur \d+$/.test(n)), ...(store.get('noms') || [])])].slice(0, 24)); store.set('reglages', { start: G.start, target: G.target, low: G.low }); save(); play();
};

/* ---------- partie ---------- */
const CROWN = '<svg viewBox="0 0 20 15"><path d="M1 13L0 3l5 4 5-7 5 7 5-4-1 10z"/></svg>', now = p => total(G, p) + (late?.p === p ? late.v : 0);
function play() { show('play'); build(); awake(); }
function build() {
  const n = G.players.length, high = $('rows');
  high.classList.toggle('many', n > 6); high.replaceChildren(...G.players.map((x, p) => {
    const r = el('div', 'row1'), less = btn('−', null, 'pm less'), mid = btn('', null, 'mid'), more = btn('+', null, 'pm more'); r.style.setProperty('--k', COLORS[x.c]); r.style.setProperty('--s', `${Math.max(30, Math.min(92, 300 / n))}px`); r.dataset.p = p;
    less.setAttribute('aria-label', `Enlever à ${x.n}`); more.setAttribute('aria-label', `Ajouter à ${x.n}`); mid.append(el('span', '', x.n), el('b')); mid.onclick = () => panel(p); press(less, p, -1); press(more, p, 1); r.append(less, mid, more); return r;
  })); draw();
}
function draw() {
  const lead = totals(G).map((_, p) => now(p)), best = (G.low ? Math.min : Math.max)(...lead), moved = G.log.length || late;
  for (const r of $('rows').children) {
    const p = +r.dataset.p, v = lead[p], b = r.querySelector('b'), t = shown(v), s = r.querySelector('span'); if (b.textContent !== t) { b.textContent = t; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    s.textContent = G.players[p].n; if (moved && v === best && lead.some(x => x !== best)) s.insertAdjacentHTML('afterbegin', CROWN);
    r.querySelector('em')?.remove(); if (late?.p === p && late.v) r.append(el('em', '', signed(late.v)));
    r.style.setProperty('--f', G.target ? Math.max(0, Math.min(1, (v - G.start) / (G.target - G.start))) : 1);
  }
  $('title').textContent = G.target ? `But : ${G.target}` : 'Points'; $('undo').disabled = !moved; $('undo').style.opacity = moved ? '' : .35;
  $('tip').textContent = G.log.length > 5 ? '' : 'Appui court : + ou −. Appui long : ça défile de plus en plus vite. Touche un score pour un gros montant.';
  const steps = STEPS.includes(G.step) ? STEPS : [...STEPS.slice(0, 4), G.step].sort((a, b) => a - b); $('steps').replaceChildren(...steps.map(v => { const b = btn('±' + v, () => { commit(); G.step = v; save(); fx.play('tap'); draw(); }, v === G.step ? 'on' : ''); b.setAttribute('aria-pressed', v === G.step); return b; }));
}
// les appuis rapprochés sur un même joueur forment un seul ajout
function count(p, v, holding) { if (late && late.p !== p) commit(); late = { p, v }; clearTimeout(lateT); if (!holding) lateT = setTimeout(commit, 1600); draw(); }
function commit() { clearTimeout(lateT); if (!late) return; const { p, v } = late; late = null; if (v) add(p, v); else draw(); }
function add(p, v) {
  const before = total(G, p); G.log.push({ p, v }); save(); draw(); const after = total(G, p);
  if (reached(G, after) && !reached(G, before)) { bubble(`${G.players[p].n} atteint ${G.target} !`); fx.play('win'); buzz([40, 60, 40]); }
}
// appui court = un pas ; appui long = accélère jusqu'au relâchement
function press(b, p, way) {
  let t = 0, held = false, id = null;
  const stop = () => { clearTimeout(t); b.classList.remove('down'); id = null; };
  b.onpointerdown = e => {
    if (id !== null || e.button) return; id = e.pointerId; held = false; b.classList.add('down');
    t = setTimeout(() => { held = true; if (late && late.p !== p) commit(); const base = late?.p === p ? late.v : 0; let k = 0, sum = 0; const beat = () => { sum = hold(sum, k++, G.step); count(p, base + way * sum, true); buzz(8); fx.play('tap'); t = setTimeout(beat, k < 4 ? 170 : 95); }; beat(); }, 380);
  };
  b.onpointerup = e => { if (e.pointerId !== id) return; stop(); if (held) { count(p, late?.v || 0); } };
  b.onpointercancel = e => { if (e.pointerId !== id) return; stop(); if (held) count(p, late?.v || 0); held = true; }; b.oncontextmenu = e => e.preventDefault();
  b.onclick = () => { if (held) { held = false; return; } count(p, (late?.p === p ? late.v : 0) + way * G.step); buzz(8); fx.play('tap'); }; // clavier compris
}
$('undo').onclick = () => { if (late) { late = null; clearTimeout(lateT); draw(); return; } const e = G.log.pop(); if (!e) return; save(); draw(); bubble(`Annulé : ${signed(e.v)} pour ${G.players[e.p].n}`); };
$('back').onclick = setup; $('toMenu').onclick = () => commit();

/* ---------- panneau d'un joueur : propositions et clavier ---------- */
function open(title, ...nodes) { $('panelTitle').textContent = title; $('body').replaceChildren(...nodes); $('body').scrollTop = 0; $('cover').hidden = false; }
function shut() { $('cover').hidden = true; }
$('shut').onclick = shut; $('cover').onclick = e => { if (e.target === $('cover')) shut(); }; addEventListener('keydown', e => { if (e.key === 'Escape') shut(); });
function panel(p) {
  commit(); let text = '', minus = !!G.target && G.target < G.start; const x = G.players[p], out = el('output'), value = el('bdi'), top = el('div'), sign = el('div', 'sign'), idea = el('div', 'idea'), pad = el('div', 'pad'), row = el('div', 'row'); top.id = 'amount'; idea.style.setProperty('--k', COLORS[x.c]); out.append(value);
  const amount = () => calc(text) * (minus ? -1 : 1), type = c => { if (c === '⌫') text = text.slice(0, -1); else if (c === '+') { if (text && !text.endsWith('+')) text += '+'; } else if (text.split('+').at(-1).length < 6 && text.length < 40) text += c; fx.play('tap'); paint(); };
  const done = (v, next) => { if (v) { add(p, v); fx.play('turn'); buzz(15); } if (next) panel((p + 1) % G.players.length); else shut(); };
  const plus = btn('+', () => { minus = false; paint(); }), moins = btn('−', () => { minus = true; paint(); }); plus.setAttribute('aria-label', 'Ajouter'); moins.setAttribute('aria-label', 'Enlever'); sign.append(moins, plus); top.append(sign, out);
  const ok = btn('', () => done(amount()), 'btn main'), nxt = btn('', () => done(amount(), true), 'btn'); row.append(nxt, ok);
  pad.append(...['1', '2', '3', '⌫', '4', '5', '6', '+', '7', '8', '9', '0'].map(c => { const b = btn(c, () => type(c)); if (c === '⌫') b.setAttribute('aria-label', 'Effacer'); return b; }));
  const flipIdeas = () => minus !== (!!G.target && G.target < G.start);
  function paint() {
    const v = amount(); value.textContent = text ? (minus ? '−' : '+') + text.replaceAll('+', ' + ') + (text.includes('+') ? ` = ${shown(v)}` : '') : '0'; plus.className = minus ? '' : 'on'; moins.className = minus ? 'on' : '';
    ok.textContent = v < 0 ? 'Enlever' : 'Ajouter'; ok.disabled = !v; nxt.textContent = (v ? '' : 'Passer à ') + (v ? 'Puis ' : '') + G.players[(p + 1) % G.players.length].n; nxt.hidden = G.players.length < 2;
    idea.replaceChildren(...propose(G, p).map(({ v, label }) => {
      const n = label ? v : flipIdeas() ? -v : v, b = btn(label ? `${label} (${signed(v)})` : signed(n), null, label ? 'wide' : ''); let t = 0, long = false;
      b.onpointerdown = () => { long = false; b.classList.add('down'); t = setTimeout(() => { long = true; minus = n < 0; text = (text && !text.endsWith('+') ? text + '+' : text) + Math.abs(n); buzz(15); fx.play('tap'); paint(); }, 420); };
      b.onpointerup = b.onpointercancel = b.onpointerleave = () => { clearTimeout(t); b.classList.remove('down'); }; b.oncontextmenu = e => e.preventDefault(); b.onclick = () => { if (!long) done(text && !label ? amount() + n : n); long = false; }; return b;
    }));
  }
  open(`${x.n} : ${shown(total(G, p))}`, idea, top, pad, row); paint();
}

/* ---------- historique, classement ---------- */
$('list').onclick = () => {
  commit(); const l = el('ul', 'log'), run = [...G.players.map(() => G.start)], after = G.log.map(e => run[e.p] += e.v);
  l.append(...G.log.map((e, i) => { const li = el('li'), b = btn('', () => { G.log.splice(i, 1); save(); draw(); $('list').onclick(); }, 'icon'); li.style.setProperty('--k', COLORS[G.players[e.p].c]); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'; b.setAttribute('aria-label', `Supprimer ${signed(e.v)} de ${G.players[e.p].n}`); li.append(el('span', '', G.players[e.p].n), el('b', '', signed(e.v)), el('i', '', shown(after[i])), b); return li; }).reverse().slice(0, 150));
  open('Historique', ...(G.log.length ? [l] : [el('p', '', 'Aucun point pour l’instant.')]));
};
$('podium').onclick = () => {
  commit(); const l = el('ul', 'log'); l.append(...ranking(G).map(r => { const li = el('li', r.rank === 1 ? 'first' : ''); li.style.setProperty('--k', COLORS[G.players[r.p].c]); li.style.padding = '10px 14px'; li.append(el('span', '', `${r.rank}. ${G.players[r.p].n}`), el('b', '', shown(r.v))); return li; }));
  const share = btn('Partager le classement', async () => { const text = summary(G); if (navigator.share) { try { await navigator.share({ text }); } catch { /* annulé */ } return; } try { await navigator.clipboard.writeText(text); bubble('Classement copié'); } catch { bubble('Partage impossible ici'); } }, 'btn');
  const again = btn('Remettre à zéro', () => { if (!again.dataset.sure && G.log.length) { again.dataset.sure = 1; again.textContent = 'Sûr ? Touche encore'; return; } G.log = []; save(); draw(); shut(); }, 'btn main'), other = btn('Changer les joueurs', () => { if (!other.dataset.sure && G.log.length) { other.dataset.sure = 1; other.textContent = 'Efface la partie ? Touche encore'; return; } G = null; save(); setup(); }, 'btn');
  open('Classement', l, again, other, share);
};

/* ---------- l'écran reste allumé ---------- */
let lock = null; async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch { /* refusé */ } }
document.addEventListener('visibilitychange', () => { if (document.hidden) commit(); else if (!$('play').hidden) awake(); }); addEventListener('pagehide', commit);
G = clean(store.get('partie')); if (G) play(); else setup();
setTimeout(async () => { try { if (localStorage.getItem('compte')) (await import('../commun/notif.js')).demarrer(); } catch (e) { console.warn(e); } }, 1500); // invitations des amis
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('../sw.js').catch(() => {});
