#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$(uname -s)" != Darwin ]]; then
  echo "iPhone installation requires a Mac with Xcode 26+. See docs/IOS.md for the TestFlight alternative." >&2
  exit 1
fi
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo "Install Node 22+ (24 recommended), including npm, then run this command again." >&2
  exit 1
fi
node -e 'if (Number(process.versions.node.split(".")[0]) < 22) { console.error("Steward requires Node 22+ (24 recommended)."); process.exit(1); }'
if ! xcode_version=$(xcodebuild -version 2>/dev/null); then
  echo "Install and open Xcode 26+, finish its first-launch setup, and select it under Xcode > Settings > Locations > Command Line Tools." >&2
  exit 1
fi
xcode_major=$(awk '/^Xcode / { split($2, version, "."); print version[1] }' <<< "$xcode_version")
if [[ ! "$xcode_major" =~ ^[0-9]+$ ]] || (( xcode_major < 26 )); then
  echo "Steward requires Xcode 26+. Select the installed Xcode under Settings > Locations > Command Line Tools." >&2
  exit 1
fi
printf '%s\n' "$xcode_version"
npm ci --cache .npm-cache --no-fund --no-audit
npm run check
npm run ios:sync
npm run ios:open
cat <<'NEXT'

In Xcode:
1. Select the App project, then the App target > Signing & Capabilities.
2. Enable automatic signing. For an update, keep the installed app’s exact team and bundle identifier; only choose a new identifier for a separate installation.
3. Connect and unlock your iPhone, trust the Mac, and select the phone as the run destination.
4. Enable Developer Mode on the phone if prompted, then press Run (Command-R).

See docs/IOS.md for Apple account setup, troubleshooting and first-device tests.
NEXT
