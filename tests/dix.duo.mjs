// C'est un 10 mais : trois téléphones à l'écrit, réponses simultanées, rechargements, départ, fin, revanche à l'oral ; à huit ; puis un seul téléphone.
import assert from 'node:assert/strict';
import { replay, notes, finie } from '../public/dix/regles.js';
import { open, close, read, put, phone, pic, until, errors, URL_JEUX } from './outils.mjs';
await open();
const P = [await phone('A', 'iPhone SE'), await phone('B', 'Pixel 7'), await phone('C', 'iPhone SE')], [A, B, C] = P, U = URL_JEUX + 'dix/';
for (const p of P) await p.addInitScript(() => { window.compte = []; }); // compte les appels à resultat()
for (const p of P) await p.route('**/commun/coque.js', async r => { const f = await r.fetch(); const s = await f.text(), t = s.replace(/export function resultat\((\w+)\) \{/, '$& window.compte.push($1);'); assert.notEqual(s, t); await r.fulfill({ response: f, body: t }); });
const visible = p => p.evaluate(() => document.getElementById('game').innerText), says = (p, t) => p.waitForFunction(t => document.getElementById('status').textContent.includes(t), t);
const fits = async p => { await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(() => { const g = document.getElementById('panel'), out = [...document.querySelectorAll('#panel button, #panel p, #people span')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.left < -1 || b.bottom > innerHeight + 1); }).map(e => e.className + ' ' + e.textContent); return [g.scrollHeight > g.clientHeight + 1 ? `défile de ${g.scrollHeight - g.clientHeight}` : '', document.documentElement.scrollWidth > innerWidth, ...out]; }), ['', false]); };
const next = p => p.tap('#next'), vote = async (p, v) => { await p.tap(`[data-g="${v}"]`); await p.tap('#vote'); };

await A.goto(U); await A.waitForSelector('#goFriend'); await pic(A, 'dix-accueil'); await A.tap('#goFriend'); await A.fill('#name', 'Alex'); await A.tap('#create'); await A.waitForSelector('#lobby:not([hidden])'); const code = await A.getAttribute('#roomCode', 'data-code');
for (const [p, n] of [[B, 'Sam'], [C, 'Maximilien-Le']]) { await p.goto(U + '#' + code); await p.fill('#name', n); await p.tap('#join'); await p.waitForSelector('#lobby:not([hidden])'); }
await A.waitForFunction(() => document.getElementById('launch').textContent === 'Commencer à 3'); await A.tap('#launch'); for (const p of P) await p.waitForSelector('#game:not([hidden])');
const first = (await read('rooms/' + code)).starter, state = async r => { const l = Object.values((await read(`rooms/${code}/rounds/${r}/moves`)) || {}); return replay(3, (first + r) % 3, `${code}-${r}`, l); };
const N = notes(3, `${code}-0`), near = v => v < 10 ? v + 1 : v - 1;

