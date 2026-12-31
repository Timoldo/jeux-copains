// Coque commune à tous les jeux : écrans, messages, son, salon à distance, revanche, reprise.
// Un jeu appelle start({...}) et ne s'occupe que de ses règles et de son affichage.
import * as fx from './fx.js';
import * as net from './net.js';
import { moi, compter, vider, regler } from './compte.js';

export const $ = id => document.getElementById(id);
export const wait = ms => new Promise(r => setTimeout(r, ms));
// Accès tricheur : #triche=CODE.place ouvre l'écran d'un joueur. Rien n'est alors gardé sur ce téléphone.
export const spy = (([, code, me] = []) => code ? { code, me: +me, ghost: true, hands: false } : null)(/^#triche=([A-Z0-9]{5})\.([0-7])$/.exec(location.hash) || undefined);
const memory = new Map();
const memo = prefix => ({ get: k => structuredClone(memory.get(prefix + k) ?? null), set(k, v) { memory.set(prefix + k, structuredClone(v)); } });
const disk = prefix => ({
  get(k) { try { return JSON.parse(localStorage.getItem(prefix + k)); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(prefix + k) : localStorage.setItem(prefix + k, JSON.stringify(v)); } catch { /* navigation privée */ } },
});
export const makeStore = spy ? memo : disk;
// identité, pseudo et son sont partagés entre les jeux (préfixe historique « bn- »)
const shared = disk('bn-');
const uid = shared.get('id') || Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
shared.set('id', uid);
const PHRASES = ['Bien joué !', 'Aïe !', 'Même pas peur', 'À toi !', 'Quelle chance…', 'On se refait ça ?'];

const HELP = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9.300 9.500a2.800 2.800 0 1 1 4.200 2.400q-1.500.9-1.500 2.100M12 17v.1"/></svg>';

document.body.insertAdjacentHTML('beforeend', `
<main id="friend" class="screen" hidden>
  <header><button class="icon" id="friendBack" aria-label="Retour"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><h2>Jouer avec un ami</h2><button class="icon help" aria-label="Règles du jeu">${HELP}</button></header>
  <div class="form" id="friendForm">
    <label for="name">Ton pseudo</label>
    <input id="name" maxlength="14" autocomplete="nickname" placeholder="Capitaine">
    <button id="create" class="btn main">Créer une partie</button>
    <hr>
    <label for="code">Tu as reçu un code ?</label>
    <div class="row"><input id="code" maxlength="5" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="K"><button id="join" class="btn">Rejoindre</button></div>
    <p id="friendMsg" role="alert"></p>
  </div>
  <div class="form" id="lobby" hidden>
    <p id="lobbyText">Envoie ce code à ton ami :</p>
    <output id="roomCode"></output>
    <div id="qr" role="img" aria-label="QR code de l'invitation" hidden></div>
    <p id="qrText" hidden>Ou fais-lui scanner ce QR code avec son appareil photo.</p>
    <button id="share" class="btn main">Envoyer l'invitation</button>
    <button id="mates" class="btn" hidden>Inviter mes amis</button>
    <ul id="lobbyList" hidden></ul>
    <button id="launch" class="btn main" hidden></button>
    <p id="lobbyMsg" class="wait">En attente de ton ami…</p>
  </div>
</main>
<div id="bubble" role="status" hidden></div>
<div id="shade" hidden><div id="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle"><button class="icon help" aria-label="Règles du jeu">${HELP}</button><h2 id="sheetTitle"></h2><p id="sheetText"></p><div id="sheetBtns"></div></div></div>
<div id="rules" hidden><div role="dialog" aria-modal="true" aria-labelledby="rulesTitle"><header><h2 id="rulesTitle"></h2><button class="icon" id="rulesClose" aria-label="Fermer les règles"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></header><div id="rulesText" tabindex="0"></div></div></div>`);
$('bar').innerHTML = `
<button id="quit" class="icon" aria-label="Quitter la partie"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
<span id="face" class="tete" hidden></span>
<h2 id="versus"></h2>
<button id="talk" class="icon" aria-label="Envoyer un message" hidden><svg viewBox="0 0 24 24"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg></button>
<button class="icon help" aria-label="Règles du jeu">${HELP}</button>
<button id="sound" class="icon" aria-label="Son"><svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="on" d="M16 9q3 3 0 6M18.5 6.5q5 5.5 0 11"/><path class="off" d="M16.5 9.5l5 5M21.5 9.5l-5 5"/></svg></button>`;
$('bar').insertAdjacentHTML('afterend', '<p id="net" role="status" hidden></p>');

/* ---------- écrans et messages ---------- */
export function show(id) {
  document.querySelectorAll('.screen').forEach(s => { s.hidden = s.id !== id; });
  if (id === 'game') partie = null;
  if (id === 'home') $('resume').hidden = !(game.store.get('room') || game.store.get('bot'));
}
export function sheet(title, text, buttons) {
  $('sheetTitle').textContent = title; $('sheetText').textContent = text;
  $('sheetBtns').replaceChildren(...buttons.map(([label, fn, main]) => {
    const b = document.createElement('button'); b.className = 'btn' + (main ? ' main' : ''); b.textContent = label;
    b.onclick = () => { closeSheet(); fn?.(); }; return b;
  }));
  $('shade').hidden = false; $('sheetBtns').firstChild.focus({ preventScroll: true });
}
// Règles du jeu : par-dessus n'importe quel écran, sans jamais arrêter la partie.
let back = null;
function rules(on) {
  if (on === !$('rules').hidden) return;
  $('rules').hidden = !on;
  if (on) { back = document.activeElement; $('rulesText').scrollTop = 0; $('rulesClose').focus({ preventScroll: true }); } else back?.focus?.({ preventScroll: true });
}
export const closeSheet = () => { $('shade').hidden = true; };
export function say(text) { const s = $('status'); if (s.textContent === text) return; s.textContent = text; if (/^(à toi|devine la note|dernière chance|tu es le juge)/i.test(text)) loin(text); s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); }
// le joueur regarde autre chose : notification du téléphone, s'il l'a permise
const loin = t => { if (document.hidden && room && !spy) import('./notif.js').then(n => n.loin(game.title, t), () => {}); };
let bubbleT;
export function bubble(text, ms = 2600) { $('bubble').textContent = text; $('bubble').hidden = false; clearTimeout(bubbleT); bubbleT = setTimeout(() => { $('bubble').hidden = true; }, ms); }

