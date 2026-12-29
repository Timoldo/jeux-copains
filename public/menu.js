import { JEUX } from './jeux.js';
import { gameOf, configured, secret, isCheater } from './commun/net.js';
const $ = id => document.getElementById(id);

// Les invitations envoyées avant le menu pointaient ici : elles sont toutes pour la bataille navale.
const old = location.hash.slice(1).toUpperCase();
if (/^[A-Z0-9]{5}$/.test(old)) location.replace('bataille/#' + old);

const has = (j, k) => { try { return !!localStorage.getItem(j.prefix + k); } catch { return false; } };
function draw() {
  const card = j => {
    const a = document.createElement('a'), img = document.createElement('img'), box = document.createElement('span'), name = document.createElement('strong');
    a.href = j.id + '/'; img.src = j.id + '/affiche.svg'; img.alt = ''; name.textContent = j.title; box.append(name, j.text);
    if (has(j, 'room') || has(j, 'bot')) { const e = document.createElement('em'); e.textContent = 'Partie en cours'; box.append(document.createElement('br'), e); }
    a.append(img, box); return a;
  };
  $('games').replaceChildren(...JEUX.filter(j => !j.solo).map(card)); $('solo').replaceChildren(...JEUX.filter(j => j.solo).map(card));
}
draw(); addEventListener('pageshow', draw); // à jour aussi au retour arrière

// Chrome (Android) prévient quand l'installation est possible ; sur iPhone, c'est le menu Partager.
let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; $('install').hidden = false; });
addEventListener('appinstalled', () => { $('install').hidden = true; });
$('install').onclick = () => { ask?.prompt(); ask = null; $('install').hidden = true; };

$('joinForm').onsubmit = async e => {
  e.preventDefault();
  const code = $('code').value.trim().toUpperCase(), msg = t => { $('msg').textContent = t; };
  if (!/^[A-Z0-9]{5}$/.test(code)) {
    const k = secret($('code').value);
    if (k.length > 7 && configured()) { $('join').disabled = true; const ok = await isCheater(k); $('join').disabled = false; if (ok) { localStorage.setItem('triche', k); $('code').value = ''; location.href = 'tricheur/'; return; } }
    return msg('Le code fait 5 caractères.');
  }
  if (!configured()) return msg('Le jeu à distance n’est pas activé.');
  $('join').disabled = true; msg('Recherche…');
  try {
    const id = await gameOf(code), j = JEUX.find(x => x.id === id);
    if (j) { msg(''); location.href = `${j.id}/#${code}`; } else msg('Aucune partie avec ce code. Vérifie-le avec ton ami.');
  } catch { msg('Connexion impossible. Vérifie ton réseau et réessaie.'); }
  $('join').disabled = false;
};
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
