// Liste de toutes les parties. Sans le bon mot de passe, Firebase refuse et on repart au menu.
import { JEUX } from '../jeux.js';
import { allRooms } from '../commun/net.js';
const $ = id => document.getElementById(id), key = localStorage.getItem('triche');
const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 2880 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} jours`; };
const el = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });
function card([code, d]) {
  const game = JEUX.find(j => j.id === (d.game || 'bataille')), a = el('article'), box = el('div'), rounds = Object.values(d.rounds || {}).filter(Boolean), last = rounds.at(-1) || {};
  const n = Object.keys(last.moves || last.shots || {}).length, seats = Object.keys(d.players);
  for (const p of seats) {
    const b = el('button'), dot = el('i'); dot.className = d.presence?.[p] === 'on' ? 'on' : ''; b.append(dot, `Voir l’écran de ${d.players[p].name}`);
    b.onclick = () => { location.href = `../${game.id}/#triche=${code}.${p}`; }; box.append(b);
  }
  a.append(el('h3', game.title), el('p', `${code}, créée ${ago(d.createdAt)}. ${seats.length < 2 ? 'Attend un ami.' : game.id === 'dessin' ? `Manche ${rounds.length || 1}.` : `Manche ${rounds.length || 1}, ${n} coup${n > 1 ? 's' : ''}.`}`), box); return a;
}
async function load() {
  let all; try { all = await allRooms(key || ''); }
  catch (e) { if (/permission/i.test(e.message + e.code)) { localStorage.removeItem('triche'); location.replace('../'); } else $('msg').textContent = 'Connexion impossible. Réessaie.'; return; }
  const l = Object.entries(all).filter(([, d]) => d?.players && JEUX.some(j => j.id === (d.game || 'bataille'))).sort((a, b) => b[1].createdAt - a[1].createdAt), on = ([, d]) => Object.values(d.presence || {}).includes('on');
  const live = l.filter(on), old = l.filter(x => !on(x)).slice(0, 30);
  $('msg').textContent = live.length ? `${live.length} partie${live.length > 1 ? 's' : ''} avec du monde en ligne.` : 'Personne ne joue en ce moment.';
  $('live').replaceChildren(...live.map(card)); $('old').replaceChildren(...old.map(card)); $('oldTitle').hidden = !old.length;
}
$('again').onclick = load; $('menu').onclick = () => { location.href = '../'; };
$('out').onclick = () => { localStorage.removeItem('triche'); location.replace('../'); };
if (key) { load(); setInterval(() => { if (!document.hidden) load(); }, 20000); } else location.replace('../');
