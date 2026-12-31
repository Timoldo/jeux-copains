import rules from './aide.js';
import { replay, permis, enFrancais, traduire, depuisPlacement, versFen, tourner, probleme, CASES, DEBUT } from './regles.js';
import { plateau, dessin, nomPiece } from './plateau.js';
import * as M from './moteur.js';
import * as fx from '../commun/fx.js';
import { $, wait, makeStore, show, sheet, closeSheet, say, bubble, room, foeName, goHome, leaveRoom, rematch, resultat, start } from '../commun/coque.js';

const store = makeStore('echecs-'), RAISON = { mat: 'Échec et mat.', abandon: 'Par abandon.', pat: 'Pat : plus aucun coup possible.', materiel: 'Plus assez de pièces pour gagner.', repetition: 'Trois fois la même position.', cinquante: 'Cinquante coups sans prise ni pion.' };
// Partie en cours : { mode: 'loin'|'ordi'|'local'|'suivi', me, starter (joue les blancs), moves, fen?, niveau?, name, shown, ended, choisie }
let G = null, busy = false, epoch = 0;
const NOM = c => c === 'w' ? 'Blancs' : 'Noirs', B = plateau($('board'), { toucher, glisser, prendre: k => miens(k) });
const etat = () => replay(G.starter, G.moves.slice(0, G.shown), G.fen), partage = () => G.mode === 'local' || G.mode === 'suivi';
function garder() { if (G.mode !== 'loin') { const { mode, me, starter, moves, fen, niveau } = G; store.set('bot', { mode, me, starter, moves, fen, niveau, sens: B.sens }); } }

