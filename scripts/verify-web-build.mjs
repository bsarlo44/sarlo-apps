import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../dist/', import.meta.url);
const read = (path) => readFile(new URL(path, root));
const sw = (await read('sw.js')).toString();
const files = JSON.parse(sw.match(/const FILES = (\[[^\n]+\]);/)[1]);
const version = JSON.parse(sw.match(/const VERSION = ("[a-f0-9]+")/)[1]);
const hash = createHash('sha256');
for (const file of files) {
  hash.update(file);
  hash.update(await read(file));
}
assert.equal(hash.digest('hex').slice(0, 20), version);
for (const file of [
  'index.html',
  'manifest.webmanifest',
  'brand/home-screen.png',
  'brand/fold.png',
])
  assert(files.includes(file), `${file} must work offline`);
assert(
  files.some((file) => file.endsWith('.wasm')),
  'SQLite WASM must be precached',
);
const html = (await read('index.html')).toString();
assert(html.includes('rel="manifest"') && html.includes('apple-touch-icon'));
for (const path of [...html.matchAll(/(?:src|href)="(?:\.\/|\/)([^"#]+)"/g)].map((m) => m[1])) {
  await access(new URL(path, root));
  assert(files.includes(path), `${path} is missing from offline shell`);
}
const manifest = JSON.parse(await read('manifest.webmanifest'));
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.scope, '/');
assert.equal(manifest.start_url, '/');
for (const icon of manifest.icons) await access(new URL(icon.src.replace(/^\//, ''), root));
assert(
  !files.some((file) => /\.steward$|\.sqlite|\.env|ios\//.test(file)),
  'No private/runtime files in shell',
);
console.log(
  `Verified ${files.length} offline files, bundled SQLite and install manifest (shell ${version}).`,
);
