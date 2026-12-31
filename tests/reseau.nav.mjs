// Règles des amis, groupes et invitations, sans passer par le site : qui peut écrire à qui, et lire quoi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const DB = `http://127.0.0.1:${process.env.PORT_DB || 9000}`, NS = 'reseau', own = { Authorization: 'Bearer owner' }, NOW = { '.sv': 'timestamp' }, INC = { '.sv': { increment: 1 } };
assert.equal((await fetch(`${DB}/.settings/rules.json?ns=${NS}`, { method: 'PUT', headers: own, body: readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8') })).status, 200);
const maj = async o => (await fetch(`${DB}/.json?ns=${NS}`, { method: 'PATCH', body: JSON.stringify(o) })).status, tout = async p => (await fetch(`${DB}/${p}.json?ns=${NS}`, { headers: own })).json();
const oui = async (p, q) => assert.equal(await p, 200, q), non = async (p, q) => assert.equal(await p, 401, q), cle = id => (id + 'x'.repeat(43)).slice(0, 43), C = { n: 'Zoé', a: 'chat-1' }; let n = 1;
const par = (id, o) => maj({ ['preuves/' + id]: `${cle(id)}.${++n}`, ...o });
const lire = async (p, k, fin) => { const r = await fetch(`${DB}/${p}.json?ns=${NS}&orderBy="$key"&startAt=${encodeURIComponent(JSON.stringify(k))}${fin ? `&endAt=${encodeURIComponent(JSON.stringify(fin))}` : ''}`); return r.status === 200 ? r.json() : 401; };
const dit = (lui, moi, o) => Object.fromEntries(Object.entries({ ...C, ...o }).map(([k, v]) => [`reseau/${lui}/${moi}/${k}`, v]));
const neuf = id => maj({ ['cles/' + id]: cle(id), ['preuves/' + id]: cle(id) + '.0', ['comptes/' + id]: { cree: NOW, jeu: 'Zoé', avatar: 'chat-1' }, 'nombre/n': INC, 'nombre/id': id });
await non(neuf('12345'), 'que des chiffres'); await non(neuf('-12')); for (const i of ['zoe', 'max', 'lea', 'tom']) await oui(neuf(i));
// demande d'ami : signée par celui qui la fait, vers un compte qui existe
const demande = (moi, lui) => par(moi, { [`comptes/${moi}/amis/${lui}`]: true, ...dit(lui, moi, { ami: NOW }) });
await non(maj(dit('max', 'zoe', { ami: NOW })), 'sans signature'); await non(par('lea', dit('max', 'zoe', { ami: NOW })), 'au nom d’une autre personne'); await non(demande('zoe', 'personne')); await non(demande('zoe', 'zoe'), 'soi-même');
for (const o of [{ n: '' }, { n: 'x'.repeat(15) }, { a: '<b>' }, { ami: 5 }, { truc: 1 }, { gr: 'x' }, { inv: 'x' }]) await non(par('zoe', dit('max', 'zoe', { ami: NOW, ...o })), JSON.stringify(o));
await oui(demande('zoe', 'max'));
// pas encore amis : pas d'invitation
const inv = o => ({ inv: { c: 'ABCDE', j: 'othello', t: NOW, ...o } }); await non(par('zoe', dit('max', 'zoe', inv())), 'inviter sans accord');
await oui(demande('max', 'zoe')); await oui(par('zoe', dit('max', 'zoe', inv())), 'amis'); for (const o of [{ c: 'abc' }, { j: '<b>' }, { t: 5 }, { x: 1 }]) await non(par('zoe', dit('max', 'zoe', inv(o))), JSON.stringify(o));
// lecture : sa boîte, et elle seule
assert.equal((await lire('reseau/max', '!' + cle('max'))).zoe.inv.c, 'ABCDE'); for (const k of ['!' + cle('zoe'), '!', '!null', '']) assert.equal(await lire('reseau/max', k), 401); assert.equal(await lire('reseau', '!' + cle('max')), 401); assert.equal(await lire('reseau/personne', '!null'), 401);
// effacer : le destinataire ou l'expéditeur
await non(par('lea', { 'reseau/max/zoe/inv': null })); await non(par('lea', { 'reseau/max/zoe': null })); await non(par('max', { 'reseau/max/zoe/n': 'Pirate' }), 'réécrire le message reçu'); await oui(par('max', { 'reseau/max/zoe/inv': null })); assert.ok((await tout('reseau/max/zoe')).ami);
// groupes
const G = 'groupes/zoe~0', creer = (id, gid, o = {}) => par(id, { ['groupes/' + gid]: { chef: id, nom: 'Soirée', m: { [id]: { ...C, par: id } }, ...o }, [`comptes/${id}/groupes/${gid}`]: true });
await non(creer('zoe', 'max~0')); await non(creer('zoe', 'zoe~5')); await non(creer('zoe', 'zoe~0', { nom: '' })); await non(creer('zoe', 'zoe~0', { nom: 'x'.repeat(21) })); await non(creer('zoe', 'zoe~0', { m: { zoe: { ...C, par: 'zoe' }, max: { ...C, par: 'zoe' } } }), 'y mettre quelqu’un d’office'); await non(maj({ [G]: { chef: 'zoe', nom: 'x', m: { zoe: { ...C, par: 'zoe' } } } }));
await oui(creer('zoe', 'zoe~0')); await non(creer('zoe', 'zoe~0'), 'déjà là');
const entrer = (id, p) => par(id, { [`${G}/m/${id}`]: { ...C, par: p }, [`comptes/${id}/groupes/zoe~0`]: true, [`reseau/${id}/${p}/gr/zoe~0`]: null }), propose = (moi, lui) => par(moi, dit(lui, moi, { 'gr/zoe~0': 'Soirée' }));
await non(entrer('max', 'zoe'), 'sans invitation'); await non(propose('zoe', 'lea'), 'pas amies'); await non(propose('max', 'zoe'), 'pas membre'); await oui(propose('zoe', 'max')); await non(entrer('lea', 'zoe')); await oui(entrer('max', 'zoe')); assert.equal((await tout('reseau/max/zoe')).gr, undefined);
await oui(demande('max', 'lea')); await oui(demande('lea', 'max')); await oui(propose('max', 'lea')); await oui(entrer('lea', 'max'));
await non(par('tom', { 'comptes/tom/groupes/zoe~0': true }), 'se dire membre');
// Léa et Zoé ne sont pas amies : le groupe suffit pour inviter, avec son nom
await non(par('lea', dit('zoe', 'lea', inv()))); await non(par('tom', dit('zoe', 'tom', inv({ g: 'zoe~0' })))); await oui(par('lea', dit('zoe', 'lea', inv({ g: 'zoe~0' })))); await oui(par('zoe', { ...dit('max', 'zoe', inv({ g: 'zoe~0' })), ...dit('lea', 'zoe', inv({ g: 'zoe~0' })) }), 'tout le groupe d’un coup');
// lecture : les membres seulement
assert.equal((await lire(G, '!' + cle('lea'), '~lea')).nom, 'Soirée'); for (const [k, f] of [['tom', '~tom'], ['tom', '~zoe'], ['lea', '~zoe'], ['lea', 'lea'], ['lea', undefined], ['lea', '~~lea'], ['lea', '~']]) if (f !== '~~lea') assert.equal(await lire(G, '!' + cle(k), f), 401, k + f); assert.equal(await lire(G, '!null', '~personne'), 401); assert.equal(await lire('groupes', '!' + cle('zoe'), '~zoe'), 401);
// sortir : soi-même, ou le chef ; le chef supprime tout
await non(par('lea', { [`${G}/m/max`]: null })); await non(par('lea', { [G]: null })); await non(par('lea', { [G + '/nom']: 'Pirate' })); await non(par('zoe', { [`${G}/m/zoe`]: null }), 'groupe sans chef'); await oui(par('zoe', { [`${G}/m/max`]: null })); assert.equal(await lire(G, '!' + cle('max'), '~max'), 401); await non(entrer('max', 'zoe'), 'revenir sans invitation');
await oui(par('lea', { [`${G}/m/lea`]: null, 'comptes/lea/groupes/zoe~0': null })); await oui(par('zoe', { [G]: null, 'comptes/zoe/groupes/zoe~0': null })); assert.equal(await tout('groupes'), null);
// ne plus être amis coupe les invitations
await oui(par('max', { 'comptes/max/amis/zoe': null, 'reseau/zoe/max': null, 'reseau/max/zoe': null })); await non(par('zoe', dit('max', 'zoe', inv())));
console.log('Réseau OK');
