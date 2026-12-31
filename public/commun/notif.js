// Notifications. Site ouvert : un bandeau, sur toutes les pages. Site en arrière-plan : une vraie notification du téléphone,
// si le joueur l'a permise. Site fermé : rien (il faudrait un serveur) ; l'invitation attend dans le menu et la page des amis.
import { JEUX } from '../jeux.js';
import { moi } from './compte.js';
import * as A from './amis.js';

const RACINE = new URL('../', import.meta.url).href;
const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } };

/* ---------- notifications du téléphone (réglage propre à chaque téléphone) ---------- */
export const permis = () => 'Notification' in window && navigator.serviceWorker ? Notification.permission : 'absent'; // granted, denied, default, absent
export const actives = () => permis() === 'granted' && lire('bn-notif') === true;
// à appeler sur un appui du doigt ; renvoie vrai si c'est activé
export async function activer(on) { if (on && permis() === 'default') await Notification.requestPermission(); garder('bn-notif', on && permis() === 'granted'); return actives(); }
export async function loin(titre, body, url = location.href.split('#')[0], tag = 'partie') {
  if (!document.hidden || !actives()) return false;
  try { const r = await navigator.serviceWorker.getRegistration(); if (!r) return false; await r.showNotification(titre, { body, tag, renotify: true, icon: RACINE + 'icons/192.png', lang: 'fr', data: { url } }); return true; } catch (e) { console.warn(e); return false; }
}

/* ---------- bandeau ---------- */
export const lien = x => `${RACINE}${x.j}/#${x.c}!`;
export function aller(url) { const ici = location.href.split('#')[0] === url.split('#')[0]; location.href = url; if (ici) location.reload(); }
export const jeuDe = x => JEUX.find(j => j.id === x.j && !j.solo);
let boite = null, courant = null, minuteur = 0, opt = {}; const attente = [];
const vus = new Set(lire('bn-vus') || []), vu = k => { vus.add(k); garder('bn-vus', [...vus].slice(-150)); };
function fermer() { clearTimeout(minuteur); courant = null; if (boite) boite.hidden = true; suivant(); }
function suivant() {
  if (courant || document.hidden || !attente.length) return; courant = attente.shift(); vu(courant.k);
  if (!boite) {
    const s = document.createElement('style'); s.textContent = `#notif{position:fixed;z-index:30;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);width:min(calc(100vw - 16px),440px);box-sizing:border-box;padding:12px;border-radius:20px;background:#1b1d20;color:#fff;box-shadow:0 8px 28px #0008,0 0 0 1px #ffffff24;font:600 16px/1.3 Saira,system-ui,sans-serif;display:grid;gap:10px;animation:notif .25s cubic-bezier(.2,.8,.3,1)}#notif[hidden]{display:none}@keyframes notif{from{transform:translate(-50%,-130%)}}#notif>div{display:flex;align-items:center;gap:10px}#notif p{margin:0;flex:1;overflow-wrap:anywhere}#notif i{flex:none;width:38px;height:38px;border-radius:50%;overflow:hidden}#notif i:empty{display:none}#notif i svg{display:block;width:100%;height:100%}#notif button{flex:1;min-width:0;height:44px;margin:0;padding:0 12px;border:0;border-radius:22px;background:#ffffff26;color:#fff;font:inherit;cursor:pointer;box-shadow:none}#notif button.oui{background:#fff;color:#17191c}#notif button:focus-visible{outline:3px solid #ffd35c;outline-offset:2px}@media(prefers-reduced-motion:reduce){#notif{animation:none}}`;
    boite = document.createElement('aside'); boite.id = 'notif'; boite.setAttribute('role', 'status'); document.head.append(s); document.body.append(boite);
  }
  const c = courant, ligne = document.createElement('div'), pic = document.createElement('i'), p = document.createElement('p'), bas = document.createElement('div'); p.textContent = c.texte; ligne.append(pic, p);
  const bouton = (t, f, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = cls; b.onclick = () => { fermer(); f?.(); }; bas.append(b); };
  if (c.fait) { bouton('Plus tard'); bouton(c.fait, c.action, 'oui'); } else bouton('OK');
  import('./avatars.js').then(m => { if (courant === c) pic.innerHTML = m.avatar(c.a) || ''; }).catch(() => {});
  boite.replaceChildren(ligne, bas); boite.hidden = true; void boite.offsetWidth; boite.hidden = false; opt.son?.(); try { navigator.vibrate?.([50, 60, 50]); } catch { /* rien */ }
  minuteur = setTimeout(fermer, 12000);
}
const essayer = p => p.catch(e => console.warn(e));
function regarder(e) {
  const l = [], oublie = regarder.oublie ||= new Set(), hier = Date.now() - 86400000;
  for (const x of e.invitations) {
    const j = jeuDe(x), k = `i:${x.id}:${x.t}`; if (!j) continue;
    if (x.c === opt.salon?.()) { if (!oublie.has(k)) { oublie.add(k); vu(k); essayer(A.oublierInvitation(x.id)); } continue; } // j'y suis déjà
    l.push({ k, a: x.a, texte: `${x.n} t’invite à jouer : ${j.title}`, fait: 'Jouer', action: () => aller(lien(x)), url: lien(x) });
  }
  for (const x of e.recues) l.push({ k: `d:${x.id}:${x.t}`, a: x.a, texte: `${x.n} (${x.id}) veut être ton ami`, fait: 'Accepter', action: () => { vu(`o:${x.id}:${x.t}`); essayer(A.ajouter(x.id)); }, url: RACINE + 'amis/' });
  for (const x of e.entrees) l.push({ k: `g:${x.id}:${x.gid}`, a: x.a, texte: `${x.n} te propose d’entrer dans le groupe « ${x.nom} »`, fait: 'Entrer', action: () => essayer(A.entrerGroupe(x.gid, x.id)), url: RACINE + 'amis/' });
  for (const x of e.amis) if (x.t > hier && !vus.has(`d:${x.id}:${x.t}`)) l.push({ k: `o:${x.id}:${x.t}`, a: x.a, texte: `${x.n} et toi êtes maintenant amis`, url: RACINE + 'amis/' });
  // ce qui n'est plus vrai (invitation retirée, demande déjà acceptée) disparaît
  const la = new Set(l.map(x => x.k)); for (let i = attente.length; i--;) if (!la.has(attente[i].k)) attente.splice(i, 1);
  if (courant && !la.has(courant.k)) fermer();
  for (const x of l) if (!vus.has(x.k) && courant?.k !== x.k && !attente.some(y => y.k === x.k)) { attente.push(x); if (document.hidden) loin('Jeux entre copains', x.texte, x.url, x.k); }
  if (opt.muet && !document.hidden) { for (const x of attente.splice(0)) vu(x.k); } else suivant();
}
// opt : son() au moment du bandeau, salon() = code de la partie ouverte, muet = la page montre déjà tout
export function demarrer(o = {}) {
  opt = o; if (!moi()) return; A.suivre(regarder);
  addEventListener('visibilitychange', () => { if (opt.muet) attente.length = 0; else suivant(); }); addEventListener('bn-salon', () => { const e = A.etat(); if (e.pret) regarder(e); });
}
