// Écrit public/fichiers.js : la liste des fichiers que sw.js garde pour jouer hors connexion.
// Pas le moteur d'échecs ni la lecture de photos (30 Mo) : sw.js les garde à la première utilisation.
// Lancé à chaque mise en ligne et par tests/lancer.sh, donc rien à faire quand on ajoute un jeu.
import { readdirSync, writeFileSync } from 'node:fs';
const pub = new URL('../public/', import.meta.url);
const list = readdirSync(pub, { recursive: true, withFileTypes: true }).filter(f => f.isFile())
  .map(f => `${f.parentPath}/${f.name}`.replaceAll('//', '/').slice(pub.pathname.length))
  .filter(f => !['sw.js', 'fichiers.js'].includes(f) && !/^echecs\/moteur\/(?!chess\.js)/.test(f)).map(f => f.replace(/(^|\/)index\.html$/, '$1') || './').sort();
writeFileSync(new URL('fichiers.js', pub), `self.FICHIERS = ${JSON.stringify(list)};\n`);
