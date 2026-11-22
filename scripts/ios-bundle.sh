#!/usr/bin/env bash
# Xcode invokes this before copying app resources, so Run cannot package stale web assets.
set -euo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")/.."
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo "error: Steward needs Node 22+ and npm to build its current interface. Install Node, then reopen Xcode." >&2
  exit 1
fi
if [[ ! -f node_modules/.package-lock.json ]]; then
  echo "error: Steward dependencies are missing. Run npm ci in this checkout, then build again." >&2
  exit 1
fi
npm run build:native
node <<'JS'
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
let revision = 'source archive';
try { revision = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch {}
fs.writeFileSync('dist/steward-build.json', JSON.stringify({ revision }));
console.log(`Steward web assets built from ${revision}`);
JS
./node_modules/.bin/cap copy ios
