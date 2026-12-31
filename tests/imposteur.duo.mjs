// L'imposteur : quatre téléphones (écrit, votes simultanés, égalité, rechargement, départ, fin, revanche à l'oral, coupure), écran à huit, puis un seul téléphone.
import assert from 'node:assert/strict';
import { replay, local, deal, finie } from '../public/imposteur/regles.js';
import { open, close, read, put, phone, pic, until, errors, URL_JEUX } from './outils.mjs';
await open();
const NAMES = ['Alex', 'Sam', 'Maximilien-Le', 'Inès'], P = [await phone('A', 'iPhone SE'), await phone('B', 'Pixel 7'), await phone('C', 'iPhone SE'), await phone('D')], [A] = P, U = URL_JEUX + 'imposteur/';
const says = (p, t) => p.waitForFunction(t => document.getElementById('status').textContent.includes(t), t), fits = async p => assert.ok(await p.evaluate(() => document.getElementById('act').getBoundingClientRect().bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth && document.getElementById('list').scrollWidth <= document.getElementById('list').clientWidth), 'tout tient à l’écran');
await A.goto(U); await pic(A, 'imposteur-accueil'); await A.tap('#goFriend'); await A.fill('#name', NAMES[0]); await A.tap('#create'); await A.waitForSelector('#lobby:not([hidden])'); const code = await A.getAttribute('#roomCode', 'data-code');
for (const i of [1, 2, 3]) { const p = P[i]; await p.goto(U + '#' + code); await p.fill('#name', NAMES[i]); await p.tap('#join'); await p.waitForSelector('#lobby:not([hidden])'); }
await A.waitForFunction(() => document.getElementById('launch').textContent === 'Commencer à 4'); await A.tap('#launch'); for (const p of P) await p.waitForSelector('#game:not([hidden])');
const list = async r => Object.values((await read(`rooms/${code}/rounds/${r}/moves`)) || {}), state = async r => replay(4, `${code}-${r}`, await list(r)), more = async (r, c) => until(async () => (await state(r)).count > c);
const clue = async (p, t) => { await p.fill('#clue', t); await p.tap('#act form .btn'); }, vote = async (p, q) => { await p.tap(`#list [data-p="${q}"]`); await p.tap('#cast'); }, lift = p => p.tap('#lift');
const clean = async () => { for (const p of P) assert.doesNotMatch(await p.evaluate(() => ['list', 'act', 'cover', 'word', 'versus'].map(i => document.getElementById(i).textContent).join(' ')), /imposteur|innocent/i); };
// chacun voit son mot, rien de plus ; le créateur choisit l'écrit
let st = await state(0); for (const [i, p] of P.entries()) assert.equal(await p.textContent('#word b'), st.words[i]);
await P[1].waitForSelector('#act >> text=Alex choisit'); await pic(A, 'imposteur-choix'); await clean(); await A.tap('#way-e'); await more(0, 0);
await A.tap('#word'); assert.equal(await A.locator('#word b').count(), 0); await A.tap('#word'); assert.equal(await A.textContent('#word b'), st.words[0]);
for (let k = 0; k < 4; k++) {
  st = await state(0); const q = st.player, p = P[q]; await says(p, 'À toi'); await P[(q + 1) % 4].waitForSelector('#act >> text=cherche un indice');
  if (!k) { await clue(p, `du ${st.words[q].toLowerCase()} bien sûr`); await p.waitForSelector('#act .oops'); assert.equal((await state(0)).count, st.count); }
  if (k === 1) { await p.reload(); await p.waitForSelector('#clue'); assert.equal(await p.textContent('#word b'), st.words[q]); await p.fill('#clue', 'en cours'); await P[(q + 2) % 4].reload(); await P[(q + 2) % 4].waitForSelector('#list button'); await p.waitForTimeout(400); assert.equal(await p.inputValue('#clue'), 'en cours'); } // le retour d'un autre n'efface pas ce que je tape
  await clue(p, ['<b>vraiment</b> très agréable', 'j’adore ça le dimanche avec toute la famille réunie', 'classique', 'on en trouve partout'][k]); await more(0, st.count); if (k === 2) await pic(A, 'imposteur-indices');
}
assert.equal(await A.locator('#list b').count(), 0); for (const p of P) await says(p, 'Qui est l’imposteur'); await clean(); await A.tap('#list [data-p="2"]'); await pic(A, 'imposteur-vote'); await fits(A);
await A.tap('#list [data-p="2"]'); assert.ok(await A.isDisabled('#cast')); await A.tap('#list [data-p="0"]'); assert.ok(await A.isDisabled('#cast')); // pas contre soi
// votes tous en même temps, chacun contre le suivant : égalité
await Promise.all(P.map((p, i) => vote(p, (i + 1) % 4))); await until(async () => (await state(0)).tour === 1); st = await state(0); assert.deepEqual(st.log[0].votes, { 0: 1, 1: 2, 2: 3, 3: 0 });
for (const p of P) await p.waitForSelector('#cover >> text=Égalité'); await clean(); await pic(A, 'imposteur-egalite'); for (const p of P) await lift(p);
// un innocent s'en va : son indice et son vote sont passés
const bad = st.bad.indexOf(true), good = [0, 1, 2, 3].filter(p => p !== bad), gone = good.at(-1), X = good[1], Y = good[0], stay = [bad, X, Y]; await P[gone].tap('#quit'); await P[gone].click('#sheetBtns >> text=Quitter');
const talk = async (r, how) => { for (let s; (s = await state(r)).phase === 'i';) { if (stay.includes(s.player)) await how(P[s.player]); await more(r, s.count); } };
await talk(0, p => clue(p, 'encore un indice')); st = await state(0); assert.equal(st.clues.find(c => c.tour === 1 && c.p === gone).text, null);
await Promise.all([vote(P[bad], X), vote(P[Y], X), vote(P[X], bad)]); await until(async () => (await state(0)).tour === 2); st = await state(0); assert.equal(st.log[1].out, X); assert.equal(st.log[1].votes[gone], null);
for (const q of stay) await P[q].waitForSelector('#cover .stamp >> text=Innocent'); await P[X].waitForSelector('#cover >> text=Tu sors du jeu'); await pic(P[Y], 'imposteur-elimine'); for (const q of stay) await lift(P[q]);
await talk(0, p => clue(p, 'toujours pareil')); await P[X].waitForSelector('#act >> text=Tu es hors jeu'); assert.equal(await P[X].locator('#cast').count(), 0); await pic(P[X], 'imposteur-spectateur'); assert.equal(finie(await read('rooms/' + code), code), false);
await Promise.all([vote(P[bad], gone), vote(P[Y], gone)]); await until(async () => (await state(0)).over); st = await state(0); assert.equal(st.win, 'imposteurs'); assert.equal(finie(await read('rooms/' + code), code), true);
for (const q of stay) { await lift(P[q]); await says(P[q], q === bad ? 'Victoire' : 'L’imposteur gagne'); assert.equal(await P[q].textContent('#both'), `Mot des innocents${st.good}Mot de l’imposteur${st.odd}`); assert.equal(await P[q].locator('#list .tag.bad').count(), 1); assert.equal(await P[q].evaluate(() => localStorage.getItem('imposteur-compte')), JSON.stringify(code + '-0')); }
await pic(P[Y], 'imposteur-fin'); await fits(P[Y]); await P[Y].reload(); await says(P[Y], Y === bad ? 'Victoire' : 'L’imposteur gagne'); assert.ok(await P[Y].isHidden('#cover'));
// revanche à l'oral : autre paire, un joueur coupé plus d'une minute, puis de retour
for (const q of stay) await P[q].click('#act >> text=Revanche'); await until(async () => { const w = await read(`rooms/${code}/want`); return stay.every(q => w?.[q] === 1); });
let boss = stay.includes(0); if (boss) await A.tap('#way-o'); else await put(`rooms/${code}/rounds/1/moves/0`, { p: 0, v: 'mo' }).catch(() => {}); await until(async () => (await state(1)).phase === 'i'); const oral = (await state(1)).mode === 'o'; assert.ok(oral || !boss);
{ const a = deal(4, code + '-0'), b = deal(4, code + '-1'); assert.ok(![a.good, a.odd].includes(b.good)); }
const speak = p => p.click('#act >> text=J’ai parlé'); let cut = false;
for (let s; (s = await state(1)).phase === 'i';) {
  const p = P[s.player];
  if (stay.includes(s.player)) {
    if (cut) await speak(p); else {
      cut = true; await p.waitForSelector('#act .btn'); await pic(p, 'imposteur-oral'); await p.goto('about:blank'); const q = s.player, rest = stay.filter(x => x !== q); await until(async () => (await read(`rooms/${code}/presence/${q}`)) === 'off'); await P[rest[0]].waitForTimeout(4500); assert.equal((await state(1)).count, s.count, 'on attend une minute');
      for (const x of rest) await P[x].evaluate(() => { const now = Date.now; Date.now = () => now() + 61000; }); await more(1, s.count); assert.equal((await state(1)).clues.at(-1).text, null); await p.goto(U); await p.waitForSelector('#list button');
    }
  }
  await more(1, s.count);
}
st = await state(1); const bad1 = st.bad.indexOf(true); await Promise.all(stay.map(q => vote(P[q], q === bad1 ? good.find(x => x !== q) : bad1))); await until(async () => (await state(1)).over);
for (const q of stay) { await lift(P[q]); await says(P[q], q === bad1 ? 'Les innocents gagnent' : 'Victoire'); } assert.equal(finie(await read('rooms/' + code), code), true);
// à huit sur un petit écran
await A.tap('#act >> text=Menu'); await A.tap('#goFriend'); await A.tap('#create'); await A.waitForFunction(c => !document.getElementById('lobby').hidden && document.getElementById('roomCode').textContent !== c, code); const big = await A.getAttribute('#roomCode', 'data-code'), at = `rooms/${big}`;
for (let i = 1; i < 8; i++) await put(`${at}/players/${i}`, { id: 'faux' + i, name: ['', 'Sam', 'Maximilien-Le', 'Inès', 'Jo', 'Anne-Charlotte', 'Léa', 'WWWWWWWWWWWWWW'][i] }); await A.waitForFunction(() => document.getElementById('launch').textContent === 'Commencer à 8'); await A.tap('#launch'); await A.tap('#way-e');
const moves8 = async () => Object.values((await read(at + '/rounds/0/moves')) || {}), st8 = async () => replay(8, big + '-0', await moves8()), add = async (p, v) => put(`${at}/rounds/0/moves/${(await moves8()).length}`, { p, v }); await until(async () => (await st8()).phase === 'i');
const all8 = async aim => { for (let s; !(s = await st8()).over;) { const p = s.wait[0]; if (s.phase === 'v') { if (!aim) return; await add(p, `v${s.tour}.${aim(s, p)}`); if ((await st8()).tour !== s.tour) return; } else { if (!p && !s.tour) { await says(A, 'À toi'); await pic(A, 'imposteur-huit-indice'); await fits(A); } await add(p, `i${s.tour}.${'on en voit souvent au bord de la route quand il fait beau'.slice(0, 20 + p * 6)}`); } } };
await all8(); await says(A, 'Qui sont les imposteurs'); await A.tap('#list [data-p="7"]'); await pic(A, 'imposteur-huit-vote'); await fits(A); assert.ok(await A.evaluate(() => [...document.querySelectorAll('#list button')].every(b => b.getBoundingClientRect().height >= 43)));
const catchBad = (s, p) => s.order.find(q => q !== p && !s.out[q] && s.bad[q]) ?? s.order.find(q => q !== p && !s.out[q]); await all8(catchBad); await A.waitForSelector('#cover .stamp.bad'); await pic(A, 'imposteur-huit-vote-fini'); await lift(A); await all8(); await all8(catchBad); await lift(A); await A.waitForSelector('#both:not([hidden])'); await pic(A, 'imposteur-huit-fin'); await fits(A);
// un seul téléphone : prénoms, passage de main en main, reprise, égalité, fin, prénoms gardés
const C = P[2]; await C.goto(U + 'aide.js'); await C.evaluate(() => localStorage.removeItem('imposteur-room')); await C.goto(U); await C.tap('#local'); const crew = ['Zoé', 'Marc', 'Jean-Baptiste', 'Lou', 'Éva'];
await C.fill('#fields label >> nth=0 >> input', 'Zoé'); await C.fill('#fields label >> nth=1 >> input', 'zoé'); await C.fill('#fields label >> nth=2 >> input', 'Lou'); await C.tap('#names .btn'); await C.waitForSelector('#namesMsg >> text=Il y a deux');
for (const [i, n] of crew.entries()) await C.fill(`#fields label >> nth=${i} >> input`, n); await pic(C, 'imposteur-prenoms'); await C.tap('#names .btn'); const saved = () => C.evaluate(() => JSON.parse(localStorage.getItem('imposteur-bot')));
let b = await saved(); const d = deal(5, b.seed), button = t => C.click(`#cover >> text=${t}`), hidden = async () => { for (const w of [d.good, d.odd]) assert.ok(!(await C.textContent('#game')).includes(w), 'mot caché'); };
for (const [i, n] of crew.entries()) {
  await C.waitForSelector(`#cover >> text=Passe le téléphone à ${n}`); await hidden(); if (!i) await pic(C, 'imposteur-passe'); await button('Voir mon mot'); assert.equal(await C.textContent('#cover .secret'), d.bad[i] ? d.odd : d.good); if (!i) await pic(C, 'imposteur-secret');
  if (i === 2) { await C.reload(); await C.tap('#resume'); await C.waitForSelector(`#cover >> text=Passe le téléphone à ${n}`); await hidden(); await button('Voir mon mot'); } await button('C’est bon, cacher');
}
await C.waitForSelector('#cover', { state: 'hidden' }); await hidden(); await pic(C, 'imposteur-local'); await fits(C); await C.tap('#list [data-p="3"]'); await button('Voir mon mot'); assert.equal(await C.textContent('#cover .secret'), d.bad[3] ? d.odd : d.good); await button('C’est bon, cacher'); await hidden();
await C.click('#act >> text=Passer au vote'); await C.click('#act >> text=Égalité'); await C.waitForSelector('#cover >> text=Égalité'); await lift(C); await C.click('#act >> text=Passer au vote'); await C.reload(); await C.tap('#resume'); await C.waitForSelector('#act >> text=Éliminer'); b = await saved(); assert.equal(local(5, b.seed, b.moves).phase, 'v');
const k = d.bad.indexOf(false), z = d.bad.indexOf(true); await C.tap(`#list [data-p="${k}"]`); await pic(C, 'imposteur-local-vote'); await C.click('#act >> text=Éliminer'); await C.waitForSelector('#cover .stamp >> text=Innocent'); await lift(C); await C.click('#act >> text=Passer au vote'); await C.tap(`#list [data-p="${z}"]`); await C.click('#act >> text=Éliminer'); await C.waitForSelector('#cover .stamp.bad'); await lift(C); await says(C, 'Les innocents gagnent'); await pic(C, 'imposteur-local-fin'); assert.equal(await saved(), null); assert.equal(await C.evaluate(() => localStorage.getItem('imposteur-compte')?.startsWith('tel') || false), false);
await C.click('#act >> text=Rejouer'); await C.waitForSelector('#cover >> text=Passe le téléphone à Zoé'); assert.notEqual((await saved()).seed, b.seed); await C.tap('#quit'); await C.waitForSelector('#resume:not([hidden])'); await C.tap('#local'); assert.equal(await C.inputValue('#fields label >> nth=4 >> input'), 'Éva');
await close(); assert.deepEqual(errors, []); console.log('Imposteur OK');
