import { JEUX } from './jeux.js';
import { moi, favori, rafraichir } from './commun/compte.js';
import { gameOf, configured, secret, isCheater } from './commun/net.js';
const $ = id => document.getElementById(id);

// Les invitations envoyées avant le menu pointaient ici : elles sont toutes pour la bataille navale.
const old = location.hash.slice(1).toUpperCase();
if (/^[A-Z0-9]{5}$/.test(old)) location.replace('bataille/#' + old);

const has = (j, k) => { try { return !!localStorage.getItem(j.prefix + k); } catch { return false; } };
const silhouette = $('me').innerHTML, ETOILE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200l-5.600 3.100 1.200-6.300L3 9.600l6.300-.8z"/></svg>';
async function face(code) { // les dessins ne sont chargés que pour un joueur connecté
  if ($('me').dataset.a === (code || '')) return; $('me').dataset.a = code || '';
  const svg = code && (await import('./commun/avatars.js')).avatar(code); if ($('me').dataset.a === (code || '')) $('me').innerHTML = svg || silhouette;
}
function draw() {
  const m = moi(), fav = j => !!m?.favoris?.[j.id]; face(m?.avatar);
  const card = j => {
    const a = document.createElement('a'), img = document.createElement('img'), box = document.createElement('span'), name = document.createElement('strong');
    a.href = j.id + '/'; img.src = j.id + '/affiche.svg'; img.alt = ''; name.textContent = j.title; box.append(name, j.text);
    if (has(j, 'room') || has(j, 'bot')) { const e = document.createElement('em'); e.textContent = 'Partie en cours'; box.append(document.createElement('br'), e); }
    a.append(img, box); const d = document.createElement('div'); d.className = 'card'; d.dataset.id = j.id; d.append(a);
    if (m) { // jeu préféré : l'étoile n'ouvre pas le jeu
      const s = document.createElement('button'); s.className = 'star'; s.innerHTML = ETOILE; s.setAttribute('aria-pressed', fav(j)); s.setAttribute('aria-label', `${j.title}, jeu préféré`);
      s.onclick = () => { favori(j.id, !fav(j)); glisser(j.id); }; d.append(s);
    }
    return d;
  };
  const tri = l => [...l.filter(fav), ...l.filter(j => !fav(j))].map(card);
  $('games').replaceChildren(...tri(JEUX.filter(j => !j.solo))); $('solo').replaceChildren(...tri(JEUX.filter(j => j.solo)));
}
// redessine en faisant glisser les cartes vers leur nouvelle place
function glisser(id) {
  const old = new Map([...document.querySelectorAll('.card')].map(d => [d.dataset.id, d.getBoundingClientRect()])), y = scrollY; draw(); scrollTo({ top: y, behavior: 'instant' });
  document.querySelector(`.card[data-id="${id}"] .star`)?.focus({ preventScroll: true });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const d of document.querySelectorAll('.card')) { const a = old.get(d.dataset.id), b = d.getBoundingClientRect(), x = a.left - b.left, z = a.top - b.top; if (x || z) d.animate([{ transform: `translate(${x}px,${z}px)` }, { transform: 'none' }], { duration: 350, easing: 'ease-out' }); }
}
draw(); addEventListener('pageshow', draw); // à jour aussi au retour arrière
if (moi()) setTimeout(() => rafraichir().then(ok => { if (ok) draw(); }), 600);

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
