#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node -e 'const major=Number(process.versions.node.split(".")[0]);if(major<22){console.error("Steward requires Node 22 or later (24 recommended).");process.exit(1)}'
npm ci --cache .npm-cache --no-fund --no-audit
npm run check
