// Prépare public/echecs/moteur/ : règles (chess.js), Stockfish, lecture de photos (ChessCam + LiteRT). À relancer si une version change.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const M = 'node_modules/', D = 'public/echecs/moteur/'; mkdirSync(D, { recursive: true });
const commun = { bundle: true, format: 'esm', minify: true, legalComments: 'none' };
// pas de version « jspi » du moteur : onze Mo de plus pour un gain faible
const sansJspi = { name: 'jspi', setup: b => b.onLoad({ filter: /vision[\\/]worker\.js$/ }, a => { const t = readFileSync(a.path, 'utf8'), n = t.replace('!threaded && "Suspending" in WebAssembly', 'false'); if (n === t) throw new Error('worker.js a changé'); return { contents: n }; }) };
await build({ ...commun, stdin: { contents: "export { Chess } from 'chess.js'", resolveDir: '.' }, outfile: D + 'chess.js' });
await build({ ...commun, entryPoints: ['tools/echecs-photo-entry.js'], outfile: D + 'photo.js' });
await build({ ...commun, entryPoints: [M + '@chesscam/recorder/dist/vision/worker.js'], outfile: D + 'worker.js', plugins: [sansJspi] });
for (const n of ['litert_wasm_internal', 'litert_wasm_compat_internal']) for (const e of ['.js', '.wasm']) copyFileSync(`${M}@litertjs/core/wasm/${n}${e}`, D + n + e);
for (const e of ['.js', '.wasm']) copyFileSync(`${M}stockfish/bin/stockfish-19-lite-single${e}`, `${D}stockfish-19-lite-single${e}`);
// pièces (Cburnett, Wikimedia Commons, CC BY-SA 3.0), copiées de cm-chessboard
const s = readFileSync(M + 'cm-chessboard/assets/pieces/standard.svg', 'utf8').replace(/<!--[\s\S]*?-->/g, ''), groupes = {};
for (const n of [...'wb'].flatMap(c => [...'kqbnrp'].map(p => c + p))) {
  const a = s.indexOf(`<g id="${n}"`); let i = a, prof = 0; const re = /<g[\s>]|<\/g>/g; re.lastIndex = a;
  for (let m; (m = re.exec(s));) { prof += m[0] === '</g>' ? -1 : 1; if (!prof) { i = re.lastIndex; break; } }
  groupes[n] = s.slice(a, i).replace(/ id="[^"]*"/g, '').replace(/\s+/g, ' ').replace(/(\d+\.\d\d)\d+/g, '$1').replaceAll('> <', '><');
}
writeFileSync('public/echecs/pieces.js', `// Pièces dessinées par Cburnett (Wikimedia Commons), licence CC BY-SA 3.0. Fichier écrit par tools/echecs.mjs.\nexport default ${JSON.stringify(groupes)};\n`);
