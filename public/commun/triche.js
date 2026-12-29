// Panneau du tricheur, par-dessus l'écran du joueur observé. Chargé seulement avec #triche=…
import { $, room, spy, bubble, nameOf } from './coque.js';
import * as net from './net.js';
const key = () => localStorage.getItem('triche') || '';
export const allowed = () => key() ? net.isCheater(key()) : false;

// nouveau secret au hasard, par jeu : [dossier dans la manche, fabrique]
const SECRETS = {
  mastermind: ['setup', async () => (await import('../mastermind/regles.js')).randomCode(), 'Changer le code de'],
  'qui-est-ce': ['setup', async old => { const { N } = await import('../qui-est-ce/regles.js'); let n; do n = String(Math.floor(Math.random() * N)); while (n === old); return n; }, 'Changer le personnage de'],
  laser: ['setup', async () => { const r = await import('../laser/regles.js'); return r.encode(r.randomMine()); }, 'Mélanger les cristaux de'],
  bataille: ['fleets', async () => { const e = await import('../bataille/engine.js'); return e.encode(e.randomFleet()); }, 'Déplacer les bateaux de'],
};
const GROUP = ['dessin', 'dekal', 'miniville', 'pendu', 'imposteur', 'dix', 'front']; // jeux à nombre variable : setup[0] contient le nombre de joueurs, on n'y touche pas
const list = o => { const l = []; for (let i = 0; o?.[i]; i++) l.push(o[i]); return l; };
const pairs = (o, f = x => x) => Object.fromEntries([0, 1].filter(i => o?.[1 - i] != null).map(i => [i, f(o[1 - i])]));

async function change(changes, done, touch = true) {
  try { await net.cheat(key(), room.code, touch ? { ...changes, 'magie/n': 'now' } : changes); bubble(done); }
  catch (e) { console.warn(e); bubble('Refusé ou hors connexion'); }
}
const id = () => room.data.game || 'bataille', at = p => `rounds/${room.round || 0}/${p}`, now = () => room.data.rounds?.[room.round || 0] || {};
function undo() {
  const k = id() === 'bataille' ? 'shots' : 'moves', l = list(now()[k]), c = {}; if (!l.length) return bubble('Aucun coup à annuler');
  // un trait de dessin est envoyé en plusieurs morceaux : on retire le trait entier
  for (let i = l.length - 1; i >= 0; i--) { c[at(`${k}/${i}`)] = null; if (id() !== 'dessin' || l[i].v[0] !== 'c') break; }
  change(c, 'Coup annulé');
}
function swap() { // chacun récupère la position de l'autre : pièces, secrets et tour de jeu
  const R = now(), turn = l => Object.fromEntries(list(l).map((m, i) => [i, { ...m, p: 1 - m.p }])), c = { starter: 1 - room.data.starter };
  for (const k of ['setup', 'fleets']) if (R[k]) c[at(k)] = pairs(R[k]);
  for (const k of ['moves', 'shots']) if (R[k]) c[at(k)] = turn(R[k]);
  change(c, 'Camps échangés');
}
async function secret(p) { const [dir, make] = SECRETS[id()], old = now()[dir]?.[p]; if (old == null) return bubble('Rien à changer pour l’instant'); change({ [at(`${dir}/${p}`)]: await make(old) }, 'C’est changé'); }
function reset() { change(GROUP.includes(id()) ? { [at('moves')]: null } : { [`rounds/${room.round || 0}`]: null }, 'Manche remise à zéro'); }

