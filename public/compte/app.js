// Page du compte : créer, se connecter, profil, victoires, jeux préférés, mot de passe, suppression.
import { JEUX } from '../jeux.js';
import * as C from '../commun/compte.js';
import { arreter } from '../commun/amis.js';
import * as N from '../commun/notif.js';
import { AVATARS, FONDS, avatar, nomAvatar, auHasard } from '../commun/avatars.js';
const $ = id => document.getElementById(id);
const ETOILE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200l-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z"/></svg>';
const PANNE = {
  inactif: 'Les comptes ne sont pas encore activés sur ce site. Tu peux jouer à tout sans compte.',
  reseau: 'Connexion impossible. Vérifie ton réseau et réessaie.',
};
const dire = (f, t, ok) => { const m = f.querySelector('.msg'); m.textContent = t; m.classList.toggle('ok', !!ok); };
const info = t => { $('info').textContent = t; $('info').hidden = !t; };
// lance une action : bouton bloqué pendant l'envoi, message clair ensuite ; renvoie true si c'est fait
async function agir(f, attente, fn, erreurs = {}) {
  const b = f.querySelector('button:not([data-c],[data-a])') || f; if (b.disabled) return false;
  b.disabled = true; dire(f, attente, true); let ok = false;
  try { await fn(); dire(f, ''); ok = true; }
  catch (e) { if (!PANNE[e.message] && !erreurs[e.message]) console.warn(e); dire(f, erreurs[e.message] || PANNE[e.message] || 'Ça n’a pas marché. Réessaie.'); }
  b.disabled = false; return ok;
}

/* ---------- pas connecté ---------- */
let neuf = true;
function onglet(n) {
  neuf = n; for (const b of $('tabs').children) b.setAttribute('aria-pressed', (b.dataset.tab === 'new') === n);
  for (const e of $('login').querySelectorAll('.new')) e.hidden = !n;
  $('mdp').autocomplete = n ? 'new-password' : 'current-password'; $('go').textContent = n ? 'Créer mon compte' : 'Me connecter'; dire($('login'), '');
}
$('tabs').onclick = e => { const t = e.target.dataset.tab; if (t) onglet(t === 'new'); };
$('see').onchange = () => { $('mdp').type = $('see').checked ? 'text' : 'password'; };
$('id').onchange = () => { $('id').value = C.normaliser($('id').value); }; // on voit l'identifiant tel qu'il sera gardé
$('login').onsubmit = async e => {
  e.preventDefault(); const f = $('login'), id = C.normaliser($('id').value), mdp = $('mdp').value, jeu = $('pseudo').value.trim().slice(0, 14) || id.slice(0, 14); $('id').value = id;
  if (!C.bonId(id)) return dire(f, 'L’identifiant fait 3 à 20 caractères : lettres, chiffres, - ou _.');
  if (mdp.length < 8) return dire(f, 'Le mot de passe fait 8 caractères au moins.');
  const cree = neuf;
  if (!await agir(f, 'Un instant…', () => cree ? C.creer(id, mdp, jeu, auHasard()) : C.entrer(id, mdp), { complet: `Il y a déjà ${C.PLACES} comptes : c’est le maximum. Tu peux jouer à tout sans compte.`, pris: 'Cet identifiant est déjà pris. Choisis-en un autre.', mauvais: 'Identifiant ou mot de passe incorrect.' })) return;
  $('mdp').value = ''; try { if (localStorage.getItem('bn-ajouter')) { location.href = '../amis/'; return; } } catch { /* navigation privée */ } // venu par le lien d'un ami
  N.demarrer(); info(cree ? 'Ton compte est prêt. Choisis ton avatar !' : ''); dessiner(true); scrollTo(0, 0); if (cree) choisir(true);
};

