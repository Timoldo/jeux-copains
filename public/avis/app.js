// Idées et problèmes : avis/<compte>/<a0 à a4> = { g: genre, m: texte, t: date, rep: réponse }. Cinq au plus par compte.
import * as C from '../commun/compte.js';
import * as N from '../commun/notif.js';
import { base } from '../commun/net.js';
const $ = id => document.getElementById(id), CASES = ['a0', 'a1', 'a2', 'a3', 'a4'];
const QUESTION = { jeu: 'Quel jeu ? Si tu connais les règles, explique-les.', bug: 'Que s’est-il passé, et dans quel jeu ?', idee: 'Quelle est ton idée ?' }, NOM = { jeu: 'Un jeu', bug: 'Un problème', idee: 'Une idée' }, ETAT = { fait: 'C’est fait', non: 'Pas possible', lu: 'Lu' };
const PANNE = { reseau: 'Connexion impossible. Vérifie ton réseau et réessaie.', inactif: 'La boîte à idées n’est pas encore activée.' };
let genre = 'jeu', miens = {};
const dire = (t, ok) => { const m = $('envoi').querySelector('.msg'); m.textContent = t; m.classList.toggle('ok', !!ok); };
function choisir(g) { genre = g; for (const b of $('genre').children) b.setAttribute('aria-pressed', b.dataset.g === g); $('question').textContent = QUESTION[g]; }
$('genre').onclick = e => { const g = e.target.dataset.g; if (g) choisir(g); }; choisir('jeu');
function dessiner() {
  const l = Object.entries(miens).sort((a, b) => b[1].t - a[1].t); $('suivi').hidden = !l.length;
  $('liste').replaceChildren(...l.map(([k, x]) => {
    const li = document.createElement('li'), d = document.createElement('div'), t = document.createElement('strong'), m = document.createElement('div'), r = document.createElement('small'), b = document.createElement('button');
    t.textContent = NOM[x.g] || ''; m.textContent = x.m; r.textContent = x.rep ? `${ETAT[x.rep.e] || 'Réponse'} : ${x.rep.m}` : 'Envoyé, en attente'; d.append(t, m, r); b.textContent = 'Effacer'; b.className = 'light';
    b.onclick = async () => { b.disabled = true; try { await C.signer({ [`avis/${C.acces().id}/${k}`]: null }); delete miens[k]; dessiner(); } catch (e) { b.disabled = false; dire(PANNE[e.message] || 'Ça n’a pas marché. Réessaie.'); } }; li.append(d, b); return li;
  }));
}
async function relire() { const { id, k } = C.acces(), { fb, db, limit } = await base(); miens = (await limit(fb.get(fb.query(fb.ref(db, 'avis/' + id), fb.orderByKey(), fb.startAt('!' + k))))).val() || {}; dessiner(); }
$('envoi').onsubmit = async e => {
  e.preventDefault(); const m = $('texte').value.trim(), b = $('envoyer'); if (b.disabled) return; if (m.length < 3) return dire('Écris quelques mots.'); b.disabled = true; dire('Un instant…', true);
  try {
    await relire(); const k = CASES.find(c => !miens[c]) || Object.entries(miens).filter(([, x]) => x.rep).sort((a, z) => a[1].t - z[1].t)[0]?.[0]; if (!k) throw new Error('plein');
    if (miens[k]) await C.signer({ [`avis/${C.acces().id}/${k}`]: null }); // la plus ancienne réponse laisse sa place
    await C.signer({ [`avis/${C.acces().id}/${k}`]: { g: genre, m, t: { '.sv': 'timestamp' } } }); $('texte').value = ''; dire('Merci ! Reviens voir la réponse ici.', true); await relire();
  } catch (x) { if (!PANNE[x.message] && x.message !== 'plein') console.warn(x); dire(x.message === 'plein' ? 'Tu as déjà 5 messages en attente. Attends une réponse, ou efface-en un.' : PANNE[x.message] || 'Ça n’a pas marché. Réessaie.'); } b.disabled = false;
};
const m = C.moi(); $('sans').hidden = !!m; $('avec').hidden = !m;
if (m) { relire().catch(() => { $('info').textContent = PANNE.reseau; $('info').hidden = false; }); N.demarrer(); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('../sw.js').catch(() => {});