// à l'écrit
await says(B, 'Bientôt'); await pic(B, 'dix-choix-attente'); await fits(A); await pic(A, 'dix-choix'); await A.tap('[data-v=mE]');
let j = first, J = P[j], [X, Y] = P.filter((_, i) => i !== j), x = P.indexOf(X), y = P.indexOf(Y);
await says(J, 'Tu es le juge'); await says(X, 'Au tour d'); assert.ok(await J.isDisabled('#sayIt')); assert.equal(await J.textContent('.secret .carton'), String(N[0]));
await J.tap('#ideaBtn'); assert.match(await J.inputValue('textarea'), /^il ./); await J.tap('.sex button >> nth=1'); assert.match(await J.inputValue('textarea'), /^elle ./); await fits(J); await pic(J, 'dix-juge'); await pic(X, 'dix-attente');
// clavier ouvert (simulé) : la note, la phrase et les boutons tiennent dans la moitié d'écran restante
await J.evaluate(() => { const g = document.getElementById('game'); g.classList.add('kb'); g.style.height = '270px'; g.style.bottom = 'auto'; }); await pic(J, 'dix-clavier');
assert.ok(await J.evaluate(() => document.getElementById('sayIt').getBoundingClientRect().bottom <= 270 && document.querySelector('.secret .carton').getBoundingClientRect().top >= 0)); await J.evaluate(() => { const g = document.getElementById('game'); g.classList.remove('kb'); g.style.height = g.style.bottom = ''; });
const long = 'elle raconte la fin de tous les films, même au cinéma, <b>même</b> quand on la supplie de se taire'; assert.ok(long.length <= 120);
await J.fill('textarea', long); await J.tap('#sayIt'); for (const p of [X, Y]) { await says(p, 'Devine'); assert.equal(await p.textContent('.phrase p'), long); assert.equal(await p.textContent('.phrase small'), 'C’est une 10 mais…'); assert.equal(await p.locator('.secret').count(), 0); }
assert.ok(await X.isDisabled('#vote')); await X.tap('[data-g="10"]'); await fits(X); await pic(X, 'dix-devine');
await Promise.all([vote(X, N[0]), vote(Y, near(N[0]))]); // en même temps
for (const p of P) { await p.waitForSelector('.cadran'); assert.ok((await p.getAttribute('.cadran', 'aria-label')).startsWith(`La note était ${N[0]}.`)); }
await says(X, 'Dans le mille'); await fits(X); await X.waitForTimeout(700); await pic(X, 'dix-revelation'); await pic(B, 'dix-revelation-pixel');
let st = await state(0); assert.equal(st.scores[x], 3); assert.equal(st.scores[y], 2); assert.equal(st.scores[j], 2); assert.equal(st.turn, 1);
// deuxième tour : rechargement du juge puis d'un joueur qui a déjà répondu ; sa réponse reste cachée aux autres
for (const p of P) await next(p); j = st.judge; J = P[j]; [X, Y] = P.filter((_, i) => i !== j); x = P.indexOf(X); y = P.indexOf(Y);
await J.reload(); await next(J); await J.fill('textarea', 'il ronfle'); await J.tap('#sayIt'); await vote(X, N[1]); await says(X, 'On attend'); assert.equal(await X.textContent('.carton.big'), String(N[1])); await says(J, 'On attend'); await J.waitForSelector('#people .ok');
assert.equal(await J.textContent('.secret .carton'), '?'); await J.tap('.secret'); assert.equal(await J.textContent('.secret .carton'), String(N[1])); await fits(J); await pic(J, 'dix-juge-attend');
await X.reload(); await says(X, 'On attend'); assert.ok(!(await visible(X)).includes('La note de')); await pic(X, 'dix-repondu');
await vote(Y, N[1]); for (const p of P) { await p.waitForSelector('.cadran'); await next(p); }
// Maximilien s'en va : ses tours et ses réponses sont sautés, jusqu'à la fin
await C.tap('#quit'); await C.click('#sheetBtns >> text=Quitter'); await C.waitForSelector('#home:not([hidden])');
for (let k = 0; k < 6 && !(st = await state(0)).over; k++) {
  if (st.judge === 2) { await until(async () => (await state(0)).turn > st.turn); continue; }
  const T = P[st.judge], O = P[1 - st.judge]; await T.fill('textarea', 'il chante faux'); await T.tap('#sayIt'); await vote(O, near(N[st.turn])); for (const p of [A, B]) await p.waitForSelector('.cadran');
  if (!(await state(0)).over) for (const p of [A, B]) { const t = await p.textContent('#next'); if (t !== 'Voir le classement') await next(p); }
}
st = await state(0); assert.ok(st.over); assert.equal(st.log.filter(t => t.skipped).length, 6 - st.log.filter(t => !t.skipped).length); assert.equal(finie(await read('rooms/' + code), code), true);
for (const p of [A, B]) { if (await p.isHidden('#shade')) await next(p).catch(() => {}); await p.waitForSelector('#shade:not([hidden])'); }
const top = st.order.filter(p => st.rank[p] === 1); for (const p of [0, 1]) assert.equal(await P[p].textContent('#sheetTitle'), top.length > 1 ? top.includes(p) ? 'Égalité' : 'Égalité en tête' : top[0] === p ? 'Victoire !' : ['Alex', 'Sam', 'Maximilien-Le'][top[0]] + ' gagne');
await pic(A, 'dix-fin'); for (const p of [0, 1]) assert.deepEqual(await P[p].evaluate(() => window.compte), [st.rank[p] === 1]);
await A.reload(); await A.waitForSelector('#shade:not([hidden])'); assert.deepEqual(await A.evaluate(() => window.compte), []); // déjà finie : pas recomptée
// revanche à l'oral
for (const p of [A, B]) await p.click('#sheetBtns >> text=Revanche'); await A.tap('[data-v=mO]');
for (let k = 0; k < 2; k++) {
  st = await state(1); while (st.phase === 'm' || st.judge === 2) { await new Promise(r => setTimeout(r, 200)); st = await state(1); }
  const T = P[st.judge], O = P[1 - st.judge]; await says(T, 'Tu es le juge'); assert.equal(await T.textContent('.secret .carton'), '?'); assert.ok(await T.isDisabled('#sayIt')); if (!k) { await T.tap('#ideaBtn'); await pic(T, 'dix-oral'); }
  await T.tap('.secret'); assert.equal(await T.textContent('.secret .carton'), String(st.note)); await fits(T); await T.tap('#sayIt'); await O.waitForSelector('.phrase.oral'); if (!k) await pic(O, 'dix-oral-devine'); await vote(O, st.note);
  for (const p of [A, B]) { await p.waitForSelector('.cadran'); if ((await state(1)).over) break; await next(p); }
}
assert.equal(finie(await read('rooms/' + code), code), false);
// l'autre s'en va aussi : on prévient au lieu de jouer tout seul
await B.tap('#quit'); await B.click('#sheetBtns >> text=Quitter'); await A.waitForFunction(() => document.getElementById('sheetTitle').textContent === 'Tout le monde est parti'); await A.click('#sheetBtns >> text=Menu'); await A.waitForSelector('#home:not([hidden])');

