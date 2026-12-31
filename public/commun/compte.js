// Compte facultatif : un identifiant, un mot de passe, et un profil rangé dans Firebase.
// Le mot de passe ne quitte jamais ce téléphone : on en tire une clé, et c'est elle que les règles vérifient.
//   cles/<id>     la clé, que personne ne peut relire
//   preuves/<id>  « clé.numéro » : chaque écriture doit changer cette ligne, ce que seule la clé permet
//   comptes/<id>  le profil, lisible et modifiable seulement avec la clé
//   nombre        { n: comptes existants, id: dernier créé ou effacé }, pour s'arrêter à 50
import { base, configured } from './net.js';

const memoire = {}; // navigation privée
const lire = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : memoire[k] ?? null; } catch { return memoire[k] ?? null; } };
const garder = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); delete memoire[k]; } catch { memoire[k] = v; } };
// session = { id, k: clé, profil, vu: dernière lecture, perdu: la clé n'est plus acceptée }
const session = () => { const s = lire('compte'); return s?.id && s.k && s.profil ? s : null; };
const file = () => lire('compte-file') || []; // ce qui attend d'être envoyé
const hasard = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join('');
const MAINTENANT = { '.sv': 'timestamp' }, PLUS_UN = { '.sv': { increment: 1 } };
export const PLACES = 50; // comptes au plus, comme dans database.rules.json
const GARDES = 100; // parties déjà comptées dont on se souvient

export const normaliser = t => t.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const bonId = id => /^[a-z0-9_-]{3,20}$/.test(id) && /[a-z]/.test(id);
export async function cleDe(id, mdp) {
  const t = new TextEncoder(), m = await crypto.subtle.importKey('raw', t.encode(mdp.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: t.encode('jeux-copains/compte/1/' + id), iterations: 600000 }, m, 256);
  return btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+', '-').replaceAll('/', '_').replace('=', '');
}

/* ---------- Firebase ---------- */
// Les erreurs lancées portent un de ces noms : inactif (règles pas encore publiées), reseau, mauvais, pris.
const refus = e => /permission/i.test(`${e.code} ${e.message}`);
// « version » n'est lisible qu'avec les règles qui connaissent les comptes
export async function actif() {
  if (!configured()) return false;
  try { const { fb, db, limit } = await base(); await limit(fb.get(fb.ref(db, 'version'))); return true; }
  catch (e) { if (refus(e)) return false; throw new Error('reseau'); }
}
const expliquer = async (e, nom) => new Error(!refus(e) ? 'reseau' : await actif() ? nom : 'inactif');
async function profilDe(id, k) {
  const { fb, db, limit } = await base();
  return (await limit(fb.get(fb.query(fb.ref(db, 'comptes/' + id), fb.orderByKey(), fb.startAt('!' + k))))).val() || {};
}
async function ecrire({ id, k }, champs, autres = {}) {
  const { fb, db, limit } = await base(), t = { [`preuves/${id}`]: `${k}.${Date.now().toString(36)}${hasard(8)}`, ...autres };
  for (const [p, v] of Object.entries(champs)) t[`comptes/${id}/${p}`] = v;
  await limit(fb.update(fb.ref(db), t));
}

// pour amis.js : qui est connecté sur ce téléphone, et une écriture signée par ce compte
export const acces = () => { const s = session(); return s && !s.perdu ? { id: s.id, k: s.k } : null; };
export async function signer(changes) { try { await ecrire(session(), {}, changes); } catch (e) { throw await expliquer(e, 'refus'); } }