// À appeler une seule fois par manche ou partie finie, sur chaque téléphone : gagne = ce joueur a gagné.
// (Rejouer ou recharger une partie déjà finie ne doit pas la recompter.)
// null = égalité. Sans compte, ou en regardant comme tricheur, rien n'est compté.
let partie = null; // numéro de la partie contre l'ordinateur ou en solo, renouvelé à chaque début
export function resultat(gagne) {
  if (spy) return;
  if (room) compter(game.id, `${room.code}-${room.round}`, gagne, true);
  else compter(game.id, partie ||= 's' + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join(''), gagne, false);
}
// avatar d'un joueur connecté à son compte ; les dessins ne sont chargés que s'il y en a un
async function face(e, code = '') {
  if (e.dataset.a === code) return; e.dataset.a = code; e.hidden = true; if (!code) return;
  try { const svg = (await import('./avatars.js')).avatar(code); if (e.dataset.a === code && svg) { e.innerHTML = svg; e.hidden = false; } } catch (x) { console.warn(x); }
}

/* ---------- partie à distance ---------- */
let game = null;
export let room = null; // { code, me, link, round, view, data, online }
export const nameOf = seat => room?.data?.players?.[seat]?.name || 'Ton ami';
export const foeName = () => nameOf(1 - room?.me);
export function goHome() { if (spy) return leaveRoom(); game.onHome(); closeSheet(); show('home'); }
export function leaveRoom() {
  if (spy) { location.href = '../tricheur/'; return; }
  room?.link?.stop(true); room = null; game.store.set('room', null); $('net').hidden = true; face($('face')); goHome(); }
export function rematch() { if (room) room.link.want(room.round + 1); }