// à huit, sur le plus petit écran
await A.tap('#goFriend'); await A.tap('#create'); await A.waitForSelector('#lobby:not([hidden])'); const big = await A.getAttribute('#roomCode', 'data-code'), at = `rooms/${big}/`, noms = ['Alex', 'Sam', 'Maximilien-Le', 'Léa', 'Oumar', 'Wilhelmina', 'Zoé', 'Ève'];
for (let p = 1; p < 8; p++) { await put(at + 'players/' + p, { id: 'x' + p, name: noms[p] }); await put(at + 'presence/' + p, 'on'); }
await A.waitForFunction(() => document.getElementById('launch').textContent === 'Commencer à 8'); await A.tap('#launch'); await A.tap('[data-v=mE]'); const M = notes(8, big + '-0'), s8 = (await read(at + 'starter'));
let i = 1; const add = (p, v) => put(`${at}rounds/0/moves/${i++}`, { p, v }); await until(async () => (await read(at + 'rounds/0/moves/0')));
if (s8 === 0) { await A.waitForSelector('textarea'); await fits(A); await pic(A, 'dix-huit-juge'); await A.fill('textarea', long); await A.tap('#sayIt'); i++; } else await add(1, 's0.e.' + long);
if (s8 === 1) { await says(A, 'Devine'); await fits(A); await pic(A, 'dix-huit-devine'); await vote(A, M[0]); i++; }
await until(async () => (await read(`${at}rounds/0/moves/${i - 1}`))); for (const p of [2, 3, 4, 5, 6]) await add(p, `g0.${p < 5 ? 8 : p}`); await says(A, 'On attend'); await pic(A, 'dix-huit-attend'); await add(7, 'g0.0'); if (s8 === 0) await add(1, 'g0.8');
await A.waitForSelector('.cadran'); await A.waitForTimeout(2200); await fits(A); await pic(A, 'dix-huit-revelation');
// le juge suivant est coupé : on l'attend une minute, puis son tour est sauté
{ const who = s8 + 1, turn = async () => replay(8, s8, big + '-0', Object.values(await read(at + 'rounds/0/moves'))).turn; await next(A); await put(`${at}presence/${who}`, 'off'); await A.waitForSelector('#net:not([hidden])'); await A.waitForTimeout(2500); assert.equal(await turn(), 1); await A.evaluate(() => { const now = Date.now; Date.now = () => now() + 61000; }); await until(async () => await turn() === 2); }
await A.tap('#quit'); await A.click('#sheetBtns >> text=Quitter');

