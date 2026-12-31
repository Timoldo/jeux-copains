// Design choisi par le joueur (page « Mon compte »). Script classique, lancé pendant le chargement de la page,
// après ses feuilles de style : le bon design est là dès la première image. Rien à charger pour celui d'origine.
(() => {
  const ici = document.currentScript.src.replace(/style\.js.*$/, 'styles/'), FOND = { galerie: '#ffffff', seance: '#141515' }, tete = document.querySelector('meta[name=theme-color]'), avant = tete?.content;
  const lire = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const choisi = () => { const s = lire('bn-style'); return Object.hasOwn(FOND, s) ? s : ''; };
  const adresse = s => `${ici}${s}.css`, noter = s => { document.documentElement.dataset.style = s; if (tete) tete.content = FOND[s] || avant; };
  const s = choisi(); noter(s); if (s) document.write(`<link id="peau" rel="stylesheet" href="${adresse(s)}">`);
  // changé sur la page du compte, reçu d'un autre téléphone, ou retour arrière du navigateur
  const suivre = () => {
    const n = choisi(); if (n === document.documentElement.dataset.style) return; noter(n); const vieux = document.getElementById('peau'); if (!n) return vieux?.remove();
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = adresse(n); l.onload = l.onerror = () => vieux?.remove(); vieux?.removeAttribute('id'); l.id = 'peau'; document.head.append(l);
  };
  addEventListener('bn-style', suivre); addEventListener('pageshow', suivre);
  // vibrations coupées : un seul endroit pour tous les jeux
  const vibrer = navigator.vibrate?.bind(navigator); if (vibrer) navigator.vibrate = m => lire('bn-vib') !== false && vibrer(m);
})();
