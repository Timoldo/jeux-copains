// Liste de toutes les parties. Sans le bon mot de passe, Firebase refuse et on repart au menu.
import { JEUX } from '../jeux.js';
import { allRooms } from '../commun/net.js';
import { finie } from './fini.js';
const MAX = 50, VIEUX = 48 * 3600e3; // archives affichées ; une partie sans personne est abandonnée après 48 h
const $ = id => document.getElementById(id), key = localStorage.getItem('triche');
const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'à l’instant' : m < 60 ? `il y a ${m} min` : m < 2880 ? `il y a ${Math.round(m / 60)} h` : `il y a ${Math.round(m / 1440)} jours`; };
const el = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });
const online = d => Object.values(d.presence || {}).includes('on');
function card([code, d, state]) {
  const game = JEUX.find(j => j.id === (d.game || 'bataille')), a = el('article'), box = el('div'), rounds = Object.values(d.rounds || {}).filter(Boolean), last = rounds.at(-1) || {};
  const n = Object.keys(last.moves || last.shots || {}).length, seats = Object.keys(d.players).filter(p => d.players[p]);
  for (const p of seats) {
    const b = el('button'), dot = el('i'); dot.className = d.presence?.[p] === 'on' ? 'on' : ''; b.append(dot, `Voir l’écran de ${d.players[p].name}`);
    b.onclick = () => { location.href = `../${game.id}/#triche=${code}.${p}`; }; box.append(b);
  }
  const title = el('h3', game.title); if (state) title.append(' ', el('small', state));
  a.append(title, el('p', `${code}, créée ${ago(d.createdAt)}. ${seats.length < 2 ? 'Attend un ami.' : game.id === 'dessin' ? `Manche ${rounds.length || 1}.` : `Manche ${rounds.length || 1}, ${n} coup${n > 1 ? 's' : ''}.`}`), box); return a;
}
const cards = l => l.flatMap(x => { try { return [card(x)]; } catch (e) { console.warn('Partie illisible', x[0], e); return []; } });
let run = 0;
async function load() {
  const mine = ++run; let all; try { all = await allRooms(key || ''); }
  catch (e) { if (/permission/i.test(e.message + e.code)) { localStorage.removeItem('triche'); location.replace('../'); } else $('msg').textContent = 'Connexion impossible. Réessaie.'; return; }
  const l = Object.entries(all).filter(([, d]) => d?.players && JEUX.some(j => j.id === (d.game || 'bataille'))).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
  const live = [], old = [], arch = [];
  for (const [code, d] of l) {
    const on = online(d), gone = !on && !(Date.now() - d.createdAt < VIEUX);
    // relire les coups coûte un peu : inutile pour une vieille partie qui ne sera pas affichée
    const over = gone && arch.length >= MAX ? false : await finie(d, code);
    (on ? live : over || gone ? arch : old).push([code, d, over ? 'Terminée' : gone ? 'Abandonnée' : '']);
  }
  if (mine !== run) return; // une actualisation plus récente est en route
  $('msg').textContent = live.length ? `${live.length} partie${live.length > 1 ? 's' : ''} avec du monde en ligne.` : 'Personne ne joue en ce moment.';
  $('live').replaceChildren(...cards(live)); $('old').replaceChildren(...cards(old)); $('oldTitle').hidden = !old.length;
  $('archBtn').hidden = !arch.length; $('archName').textContent = `Archives (${arch.length})`;
  $('arch').replaceChildren(...arch.length > MAX ? [el('p', `Les ${MAX} plus récentes.`)] : [], ...cards(arch.slice(0, MAX)));
}
$('archBtn').onclick = () => { const open = $('arch').hidden; $('arch').hidden = !open; $('archBtn').setAttribute('aria-expanded', open); if (open) $('archBtn').scrollIntoView({ block: 'start' }); };
$('again').onclick = load; $('menu').onclick = () => { location.href = '../'; };
$('out').onclick = () => { localStorage.removeItem('triche'); location.replace('../'); };
if (key) { load(); setInterval(() => { if (!document.hidden) load(); }, 60000); } else location.replace('../');
