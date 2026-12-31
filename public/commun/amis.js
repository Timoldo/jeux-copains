// Amis, groupes et invitations (il faut un compte). Tout est vérifié par les règles Firebase.
//   comptes/<moi>/amis/<lui>      je veux de lui comme ami ; amis = chacun l'a dit de son côté
//   reseau/<lui>/<moi>            ce que je lui dis : { n: pseudo, a: avatar, ami: date, inv: invitation à jouer, gr: { <groupe>: nom } }
//                                 une seule place par expéditeur : personne ne peut inonder personne
//   groupes/<chef>~<0 à 4>        { chef, nom, m: { <membre>: { n, a, par } } } ; on n'y entre qu'invité par un ami membre
import { base } from './net.js';
import { moi, acces, signer, normaliser, bonId } from './compte.js';

export const DUREE = 7200000; // une invitation à jouer s'oublie après deux heures
const MAINTENANT = { '.sv': 'timestamp' };
const carte = () => { const m = moi(); return { n: m.jeu, a: m.avatar }; };
const dire = (lui, quoi) => { const { id } = acces(), c = carte(), t = {}; for (const [k, v] of Object.entries({ ...c, ...quoi })) t[`reseau/${lui}/${id}/${k}`] = v; return t; };

/* ---------- lecture en direct ---------- */
const brut = { boite: null, amis: null, liste: null, groupes: {} }, suivis = new Set(); let moiId = '', offs = [], decale = 0;
let pret = null; // rempli à la première lecture complète
export const etat = () => {
  const b = brut.boite || {}, voulus = brut.amis || {}, E = Object.entries(b), t = Date.now() + decale;
  const g = Object.entries(brut.groupes).map(([gid, x]) => ({ gid, nom: x.nom, chef: x.chef, m: x.m || {} })).sort((a, c) => a.nom.localeCompare(c.nom));
  return {
    pret: !!pret, moi: moiId, groupes: g,
    amis: E.filter(([i, x]) => x.ami && voulus[i]).map(([id, x]) => ({ id, n: x.n, a: x.a, t: x.ami })).sort((a, c) => a.n.localeCompare(c.n)),
    recues: E.filter(([i, x]) => x.ami && !voulus[i]).map(([id, x]) => ({ id, n: x.n, a: x.a, t: x.ami })),
    envoyees: Object.keys(voulus).filter(i => !b[i]?.ami),
    invitations: E.filter(([, x]) => x.inv && t - x.inv.t < DUREE).map(([id, x]) => ({ id, n: x.n, a: x.a, ...x.inv })).sort((a, c) => c.t - a.t),
    entrees: E.filter(([i]) => voulus[i]).flatMap(([id, x]) => Object.entries(x.gr || {}).filter(([gid]) => !brut.groupes[gid]).map(([gid, nom]) => ({ id, n: x.n, a: x.a, gid, nom }))),
  };
};
const prevenir = () => { if (brut.boite && brut.amis && brut.liste && Object.keys(brut.liste).every(g => brut.liste[g] === 'perdu' || brut.groupes[g])) pret = true; if (pret) for (const f of suivis) f(etat()); };
let branche = null;
async function brancher() {
  const s = acces(); if (!s) return; moiId = s.id;
  const { fb, db } = await base(), mien = p => fb.query(fb.ref(db, p), fb.orderByKey(), fb.startAt('!' + s.k)), non = e => { if (!/permission/i.test(`${e.code} ${e.message}`)) console.warn(e); };
  const sg = new Map();
  offs.push(fb.onValue(fb.ref(db, '.info/serverTimeOffset'), v => { decale = v.val() || 0; }));
  offs.push(fb.onValue(mien('reseau/' + s.id), v => { brut.boite = v.val() || {}; prevenir(); }, non));
  offs.push(fb.onValue(mien(`comptes/${s.id}/amis`), v => { brut.amis = v.val() || {}; prevenir(); }, non));
  offs.push(fb.onValue(mien(`comptes/${s.id}/groupes`), v => {
    const l = v.val() || {}; brut.liste = { ...l }; const oublier = g => { delete brut.groupes[g]; if (brut.liste[g]) brut.liste[g] = 'perdu'; sg.get(g)?.(); sg.delete(g); prevenir(); };
    for (const g of sg.keys()) if (!l[g]) oublier(g);
    for (const g of Object.keys(l)) if (!sg.has(g)) {
      sg.set(g, () => {}); sg.set(g, fb.onValue(fb.query(fb.ref(db, 'groupes/' + g), fb.orderByKey(), fb.startAt('!' + s.k), fb.endAt('~' + s.id)), w => {
        const x = w.val(); if (x?.m?.[s.id]) { brut.groupes[g] = x; prevenir(); } else oublier(g); // groupe supprimé, ou on m'en a retiré
      }, () => oublier(g)));
    }
    prevenir();
  }, non));
}
// f(état) est appelée à chaque changement ; renvoie de quoi arrêter
export function suivre(f) { suivis.add(f); branche ||= brancher().catch(e => { console.warn(e); branche = null; }); if (pret) f(etat()); return () => suivis.delete(f); }
export function arreter() { for (const o of offs) o(); offs = []; branche = pret = null; brut.boite = brut.amis = brut.liste = null; brut.groupes = {}; }

