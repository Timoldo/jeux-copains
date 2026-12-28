// Crée un jeu à partir de modele/. Usage : nouveau.mjs <id> "<Titre>" "<Phrase du menu>"
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '../../..');
const [id, title, text] = process.argv.slice(2), stop = m => { console.error(m); process.exit(1); };
if (!/^[a-z][a-z0-9-]{1,29}$/.test(id || '')) stop('id : minuscules, chiffres et tirets, 2 à 30 caractères (ex. puissance-4)');
if (!title || !text) stop('Usage : nouveau.mjs <id> "<Titre>" "<Phrase du menu>"');
if (/["\\<>&`$\n]/.test(title + text)) stop('Titre et phrase : sans " \\ < > & ` $');
const dest = join(root, 'public', id);
if (existsSync(dest) || id === 'commun' || id === 'bn') stop(`${id} existe déjà ou est réservé`);
const cat = join(root, 'public/jeux.js'), list = readFileSync(cat, 'utf8');
if (!list.includes('\n];')) stop('public/jeux.js : liste introuvable');
const fill = s => s.replaceAll('__ID__', id).replaceAll('__TITRE__', title);
mkdirSync(dest);
for (const f of readdirSync(join(here, 'modele'))) {
  const out = f.endsWith('.mjs') ? join(root, 'tests', `${id}.${f}`) : join(dest, f);
  writeFileSync(out, fill(readFileSync(join(here, 'modele', f), 'utf8')));
}
writeFileSync(cat, list.replace('\n];', `\n  { id: "${id}", title: "${title}", text: "${text}", prefix: "${id}-" },\n];`));
console.log(`Créé : public/${id}/, tests/${id}.test.mjs, tests/${id}.duo.mjs, et une ligne dans public/jeux.js`);
