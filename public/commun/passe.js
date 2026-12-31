// Jouer à plusieurs sur un seul téléphone : qui joue, et le rideau « passe le téléphone » qui cache les secrets.
// À importer avant start(). La page garde un bouton id="local" ; la partie se range comme celle contre l'ordinateur (clé « bot »).
import { $, makeStore, show, goHome } from './coque.js';

const store = makeStore('bn-'), LONG = 14;
const BACK = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', HELP = '<button class="icon help" aria-label="Règles du jeu"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M9.300 9.500a2.800 2.800 0 1 1 4.200 2.400q-1.500.9-1.500 2.100M12 17v.1"/></svg></button>';
document.body.insertAdjacentHTML('beforeend', `
<main id="equipe" class="screen" hidden>
  <header><button class="icon" id="equipeBack" aria-label="Retour">${BACK}</button><h2>Qui joue ?</h2>${HELP}</header>
  <form id="equipeForm" class="form" autocomplete="off"><div id="equipeNoms"></div><button type="button" id="equipePlus" class="btn">Ajouter un joueur</button><button class="btn main">Commencer</button></form>
</main>
<div id="passe" role="dialog" aria-modal="true" aria-labelledby="passeNom" hidden>
  <header><button class="icon" id="passeBack" aria-label="Quitter la partie">${BACK}</button><h2></h2>${HELP}</header>
  <div><p id="passeDit"></p><p>Passe le téléphone à</p><h2 id="passeNom"></h2><p id="passeNote"></p><button id="passeOk" class="btn main">C'est moi</button></div>
</div>`);

/* ---------- les noms ---------- */
const champs = () => [...$('equipeNoms').querySelectorAll('input')];
export function equipe(min, max, go) {
  const range = () => {
    champs().forEach((f, i) => { f.placeholder = `Joueur ${i + 1}`; f.setAttribute('aria-label', `Nom du joueur ${i + 1}`); });
    for (const b of $('equipeNoms').querySelectorAll('button')) b.hidden = champs().length <= min;
    $('equipePlus').hidden = champs().length >= max;
  };
  const ajoute = nom => {
    const d = document.createElement('div'), f = Object.assign(document.createElement('input'), { maxLength: LONG, value: nom, autocomplete: 'off', enterKeyHint: 'next' }), x = Object.assign(document.createElement('button'), { type: 'button', className: 'icon', innerHTML: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>' });
    x.setAttribute('aria-label', 'Enlever ce joueur'); x.onclick = () => { d.remove(); range(); };
    f.onkeydown = e => { const l = champs(), s = l[l.indexOf(f) + 1]; if (e.key === 'Enter' && s) { e.preventDefault(); s.focus(); } };
    d.append(f, x); $('equipeNoms').append(d); return f;
  };
  $('local').onclick = () => {
    const l = store.get('noms'), noms = Array.isArray(l) ? l.filter(n => typeof n === 'string') : [store.get('name') || ''];
    $('equipeNoms').replaceChildren(); for (let i = 0; i < Math.max(min, Math.min(max, noms.length)); i++) ajoute((noms[i] || '').slice(0, LONG));
    range(); show('equipe');
  };
  $('equipePlus').onclick = () => { const f = ajoute(''); range(); f.focus(); };
  $('equipeBack').onclick = goHome;
  $('equipeForm').onsubmit = e => {
    e.preventDefault(); document.activeElement?.blur();
    const tapes = champs().map(f => f.value.replace(/\s+/g, ' ').trim()), pris = new Set();
    // garde les noms des autres jeux quand on n'est que deux cette fois
    const avant = store.get('noms'); store.set('noms', [...tapes, ...(max === 2 && Array.isArray(avant) ? avant.slice(2) : [])]);
    go(tapes.map((t, i) => { const base = t || `Joueur ${i + 1}`; let n = base; for (let k = 2; pris.has(n.toLowerCase()); k++) n = `${base} ${k}`; pris.add(n.toLowerCase()); return n; }));
  };
}

/* ---------- le rideau ---------- */
// Cache tout l'écran tout de suite ; la promesse se résout quand le joueur appelé touche « C'est moi »,
// et jamais s'il quitte la partie. Changer l'affichage juste après l'attente : rien de l'ancien écran n'est montré.
export function passer(nom, dit = '', note = 'Les autres ne regardent pas.') {
  $('passeDit').textContent = dit; $('passeNom').textContent = nom; $('passeNote').textContent = note; $('passe').hidden = false; $('passeOk').focus({ preventScroll: true });
  return new Promise(ok => {
    $('passeOk').onclick = () => { $('passe').hidden = true; ok(); };
    $('passeBack').onclick = () => { $('passe').hidden = true; goHome(); };
  });
}

// « Léa 2, Tom 1 » : manches gagnées depuis le début de la soirée
export const bilan = (noms, gagnees) => 'Manches gagnées : ' + noms.map((n, i) => `${n} ${gagnees[i]}`).join(', ');
