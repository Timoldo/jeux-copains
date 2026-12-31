// Outils des tests à deux téléphones (serveur local + émulateur Firebase, voir lancer.sh).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const WEB = process.env.PORT_WEB || 8080, BASE = process.env.PORT_DB || 9000, DB = `http://127.0.0.1:${BASE}`, NS = '?ns=demo', own = { Authorization: 'Bearer owner' };
export const URL_JEUX = `http://127.0.0.1:${WEB}/`;
export const errors = []; // erreurs JavaScript des pages
let browser;

export async function open() {
  const r = await fetch(`${DB}/.settings/rules.json${NS}`, { method: 'PUT', headers: own, body: readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8').replaceAll('MOT_DE_PASSE', "c'est un essai").replace("child('n').val() <= 30", "child('n').val() <= 9999") });
  assert.equal(r.status, 200, await r.text());
  browser = await chromium.launch();
}
export const close = () => browser.close();
export const read = async p => (await fetch(`${DB}/${p}.json${NS}`, { headers: own })).json();
// requête sans aucun droit, comme un inconnu : renvoie le statut HTTP
export const put = async (p, v) => assert.equal(await anon(p, v), 200);
export const anon = async (p, v, m = 'PUT') => (await fetch(`${DB}/${p}.json${NS}`, { method: m, body: v === undefined ? undefined : JSON.stringify(v) })).status;
export async function phone(name, dev = 'iPhone 13') {
  const { defaultBrowserType, ...o } = devices[dev];
  const ctx = await browser.newContext({ ...o, serviceWorkers: 'block' });
  await ctx.route('**/commun/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `export const DATABASE_URL='http://127.0.0.1:${BASE}/?ns=demo'` }));
  if (process.env.STYLE) await ctx.addInitScript(s => { try { localStorage.getItem('bn-style') || localStorage.setItem('bn-style', JSON.stringify(s)); } catch { /* page vide */ } }, process.env.STYLE);
  const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errors.push(`${name}: ${e.message}`)); return p;
}
// STYLE=galerie ou seance pour tout essayer avec ce design ; SHOTS=/un/dossier pour garder des captures ; les transitions d'entrée sont laissées finir
export async function pic(p, n) { if (process.env.SHOTS) { await p.waitForTimeout(350); await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); } }
export async function until(f) { for (let i = 0; i < 200; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 40)); } throw new Error('délai dépassé'); }
// crée un salon sur A, y fait entrer B par le lien d'invitation, renvoie le code
export async function pair(A, B, id) {
  await A.goto(`${URL_JEUX}${id}/`); await A.tap('#goFriend'); await A.fill('#name', 'Alex'); await A.tap('#create');
  await A.waitForSelector('#lobby:not([hidden])'); const code = await A.getAttribute('#roomCode', 'data-code');
  await B.goto(`${URL_JEUX}${id}/#${code}`); await B.fill('#name', 'Sam'); await B.tap('#join');
  for (const p of [A, B]) await p.waitForSelector('#game:not([hidden])');
  return code;
}
// joue une manche à deux : play(place, coup) touche l'écran, choose(état) choisit le coup, state(manche, qui commence) relit les règles
export async function manche(P, code, r, { state, choose, play, name }) {
  for (;;) {
    const d = await read('rooms/' + code), R = d.rounds?.[r] || {}, moves = Object.values(R.moves || {}), st = state((d.starter + r) % 2, moves, R.setup || []), n = moves.length;
    if (st.over) return st;
    const v = choose(st, st.turn);
    if (r === 0 && n === 1) await play(P[1 - st.turn], v).catch(() => {}); // hors tour : sans effet
    if (r === 0 && n === 2) { await P[1].reload(); await P[1].waitForSelector('#game:not([hidden])'); }
    if (r === 0 && n === 5) for (const p of P) await pic(p, `${name}-jeu${P.indexOf(p)}`);
    await until(async () => { await play(P[st.turn], v).catch(() => {}); await new Promise(ok => setTimeout(ok, 60)); return Object.keys((await read(`rooms/${code}/rounds/${r}/moves`)) || {}).length > n; });
  }
}
// fin de manche : titres justes, puis revanche acceptée par les deux
export async function fin(P, st, code, name) {
  for (const p of P) await p.waitForSelector('#shade:not([hidden])');
  if (st.winner !== null) assert.equal(await P[st.winner].textContent('#sheetTitle'), 'Victoire !');
  await pic(P[1], name + '-fin');
  for (const p of P) await p.click('#sheetBtns >> text=Revanche');
  await until(async () => { const w = await read(`rooms/${code}/want`); return w?.[0] === 1 && w?.[1] === 1; });
}
export const tour = p => p.waitForFunction(() => !document.getElementById('shade').hidden || /^(À toi|Dernière)|rejoue/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
