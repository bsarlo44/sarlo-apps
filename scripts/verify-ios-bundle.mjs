import { readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const bundled = process.argv[2];
if (!bundled) throw new Error('Pass the built app’s public directory.');
const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');
const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
function verify(directory = '') {
  for (const entry of readdirSync(join(dist, directory), { withFileTypes: true })) {
    const relative = join(directory, entry.name);
    if (entry.isDirectory()) verify(relative);
    else
      assert.equal(
        hash(join(bundled, relative)),
        hash(join(dist, relative)),
        `Stale iOS asset: ${relative}`,
      );
  }
}
verify();
const stamp = JSON.parse(readFileSync(join(bundled, 'steward-build.json'), 'utf8'));
let expected = 'source archive';
try {
  expected = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
} catch {}
assert.equal(
  stamp.revision,
  expected,
  'The iOS bundle was built from a different checkout revision.',
);
console.log(`Verified packaged Steward web assets match checkout ${expected}.`);
