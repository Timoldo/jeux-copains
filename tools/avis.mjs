// Lire les avis, ou y répondre. La clé se donne par la variable CLE_AVIS ; elle n'est jamais dans le dépôt.
//   node tools/avis.mjs                                  affiche les avis sans réponse (JSON)
//   node tools/avis.mjs <compte> <a0-a4> fait|non|lu "réponse courte"
import { readFileSync } from 'node:fs';
const cle = process.env.CLE_AVIS, base = process.env.BASE || /https:[^'"]+/.exec(readFileSync(new URL('../public/commun/config.js', import.meta.url), 'utf8'))[0].replace(/\/$/, ''), ns = process.env.NS ? `ns=${process.env.NS}&` : '';
if (!cle) { console.error('Il manque CLE_AVIS.'); process.exit(1); }
const [id, k, e, m] = process.argv.slice(2);
if (!id) {
  const r = await fetch(`${base}/avis.json?${ns}orderBy="$key"&startAt=${encodeURIComponent(JSON.stringify('!' + cle))}`); if (!r.ok) { console.error(`Lecture refusée (${r.status}) : les règles Firebase ne sont peut-être pas publiées.`); process.exit(2); }
  const l = Object.entries(await r.json() || {}).flatMap(([compte, x]) => Object.entries(x).filter(([, a]) => !a.rep).map(([place, a]) => ({ compte, place, genre: a.g, date: new Date(a.t).toISOString(), texte: a.m }))); console.log(JSON.stringify(l, null, 2));
} else {
  if (!/^[a-z0-9_-]{3,20}$/.test(id) || !/^a[0-4]$/.test(k) || !['fait', 'non', 'lu'].includes(e) || !m || m.length > 300) { console.error('Usage : avis.mjs <compte> <a0-a4> fait|non|lu "réponse de 300 caractères au plus"'); process.exit(1); }
  const r = await fetch(`${base}/.json?${ns}`, { method: 'PATCH', body: JSON.stringify({ [`avis/${id}/${k}/rep`]: { e, m }, 'lecteur/preuve': { k: cle, at: { '.sv': 'timestamp' } } }) }); console.log(r.ok ? 'Réponse envoyée.' : `Refusé (${r.status}).`); if (!r.ok) process.exit(2);
}