const friendMsg = t => { $('friendMsg').textContent = t; };
function friendScreen(code = '') {
  $('friendForm').hidden = false; $('lobby').hidden = true; $('code').value = code; $('name').value = moi()?.jeu || shared.get('name') || '';
  $('create').disabled = $('join').disabled = !net.configured();
  friendMsg(net.configured() ? '' : 'Le jeu à distance n’est pas activé sur cette version.');
  show('friend');
}
async function connect(action) {
  const name = $('name').value.trim().slice(0, 14) || 'Capitaine'; shared.set('name', name);
  $('create').disabled = $('join').disabled = true; friendMsg('Connexion…');
  try { enter(await action(name)); friendMsg(''); }
  catch (e) {
    console.warn(e);
    if (e.message === 'absent') game.store.set('room', null);
    friendMsg({ absent: 'Aucune partie avec ce code. Vérifie-le avec ton ami.', commence: 'Cette partie a déjà commencé. Demande une nouvelle invitation.', complet: 'Cette partie est déjà complète.', trop: 'Trop de parties viennent d’être créées sur le site. Réessaie dans dix minutes, ou jouez sur un seul téléphone.', autre: 'Ce code est pour un autre jeu. Entre-le dans le menu « Tous les jeux ».' }[e.message] || 'Connexion impossible. Vérifie ton réseau et réessaie.');
  }
  $('create').disabled = $('join').disabled = false;
}
/* ---------- inviter ses amis (compte) ---------- */
async function amis() { const [A, v] = await Promise.all([import('./amis.js'), import('./avatars.js')]); return { A, avatar: v.avatar }; }
const rate = e => bubble({ reseau: 'Connexion impossible. Réessaie.' }[e.message] || 'L’invitation n’est pas partie. Réessaie.');
async function inviter(A, qui, groupe) {
  if (!room) return false;
  try { if (groupe) { if (!await A.inviterGroupe(groupe, room.code, game.id)) { bubble('Tu es seul dans ce groupe.'); return false; } } else await A.inviterAmi(qui.id, room.code, game.id); return true; }
  catch (e) { if (!/^(refus|reseau|inactif)$/.test(e.message)) console.warn(e); rate(e); return false; }
}
async function mates() { // la liste reste ouverte pour inviter plusieurs amis
  let O; try { O = await amis(); } catch (e) { return rate(e); } if (!room || room.view !== 'lobby') return;
  const l = document.createElement('div'), fait = new Set(), code = room.code; l.id = 'pals'; l.textContent = 'Un instant…';
  sheet('Inviter qui ?', '', [['Fermer', null, 1]]); $('sheetBtns').prepend(l); if (!$('sheetText').textContent) $('sheetText').textContent = 'Ils reçoivent l’invitation tout de suite s’ils ont le site ouvert, sinon à leur prochaine visite.';
  const ligne = (cle, nom, a, fn) => {
    const b = document.createElement('button'), pic = document.createElement('span'), n = document.createElement('span'), e = document.createElement('small'); b.className = 'btn'; b.dataset.k = cle; pic.className = 'tete'; pic.innerHTML = a ? O.avatar(a) || '' : ''; pic.hidden = !a; n.textContent = nom; e.textContent = fait.has(cle) ? 'Invité ✓' : 'Inviter'; b.append(pic, n, e);
    b.onclick = async () => { if (b.disabled || room?.code !== code) return; b.disabled = true; e.textContent = '…'; if (await fn()) fait.add(cle); b.disabled = false; e.textContent = fait.has(cle) ? 'Invité ✓' : 'Inviter'; }; return b;
  };
  const stop = O.A.suivre(e => {
    if (!l.isConnected || $('shade').hidden) return void setTimeout(() => stop?.());
    const k = [...e.groupes.filter(g => Object.keys(g.m).length > 1).map(g => ligne(g.gid, `Groupe ${g.nom}`, '', () => inviter(O.A, null, g))), ...e.amis.map(x => ligne(x.id, x.n, x.a, () => inviter(O.A, x)))];
    if (k.length) l.replaceChildren(...k); else { const a = document.createElement('a'); a.href = '../amis/'; a.textContent = 'Ajoute d’abord tes amis'; l.replaceChildren(a); }
  });
}
// venu de la page des amis (#avec=<ami ou groupe>) : la partie se crée, puis l'invitation part
async function creerAvec(qui) {
  friendScreen(); if (!moi() || !net.configured()) return; await $('create').onclick(); if (!room) return;
  try {
    const { A } = await amis(), e = await new Promise((ok, non) => { const t = setTimeout(() => non(new Error('reseau')), 10000); A.suivre(x => { clearTimeout(t); ok(x); }); }), g = e.groupes.find(x => x.gid === qui), a = e.amis.find(x => x.id === qui);
    if ((g || a) && await inviter(A, a, g)) bubble(g ? `Le groupe ${g.nom} est invité` : `Invitation envoyée à ${a.n}`, 4000);
  } catch (e) { rate(e); }
}
function enter(r) {
  room?.link?.stop(true);
  const mine = room = { ...r, round: null, view: '', link: null, data: null, online: true, said: null };
  if (!spy) game.store.set('room', r); $('talk').hidden = false; dispatchEvent(new Event('bn-salon'));
  if (location.hash && !spy) history.replaceState(null, '', location.pathname + location.search);
  // le premier état peut arriver pendant watch() : on le traite une fois link prêt
  mine.link = net.watch(r, d => queueMicrotask(() => { if (room === mine) onRoom(d); }), on => { mine.online = on; if (room === mine) banner(); });
  if (spy) for (const k of ['setup', 'move', 'fleet', 'shot', 'want', 'say']) { // on regarde ; pour jouer à sa place, il faut l'avoir demandé
    const real = mine.link[k]; mine.link[k] = (...a) => { if (spy.hands) return real(...a); if (Date.now() - touched < 400) bubble('Tu regardes seulement'); return Promise.resolve(false); };
  }
}
let touched = 0; if (spy) for (const e of ['pointerup', 'click']) addEventListener(e, () => { touched = Date.now(); }, true);
// Jeu à nombre variable (game.min) : le créateur lance la partie en écrivant le nombre de joueurs
// dans sa préparation de la manche 0 ; ce nombre vaut pour toutes les revanches. 0 = pas encore lancée.
const seats = () => {
  if (!game.min) return game.players;
  const n = +room.data?.rounds?.[0]?.setup?.[0];
  return Number.isInteger(n) && n >= game.min && n <= game.players && Array.from({ length: n }).every((_, i) => room.data.players[i]) ? n : 0;
};
const others = () => Array.from({ length: seats() }, (_, i) => i).filter(i => i !== room.me);
const lobby = () => { if (room.view !== 'lobby') { room.view = 'lobby'; $('friendForm').hidden = true; $('lobby').hidden = false; montrerCode(); $('mates').hidden = !moi(); show('friend'); drawQr(room.code); } };
// code court tant qu'il est à nous (vingt minutes), puis le vrai code
const codeCourt = () => { const c = room.data?.court; return c && Date.now() - room.data.createdAt < 1140000 ? c : room.code; };
function montrerCode() { const c = codeCourt(); $('roomCode').textContent = c; $('roomCode').dataset.code = room.code; $('roomCode').classList.toggle('bref', c.length < 3); if (c !== room.code) { const r = room; setTimeout(() => { if (room === r && r.view === 'lobby') montrerCode(); }, Math.max(1000, 1141000 - Date.now() + room.data.createdAt)); } }
const invite = code => `${location.origin}${location.pathname}#${code}`;
async function drawQr(code) { // chargé seulement ici ; sans lui, le code et le bouton suffisent
  $('qr').hidden = $('qrText').hidden = true;
  try { const { qr } = await import('./vendor/qr.js'); if (room?.code !== code) return; $('qr').innerHTML = qr(invite(code)); $('qr').hidden = $('qrText').hidden = false; } catch (e) { console.warn(e); }
}
function waitingRoom(d) {
  lobby();
  const here = Object.keys(d.players).map(Number).filter(i => d.presence?.[i] !== 'left'), ok = here.length >= game.min;
  if (room.here && here.length > room.here) loin(`${nameOf(here.at(-1))} a rejoint la partie`); room.here = here.length;
  $('lobbyList').replaceChildren(...here.map(i => {
    const li = document.createElement('li'), pic = document.createElement('span'); pic.className = 'tete'; face(pic, d.players[i].a);
    li.append(pic, d.players[i].name + (i === room.me ? ' (toi)' : '')); return li;
  }));
  $('launch').hidden = room.me !== 0; $('launch').disabled = !ok; $('launch').textContent = ok ? `Commencer à ${here.length}` : 'Commencer';
  $('lobbyMsg').textContent = !ok ? 'En attente de tes amis…' : room.me ? `${nameOf(0)} va lancer la partie…` : here.length < game.players ? 'D’autres amis peuvent encore entrer.' : 'Tout le monde est là !';
}
function banner() {
  const say = i => ({ left: `${nameOf(i)} a quitté la partie`, off: `${nameOf(i)} est hors ligne` })[room.data?.presence?.[i]];
  const t = !room ? '' : !room.online ? 'Reconnexion…' : others().map(say).find(Boolean) || '';
  $('net').textContent = t; $('net').hidden = !t;
}
// Toute la partie se déduit de l'état du salon : revenir après une coupure suffit à reprendre.
function onRoom(d) {
  if (!d?.players?.[0]) { if (d === null) leaveRoom(); return; }
  room.data = d;
  const n = seats();
  if (!n) return waitingRoom(d);
  if (room.me >= n) { const code = room.code; leaveRoom(); friendScreen(code); return friendMsg('Cette partie a commencé juste avant ton arrivée.'); }
  if (others().some(i => !d.players[i])) return lobby();
  banner(); $('versus').textContent = n > 2 ? `Partie à ${n}` : 'Contre ' + others().map(nameOf).join(', '); face($('face'), n > 2 ? '' : d.players[1 - room.me]?.a);
  const said = {};
  for (const i of others()) {
    const line = d.say?.[i]; said[i] = line?.n || 0;
    if (room.said && line && line.n !== room.said[i] && PHRASES[line.m]) bubble(PHRASES[line.m]);
  }
  room.said = said;
  const M = d.magie || {}; // un tricheur est passé par là : on relit tout, et on montre son message
  if (room.magie && M.m && M.m !== room.magie.m && M.t && !spy) bubble(M.t, 6000);
  if (room.magie && M.n !== room.magie.n) { room.view = ''; closeSheet(); }
  room.magie = M;
  const want = d.want?.[room.me] || 0;
  if (room.view === 'lobby') loin('La partie commence !');
  if (room.round !== want) { room.round = want; room.view = ''; closeSheet(); }
  for (const i of others()) if ((d.want?.[i] || 0) > want && room.asked !== d.want[i]) { room.asked = d.want[i]; bubble(`${nameOf(i)} veut une revanche !`); loin(`${nameOf(i)} veut une revanche !`); }
  const R = d.rounds?.[want] || {}, moves = [];
  for (let i = 0; R.moves?.[i]; i++) moves.push(R.moves[i]);
  // `first` : premier passage pour cette manche (ou retour dans la partie)
  const first = room.view !== 'round'; room.view = 'round';
  game.onRound({ first, round: want, me: room.me, players: n, starter: (d.starter + want) % n, moves, setup: R.setup || {}, raw: R });
}

