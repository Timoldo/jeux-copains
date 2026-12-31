// Page des amis : demandes, invitations, groupes. Tout ce qui vient d'un autre joueur passe par textContent.
import { JEUX } from '../jeux.js';
import * as C from '../commun/compte.js';
import * as A from '../commun/amis.js';
import * as N from '../commun/notif.js';
import { avatar } from '../commun/avatars.js';
const $ = id => document.getElementById(id);
const PANNE = { reseau: 'Connexion impossible. Vérifie ton réseau et réessaie.', inactif: 'Les amis ne sont pas encore activés sur ce site.', refus: 'Ça n’a pas marché. Recharge la page et réessaie.' };
const info = t => { $('info').textContent = t; $('info').hidden = !t; };
const el = (tag, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const pic = a => { const e = el('span', '', 'pic'); e.innerHTML = avatar(a) || ''; return e; };
const CROIX = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
// un geste = une écriture : bouton bloqué pendant l'envoi, message clair si ça échoue
async function faire(b, fn) { if (b?.disabled) return false; if (b) b.disabled = true; info(''); let ok = true; try { await fn(); } catch (e) { ok = false; if (!PANNE[e.message]) console.warn(e); info(PANNE[e.message] || PANNE.refus); scrollTo(0, 0); } if (b) b.disabled = false; return ok; }
const bouton = (t, fn, cls = '') => { const b = el('button', t, cls); b.type = 'button'; b.onclick = () => faire(b, () => fn(b)); return b; };
// geste définitif : il faut toucher deux fois
const sur = (b, question, fn) => { let t = 0; const avant = b.innerHTML; b.onclick = () => { if (t) { clearTimeout(t); t = 0; return faire(b, fn); } b.textContent = question; b.classList.remove('x'); t = setTimeout(() => { t = 0; b.innerHTML = avant; if (b.dataset.x) b.classList.add('x'); }, 4000); }; return b; };
const croix = (nom, question, fn) => { const b = bouton('', () => {}, 'x'); b.innerHTML = CROIX; b.dataset.x = 1; b.setAttribute('aria-label', nom); return sur(b, question, fn); };
const ligne = (a, titre, sous, ...bs) => { const li = el('li'), d = el('div'); d.append(el('strong', titre)); if (sous) d.append(el('small', sous)); li.append(pic(a), d, ...bs); return li; };

function ouvrir(titre, texte, boutons) { $('choixT').textContent = titre; $('choixP').textContent = texte; $('choixL').replaceChildren(...boutons); $('choix').showModal(); }
$('choixF').onclick = () => $('choix').close(); $('choix').onclick = e => { if (e.target === $('choix')) $('choix').close(); };
// choisir un jeu : la partie se crée toute seule, puis l'invitation part (voir #avec= dans coque.js)
const jouer = (avec, nom, groupe) => ouvrir(`Jouer avec ${nom}`, groupe ? 'Tout le groupe est invité. Dans un jeu à deux, le premier arrivé joue.' : '', JEUX.filter(j => !j.solo).map(j => {
  const b = el('button'), i = el('img'); i.src = `../${j.id}/affiche.svg`; i.alt = ''; b.type = 'button'; b.dataset.j = j.id; b.append(i, j.title); b.onclick = () => { location.href = `../${j.id}/#avec=${avec}`; }; return b;
}));

function groupe(g, e) {
  const d = el('div', '', 'groupe'), ul = el('ul', '', 'liste'), bas = el('div', '', 'bas'), chef = g.chef === e.moi, M = Object.entries(g.m), libres = e.amis.filter(a => !g.m[a.id]);
  ul.append(...M.sort((a, b) => (b[0] === g.chef) - (a[0] === g.chef)).map(([id, x]) => ligne(x.a, x.n + (id === e.moi ? ' (toi)' : ''), id === g.chef ? 'A créé le groupe' : '', ...(chef && id !== e.moi ? [croix(`Retirer ${x.n} du groupe`, 'Retirer ?', () => A.sortirDuGroupe(g, id))] : []))));
  if (M.length > 1) bas.append(bouton('Jouer ensemble', () => jouer(g.gid, g.nom, true)));
  bas.append(bouton('Ajouter un ami', () => ouvrir(`Ajouter dans « ${g.nom} »`, libres.length ? 'Ton ami recevra une proposition.' : 'Tous tes amis sont déjà dans ce groupe, ou tu n’as pas encore d’amis.', libres.map(a => { const b = bouton('', async () => { await A.proposer(g, a.id); b.lastChild.textContent = 'Proposé ✓'; }); b.append(pic(a.a), el('span', a.n)); return b; })), 'light'));
  bas.append(sur(bouton(chef ? 'Supprimer' : 'Quitter', () => {}, 'light'), 'Sûr ?', () => A.quitter(g)));
  d.append(el('h3', g.nom), ul, bas); return d;
}
let dernier = '';
function dessiner(e) {
  const txt = JSON.stringify(e); if (txt === dernier) return; dernier = txt; // rien de neuf : on ne touche pas à l'écran
  const recu = [
    ...e.invitations.filter(N.jeuDe).map(x => ligne(x.a, x.n, `T’invite à jouer : ${N.jeuDe(x).title}`, bouton('Jouer', () => N.aller(N.lien(x))), croix('Effacer cette invitation', 'Effacer ?', () => A.oublierInvitation(x.id)))),
    ...e.recues.map(x => ligne(x.a, x.n, `${x.id} veut être ton ami`, bouton('Accepter', () => A.ajouter(x.id)), croix(`Refuser ${x.n}`, 'Refuser ?', () => A.refuser(x.id)))),
    ...e.entrees.map(x => ligne(x.a, x.nom, `${x.n} te propose ce groupe`, bouton('Entrer', () => A.entrerGroupe(x.gid, x.id)), croix('Refuser ce groupe', 'Refuser ?', () => A.refuserGroupe(x.gid, x.id)))),
  ];
  $('recu').replaceChildren(...recu); $('pourMoi').hidden = !recu.length;
  $('lesAmis').replaceChildren(...(e.amis.length ? e.amis.map(x => ligne(x.a, x.n, x.id, bouton('Inviter', () => jouer(x.id, x.n)), croix(`Retirer ${x.n} de mes amis`, 'Retirer ?', () => A.retirer(x.id)))) : [el('li', 'Personne pour l’instant. Ajoute quelqu’un juste en dessous.')]));
  $('attente').textContent = e.envoyees.length ? `En attente de réponse : ${e.envoyees.join(', ')}` : '';
  $('groupes').replaceChildren(...e.groupes.map(g => groupe(g, e)));
}

/* ---------- formulaires ---------- */
const dire = (f, t, ok) => { const m = f.querySelector('.msg'); m.textContent = t; m.classList.toggle('ok', !!ok); };
async function envoyer(f, fn, fait, erreurs) { const b = f.querySelector('button'); if (b.disabled) return; b.disabled = true; dire(f, 'Un instant…', true); try { await fn(); f.reset(); dire(f, fait, true); } catch (e) { if (!erreurs[e.message] && !PANNE[e.message]) console.warn(e); dire(f, erreurs[e.message] || PANNE[e.message] || PANNE.refus); } b.disabled = false; }
$('ajout').onsubmit = e => {
  e.preventDefault(); const t = $('qui').value; if (!t.trim()) return dire($('ajout'), 'Écris l’identifiant de ton ami. Il le trouve sur cette page.'); const id = C.normaliser(t).replace(/^@/, ''), deja = A.etat();
  if (deja.amis.some(a => a.id === id)) return dire($('ajout'), 'Vous êtes déjà amis.', true);
  envoyer($('ajout'), () => A.ajouter(t), deja.recues.some(a => a.id === id) ? 'Vous êtes maintenant amis !' : 'Demande envoyée.', { soi: 'C’est ton propre identifiant.', forme: 'Un identifiant fait 3 à 20 caractères, sans espace.', refus: 'Aucun compte ne porte cet identifiant.' });
};
$('nouveau').onsubmit = e => { e.preventDefault(); const n = $('nom').value; if (!n.trim()) return dire($('nouveau'), 'Donne un nom au groupe.'); envoyer($('nouveau'), () => A.creerGroupe(n), 'Groupe créé. Ajoute tes amis !', { trop: 'Tu as déjà créé 5 groupes, c’est le maximum.' }); };
function cloche() { $('cloche').hidden = N.actives() || !['default', 'granted'].includes(N.permis()); }
$('activer').onclick = async () => { const ok = await N.activer(true); cloche(); info(ok ? 'Notifications activées sur ce téléphone.' : 'Ton navigateur bloque les notifications de ce site. Tu peux changer ça dans ses réglages.'); };

/* ---------- ouverture ---------- */
// lien d'ami reçu : gardé le temps de créer un compte s'il le faut
const recu = () => { const m = /^#ajouter=([a-z0-9_-]{3,20})$/.exec(location.hash); if (!m) return; try { localStorage.setItem('bn-ajouter', m[1]); } catch { /* navigation privée */ } history.replaceState(null, '', location.pathname); };
function ouverture() {
  recu(); const m = C.moi(); let qui = ''; try { qui = localStorage.getItem('bn-ajouter') || ''; } catch { /* navigation privée */ }
  $('sans').hidden = !!m; $('avec').hidden = !m; if (!m) { if (qui) info(`Pour ajouter ${qui} en ami, il te faut un compte. Il est gratuit.`); return; }
  if (qui) { try { localStorage.removeItem('bn-ajouter'); } catch { /* rien */ } if (qui !== m.id) { $('qui').value = qui; info(`Touche « Ajouter » pour demander ${qui} en ami.`); $('ajout').scrollIntoView({ block: 'center' }); } }
}
ouverture(); addEventListener('hashchange', ouverture);
const m = C.moi();
if (m) {
  cloche(); $('ident').textContent = m.id; const url = `${location.origin}${location.pathname}#ajouter=${m.id}`;
  import('../commun/vendor/qr.js').then(q => { $('qr').innerHTML = q.qr(url); }, () => { $('qr').hidden = true; });
  $('partager').onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'Jeux entre copains', text: `Ajoute-moi en ami : ${m.id}`, url }); } catch { /* annulé */ } return; }
    try { await navigator.clipboard.writeText(url); $('partager').textContent = 'Lien copié'; setTimeout(() => { $('partager').textContent = 'Envoyer mon lien'; }, 2000); } catch { info(url); }
  };
  A.suivre(dessiner); setInterval(() => { const e = A.etat(); if (e.pret) dessiner(e); }, 60000); // les vieilles invitations s'effacent
  N.demarrer({ muet: true });
  setTimeout(() => { if (!A.etat().pret) info(PANNE.reseau); }, 9000); A.suivre(e => { if (e.pret && $('info').textContent === PANNE.reseau) info(''); });
}
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('../sw.js').catch(() => {});