/* ---------- entrer, sortir ---------- */
const ouvrir = (id, k, profil) => { garder('compte', { id, k, profil, vu: Date.now() }); refleter(); vider(); };
// reste-t-il de la place pour un nouveau compte ?
async function places() { const { fb, db, limit } = await base(); return ((await limit(fb.get(fb.ref(db, 'nombre/n'))).catch(() => null))?.val() || 0) < PLACES; }
export async function creer(id, mdp, jeu, avatar) {
  if (!await actif()) throw new Error('inactif');
  const k = await cleDe(id, mdp), ici = prefs(), profil = { cree: MAINTENANT, jeu, avatar, prefs: ici };
  try { await ecrire({ id, k }, {}, { [`cles/${id}`]: k, [`comptes/${id}`]: profil, 'nombre/n': PLUS_UN, 'nombre/id': id }); }
  catch (e) { // peut-être créé juste avant, sans que la réponse nous arrive
    const deja = refus(e) && await profilDe(id, k).catch(() => null); if (!deja) throw await expliquer(e, await places() ? 'pris' : 'complet');
    return ouvrir(id, k, deja);
  }
  ouvrir(id, k, { ...profil, cree: Date.now() });
}
export async function entrer(id, mdp) {
  const k = await cleDe(id, mdp); let p;
  try { p = await profilDe(id, k); } catch (e) { throw await expliquer(e, 'mauvais'); }
  ouvrir(id, k, p);
}
export const sortir = () => garder('compte', null);
export async function changerMotDePasse(ancien, nouveau) {
  const s = session(); if (await cleDe(s.id, ancien) !== s.k) throw new Error('mauvais');
  const k = await cleDe(s.id, nouveau);
  try { await ecrire(s, {}, { [`cles/${s.id}`]: k }); } catch (e) { throw await expliquer(e, 'mauvais'); }
  garder('compte', { ...session(), k });
}
export async function supprimer(mdp) {
  const s = session(); if (await cleDe(s.id, mdp) !== s.k) throw new Error('mauvais');
  const liens = await (await import('./amis.js')).effacerTout().catch(e => { console.warn(e); return {}; }); // plus aucune trace chez les amis
  try { await ecrire(s, {}, { ...liens, [`cles/${s.id}`]: null, [`comptes/${s.id}`]: null, 'nombre/n': { '.sv': { increment: -1 } }, 'nombre/id': s.id }); } catch (e) { throw await expliquer(e, 'mauvais'); }
  sortir(); garder('compte-file', file().filter(x => x.id !== s.id));
  try { const { fb, db, limit } = await base(); await limit(fb.set(fb.ref(db, 'preuves/' + s.id), null)); } catch (e) { console.warn(e); } // il ne reste rien
}

/* ---------- profil ---------- */
// profil gardé sur ce téléphone, avec ce qui n'est pas encore envoyé ; null si personne n'est connecté
export function moi() {
  const s = session(); if (!s || s.perdu) return null;
  const p = structuredClone(s.profil); for (const x of file()) if (x.id === s.id) appliquer(p, x);
  return { ...p, id: s.id };
}
export const perdu = () => { const s = session(); return s?.perdu ? s.id : ''; };
// champs = { jeu, avatar, prenom, nom } ; un texte vide efface le champ
export async function modifier(champs) {
  const s = session(), c = Object.fromEntries(Object.entries(champs).map(([p, v]) => [p, v || null]));
  try { await ecrire(s, c); } catch (e) { throw await expliquer(e, 'mauvais'); }
  const n = session(); if (n?.id === s.id) garder('compte', { ...n, profil: { ...n.profil, ...c } });
}
// relit le profil si la copie a plus de cinq minutes ; renvoie true si quelque chose a pu changer
export async function rafraichir(tout) {
  const s = session(); if (!s || s.perdu) return false;
  await vider(); if (!tout && Date.now() - s.vu < 300000) return false;
  return relire(s);
}
async function relire(s) {
  let p, fini = false;
  try { p = await profilDe(s.id, s.k); } catch (e) { fini = (await expliquer(e, 'mauvais').catch(x => x)).message === 'mauvais'; if (!fini) return false; }
  const n = session(); if (n?.id !== s.id || n.k !== s.k) return true; // changé entre-temps
  garder('compte', fini ? { ...n, perdu: true } : { ...n, profil: p, vu: Date.now() }); refleter(); return true;
}

