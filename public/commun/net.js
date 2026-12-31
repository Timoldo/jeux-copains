// Partie à distance : tout passe par rooms/<code> dans Firebase Realtime Database.
// Le SDK applique nos écritures localement tout de suite, puis les envoie : le tir
// s'affiche donc sans attendre le réseau, et part plus tard si la connexion saute.
import { DATABASE_URL } from './config.js';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans I, L, O, 0, 1
const FIRST = 'bataille'; // ses salons ne portent pas de champ `game`
const SALONS = 30; // comme dans database.rules.json
const FRAICHEUR = 1200000; // un code court resservira après vingt minutes, comme dans database.rules.json
let fb, db;

export const configured = () => !!DATABASE_URL;

async function open() {
  if (db) return;
  fb = await import('./vendor/firebase.js');
  const local = /^http:\/\/(localhost|127\.0\.0\.1):(\d+)\/?\?ns=(.+)$/.exec(DATABASE_URL);
  db = fb.getDatabase(fb.initializeApp({ databaseURL: DATABASE_URL }));
  if (local) fb.connectDatabaseEmulator(db, local[1], +local[2]);
}
const limit = (p, ms = 12000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
// pour les comptes (compte.js) : la même connexion que les parties
export async function base() { await open(); return { fb, db, limit }; }
// jamais tout en chiffres : Firebase classerait ce salon à part, hors de la liste du tricheur
const newCode = () => { for (;;) { const c = Array.from(crypto.getRandomValues(new Uint32Array(5)), n => LETTERS[n % LETTERS.length]).join(''); if (/[A-Z]/.test(c)) return c; } };

// Code court à dire à voix haute : un caractère, deux si tous sont pris. C'est un raccourci vers le vrai code (codes/<court> = { r, t }) ; liens et QR code gardent le vrai.
const heure = async () => Date.now() + (await limit(fb.get(fb.ref(db, '.info/serverTimeOffset'))).then(s => s.val() || 0, () => 0)); // celle du serveur
async function court(perdu) {
  const pris = await limit(fb.get(fb.ref(db, 'codes'))).then(s => s.val() || {}, () => null); if (!pris) return ''; // anciennes règles : code long
  const vieux = await heure() - FRAICHEUR - 5000, L = [...LETTERS], t = c => pris[c]?.t || 0;
  // au hasard parmi les libres, pour que deux créateurs ne visent pas le même ; s'il a quand même été pris plusieurs fois, deux caractères
  const deux = L.flatMap(a => L.map(b => a + b)); for (const l of perdu > 2 ? [deux] : [L, deux]) { const libres = l.filter(c => t(c) < vieux); if (libres.length) return libres[Math.floor(Math.random() * libres.length)]; }
  return '';
}
export const bonCode = t => /^([A-Z0-9]{1,2}|[A-Z0-9]{5})$/.test(t);
// une seconde au moins entre deux essais de code, même en changeant de page
async function souffler() { let d = 0; try { d = +localStorage.getItem('bn-essai') || 0; } catch { /* navigation privée */ } const n = Math.max(Date.now(), Math.min(d + 1000, Date.now() + 1000)); try { localStorage.setItem('bn-essai', n); } catch { /* idem */ } await new Promise(r => setTimeout(r, n - Date.now())); }
// vrai code d'une partie à partir de ce qu'on a tapé ; lève 'absent'
export async function trouver(code) {
  await souffler(); if (code.length === 5) return code; await open();
  const r = (await limit(fb.get(fb.ref(db, `codes/${code}/r`))).catch(e => { if (/permission/i.test(`${e.code} ${e.message}`)) return null; throw e; }))?.val(); if (!r) throw new Error('absent'); return r;
}

// a : avatar du compte, facultatif. S'il est refusé (anciennes règles Firebase), on joue sans.
export async function createRoom(id, name, game, a) {
  await open();
  // Frein contre les abus : garde = { t: début, n: salons créés, c: dernier code }, 30 salons au plus par tranche de dix minutes pour tout le site.
  const frein = () => limit(fb.get(fb.ref(db, 'garde'))).then(s => s.val() || {}, e => { if (/permission/i.test(`${e.code} ${e.message}`)) return null; throw e; }); // null : anciennes règles
  let g = await frein(), suite = !!g?.t; // suite : la tranche en cours continue ; sinon on en ouvre une (au premier essai, l'horloge n'est pas encore sûre)
  for (let t = 0; ; t++) {
    const code = newCode(), bref = await court(t), all = { ['rooms/' + code]: {
      createdAt: fb.serverTimestamp(), starter: Math.random() < 0.5 ? 0 : 1, players: { 0: { id, name, ...(a && (g || !t) && { a }) } },
      ...(game !== FIRST && { game }), ...(bref && { court: bref }),
    }, ...(bref && { ['codes/' + bref]: { r: code, t: fb.serverTimestamp() } }) };
    if (g) Object.assign(all, suite ? { 'garde/n': fb.increment(1), 'garde/c': code } : { garde: { t: fb.serverTimestamp(), n: 1, c: code } });
    try { await limit(fb.update(fb.ref(db), all)); return { code, me: 0 }; }
    catch (e) {
      if (e.message === 'timeout') throw e;
      if (t >= 5 || (t && g?.n >= SALONS && suite)) throw g?.n >= SALONS ? new Error('trop') : e;
      if (g) { g = await frein() || g; suite = !!g.t && await heure() - g.t < 600000; } // tranche finie, ou ouverte par un autre au même instant ; ou code court pris entre-temps
    }
  }
}

// À quel jeu appartient ce code ? null s'il n'existe pas.
export async function gameOf(code) {
  await open();
  const room = (await limit(fb.get(fb.ref(db, 'rooms/' + code)))).val();
  return room && (room.game || FIRST);
}

// Renvoie { code, me } ou lève 'absent', 'autre' (code d'un autre jeu), 'complet' ou 'commence'.
// open : jeu à nombre de joueurs variable ; plus personne n'entre une fois la partie lancée.
export async function joinRoom(code, id, name, game, seats = 2, open_ = false, a = null) {
  await open();
  const room = (await limit(fb.get(fb.ref(db, 'rooms/' + code)))).val();
  if (!room) throw new Error('absent');
  if ((room.game || FIRST) !== game) throw new Error('autre');
  const p = room.players || {};
  for (let me = 0; me < seats; me++) if (p[me]?.id === id) return { code, me };
  if (open_ && room.rounds?.[0]?.setup?.[0]) throw new Error('commence');
  for (let me = 1; me < seats; me++) {
    if (p[me]) continue;
    for (const who of a ? [{ id, name, a }, { id, name }] : [{ id, name }]) {
      try { await limit(fb.set(fb.ref(db, `rooms/${code}/players/${me}`), who)); return { code, me }; }
      catch (e) { if (e.message === 'timeout') throw e; } // place prise entre-temps : la suivante
    }
  }
  throw new Error('complet');
}

/* ---------- accès tricheur : le mot de passe est vérifié par les règles Firebase, il n'est écrit nulle part ici ---------- */
export const secret = t => t.trim().toLowerCase().replace(/[’‘´`]/g, "'").replace(/\s+/g, ' ');
// tous les salons, ou une erreur si le mot de passe est faux
export async function allRooms(k, one) {
  await open();
  return (await limit(fb.get(fb.query(fb.ref(db, 'rooms'), fb.orderByKey(), fb.startAt('!' + k), ...(one ? [fb.limitToFirst(1)] : []))))).val() || {};
}
export const isCheater = async k => { try { await allRooms(k, true); return true; } catch { return false; } };
// change n'importe quoi dans un salon ; changes = { chemin: valeur }, '' = le salon entier
export async function cheat(k, code, changes) {
  await open(); const all = {};
  for (const [p, v] of Object.entries(changes)) all[`rooms/${code}${p && '/' + p}`] = v === 'now' ? fb.serverTimestamp() : v;
  // preuve « secret.numéro », différente à chaque envoi : ce qui est déjà enregistré ne sert donc à personne d'autre
  const send = proof => limit(fb.update(fb.ref(db), { ...all, 'admin/proof': proof }));
  try { await send(`${k}.${Date.now()}-${Math.random().toString(36).slice(2, 10)}`); }
  catch (e) { if (!/permission/i.test(e.code + e.message)) throw e; await send({ k, at: fb.serverTimestamp() }); } // règles Firebase d'avant les comptes
}

// ghost : regarde sans se montrer (aucune trace de présence)
export function watch({ code, me, ghost }, onRoom, onLink) {
  const at = path => fb.ref(db, `rooms/${code}/${path}`);
  // renvoie true si le serveur a accepté, false s'il a refusé (reste en attente hors connexion)
  const put = (path, v) => fb.set(at(path), v).then(() => true, e => { console.warn('Écriture refusée', path, e.message); return false; });
  const here = at('presence/' + me);
  const offs = [
    fb.onValue(fb.ref(db, 'rooms/' + code), s => onRoom(s.val())),
    fb.onValue(fb.ref(db, '.info/connected'), s => {
      onLink(!!s.val());
      if (s.val() && !ghost) { fb.onDisconnect(here).set('off'); fb.set(here, 'on').catch(() => {}); }
    }),
  ];
  return {
    // générique, pour tous les nouveaux jeux : v est toujours un texte
    setup: (round, v) => put(`rounds/${round}/setup/${me}`, v),
    move: (round, i, v) => put(`rounds/${round}/moves/${i}`, { p: me, v }),
    // propre à la bataille navale
    fleet: (round, text) => put(`rounds/${round}/fleets/${me}`, text),
    shot: (round, i, c) => put(`rounds/${round}/shots/${i}`, { p: me, c }),
    want: round => put('want/' + me, round),
    say: (m, n) => put('say/' + me, { m, n }),
    stop(left) {
      offs.forEach(f => f()); if (ghost) return;
      fb.onDisconnect(here).cancel();
      fb.set(here, left ? 'left' : 'off').catch(() => {});
    },
  };
}
