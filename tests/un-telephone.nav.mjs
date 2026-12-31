// Un seul téléphone : pour chaque jeu, les noms, le rideau entre deux joueurs, la reprise, la fin et la revanche.
import assert from 'node:assert/strict';
import * as oth from '../public/othello/regles.js';
import * as mini from '../public/miniville/regles.js';
import * as dek from '../public/dekal/regles.js';
import * as des from '../public/dessin/regles.js';
import * as qui from '../public/qui-est-ce/regles.js';
import * as lz from '../public/laser/regles.js';
import * as bn from '../public/bataille/engine.js';
import { open, close, phone, pic, errors, URL_JEUX } from './outils.mjs';
await open();
const T3 = ['Léa', 'Maximilien-Leo', 'Sam'], T2 = T3.slice(0, 2), [L, M] = T3;
const says = (p, t) => p.waitForFunction(t => document.getElementById('status').textContent.includes(t), t);
const saved = (p, id) => p.evaluate(k => JSON.parse(localStorage.getItem(k)), id + '-bot');
const inject = async (p, id, s) => { await p.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [id + '-bot', s]); await p.reload(); await p.tap('#resume'); };
async function begin(id, names, dev = 'iPhone SE') {
  const p = await phone(id, dev); await p.goto(URL_JEUX + id + '/'); await pic(p, `un-${id}-accueil`); await p.tap('#local'); if (!names) return p;
  while (await p.locator('#equipeNoms input').count() < names.length) await p.tap('#equipePlus');
  for (const [i, n] of names.entries()) await p.locator('#equipeNoms input').nth(i).fill(n);
  await pic(p, `un-${id}-noms`); await p.tap('#equipeForm .main'); return p;
}
// le rideau appelle la bonne personne et cache vraiment tout l'écran
async function turn(p, name, said) {
  await p.waitForFunction(n => !document.getElementById('passe').hidden && document.getElementById('passeNom').textContent === n, name);
  assert.ok(await p.evaluate(() => { const c = document.getElementById('passe'); return [[5, 5], [innerWidth / 2, innerHeight / 2], [innerWidth - 5, innerHeight - 5]].every(([x, y]) => c.contains(document.elementFromPoint(x, y))) && getComputedStyle(c).backgroundColor.startsWith('rgb('); }));
  if (said) assert.match(await p.textContent('#passeDit'), said);
  if (said) await pic(p, 'un-rideau-' + p.url().split('/').at(-2));
  await p.tap('#passeOk'); await p.waitForSelector('#passe', { state: 'hidden' }); await p.waitForSelector('#game:not([hidden])');
}
async function end(p, id, title) {
  await p.waitForSelector('#shade:not([hidden])', { timeout: 30000 }); await pic(p, `un-${id}-fin`); if (title) assert.equal(await p.textContent('#sheetTitle'), title);
  assert.equal(await saved(p, id), null); assert.equal(await p.evaluate(() => localStorage.getItem('compte-file')), null);
  assert.ok(await p.evaluate(() => document.getElementById('sheet').getBoundingClientRect().top >= 0 && document.documentElement.scrollWidth <= innerWidth));
}
const again = p => p.tap('#sheetBtns .main'), menu = async p => { await p.click('#sheetBtns >> text=Menu'); await p.waitForSelector('#home:not([hidden])'); assert.ok(await p.isHidden('#resume')); };