/* ---------- amis ---------- */
// demander et accepter, c'est le même geste. Erreurs : soi, forme, refus (personne ne porte ce nom), reseau, inactif
export async function ajouter(texte) {
  const lui = normaliser(texte).replace(/^@/, ''), { id } = acces(); if (lui === id) throw new Error('soi'); if (!bonId(lui)) throw new Error('forme');
  await signer({ [`comptes/${id}/amis/${lui}`]: true, ...dire(lui, { ami: MAINTENANT }) }); return lui;
}
export const refuser = lui => signer({ [`reseau/${acces().id}/${lui}`]: null });
export const retirer = lui => { const { id } = acces(); return signer({ [`comptes/${id}/amis/${lui}`]: null, [`reseau/${lui}/${id}`]: null, [`reseau/${id}/${lui}`]: null }); };

/* ---------- groupes ---------- */
export async function creerGroupe(nom) {
  const { id } = acces(), pris = new Set(etat().groupes.map(g => g.gid)), libre = [0, 1, 2, 3, 4].map(n => `${id}~${n}`).find(g => !pris.has(g)); if (!libre) throw new Error('trop');
  await signer({ ['groupes/' + libre]: { chef: id, nom: nom.trim().slice(0, 20), m: { [id]: { ...carte(), par: id } } }, [`comptes/${id}/groupes/${libre}`]: true }); return libre;
}
export const proposer = (g, lui) => signer(dire(lui, { ['gr/' + g.gid]: g.nom }));
export const entrerGroupe = (gid, par) => { const { id } = acces(); return signer({ [`groupes/${gid}/m/${id}`]: { ...carte(), par }, [`comptes/${id}/groupes/${gid}`]: true, [`reseau/${id}/${par}/gr/${gid}`]: null }); };
export const refuserGroupe = (gid, par) => signer({ [`reseau/${acces().id}/${par}/gr/${gid}`]: null });
export const quitter = g => { const { id } = acces(); return signer({ [g.chef === id ? 'groupes/' + g.gid : `groupes/${g.gid}/m/${id}`]: null, [`comptes/${id}/groupes/${g.gid}`]: null }); };
export const sortirDuGroupe = (g, lui) => signer({ [`groupes/${g.gid}/m/${lui}`]: null });

/* ---------- inviter à jouer ---------- */
export const inviterAmi = (lui, c, j) => signer(dire(lui, { inv: { c, j, t: MAINTENANT } }));
// tout le groupe d'un coup ; si quelqu'un vient de le quitter, un par un. Renvoie le nombre d'invités.
export async function inviterGroupe(g, c, j) {
  const eux = Object.keys(g.m).filter(i => i !== moiId), inv = { c, j, t: MAINTENANT, g: g.gid }; if (!eux.length) return 0;
  try { await signer(Object.assign({}, ...eux.map(i => dire(i, { inv })))); return eux.length; }
  catch (e) { if (e.message !== 'refus') throw e; let n = 0; for (const i of eux) await signer(dire(i, { inv })).then(() => { n++; }, () => {}); return n; }
}
export const oublierInvitation = lui => signer({ [`reseau/${acces().id}/${lui}/inv`]: null });

// ce qu'il faut effacer avec le compte
export async function effacerTout() {
  const { id, k } = acces(), { fb, db, limit } = await base(), lire = async p => (await limit(fb.get(fb.query(fb.ref(db, p), fb.orderByKey(), fb.startAt('!' + k))))).val() || {};
  const [boite, amis, groupes] = await Promise.all([lire('reseau/' + id), lire(`comptes/${id}/amis`), lire(`comptes/${id}/groupes`)]), t = { [`avis/${id}`]: null };
  for (const i of new Set([...Object.keys(boite), ...Object.keys(amis)])) { t[`reseau/${id}/${i}`] = null; t[`reseau/${i}/${id}`] = null; }
  for (const g of Object.keys(groupes)) { // un groupe déjà supprimé par son chef n'a plus rien à effacer
    const x = await limit(fb.get(fb.query(fb.ref(db, 'groupes/' + g), fb.orderByKey(), fb.startAt('!' + k), fb.endAt('~' + id)))).then(v => v.val(), () => null); if (x) t[x.chef === id ? 'groupes/' + g : `groupes/${g}/m/${id}`] = null;
  }
  return t;
}
