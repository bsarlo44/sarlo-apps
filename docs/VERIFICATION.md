# Verification record — 2026-11-15

## Document import update

- Portable checks and unsigned iOS simulator compilation passed for `131af8fdb5f95e97953a94f01b161adfb54c4c15`: https://github.com/bsarlo44/sarlo-apps/actions/runs/43717446546. This proves compilation, not device runtime behavior.

- `npm run check` passes 125 automated tests, 365-date liturgical validation and the TypeScript/Vite production build. `npm run ios:sync` passes.
- 125 automated tests across 13 files cover the parser, strict package validation, schema 4→5 migration, SQL constraints, per-group rollback, deduplication/tombstones/source assignment, conflicts, unchanged existing profile identity/odometer, explicit current mileage, future dates, encrypted backup/restore and deletion.
- Chromium import flows pass at 320/390/430/768/1200px: multi-group JSON review, explicit acknowledgement, target mapping, inline invalid-odometer error, duplicate prevention, unaltered service wording, persisted home facts and reload. The fictional review screen was inspected.
- Both supplied service-history PDFs were privately extracted and compared against their detailed cards. The separate setup JSON validates and imports all 68 selected records, with three qualification notes. Re-importing raw service-card extraction matches existing records. No source report or personal fixture is tracked, bundled or attached to CI.
- Native Files/PDFKit/Vision extraction, OCR orientation/accuracy, cancellation and output ordering still require an iPhone check. Unsupported property/invoice layouts are reference notes; reviewed JSON is the verified structured home-fact path.

## Task feedback update

- 110 tests across 12 files pass, including completion Undo, recurrence regeneration, later-edit guards, mileage history retention and expanded personal suggestions.
- Chromium checks pass at 320/390/430/768/1200px: minimum 16px search text and Done blur; monthly smoke-alarm successor grouped under Upcoming with Next due label; toast Undo; completed-area Undo; Marriage/Prayer prompts; and individual child attention prompts. Fictional data only.
- `npm run check` passes all 110 tests, liturgical validation and TypeScript/Vite build. `npm run ios:sync` passes.
- Portable checks and unsigned iOS simulator compilation passed for `eae3c37fcce23ed677c84405fd7eb9d1bd4c418f`: https://github.com/bsarlo44/sarlo-apps/actions/runs/43712702444. This confirms compilation, not iPhone runtime behavior.
- This confirms CSS and browser behavior, not actual iPhone keyboard/viewport behavior. The new build still requires an iPhone check.

## Prayer journal update

- 100 tests across 11 files pass, including daily Rosary idempotency, uncheck/reopen/recheck, confession clearing plus metadata-only logging, replay protection, transaction-failure rollback, private-scope constraints, portable-backup exclusion and schema 3 compatibility.
- Chromium checks pass for one-field/list intentions, prominent readings link, removal of source/version UI, the monstrance symbol, Rosary check/reload/uncheck, confession add/list/cancel/confirm/clear/reload, and a date-only log. Enlarged text has no horizontal overflow at 320/390/430/768/1200px. The rendered Prayer and confession-list screens were inspected with fictional entries.
- The schema 4 migration preserves existing records. Pending confession text never enters the portable backup or prayer log. Bridge logging is disabled; native/browser secure-delete remains enabled.
- `npm run check` passes all 100 tests, 365-date liturgical validation and the TypeScript/Vite production build. `npm run ios:sync` passes. Native simulator compilation and portable CI passed for implementation commit `ed3ded2a7b292f1454ce3f542424630f40ffde90`: https://github.com/bsarlo44/sarlo-apps/actions/runs/43637696518. Real-device verification of this update remains required.

## Fold update

- User confirmed initial iPhone launch/setup after switching SceneDelegate to StewardViewController; that correction is included in this update.
- `npm run check`: 90 tests across 10 files, 365-date liturgical validation and TypeScript/Vite build pass. New tests cover profile-specific generation, concurrent-refresh idempotency, Ignore across database reopen and encrypted backup/restore, Restore, calendar-month versus user-entered care intervals, manual task dates, tombstones, removed profiles, disabled automatic generation and schema 2 compatibility.
- Headless Chromium interaction checks pass: onboarding, default dark appearance, home profile → Today task, source details, Ignore/page reload/Restore, primary Prayer navigation and timer recovery. Settings fields fit at 320/390/430/768/1200px and text scales 1 and 1.4. Today and Prayer screenshots were inspected.
- Fold production icon is opaque RGB 1024×1024; web and launch-screen assets are local. No runtime packages or external calls were added.
- GitHub macOS CI passed full unsigned iOS simulator compilation for implementation commit `26f5077424db6535b0c7049306df4f10aa217864`: https://github.com/bsarlo44/sarlo-apps/actions/runs/43634890642. The portable CI job also passed. This includes the new Swift appearance bridge, launch storyboard and icon assets. The redesigned build still needs real iPhone launch, safe-area, native picker and platform-behavior confirmation.

## Earlier baseline verification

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
