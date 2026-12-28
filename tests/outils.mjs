// Outils des tests à deux téléphones (serveur local + émulateur Firebase, voir lancer.sh).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const DB = 'http://127.0.0.1:9000', NS = '?ns=demo', own = { Authorization: 'Bearer owner' };
export const URL_JEUX = 'http://127.0.0.1:8080/';
export const errors = []; // erreurs JavaScript des pages
let browser;

export async function open() {
  const r = await fetch(`${DB}/.settings/rules.json${NS}`, { method: 'PUT', headers: own, body: readFileSync(new URL('../database.rules.json', import.meta.url)) });
  assert.equal(r.status, 200, await r.text());
  browser = await chromium.launch();
}
export const close = () => browser.close();
export const read = async p => (await fetch(`${DB}/${p}.json${NS}`, { headers: own })).json();
// requête sans aucun droit, comme un inconnu : renvoie le statut HTTP
export const anon = async (p, v, m = 'PUT') => (await fetch(`${DB}/${p}.json${NS}`, { method: m, body: v === undefined ? undefined : JSON.stringify(v) })).status;
export async function phone(name, dev = 'iPhone 13') {
  const { defaultBrowserType, ...o } = devices[dev];
  const ctx = await browser.newContext({ ...o, serviceWorkers: 'block' });
  await ctx.route('**/commun/config.js', r => r.fulfill({ contentType: 'text/javascript', body: `export const DATABASE_URL='http://127.0.0.1:9000/?ns=demo'` }));
  const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e => errors.push(`${name}: ${e.message}`)); return p;
}
// SHOTS=/un/dossier pour garder des captures ; les transitions d'entrée sont laissées finir
export async function pic(p, n) { if (process.env.SHOTS) { await p.waitForTimeout(350); await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); } }
export async function until(f) { for (let i = 0; i < 200; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 40)); } throw new Error('délai dépassé'); }
// crée un salon sur A, y fait entrer B par le lien d'invitation, renvoie le code
export async function pair(A, B, id) {
  await A.goto(`${URL_JEUX}${id}/`); await A.tap('#goFriend'); await A.fill('#name', 'Alex'); await A.tap('#create');
  await A.waitForSelector('#lobby:not([hidden])'); const code = await A.textContent('#roomCode');
  await B.goto(`${URL_JEUX}${id}/#${code}`); await B.fill('#name', 'Sam'); await B.tap('#join');
  for (const p of [A, B]) await p.waitForSelector('#game:not([hidden])');
  return code;
}