// un seul téléphone
await C.tap('#local'); await C.waitForSelector('#names:not([hidden])'); await C.tap('#namesGo'); await C.waitForSelector('#namesMsg >> text=au moins deux');
const input = k => C.locator('#namesList input').nth(k); await input(0).fill('Léa'); await input(1).fill('Tom'); await input(2).fill('léa'); await C.tap('#namesGo'); await C.waitForSelector('#namesMsg >> text=même prénom'); await input(2).fill('Inès'); await C.tap('#namesAdd'); assert.equal(await C.locator('#namesList input').count(), 4); await pic(C, 'dix-prenoms'); await C.locator('#namesList .icon').nth(3).tap(); await C.tap('#namesGo');
const G = async () => { const b = await C.evaluate(() => JSON.parse(localStorage.getItem('dix-bot'))); return b && { ...b, st: replay(b.names.length, b.starter, b.seed, b.moves) }; };
let g = await G(); assert.deepEqual(g.names, ['Léa', 'Tom', 'Inès']);
async function tour(reload) {
  g = await G(); const { note, judge } = g.st; await C.waitForSelector('#panel.v-P'); assert.equal(await C.textContent('.who'), g.names[judge]); if (reload) { await fits(C); await pic(C, 'dix-passe'); } await C.tap('#panel .main');
  assert.equal(await C.textContent('.secret .carton'), '?'); await C.tap('.secret'); assert.equal(await C.textContent('.secret .carton'), String(note)); if (reload) { await fits(C); await pic(C, 'dix-local-juge'); } await C.tap('#sayIt');
  for (let k = 1; k < g.names.length; k++) {
    const p = (judge + k) % g.names.length; await C.waitForSelector('#panel.v-P'); assert.equal(await C.textContent('.who'), g.names[p]); assert.ok(!/répondu \d|note : /.test(await visible(C)));
    if (reload && k === 2) { await C.reload(); await C.tap('#resume'); await C.waitForSelector('#panel.v-P'); assert.equal(await C.textContent('.who'), g.names[p]); }
    await C.tap('#panel .main'); assert.equal(await C.locator('[data-g][aria-pressed=true]').count(), 0); if (reload && k === 1) { await fits(C); await pic(C, 'dix-local-devine'); } await vote(C, k === 1 ? note : near(note));
  }
  await C.waitForSelector('#panel.v-R'); assert.equal(await C.locator('.cadran').count(), 0); if (reload) await pic(C, 'dix-reveler'); await C.tap('#panel .main'); await C.waitForSelector('.cadran'); await C.waitForTimeout(100); await fits(C);
}
for (let k = 0; k < 6; k++) { await tour(k === 0); await next(C); }
await C.waitForSelector('#shade:not([hidden])'); assert.equal(await G(), null); assert.deepEqual(await C.evaluate(() => window.compte), []); await pic(C, 'dix-local-fin');
await C.click('#sheetBtns >> text=Rejouer'); await C.waitForSelector('#panel.v-P'); await C.tap('#quit'); await C.waitForSelector('#resume:not([hidden])'); await C.tap('#local'); assert.equal(await input(1).inputValue(), 'Tom');
// à dix autour du téléphone : tout tient encore sur le petit écran
const dix = ['Léa', 'Tom', 'Inès', 'Maximilien-Le', 'Oumar', 'Wilhelmina', 'Zoé', 'Ève', 'Paul', 'Rose'], D = notes(10, 'dix');
await A.evaluate(b => localStorage.setItem('dix-bot', JSON.stringify(b)), { names: dix, starter: 0, seed: 'dix', moves: [{ p: 0, v: 'mO' }, { p: 0, v: 's0.e.' }, ...[1, 2, 3, 4, 5, 6, 7, 8].map(p => ({ p, v: `g0.${p < 6 ? D[0] : p}` }))] });
await A.goto(U); await A.tap('#resume'); await A.tap('#panel .main'); await fits(A); await pic(A, 'dix-dix-devine'); await vote(A, 0); await A.tap('#panel .main'); await A.waitForSelector('.cadran'); await A.waitForTimeout(2200); await fits(A); await pic(A, 'dix-dix-revelation');
await close(); assert.deepEqual(errors, []); console.log("C'est un 10 mais OK");