export function panel() {
  document.body.insertAdjacentHTML('beforeend', `<button id="mask" aria-label="Panneau du tricheur"><svg viewBox="0 0 24 24"><path d="M2 8q5-3 10 0 5-3 10 0 0 9-6 9-3 0-4-3-1 3-4 3-6 0-6-9z"/><path d="M6 11q2-1 3 1M18 11q-2-1-3 1"/></svg></button>
<div id="cheat" hidden><div role="dialog" aria-label="Panneau du tricheur"><header><h2 id="cheatTitle"></h2><button class="icon" data-do="close" aria-label="Fermer"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header><div id="cheatBody"></div></div></div>
<style>#mask{position:fixed;left:6px;top:calc(50px + env(safe-area-inset-top,0px));z-index:10;width:44px;height:44px;border:0;border-radius:50%;background:#ffd21f;padding:9px;box-shadow:0 3px 8px #0008}#mask svg{display:block;fill:none;stroke:#1d1b22;stroke-width:2.200;stroke-linecap:round;stroke-linejoin:round}
#cheat{position:fixed;inset:0;z-index:11;display:flex;align-items:flex-end;justify-content:center;background:#0008;padding-top:20px}#cheat>div{width:100%;max-width:560px;max-height:100%;display:flex;flex-direction:column;background:#1d1b22;color:#fff;border-radius:22px 22px 0 0}
#cheat header{width:100%;padding:6px 8px 0 18px}#cheatBody{overflow-y:auto;touch-action:pan-y;display:grid;gap:8px;padding:8px 16px max(16px,env(safe-area-inset-bottom,0px))}
#cheatBody button{min-height:46px;border:0;border-radius:12px;background:#3b3846;color:#fff;font-weight:650;padding:6px 12px}#cheatBody button.on{background:#ffd21f;color:#1d1b22}#cheatBody button.risk{background:#7c1f2b}
#cheatBody form{display:flex;gap:8px}#cheatBody input{flex:1;height:46px;border:0;border-radius:12px;padding:0 12px;background:#fff;color:#1d1b22;font-size:17px;user-select:text;-webkit-user-select:text}</style>`);
  const body = $('cheatBody'), close = () => { $('cheat').hidden = true; };
  const button = (text, fn, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls; b.onclick = fn; return b; };
  const form = (label, value, max, send, verb) => { const f = document.createElement('form'), i = document.createElement('input'), b = document.createElement('button'); i.maxLength = max; i.placeholder = label; i.setAttribute('aria-label', label); i.value = value; b.textContent = verb; f.append(i, b); f.onsubmit = e => { e.preventDefault(); const t = i.value.trim(); if (t) send(t); close(); }; return f; };
  const twice = (text, fn) => { const b = button(text, () => { if (b.dataset.sure) { close(); fn(); } else { b.dataset.sure = 1; b.textContent = 'Sûr ? Touche encore'; } }, 'risk'); return b; };
  const see = p => { location.hash = `#triche=${room.code}.${p}`; location.reload(); };
  $('mask').onclick = () => {
    const d = room?.data; if (!d) return bubble('Partie introuvable');
    const seats = Object.keys(d.players).map(Number), two = seats.length === 2 && !GROUP.includes(id()), s = SECRETS[id()];
    $('cheatTitle').textContent = 'Écran de ' + nameOf(room.me);
    body.replaceChildren(
      button(spy.hands ? 'Tu joues à sa place : arrêter' : 'Jouer à sa place', () => { spy.hands = !spy.hands; close(); bubble(spy.hands ? `Tu joues pour ${nameOf(room.me)}` : 'Tu regardes seulement'); }, spy.hands ? 'on' : ''),
      ...seats.filter(p => p !== room.me).map(p => button(`Voir l’écran de ${nameOf(p)}`, () => see(p))),
      button('Annuler le dernier coup', () => { close(); undo(); }),
      ...(two ? [button('Échanger les deux camps', () => { close(); swap(); })] : []),
      ...(s ? seats.map(p => button(`${s[2]} ${nameOf(p)}`, () => { close(); secret(p); })) : []),
      form('Message mystérieux pour tous', '', 60, t => change({ 'magie/t': t, 'magie/m': 'now' }, 'Message envoyé', false), 'Envoyer'),
      ...seats.map(p => form(`Nouveau nom de ${nameOf(p)}`, nameOf(p), 14, t => change({ [`players/${p}/name`]: t }, 'Nom changé'), 'Renommer')),
      twice('Remettre la manche à zéro', reset),
      twice('Supprimer la partie', () => change({ '': null }, 'Partie supprimée', false)),
      button('Toutes les parties', () => { location.href = '../tricheur/'; }));
    $('cheat').hidden = false; body.scrollTop = 0;
  };
  $('cheat').onclick = e => { if (e.target === $('cheat') || e.target.closest('[data-do=close]')) close(); };
}