/* ---------- partie ---------- */
function commencer(g) {
  epoch++; busy = false; M.arreter(); G = { ...g, ended: false, choisie: '', shown: Math.max(0, g.moves.length - 1) };
  $('versus').textContent = G.mode === 'suivi' ? 'Partie suivie' : G.mode === 'local' ? 'Blancs – Noirs' : 'Contre ' + G.name;
  B.tourner(g.sens || (partage() || G.me === G.starter ? 'w' : 'b')); $('barre').hidden = $('avis').hidden = G.mode !== 'suivi'; $('avis').textContent = ''; outils(); show('game'); say(''); dessiner(etat()); pump();
}
function outils() {
  const l = G.mode === 'loin' ? [['Retourner', retourner], ['Abandonner', abandonner]] : G.mode === 'suivi' ? [['Annuler', annuler], ['Tourner', retourner], ['Corriger', corriger], ['Photos', () => { M.arreter(); photos(); }]] : [['Annuler', annuler], ['Retourner', retourner], ...(G.mode === 'ordi' ? [['Abandonner', abandonner]] : [])];
  $('tools').replaceChildren(...l.map(([t, f]) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = t; b.onclick = f; return b; }));
}
function dessiner(st) {
  B.mettre(st.pieces); const p = G.choisie && permis(st.fen).l[G.choisie], d = st.dernier;
  B.marquer({ dernier: d ? [d.slice(0, 2), d.slice(2, 4)] : [], choisie: G.choisie, buts: p || [], echec: st.echec ? Object.keys(st.pieces).find(k => st.pieces[k] === st.couleur + 'k') : '' });
  const debut = (G.fen || DEBUT).split(' ')[1] === 'b' ? 1 : 0, S = st.sans.map(enFrancais); $('coups').replaceChildren(...S.flatMap((s, i) => { const n = i + debut, e = document.createElement(i === S.length - 1 ? 'b' : 'span'); e.textContent = `${n % 2 ? i ? '' : '1… ' : `${n / 2 + 1}. `}${s}`; return [e, ' ']; })); $('coups').scrollLeft = 1e6;
}
async function pump() {
  if (busy || !G) return; busy = true; const run = epoch, vivant = () => run === epoch;
  while (G.shown < G.moves.length) {
    const avant = etat(); G.shown++; const st = etat(); if (st.faits.length === avant.faits.length && !st.over) continue;
    G.choisie = ''; dessiner(st); if (st.faits.length > avant.faits.length) { fx.play(st.echec ? 'hit' : 'tap'); await wait(230); if (!vivant()) return; }
  }
  busy = false; const st = etat(); dessiner(st); if (st.over) return finir(st);
  const mien = partage() || st.turn === G.me, ech = st.echec ? ' : échec !' : '';
  say(partage() ? `Aux ${NOM(st.couleur)} de jouer${ech}` : mien ? st.echec ? 'À toi : échec !' : 'À toi de jouer' : `${G.name} réfléchit…`);
  if (G.mode === 'suivi') evaluer(st);
  if (!mien && G.mode === 'ordi') {
    const t = Date.now(); let v; try { v = await M.coupOrdi(st.fen, G.niveau); } catch { if (vivant()) sheet('L’ordinateur ne répond pas', 'Il faut du réseau la première fois.', [['Réessayer', pump, 1], ['Menu', goHome]]); return; }
    await wait(Math.max(0, 700 - Date.now() + t)); if (vivant() && !busy && v && etat().turn !== G.me) ajouter(v, 1 - G.me);
  }
}
function ajouter(v, p) { G.moves.push({ p, v }); garder(); pump(); }
const peutJouer = () => { if (!G || busy || G.ended || G.shown < G.moves.length) return null; const st = etat(); return !st.over && (partage() || st.turn === G.me) ? st : null; };
const miens = k => { const st = peutJouer(); return !!st && st.pieces[k]?.[0] === st.couleur; };
function toucher(k, garde) {
  const st = peutJouer(); if (!st) return; if (G.choisie && !garde && permis(st.fen).l[G.choisie]?.includes(k)) return jouer(st, G.choisie, k);
  G.choisie = miens(k) && (garde || k !== G.choisie) ? k : ''; dessiner(st);
}
function glisser(de, vers) { const st = peutJouer(); if (!st) return; if (vers && permis(st.fen).l[de]?.includes(vers)) jouer(st, de, vers); else { G.choisie = ''; dessiner(st); } }
function jouer(st, de, vers) {
  const go = x => { if (!G || etat().fen !== st.fen) return; G.choisie = ''; const v = de + vers + x; if (G.mode === 'loin') room.link.move(room.round, G.moves.length, v); else ajouter(v, st.turn); };
  if (!permis(st.fen).promo.has(de + vers)) return go('');
  sheet('Ton pion devient…', '', [['Annuler', () => { G.choisie = ''; dessiner(st); }]]); const d = document.createElement('div'); d.id = 'promo';
  for (const x of 'qrbn') { const b = document.createElement('button'); b.innerHTML = dessin(st.couleur + x); b.setAttribute('aria-label', nomPiece(st.couleur + x)); b.onclick = () => { closeSheet(); go(x); }; d.append(b); } $('sheetBtns').prepend(d);
}
const retourner = () => { B.tourner(); $('barre').classList.toggle('inverse', B.sens === 'b'); garder(); };
function annuler() {
  if (!G || G.ended || !G.moves.length) return; M.arreter(); epoch++; busy = false; const n = G.mode === 'ordi' ? etat().turn === G.me ? 2 : 1 : 1; if (G.moves.length < n) return pump();
  G.moves.splice(-n); G.shown = G.moves.length; G.choisie = ''; garder(); say(''); pump();
}
function abandonner() { if (!G || G.ended) return; sheet('Abandonner la partie ?', '', [['Continuer à jouer', null, 1], ['Abandonner', () => { if (!G || G.ended) return; if (G.mode === 'loin') room.link.move(room.round, G.moves.length, 'x'); else { M.arreter(); epoch++; busy = false; ajouter('x', G.me); } }]]); }
async function finir(st) {
  if (G.ended) return; G.ended = true; const run = epoch, nul = st.winner === null, gagne = st.winner === G.me, mode = G.mode;
  const titre = nul ? 'Égalité' : partage() ? `Les ${st.winner === G.starter ? 'Blancs' : 'Noirs'} gagnent !` : gagne ? 'Victoire !' : `${G.name} gagne`;
  if (mode !== 'loin') store.set('bot', null); if (mode === 'suivi') evaluer(st); if (!partage()) resultat(nul ? null : gagne);
  say(titre); if (!nul) fx.play(gagne || partage() ? 'win' : 'lose'); await wait(1500); if (run !== epoch) return; const { niveau, starter } = G;
  sheet(titre, RAISON[st.raison], mode === 'loin' ? [['Revanche', rematch, 1], ['Menu', leaveRoom]] : mode === 'suivi' ? [['Voir le plateau', null, 1], ['Menu', goHome]] : [[mode === 'local' ? 'Revanche' : 'Rejouer', () => mode === 'local' ? local() : ordi(niveau, 1 - starter), 1], ['Menu', goHome]]);
}