/* ---------- démarrage ---------- */
let sayN = Date.now();
export function start(g) {
  game = { players: 2, onHome() {}, ...g };
  $('rulesTitle').textContent = game.title; $('rulesText').innerHTML = game.rules; // texte écrit par nous (aide.js), jamais par un joueur
  const link = Object.assign(document.createElement('button'), { className: 'back help', textContent: 'Règles du jeu' }), foot = document.createElement('div');
  foot.className = 'links'; const all = document.querySelector('#home .back'); all.replaceWith(foot); foot.append(link, all);
  for (const b of document.querySelectorAll('.help')) b.onclick = () => rules(true);
  $('rulesClose').onclick = () => rules(false); $('rules').onclick = e => { if (e.target === $('rules')) rules(false); };
  addEventListener('keydown', e => { if (e.key === 'Escape') rules(false); });
  $('create').onclick = () => connect(name => net.createRoom(uid, name, game.id, moi()?.avatar));
  const join = code => connect(name => net.joinRoom(code, uid, name, game.id, game.players, !!game.min, moi()?.avatar));
  $('join').onclick = () => { const code = $('code').value.trim().toUpperCase(); if (!net.bonCode(code)) return friendMsg('Vérifie le code avec ton ami : c’est une lettre ou un chiffre, parfois deux.'); connect(async name => net.joinRoom(await net.trouver(code), uid, name, game.id, game.players, !!game.min, moi()?.avatar)); };
  $('code').onkeydown = e => { if (e.key === 'Enter') $('join').click(); };
  if (game.min) {
    $('friend').querySelector('h2').textContent = 'Jouer avec des amis'; $('lobbyText').textContent = 'Envoie ce code à tes amis :'; $('qrText').textContent = 'Ou fais-leur scanner ce QR code avec leur appareil photo.'; $('lobbyList').hidden = false;
    $('launch').onclick = () => { $('launch').disabled = true; room?.link.setup(0, String(Object.keys(room.data.players).length)); };
  }
  $('friendBack').onclick = () => room ? leaveRoom() : goHome();
  if (!game.solo) $('goFriend').onclick = () => friendScreen(); // solo : pas de partie à distance
  $('talk').onclick = () => sheet('Dis quelque chose', '', [...PHRASES.map((t, i) => [t, () => room?.link.say(i, ++sayN)]), ['Fermer', null, 1]]);
  $('mates').onclick = mates;
  $('share').onclick = async () => {
    const url = invite(room.code), text = `On joue ? ${game.title}, code : ${codeCourt()}`;
    if (navigator.share) { try { await navigator.share({ title: game.title, text, url }); } catch { /* annulé */ } return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); $('share').textContent = 'Invitation copiée'; setTimeout(() => { $('share').textContent = 'Envoyer l\'invitation'; }, 2000); } catch { /* le code reste affiché */ }
  };
  $('quit').onclick = () => {
    if (!room) return goHome(); // la partie contre l'ordinateur est gardée
    if (spy) return leaveRoom();
    sheet('Quitter la partie ?', game.min ? 'Tes amis seront prévenus.' : 'Ton ami sera prévenu.', [['Continuer à jouer', null, 1], ['Quitter', leaveRoom]]);
  };
  const resume = () => {
    const r = game.store.get('room'), b = game.store.get('bot');
    if (r && net.configured()) { friendScreen(); join(r.code); } else if (b) { $('talk').hidden = true; game.resumeBot(b); }
  };
  $('resume').onclick = resume;
  let muted = !!shared.get('mute');
  const draw = () => { fx.setMuted(muted); $('sound').querySelector('.on').style.display = muted ? 'none' : ''; $('sound').querySelector('.off').style.display = muted ? '' : 'none'; $('sound').setAttribute('aria-pressed', !muted); };
  $('sound').onclick = () => { muted = !muted; regler('son', !muted); draw(); }; draw();
  addEventListener('pointerdown', fx.unlock, true); addEventListener('pointerup', fx.unlock, true);
  if (spy) {
    import('./triche.js').then(async t => { if (await t.allowed()) { enter(spy); t.panel(); } else location.replace('../'); }); return;
  }
  const invited = () => { if (game.solo) return ''; const c = location.hash.slice(1).toUpperCase(); return /^[A-Z0-9]{5}!?$/.test(c) ? c : ''; };
  // CODE! = invitation d'un ami déjà acceptée : on entre sans rien demander de plus
  const recevoir = c => { friendScreen(c.slice(0, 5)); if (c.endsWith('!') && moi() && net.configured()) join(c.slice(0, 5)); }, avec = () => game.solo ? '' : /^#avec=([a-z0-9_-]{3,20}(~[0-4])?)$/.exec(location.hash)?.[1] || '';
  if (moi()) setTimeout(() => import('./notif.js').then(n => n.demarrer({ son: () => fx.play('turn'), salon: () => room?.code })).catch(e => console.warn(e)), 1500);
  setTimeout(vider, 2500); // victoires gagnées hors connexion
  if (avec()) creerAvec(avec());
  else if (invited()) recevoir(invited());
  else { show('home'); if (game.store.get('room') && net.configured()) resume(); }
  addEventListener('hashchange', () => { if (avec()) return location.reload(); const c = invited(); if (!c) return; if (!room) recevoir(c); else if (c.endsWith('!') && c.slice(0, 5) !== room.code) location.reload(); });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('../sw.js').catch(() => {});
}