/* ---------- profil ---------- */
const s = n => n > 1 ? 's' : '', el = (tag, text, cls = '') => { const e = document.createElement(tag); e.textContent = text; e.className = cls; return e; };
const titre = id => JEUX.find(j => j.id === id)?.title || id;
function victoires(m) {
  const l = Object.entries(m.stats || {}).map(([id, t]) => ({ id, v: t.v || 0, p: t.p || 0, s: t.s || 0 })).sort((a, b) => b.p + b.s - a.p - a.s), total = l.reduce((n, t) => n + t.v + t.s, 0);
  const box = (dd, dt, cls) => { const d = document.createElement('div'); d.append(el('dt', dt), el('dd', dd, cls)); return d; };
  $('totals').replaceChildren(box(total, `victoire${s(total)}`), box(l[0] ? titre(l[0].id) : 'Aucun pour l’instant', 'jeu le plus joué', 'text'));
  $('stats').replaceChildren(...(l.length ? l.map(t => {
    const li = document.createElement('li'); li.append(el('strong', titre(t.id)));
    if (t.p) li.append(el('span', `Avec des copains : ${t.v} victoire${s(t.v)} en ${t.p} partie${s(t.p)}`));
    if (t.s) li.append(el('span', `${JEUX.find(j => j.id === t.id)?.solo ? 'En solo' : 'Contre l’ordinateur'} : ${t.s} victoire${s(t.s)}`)); return li;
  }) : [el('li', 'Joue une partie : elle s’affichera ici.')]));
}
function preferes(m) {
  $('favs').replaceChildren(...JEUX.map(j => {
    const b = document.createElement('button'), on = !!m.favoris?.[j.id]; b.innerHTML = ETOILE; b.append(j.title); b.dataset.j = j.id; b.setAttribute('aria-pressed', on);
    b.onclick = () => { C.favori(j.id, !on); preferes(C.moi()); $('favs').querySelector(`[data-j="${j.id}"]`).focus({ preventScroll: true }); }; return b;
  }));
}
// les réglages marchent aussi sans compte : ils restent alors sur ce téléphone
const STYLES = [['origine', 'D’origine', 'Un décor par jeu'], ['galerie', 'Galerie', 'Clair et simple'], ['seance', 'Séance', 'Sombre, pour le soir']];
function reglages(m) {
  const p = C.prefs(); (m ? $('picker') : $('out')).after($('prefs')); $('prefsMsg').textContent = m ? 'Gardées dans ton compte, sur tous tes téléphones.' : 'Gardées sur ce téléphone. Avec un compte, elles te suivent partout.';
  $('son').checked = p.son; $('vib').checked = p.vib;
  $('styles').replaceChildren(...STYLES.map(([id, nom, texte]) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.s = id; b.setAttribute('aria-pressed', p.style === id); b.innerHTML = '<i aria-hidden="true"><i></i><i></i><i></i></i>'; b.append(el('strong', nom), el('span', texte));
    b.onclick = () => { C.regler('style', id); reglages(C.moi()); $('styles').querySelector(`[data-s="${id}"]`).focus({ preventScroll: true }); }; return b;
  }));
}
for (const k of ['son', 'vib']) $(k).onchange = () => { C.regler(k, $(k).checked); if (k === 'vib' && $(k).checked) try { navigator.vibrate?.(40); } catch { /* rien */ } };
const NOTIF = { absent: /iPhone|iPad/.test(navigator.userAgent) ? 'Sur iPhone : touche Partager, puis « Sur l’écran d’accueil », et ouvre le site depuis cette icône pour les activer.' : 'Ce navigateur ne sait pas envoyer de notifications.', denied: 'Bloquées par ton navigateur. Autorise-les pour ce site dans ses réglages.' };
function notifs() { const p = N.permis(); $('notifs').checked = N.actives(); $('notifs').disabled = p === 'absent' || p === 'denied'; $('notifsMsg').textContent = NOTIF[p] || 'Pour les invitations et quand c’est à toi de jouer, tant que le site reste ouvert derrière.'; }
$('notifs').onchange = async () => { await N.activer($('notifs').checked); notifs(); };
notifs();
function dessiner(champs) {
  const m = C.moi(); reglages(m); $('out').hidden = !!m; $('in').hidden = !m;
  if (!m) { const p = C.perdu(); if (p) { info('Le mot de passe de ce compte a changé, ou le compte a été supprimé. Reconnecte-toi.'); $('id').value = p; onglet(false); } return; }
  $('face').innerHTML = avatar(m.avatar); $('who').textContent = m.jeu; $('ident').textContent = 'Identifiant : ' + m.id;
  for (const i of document.querySelectorAll('#pass [name=username]')) i.value = m.id;
  if (champs) for (const k of ['jeu', 'prenom', 'nom']) $(k).value = m[k] || '';
  victoires(m); preferes(m);
}
let choix = null; // [personnage, couleur] pendant le choix
function choisir(on) {
  $('picker').hidden = !on; $('change').hidden = on; if (!on) return; const [a, c] = (C.moi()?.avatar || auHasard()).split('-'); choix = [AVATARS.includes(a) ? a : AVATARS[0], +c]; palette();
}
function palette() {
  const bouton = (html, nom, on, fn, k) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.dataset.a = k; b.setAttribute('aria-label', nom); b.setAttribute('aria-pressed', on); b.onclick = () => { fn(); palette(); document.querySelector(`#picker [data-a="${k}"]`).focus({ preventScroll: true }); }; return b; };
  const NOMS = ['Bleu', 'Jaune', 'Corail', 'Vert', 'Violet', 'Rose', 'Nuit', 'Crème'];
  $('colors').replaceChildren(...FONDS.map((f, i) => bouton(`<i style="background:${f}"></i>`, NOMS[i], i === choix[1], () => { choix[1] = i; }, 'f' + i)));
  $('faces').replaceChildren(...AVATARS.map(a => bouton(avatar(`${a}-${choix[1]}`), nomAvatar(a), a === choix[0], () => { choix[0] = a; }, a)));
  $('face').innerHTML = avatar(choix.join('-'));
}
$('change').onclick = () => choisir(true);
$('face').onclick = () => choisir($('picker').hidden) || dessiner();
$('keep').onclick = async () => { if (await agir($('picker'), 'Un instant…', () => C.modifier({ avatar: choix.join('-') }))) { choisir(false); info(''); dessiner(); } };
$('infos').onsubmit = async e => {
  e.preventDefault(); const f = $('infos'), v = k => $(k).value.trim(); if (!v('jeu')) return dire(f, 'Il faut un pseudo pour jouer.');
  if (await agir(f, 'Un instant…', () => C.modifier({ jeu: v('jeu'), prenom: v('prenom'), nom: v('nom') }))) { dessiner(true); dire(f, 'C’est enregistré.', true); }
};
$('leave').onclick = () => { C.sortir(); arreter(); choisir(false); info(''); onglet(false); dessiner(); scrollTo(0, 0); };
$('pass').onsubmit = async e => {
  e.preventDefault(); const f = $('pass'); if ($('new1').value.length < 8) return dire(f, 'Le nouveau mot de passe fait 8 caractères au moins.');
  if ($('new1').value !== $('new2').value) return dire(f, 'Les deux nouveaux mots de passe sont différents.');
  if (await agir(f, 'Un instant…', () => C.changerMotDePasse($('old').value, $('new1').value), { mauvais: 'Le mot de passe actuel est incorrect.' })) { f.reset(); dessiner(); dire(f, 'Mot de passe changé. Tes autres téléphones devront se reconnecter.', true); }
};
let sur = false;
$('erase').onsubmit = async e => {
  e.preventDefault(); const f = $('erase'), b = f.querySelector('button'); if (!$('last').value) return dire(f, 'Tape ton mot de passe.');
  if (!sur) { sur = true; b.textContent = 'Sûr ? Touche encore pour tout effacer'; return; }
  const ok = await agir(f, 'Un instant…', () => C.supprimer($('last').value), { mauvais: 'Mot de passe incorrect.' }); sur = false; b.textContent = 'Supprimer mon compte';
  if (ok) { arreter(); f.reset(); f.parentNode.open = false; choisir(false); onglet(true); dessiner(); info('Ton compte est supprimé.'); scrollTo(0, 0); }
};

/* ---------- ouverture ---------- */
onglet(true); dessiner(true);
N.demarrer();
if (C.moi()) C.rafraichir(true).then(ok => { if (ok) dessiner(!$('infos').contains(document.activeElement)); else info('Hors ligne : voici ton profil tel qu’il était la dernière fois.'); });
else C.actif().then(ok => { if (!ok) { info(PANNE.inactif); $('go').disabled = true; } }, () => info(PANNE.reseau));
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('../sw.js').catch(() => {});
