# Verification record — 2026-11-14

Environment: managed Linux x86_64, Node v24.22.1, npm 11.9.0. Xcode/Swift/iOS simulator/paired-iPhone tooling unavailable.

- `npm run check`: 80 tests across 9 files passed; liturgical validation passed; TypeScript and Vite production build passed.
- Tests include real SQLite/transaction/restore checks, IndexedDB adapter reopening, calendar/notification service boundaries, timer/date edge cases, component flows and a full task capture/completion UI workflow using SQLite.
- `npm run ios:sync`: passed. Capacitor synchronized bundled web assets and Swift package references. This did not compile or run Swift.
- Xcode project parser: passed. Confirmed iOS 17.0 target and references to all four custom Swift files.
- Info.plist, privacy manifest and Data Protection entitlements: parsed as valid property lists. Runtime enforcement remains unverified.
- USCCB catalog validator: 365 unique 2026 dates, source metadata, printed ranks and selected jurisdiction fixtures passed. Independent editorial review remains pending.
- Browser production assets are local, including SQL/WebAssembly. No external fonts or automatic application API endpoints are configured. CSP restricts resource/network loading to the app origin. Device traffic inspection remains pending.

Build warnings: upstream Zod comments produce Rollup pure-annotation warnings; Rollup strips those comments. The main JavaScript bundle is approximately 592 kB (161 kB gzip), with a separate 688 kB SQLite WASM asset. Native performance has not been measured. These warnings do not fail the build.

No browser rendering automation, native compilation, device install, signing, notification-delivery test, iCloud interaction test or real device security inspection was completed. See STATUS.md and IOS.md before release.

## GitHub migration and native compilation update

The complete source/history are now in the private repository https://github.com/bsarlo44/sarlo-apps. Both jobs passed in https://github.com/bsarlo44/sarlo-apps/actions/runs/43600700861 at source commit `108c180920853c8cb1a95f700c0fb58ef965cba3`: portable checks (80 tests, catalog validation, TypeScript/Vite build) and full unsigned iOS simulator compilation using Xcode 26.6. The first native run identified a Capacitor method-array type mismatch in the Files bridge; the corrected source passes compilation. Simulator/device launch, signing and runtime verification remain pending.

The checked-in Cloud setup script was independently run successfully on the current Linux machine: dependency installation, all 80 tests, liturgical validation and production build passed. Its npm cache is inside the ignored checkout directory to support restricted Cloud filesystem permissions.

The running checkout tracks `origin/main`. Reusable environment selection in the Codex interface is still a user configuration step because no environment-settings mutation tool was offered in this chat.