const JEUX = {
  async othello() {
    const id = 'othello', p = await begin(id); await says(p, 'Noir, à toi'); await p.locator('#board .can').first().tap(); await says(p, 'Blanc, à toi'); await pic(p, 'un-othello-jeu');
    await p.reload(); await p.tap('#resume'); await says(p, 'Blanc, à toi'); await p.locator('#board .can').first().tap(); await says(p, 'Noir, à toi');
    let l, st; do { l = []; while (!(st = oth.replay(0, l)).over) l.push({ p: st.turn, v: oth.botMove(st.board, st.turn) }); } while (st.winner === null);
    await inject(p, id, { starter: 0, moves: l.slice(0, -1), local: true, score: [1, 0] }); await p.locator(`#board [data-i="${l.at(-1).v}"].can`).tap();
    await end(p, id, ['Noir', 'Blanc'][st.winner] + ' gagne !'); assert.equal((await p.textContent('#versus')).trim(), st.winner ? '1 – 1' : '2 – 0'); await again(p); await says(p, 'Blanc, à toi');
  },
  async mastermind() {
    const id = 'mastermind', p = await begin(id, T2), code = async c => { for (const x of c) await p.tap(`#palette [data-c="${x}"]`); await p.tap('#ok'); };
    await turn(p, L); await says(p, 'Choisis ton code'); await code('0123'); await turn(p, M); await says(p, 'Choisis ton code'); assert.equal(await p.locator('#secret .peg svg circle[fill^="url"]').count(), 0); await code('4455');
    await turn(p, L); await says(p, 'À toi de deviner'); await code('4400'); await turn(p, M, /^Léa : 2 bien placés, 0 mal placé$/); await says(p, 'À toi'); await pic(p, 'un-mastermind-jeu'); assert.ok((await p.textContent('#mine h3')).endsWith(L));
    await p.reload(); await p.tap('#resume'); await turn(p, M); await says(p, 'À toi'); await code('0123'); await end(p, id, M + ' gagne'); assert.match(await p.textContent('#sheetText'), /Léa : pas trouvé.*\nMaximilien-Leo : trouvé en 1 essai\nManches gagnées : Léa 0, Maximilien-Leo 1/);
    await again(p); await turn(p, L); await code('0000'); await turn(p, M); await code('1111'); await says(p, 'À toi'); // l'autre commence
    await code('2222'); await turn(p, L); await p.tap('#quit'); await p.waitForSelector('#resume:not([hidden])');
  },
  async 'qui-est-ce'() {
    const id = 'qui-est-ce', p = await begin(id, T2); await turn(p, L); await says(p, 'À toi'); const mine = await p.textContent('#me'); await p.tap('#ask'); await p.tap('[data-q=lunettes]'); await says(p, 'Lunettes ?');
    await turn(p, M, /^Léa : « Lunettes \? » (Oui|Non)$/); assert.equal(await p.locator('#board .out').count(), 0); await says(p, 'À toi'); await pic(p, 'un-qui-est-ce-jeu'); const s = await saved(p, id); assert.equal(await p.textContent('#me'), qui.PEOPLE[s.secrets[1]].name); assert.equal(mine, qui.PEOPLE[s.secrets[0]].name);
    await p.locator(`#board [data-i="${s.secrets[0]}"]`).tap(); await p.tap('#sheetBtns .main'); await p.waitForFunction(t => document.getElementById('sheetTitle').textContent === t, M + ' gagne'); await end(p, id); await again(p); await turn(p, M); await p.tap('#quit');
  },
  async bataille() {
    const id = 'bn', p = await begin('bataille', T2), fleet = () => p.evaluate(() => [...document.querySelectorAll('#mine .ship')].map(s => s.getAttribute('style') + s.classList.contains('v')).join());
    await turn(p, L); await says(p, L + ', place'); await p.tap('#shuffle'); const a = await fleet(); await p.tap('#ready'); await turn(p, M); await says(p, M + ', place'); await pic(p, 'un-bataille-place'); assert.notEqual(await fleet(), a); await p.tap('#ready');
    await turn(p, L); await says(p, 'À toi de tirer'); assert.equal(await fleet(), a); const fire = async c => { const b = await p.locator('#foe').boundingBox(); await p.touchscreen.tap(b.x + (c % 10 + .5) * b.width / 10, b.y + (Math.floor(c / 10) + .5) * b.height / 10); };
    const s = await saved(p, id), F = s.fleets.map(bn.decode), cells = F.map(f => f.flatMap((x, i) => bn.cellsOf(x, i))), miss = q => [...Array(100).keys()].find(c => !cells[q].includes(c));
    await fire(miss(1)); await turn(p, M); await says(p, 'À toi de tirer'); assert.equal(await p.locator('#mine .mark').count(), 1); assert.equal(await p.locator('#foe .mark').count(), 0); await pic(p, 'un-bataille-jeu');
    await inject(p, id, { ...s, shots: [{ p: 0, c: miss(1) }, ...cells[0].slice(0, -1).map(c => ({ p: 1, c }))] }); await turn(p, M); await p.waitForFunction(() => /À toi|Rejoue/.test(document.getElementById('status').textContent)); await fire(cells[0].at(-1)); await end(p, id, M + ' gagne'); await again(p); await turn(p, L); await says(p, L + ', place');
  },
  async laser() {
    const id = 'laser', p = await begin(id, T2); await turn(p, L); await says(p, 'Cache'); await p.tap('#right'); await turn(p, M); await says(p, 'Cache'); await p.tap('#right'); await turn(p, L); await says(p, 'À toi');
    assert.equal(await p.locator('#gems g[data-i]').count(), 5); await p.locator('.slot').nth(3).tap(); await p.tap('#right'); await turn(p, M, /^Léa a tiré : /); await says(p, 'Léa tire en'); await pic(p, 'un-laser-jeu'); await says(p, 'À toi');
    const s = await saved(p, id); s.plans[1] = { plan: lz.decode(s.secrets[0]), turn: [0, 0, 0, 0, 0] }; await inject(p, id, s); await turn(p, M); await says(p, 'À toi'); await p.tap('#left'); await p.tap('#sheetBtns .main'); await p.waitForFunction(t => document.getElementById('sheetTitle').textContent === t, M + ' gagne'); await end(p, id); await again(p); await turn(p, L); await says(p, 'Cache');
  },
  async miniville() {
    const id = 'miniville', p = await begin(id, T3);
    for (const n of [...T3, L]) { await says(p, n + ', à toi de lancer'); if (n === M) await pic(p, 'un-miniville-jeu'); await p.locator('#act .btn', { hasText: 'Lancer' }).tap(); await says(p, n + ', à toi de construire'); assert.equal(await p.textContent('#people .see b'), n); await p.locator('#act .btn', { hasText: /construire|Finir/ }).tap(); }
    await p.reload(); await p.tap('#resume'); await says(p, M + ', à toi de lancer');
    let l, st; do { l = []; for (;;) { st = mini.replay(3, 0, l); if (st.over) break; l.push({ p: st.player, v: mini.botMove(st, st.player === 1) }); } } while (st.winner !== 1);
    await inject(p, id, { local: true, names: T3, wins: [0, 0, 0], starter: 0, moves: l.slice(0, -1) }); await p.tap(`[data-v="${l.at(-1).v}"]`); await p.locator('#act .btn', { hasText: 'Construire' }).tap();
    await end(p, id, M + ' gagne'); assert.match(await p.textContent('#sheetText'), /^1\. Maximilien-Leo : 4 monuments/); await again(p); await says(p, M + ', à toi de lancer');
  },
  async dekal() {
    const id = 'dekal', p = await begin(id, T3); for (const n of T3) { await says(p, n + ', retourne une carte'); await p.locator('#cards .card').nth(5).tap(); }
    for (const n of T3) { await says(p, n + ', à toi de jouer'); if (n === M) await pic(p, 'un-dekal-jeu'); await p.locator('#center button').first().tap(); await p.locator('.arrow').first().tap(); } await says(p, L + ', retourne');
    await p.locator('#cards .card.back').first().tap(); await says(p, M + ', retourne'); await p.reload(); await p.tap('#resume'); await says(p, M + ', retourne');
    const l = [], seed = 'essai'; for (let st; !(st = dek.replay(3, 0, seed, l)).over;) { const q = st.phase === 't' ? st.player : st.holes.indexOf(null); l.push({ p: q, v: dek.botMove(st, q, true) }); }
    await inject(p, id, { local: true, names: T3, wins: [0, 0, 0], starter: 0, seed, moves: l.slice(0, -1) }); const [, k, s] = l.at(-1).v; await p.tap(`#center [data-k="${k}"]`); await p.tap(`.arrow[data-s="${s}"]`); await end(p, id); assert.match(await p.textContent('#sheetText'), /Manches gagnées/); await again(p); await says(p, L + ', retourne');
  },
  async pendu() {
    const id = 'pendu', p = await begin(id, T3), key = k => p.locator(`#clavier [data-k="${k}"]`).tap(); await turn(p, L); await says(p, L + ', choisis'); await p.fill('#secret', 'chat'); await p.tap('#valider');
    await turn(p, M, /mot est prêt/); assert.ok(!/[CHAT]/.test(await p.textContent('#mot'))); await says(p, M + ', une lettre'); await key('E'); await says(p, 'Sam, une lettre'); await key('C'); await says(p, M + ', une lettre'); await pic(p, 'un-pendu-jeu');
    await p.reload(); await p.tap('#resume'); await says(p, M + ', une lettre'); await key('H'); await says(p, 'Sam'); await key('A'); await says(p, M); await key('T'); await end(p, id, M + ' a trouvé !'); assert.match(await p.textContent('#sheetText'), /Léa 0, Maximilien-Leo 1, Sam 1/); await again(p); await turn(p, M); await says(p, M + ', choisis'); assert.equal(await p.inputValue('#secret'), '');
  },
  async dessin() {
    const id = 'dessin', p = await begin(id, T3); await turn(p, L); await says(p, 'Léa, choisis'); const word = (await p.locator('#cover .btn').nth(1).textContent()); await p.locator('#cover .btn').nth(1).tap(); await says(p, 'Léa dessine');
    assert.ok(!(await p.textContent('#word')).toLowerCase().includes(word.toLowerCase())); const b = await p.locator('#paper').boundingBox(); await p.mouse.move(b.x + 60, b.y + 60); await p.mouse.down(); await p.mouse.move(b.x + 200, b.y + 160, { steps: 8 }); await p.mouse.up();
    const ink = () => p.evaluate(() => { const d = document.getElementById('paper').getContext('2d').getImageData(0, 0, 1024, 1024).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n; }); assert.ok(await ink() > 500); await pic(p, 'un-dessin-jeu');
    await p.dispatchEvent('#peek', 'keydown', { key: ' ' }); assert.ok((await p.textContent('#word')).toLowerCase().includes(word.toLowerCase())); await p.dispatchEvent('#peek', 'keyup', { key: ' ' }); assert.ok(!(await p.textContent('#word')).toLowerCase().includes(word.toLowerCase()));
    await p.tap('#found'); await p.click('#sheetBtns >> text=Personne'); await says(p, 'Léa dessine'); await p.tap('#found'); await p.click('#sheetBtns >> text=Sam'); await p.waitForSelector(`#cover >> text=${word}`); await pic(p, 'un-dessin-mot'); assert.match(await p.textContent('#cover'), /Sam \+1\d/);
    await p.click('#cover >> text=Au suivant'); await turn(p, M); await says(p, M + ', choisis'); await p.locator('#cover .btn').first().tap(); await says(p, M + ' dessine'); assert.equal(await ink(), 0);
    const seed = 'essai', l = []; for (let t = 0; t < 5; t++) { const w = des.choices(seed, t)[0]; l.push({ p: t % 3, v: 'w0' }, { p: (t + 1) % 3, v: `g${t}:40:${w}` }, { p: t % 3, v: 'f' + t }); }
    await inject(p, id, { local: true, names: T3, starter: 0, seed, moves: l }); await turn(p, 'Sam'); await p.locator('#cover .btn').first().tap(); await says(p, 'Sam dessine'); await p.tap('#found'); await p.click('#sheetBtns >> text=Léa'); await p.click('#cover >> text=Voir les scores');
    await end(p, id); await again(p); await turn(p, M);
  },
};
const bad = (await Promise.all(Object.entries(JEUX).map(([k, f]) => f().then(() => '', e => `${k} : ${e.stack.slice(0, 700)}`)))).filter(Boolean); assert.equal(bad.join('\n'), '');
await close(); assert.deepEqual(errors, []); console.log('Un seul téléphone OK');
