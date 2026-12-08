import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const root = new URL('../dist/', import.meta.url);
const read = (path) => readFile(new URL(path, root));
const html = (await read('index.html')).toString();
assert(html.includes('rel="manifest"') && html.includes('apple-touch-icon'));
const assets = [...html.matchAll(/(?:src|href)="(?:\.\/|\/)([^"#]+)"/g)].map((m) => m[1]);
for (const path of assets) await access(new URL(path, root));
const manifest = JSON.parse(await read('manifest.webmanifest'));
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.start_url, './', 'Manifest must be relative so the app works from a sub-path');
assert.equal(manifest.scope, './');
for (const icon of manifest.icons) await access(new URL(icon.src.replace(/^\.?\//, ''), root));
assert(
  !/(?:src|href)="\/(?!\/)/.test(html),
  'index.html must not use root-absolute URLs (breaks sub-path hosting)',
);
const sw = (await read('sw.js')).toString();
assert(!sw.includes("addEventListener('fetch'"), 'The online target must not intercept navigation');
assert(!sw.includes('cache.addAll'), 'The online target must not precache an offline shell');
const script = assets.find((path) => path.endsWith('.js'));
const js = (await read(script)).toString();
assert(js.includes('Prayer settings'), 'Default entry must be prayer-only');
assert(!js.includes('Things to do'), 'Task UI must not be included in the prayer entry');
assert(
  !js.includes('serviceWorker.register('),
  'The prayer app must not register an offline shell',
);
console.log('Verified online prayer entry, Home Screen metadata and offline-shell retirement.');
