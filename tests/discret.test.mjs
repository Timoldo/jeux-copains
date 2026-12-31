// Le site doit rester hors des moteurs de recherche : chaque page le demande.
// (Pas de robots.txt : il empêcherait Google de lire cette demande.)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
test('toutes les pages demandent à ne pas être référencées', () => {
  const pub = new URL('../public/', import.meta.url), pages = readdirSync(pub, { recursive: true }).filter(f => f.endsWith('.html'));
  assert.ok(pages.length > 15);
  for (const f of pages) assert.match(readFileSync(new URL(f, pub), 'utf8'), /<meta name="robots" content="noindex, nofollow">/, f);
});