/* ---------- barre d'évaluation ---------- */
function afficher(r, st) {
  const p = M.chances(r), b = $('barre'); b.style.setProperty('--b', Math.max(.03, Math.min(.97, p / 100))); b.classList.toggle('inverse', B.sens === 'b'); b.classList.toggle('noirs', p < 50); b.querySelector('b').textContent = M.note(r).replace(/^[+−]/, '');
  b.setAttribute('aria-label', p > 52 ? `Avantage Blancs, ${M.note(r)}` : p < 48 ? `Avantage Noirs, ${M.note(r)}` : 'Partie équilibrée');
  const s = traduire(st.fen, r.coups.slice(0, 3)); $('avis').textContent = s.length ? `${M.note(r)} · Meilleur coup : ${s[0]}${s.length > 1 ? ` (puis ${s.slice(1).join(', ')})` : ''}` : '';
}
async function evaluer(st) {
  const run = epoch, n = G.moves.length, bon = () => run === epoch && G?.moves.length === n;
  if (st.over) { M.arreter(); const p = st.winner === null ? .5 : st.winner === G.starter ? 1 : 0; $('barre').style.setProperty('--b', p); $('barre').querySelector('b').textContent = ''; $('avis').textContent = RAISON[st.raison]; return; }
  if (!$('avis').textContent) $('avis').textContent = 'Stockfish regarde…';
  try { await M.chercher(st.fen, { temps: 2500, info: r => { if (bon() && r.prof > 5) afficher(r, st); } }); } catch { if (bon()) $('avis').textContent = 'Stockfish n’a pas pu se charger. Vérifie ton réseau.'; }
}

/* ---------- photos ---------- */
const PHOTO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.500"/></svg>';
let L = [null, null, null], serie = 0, modele = null, tache = Promise.resolve(), avant = null; // avant : partie suivie à reprendre si on renonce
const lecteur = () => modele ||= import('./moteur/photo.js').then(async P => ({ P, m: await P.charger() })).catch(e => { modele = null; throw e; });
const dire = t => { $('lecture').textContent = t; };
function photos() {
  avant = G?.mode === 'suivi' ? G : null; serie++; L = [null, null, null]; dire(''); $('suite').hidden = true; show('photos');
  $('vues').replaceChildren(...L.map((_, i) => { const l = document.createElement('label'), f = document.createElement('input'), s = document.createElement('span'); l.innerHTML = PHOTO; s.textContent = `Photo ${i + 1}`; f.type = 'file'; f.accept = 'image/*'; f.capture = 'environment'; f.setAttribute('aria-label', `Photo ${i + 1}`); f.onchange = () => { if (f.files[0]) lire(i, f.files[0], l, s); f.value = ''; }; l.append(s, f); return l; }));
  if (navigator.connection?.saveData !== true) lecteur().catch(() => {}); // on prend de l'avance pendant la première photo
}
async function lire(i, fichier, l, s) {
  const n = serie, ici = () => n === serie; L[i] = 'attend'; l.dataset.e = 'lit'; s.textContent = 'Je regarde…'; $('suite').hidden = true;
  tache = tache.then(async () => {
    if (!ici()) return; let r = null, panne = false;
    try {
      const b = await createImageBitmap(fichier), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height); b.close?.();
      const v = document.createElement('canvas'), q = 300 / Math.max(c.width, c.height); v.width = c.width * q; v.height = c.height * q; v.getContext('2d').drawImage(c, 0, 0, v.width, v.height); l.style.backgroundImage = `url(${v.toDataURL('image/jpeg', .7)})`;
      dire('Lecture des pièces… La première fois, c’est un peu plus long.'); const { P, m } = await lecteur(); r = await P.lire(m, c);
    } catch (e) { console.warn(e); panne = true; }
    if (!ici()) return; L[i] = r?.sur ? r : 'rate'; l.dataset.e = r?.sur ? 'bon' : 'rate'; s.textContent = r?.sur ? 'Bien lue' : 'À refaire';
    const bonnes = L.filter(x => x?.sur).length, faites = L.filter(Boolean).length;
    dire(panne ? 'La lecture n’a pas pu se charger. Vérifie ton réseau, puis reprends la photo.' : !r.sur ? 'Je ne trouve pas l’échiquier sur cette photo. Reprends-la : tout le plateau, un peu d’en haut, sans reflet.' : bonnes < 3 ? `Encore ${3 - bonnes} photo${bonnes < 2 ? 's' : ''}, d’un autre côté.` : '');
    $('suite').hidden = !(bonnes && faites === 3); if (bonnes === 3) suite();
  });
}
async function suite() { const { P } = await lecteur(), r = P.fondre(L.filter(x => x?.sur)); if (!r) return; poser(depuisPlacement(r.fen), r.doutes.map(i => CASES[i]), 'w'); }
$('suivre').onclick = photos; $('suite').onclick = suite; $('main').onclick = () => poser(replay(0, []).pieces, [], 'w');

