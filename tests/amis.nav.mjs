// Amis, groupes, invitations et notifications, avec trois téléphones et trois comptes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { open, close, read, phone, pic, until, errors, URL_JEUX as U } from './outils.mjs';
await open();
// faux système de notification : on note ce que le téléphone afficherait, et on peut « cacher » la page
const faux = () => { window.NOTES = []; window.CACHE = false; class N { static permission = sessionStorage.getItem('perm') || 'default'; static async requestPermission() { sessionStorage.setItem('perm', 'granted'); return N.permission = 'granted'; } } Object.defineProperty(window, 'Notification', { value: N, configurable: true });
  Object.defineProperty(navigator, 'serviceWorker', { value: { register: async () => {}, getRegistration: async () => ({ showNotification: async (t, o) => { window.NOTES.push({ t, ...o }); } }) }, configurable: true });
  Object.defineProperty(document, 'hidden', { get: () => window.CACHE, configurable: true }); };
const cacher = (p, v) => p.evaluate(v => { window.CACHE = v; dispatchEvent(new Event('visibilitychange')); document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); }, v), notes = p => p.evaluate(() => window.NOTES);
const [Z, M, L] = await Promise.all([['zoe_a', 'Zoé', 'iPhone SE'], ['max_a', 'Max', 'iPhone 13'], ['lea_l', 'Léa', 'Pixel 7']].map(async ([id, nom, dev]) => { const p = await phone(id, dev); await p.addInitScript(faux); p.compte = async () => { await p.fill('#id', id); await p.fill('#mdp', 'un essai de mdp'); await p.fill('#pseudo', nom); await p.tap('#go'); }; return p; }));
const large = async (p, n) => { assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, n + ' déborde'); if (process.env.SHOTS) { await p.waitForTimeout(350); await p.screenshot({ path: `${process.env.SHOTS}/${n}.png`, fullPage: true }); } };
const T = p => p.locator('#notif:not([hidden])');
// sans compte : la page explique, un lien d'ami survit à la création du compte
await Z.goto(U + 'amis/'); await Z.waitForSelector('#sans:not([hidden])'); await large(Z, 'amis-sans');
await Promise.all([[Z], [L]].map(async ([p]) => { await p.goto(U + 'compte/'); await p.compte(); await p.waitForSelector('#in:not([hidden])'); }));
await M.goto(U + 'amis/#ajouter=zoe_a'); await M.waitForSelector('#sans:not([hidden])'); assert.match(await M.textContent('#info'), /zoe/); await M.tap('.gros'); await M.compte(); await M.waitForURL('**/amis/'); assert.equal(await M.inputValue('#qui'), 'zoe_a');
// erreurs claires
await Z.goto(U + 'amis/'); await Z.waitForSelector('#qr svg'); for (const [t, r] of [['zoe_a', /propre/], ['personne', /Aucun compte/], ['a b', /3 à 20/], ['', /Écris/]]) { await Z.fill('#qui', t); await Z.tap('#ajout button'); await until(async () => r.test(await Z.textContent('#ajout .msg'))); }
// demande par le lien, acceptée dans le bandeau d'un jeu solo ouvert ailleurs
await Z.goto(U + 'billes/'); await M.tap('#ajout button'); await until(async () => /envoyée/.test(await M.textContent('#ajout .msg'))); await until(async () => /zoe/.test(await M.textContent('#attente')));
await T(Z).waitFor(); assert.match(await Z.textContent('#notif'), /Max.*max.*ami/); await pic(Z, 'amis-bandeau'); await Z.tap('#notif .oui'); await until(async () => (await M.locator('#lesAmis li').count()) === 1 && /Zoé/.test(await M.textContent('#lesAmis')));
// Léa et Max par l'identifiant ; demandes croisées
await L.goto(U + 'amis/'); await L.fill('#qui', ' MAX_A '); await L.tap('#ajout button'); await M.waitForSelector('#pourMoi:not([hidden])'); await large(M, 'amis-demande'); await M.tap('#recu button >> text=Accepter'); await until(async () => /Max/.test(await L.textContent('#lesAmis'))); await M.waitForSelector('#pourMoi', { state: 'hidden' });
// groupe de Max : Zoé et Léa y entrent
await M.fill('#nom', 'Soirée <b>'); await M.tap('#nouveau button'); await M.waitForSelector('.groupe'); assert.equal(await M.textContent('.groupe h3'), 'Soirée <b>');
await M.tap('.groupe >> text=Ajouter un ami'); await M.waitForSelector('#choix[open]'); await pic(M, 'amis-ajouter'); for (const n of ['Zoé', 'Léa']) { await M.tap(`#choixL button:has-text("${n}")`); await until(async () => /✓/.test(await M.textContent('#choixL'))); } await M.waitForFunction(() => document.querySelectorAll('#choixL button').length === 2 && [...document.querySelectorAll('#choixL button')].every(b => /✓/.test(b.textContent))); await M.tap('#choixF');
await T(Z).waitFor(); assert.match(await Z.textContent('#notif'), /Soirée <b>/); await Z.tap('#notif .oui'); await L.tap('#recu button >> text=Entrer'); await until(async () => (await M.locator('.groupe li').count()) === 3); await large(M, 'amis-page'); await M.tap('#activer'); await until(async () => /activées/.test(await M.textContent('#info'))); await L.waitForSelector('.groupe'); assert.equal(await L.locator('.groupe >> text=Supprimer').count(), 0);
// notifications du téléphone : permises par un bouton, puis Zoé regarde ailleurs
await Z.goto(U + 'amis/'); await Z.tap('#activer'); await until(async () => /activées/.test(await Z.textContent('#info'))); assert.equal(await Z.isVisible('#cloche'), false); await Z.goto(U + 'compte/'); await until(() => Z.isChecked('#notifs')); await Z.goto(U); await Z.waitForSelector('#games a'); await until(async () => await Z.evaluate(async () => (await import('/commun/amis.js')).etat().pret)); await cacher(Z, true);
// Max choisit un jeu pour tout le groupe : la partie se crée et l'invitation part toute seule
await M.tap('.groupe >> text=Jouer ensemble'); await M.waitForSelector('#choix[open]'); await pic(M, 'amis-jeux'); await M.tap('[data-j=dekal]'); await M.waitForSelector('#lobby:not([hidden])'); const code = await M.getAttribute('#roomCode', 'data-code');
await until(async () => (await notes(Z)).length); const [n] = await notes(Z); assert.match(n.body, /Max t’invite à jouer : Dékal/); assert.equal(n.data.url, `${U}dekal/#${code}!`);
// dans le salon : la liste d'amis tient à l'écran
await M.waitForFunction(() => /invité/.test(document.getElementById('bubble').textContent)); await pic(M, 'amis-salon'); await M.tap('#mates'); await M.waitForSelector('#pals .btn'); assert.equal(await M.locator('#pals .btn').count(), 3); await M.tap('#pals [data-k=zoe_a]'); await until(async () => /✓/.test(await M.textContent('#pals'))); await pic(M, 'amis-inviter'); await M.tap('#sheetBtns > .btn');
// Zoé revient : l'invitation est en haut du menu ; un appui et elle est dans la partie, sans rien taper
await cacher(Z, false); await Z.waitForSelector('#invits li'); await T(Z).waitFor(); await pic(Z, 'amis-menu-bandeau'); await Z.tap('#notif button >> text=Plus tard'); assert.equal(await Z.textContent('#nb'), '1'); await pic(Z, 'amis-menu'); await Z.tap('#invits button'); await Z.waitForSelector('#lobby:not([hidden])'); assert.equal((await read(`rooms/${code}/players`)).length, 2); await until(async () => !(await read('reseau/zoe_a/max_a/inv')));
// Léa accepte depuis la page des amis
await L.tap('#recu button >> text=Jouer'); await L.waitForSelector('#lobby:not([hidden])'); await until(async () => /3/.test(await M.textContent('#launch'))); await cacher(Z, true); await M.tap('#launch'); await M.waitForSelector('#game:not([hidden])'); await until(async () => (await notes(Z)).some(x => x.t === 'Dékal' && x.body === 'La partie commence !'));
// partie à deux entre amis, et « à toi » quand la page est cachée
await M.goto(U + 'puissance-4/#avec=zoe_a'); await M.waitForSelector('#lobby:not([hidden])'); await until(async () => (await read('reseau/zoe_a/max_a'))?.inv?.j === 'puissance-4'); await cacher(Z, false); await T(Z).waitFor(); assert.match(await Z.textContent('#notif'), /Puissance 4/); await Z.tap('#notif .oui'); for (const p of [Z, M]) await p.waitForSelector('#game:not([hidden])');
for (const p of [Z, M]) await cacher(p, true); const c2 = await M.evaluate(() => JSON.parse(localStorage.getItem('puissance-4-room')).code), r = await read('rooms/' + c2), moi = r.players.findIndex(x => x.name === 'Max') === r.starter ? [M, Z] : [Z, M];
await until(async () => /^À toi/i.test(await moi[0].textContent('#status'))); await moi[1].evaluate(() => { window.NOTES = []; }); const b = await moi[0].locator('#cols').boundingBox(); await moi[0].mouse.click(b.x + b.width / 2, b.y + b.height / 2); await until(async () => (await notes(moi[1])).some(x => /^À toi/i.test(x.body) && x.t === 'Puissance 4'));
// retirer un ami demande deux appuis ; compte supprimé : plus de trace nulle part
await L.goto(U + 'amis/'); await L.waitForSelector('#lesAmis li .x'); await L.tap('#lesAmis li .x'); assert.ok(await read('reseau/max_a/lea_l')); await L.tap('#lesAmis li >> text=Retirer ?'); await until(async () => !(await read('reseau/max_a/lea_l')) && !(await read('reseau/lea_l/max_a')));
await M.goto(U + 'compte/'); await M.tap('summary >> text=Supprimer'); await M.fill('#last', 'un essai de mdp'); await M.tap('#erase button'); await M.tap('#erase button'); await until(async () => !(await read('cles/max_a'))); assert.equal(await read('reseau/zoe_a/max_a'), null); assert.equal(await read('groupes/max_a~0'), null); await L.waitForSelector('.groupe', { state: 'detached' });
// notification touchée (sw.js)
for (const [ouvertes, url, attendu] of [[[], 'https://x/a/#ABCDE!', 'ouvre'], [['https://x/a/'], 'https://x/a/', 'montre'], [['https://x/', 'https://x/a/'], 'https://x/a/#ABCDE!', 'montre va'], [['https://x/'], 'https://x/a/', 'montre va']]) {
  const fait = [], ev = {}; vm.runInNewContext(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8'), { importScripts() {}, URL, self: { addEventListener: (k, f) => { ev[k] = f; }, registration: { scope: 'https://x/' }, clients: { matchAll: async () => ouvertes.map(u => ({ url: u, focus: async () => fait.push('montre'), navigate: async () => fait.push('va') })), openWindow: async () => fait.push('ouvre') } } });
  let w; ev.notificationclick({ notification: { close() {}, data: { url } }, waitUntil: q => { w = q; } }); await w; assert.equal(fait.join(' '), attendu);
}
await close(); assert.deepEqual(errors, []); console.log('Amis OK');
