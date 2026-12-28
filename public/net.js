// Partie à distance : tout passe par rooms/<code> dans Firebase Realtime Database.
// Le SDK applique nos écritures localement tout de suite, puis les envoie : le tir
// s'affiche donc sans attendre le réseau, et part plus tard si la connexion saute.
import { DATABASE_URL } from './config.js';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sans I, L, O, 0, 1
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
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), n => LETTERS[n % LETTERS.length]).join('');

export async function createRoom(id, name) {
  await open();
  for (let t = 0; ; t++) {
    const code = newCode();
    try {
      await limit(fb.set(fb.ref(db, 'rooms/' + code), {
        createdAt: fb.serverTimestamp(), starter: Math.random() < 0.5 ? 0 : 1, players: { 0: { id, name } },
      }));
      return { code, me: 0 };
    } catch (e) { if (t >= 2 || e.message === 'timeout') throw e; }
  }
}

// Renvoie { code, me } ou lève une erreur 'absent' / 'complet'.
export async function joinRoom(code, id, name) {
  await open();
  const room = (await limit(fb.get(fb.ref(db, 'rooms/' + code)))).val();
  if (!room) throw new Error('absent');
  const p = room.players || {};
  if (p[0]?.id === id) return { code, me: 0 };
  if (p[1] && p[1].id !== id) throw new Error('complet');
  if (!p[1]) {
    try { await limit(fb.set(fb.ref(db, `rooms/${code}/players/1`), { id, name })); }
    catch (e) { throw e.message === 'timeout' ? e : new Error('complet'); }
  }
  return { code, me: 1 };
}

export function watch({ code, me }, onRoom, onLink) {
  const at = path => fb.ref(db, `rooms/${code}/${path}`);
  const put = (path, v) => fb.set(at(path), v).catch(e => console.warn('Écriture refusée', path, e.message));
  const here = at('presence/' + me);
  const offs = [
    fb.onValue(fb.ref(db, 'rooms/' + code), s => onRoom(s.val())),
    fb.onValue(fb.ref(db, '.info/connected'), s => {
      onLink(!!s.val());
      if (s.val()) { fb.onDisconnect(here).set('off'); fb.set(here, 'on').catch(() => {}); }
    }),
  ];
  return {
    fleet: (round, text) => put(`rounds/${round}/fleets/${me}`, text),
    shot: (round, i, c) => put(`rounds/${round}/shots/${i}`, { p: me, c }),
    want: round => put('want/' + me, round),
    say: (m, n) => put('say/' + me, { m, n }),
    stop(left) {
      offs.forEach(f => f());
      fb.onDisconnect(here).cancel();
      fb.set(here, left ? 'left' : 'off').catch(() => {});
    },
  };
}