/* ---------- vérifier la position ---------- */
let K = null; // { pieces, doutes, couleur, outil: pièce à poser, 'x' pour effacer, '' pour déplacer ; prise: case choisie }
const E = plateau($('poseBord'), { prendre: k => !!K?.pieces[k], toucher(k, garde) {
  if (garde) return; if (K.outil) { if (K.outil === 'x' || K.pieces[k] === K.outil) delete K.pieces[k]; else K.pieces[k] = K.outil; oublier(k); } else if (K.prise) { if (K.prise !== k) bouger(K.prise, k); K.prise = ''; } else if (K.pieces[k]) { K.prise = k; oublier(k); } voir();
}, glisser(de, vers) { if (vers) bouger(de, vers); else { delete K.pieces[de]; oublier(de); } K.prise = ''; voir(); } });
const oublier = k => { K.doutes = K.doutes.filter(x => x !== k); }, bouger = (a, b) => { K.pieces[b] = K.pieces[a]; delete K.pieces[a]; oublier(a); oublier(b); };
function voir() {
  E.mettre(K.pieces); E.marquer({ doutes: K.doutes, choisie: K.prise }); for (const b of $('aqui').children) b.setAttribute('aria-pressed', b.dataset.c === K.couleur); for (const b of $('palette').children) b.setAttribute('aria-pressed', b.dataset.p === K.outil);
  const p = probleme(K.pieces, K.couleur); $('ok').disabled = !!p; $('poseDit').textContent = p || (K.doutes.length ? 'Vérifie surtout les cases orange.' : K.outil ? K.outil === 'x' ? 'Touche les pièces à enlever.' : `Touche les cases où mettre un ${nomPiece(K.outil)}.`.replace('un dame blanc', 'une dame blanche').replace('un dame noir', 'une dame noire').replace('un tour blanc', 'une tour blanche').replace('un tour noir', 'une tour noire') : 'Fais glisser une pièce pour la déplacer, hors du plateau pour l’enlever.');
}
function poser(pieces, doutes, couleur) { K = { pieces: { ...pieces }, doutes, couleur, outil: '', prise: '' }; E.tourner('w'); if (probleme(K.pieces, couleur).includes('en échec')) K.couleur = couleur === 'w' ? 'b' : 'w'; voir(); show('pose'); }
$('palette').innerHTML = [...'wb'].flatMap(c => [...'kqrbnp'].map(p => `<button data-p="${c + p}" aria-label="${nomPiece(c + p)}">${dessin(c + p)}</button>`)).join('') + '<button class="gomme" data-p="x">Effa&shy;cer</button>';
$('palette').onclick = e => { const p = e.target.closest('button')?.dataset.p; if (!p) return; K.outil = K.outil === p ? '' : p; K.prise = ''; voir(); };
$('quart').onclick = () => { K.pieces = tourner(K.pieces); K.doutes = Object.keys(tourner(Object.fromEntries(K.doutes.map(k => [k, 1])))); voir(); };
$('vider').onclick = () => { K.pieces = {}; K.doutes = []; voir(); }; $('depart').onclick = () => { K.pieces = replay(0, []).pieces; K.doutes = []; voir(); };
$('aqui').onclick = e => { const c = e.target.dataset.c; if (c) { K.couleur = c; voir(); } };
$('ok').onclick = () => { serie++; suivi({ starter: 0, moves: [], fen: versFen(K.pieces, K.couleur), sens: G?.mode === 'suivi' ? B.sens : 'w' }); };
function corriger() { if (!G) return; const st = etat(); M.arreter(); avant = G; poser(st.pieces, [], st.couleur); }
for (const b of document.querySelectorAll('[data-retour]')) b.onclick = () => { serie++; if (avant) { const g = avant; avant = null; suivi({ ...g, sens: B.sens }); } else goHome(); };

/* ---------- modes ---------- */
const lancer = g => { $('talk').hidden = true; commencer({ name: 'l’ordinateur', me: 0, ...g }); garder(); };
const suivi = g => lancer({ ...g, mode: 'suivi' }), local = () => lancer({ mode: 'local', starter: 0, moves: [] }), ordi = (niveau, starter = Math.random() < .5 ? 0 : 1) => lancer({ mode: 'ordi', niveau, starter, moves: [] });
$('local').onclick = local; for (const b of document.querySelectorAll('[data-n]')) b.onclick = () => ordi(+b.dataset.n);
function onRound({ first, me, starter, moves }) {
  if (first) return commencer({ mode: 'loin', me, starter, moves, name: foeName() });
  if (moves.length < G.moves.length) { epoch++; busy = false; G.moves = moves; G.shown = Math.min(G.shown, moves.length); dessiner(etat()); } // coup refusé par le serveur
  G.moves = moves; pump();
}
start({ rules, id: 'echecs', title: 'Échecs', store, onRound, resumeBot: lancer, onHome() { epoch++; serie++; M.arreter(); G = avant = null; busy = false; } });