/* ---------- préférences : gardées sur ce téléphone, et dans le compte s'il y en a un ---------- */
// style : design du site (voir style.js) ; son, vib : vrai ou faux. « bn-mute » est l'ancien réglage du son, partagé par tous les jeux.
export const prefs = () => ({ style: lire('bn-style') || 'origine', son: !lire('bn-mute'), vib: lire('bn-vib') !== false });
function noter(k, v) { k === 'son' ? garder('bn-mute', !v) : garder('bn-' + k, v); if (k === 'style') dispatchEvent(new Event('bn-style')); }
export function regler(k, v) { noter(k, v); const s = session(); if (s && !s.perdu) ajouter({ id: s.id, r: k, v }); }
// le compte a le dernier mot : ses réglages remplacent ceux du téléphone
function refleter() { const ici = prefs(); for (const [k, v] of Object.entries(moi()?.prefs || {})) if (k in ici && ici[k] !== v) noter(k, v); }

/* ---------- victoires et jeux préférés : notés ici d'abord, envoyés dès que possible ---------- */
// x = { u: numéro, id, c: partie, j: jeu, q: compteurs à augmenter } ou { u, id, f: jeu, on } ou { u, id, r: réglage, v }
// v = victoires et p = parties à distance ; s = victoires en solo ou contre l'ordinateur
function appliquer(p, x) {
  if (x.r) { p.prefs = { ...p.prefs, [x.r]: x.v }; return; }
  if (x.f) { p.favoris = { ...p.favoris }; if (x.on) p.favoris[x.f] = true; else delete p.favoris[x.f]; return; }
  const t = (p.stats ||= {})[x.j] ||= {}; for (const q of x.q) t[q] = (t[q] || 0) + 1; (p.faits ||= {})[x.c] = Date.now();
}
function champs(p, x) {
  if (x.r) return { [`prefs/${x.r}`]: x.v };
  if (x.f) return { [`favoris/${x.f}`]: x.on || null };
  const c = { [`faits/${x.c}`]: MAINTENANT }, vieux = Object.entries(p.faits || {}).sort((a, b) => b[1] - a[1]).slice(GARDES);
  for (const q of x.q) c[`stats/${x.j}/${q}`] = PLUS_UN; for (const [k] of vieux) c[`faits/${k}`] = null;
  return c;
}
const ajouter = x => { garder('compte-file', [...file(), { u: hasard(10), ...x }]); vider(); };
export function favori(jeu, on) { const s = session(); if (s && !s.perdu) ajouter({ id: s.id, f: jeu, on }); }
export function compter(jeu, partie, gagne, loin) {
  const m = moi(); if (!m || m.faits?.[partie] || (!loin && !gagne)) return;
  ajouter({ id: m.id, c: partie, j: jeu, q: loin ? gagne ? 'vp' : 'p' : 's' });
}
let envoi = null;
// Une partie déjà comptée est refusée par les règles (faits/<partie>) : renvoyer dans le doute est sans danger.
export const vider = () => envoi ||= envoyer().catch(e => { if (!/timeout/.test(e.message)) console.warn(e); }).finally(() => { envoi = null; });
async function envoyer() {
  for (;;) {
    const s = session(), x = s && !s.perdu && file().find(x => x.id === s.id); if (!x) return;
    const oter = () => garder('compte-file', file().filter(y => y.u !== x.u));
    const c = champs(s.profil, x);
    try { await ecrire(s, c); }
    catch (e) {
      if (!refus(e) || !await relire(s) || session()?.perdu) return; // hors ligne, règles pas publiées, ou mot de passe changé
      if (session()?.k === s.k) oter(); // déjà compté
      continue;
    }
    const n = session(); if (n?.id === s.id) { appliquer(n.profil, x); for (const p in c) if (c[p] === null) delete n.profil.faits?.[p.slice(6)]; garder('compte', n); } oter();
  }
}
addEventListener('online', vider);
