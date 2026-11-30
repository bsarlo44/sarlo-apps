# Current delivery and release gates

## Trends and event markers — 2026-11-30

Renamed the web Logs tab and page to Trends. Prayer days retain green fill; Rosaries add a 2.5px yellow ring, with brighter #f4d35e in dark/system-dark mode. Confession dates add a muted red ring; dates with both events display both rings. Confession-only dates remain unfilled and do not inflate prayer streaks. Tappable, keyboard-accessible dates reveal a single detail line; the grid reflows to preserve touch spacing. Thirty days remains the default. Existing records, schema, history, manual entry, Site URL and public audience are retained.

All 162 tests across 23 files, catalog validation and production/entry verification pass locally. New checks cover combined markers, confession-only fill/streak behavior, invalid/deleted/future events, deduplication and day selection. Managed browser control is unavailable; actual iPhone appearance and interaction remain device checks.

## Rhythm dashboard — 2026-11-30

The approved Rhythm design replaces separate analytics cards with a streak panel, rolling daily-dot grid, and unified prayer-minute/Rosary totals. Logs defaults to 30 days on opening; the 7-day switch updates every period-based value. Streaks remain all-time/current and both prayer sessions and Rosaries contribute to consistency. Removed the two requested explanatory paragraphs. Existing history, earlier-date logging, storage/schema, public audience and Site URL are preserved. Rosary counts remain counts, without inventing minutes for a checked Rosary.

All 159 tests across 22 files, verified liturgical catalog validation and production/entry checks pass locally. Checks cover default/reset-to-30 behavior, the period switch and dot count, shared saved records, aligned 7/30-day totals and removed copy. Managed browser control is unavailable; actual iPhone layout remains unverified.

## Confession heading and Rosary analytics — 2026-11-30

The standalone Confession tab uses one page heading. Logs includes checked Rosary days in the last 7 days, last 30 days and all time, deduplicated by saved local date. Deleted, invalid, future and confession-only records are excluded; unchecking updates totals. Existing prayer streaks and minutes remain available. No schema or record changes. The existing Site is public at the user’s request; public access does not confirm hosting entitlement after a Free downgrade.

All 158 tests across 22 files, catalog validation and production/entry checks pass locally. Checks include one Confession heading, Rosary cards against saved records, inclusive date windows, duplicate exclusion, empty totals and unchecking. Actual iPhone layout remains unverified.

## Approved Quick log layout — 2026-11-30

The web Prayer screen now opens with the actual local date and inline minute logging. Rosary and Start timer share the secondary row; active timers retain pause/resume, discard and finish review. Liturgy uses a separate subtle panel with the verified observance, season and optional rank, plus a plain readings link. Intentions retain editing/archive/restore with quieter header actions. Logs retains consistency analytics and adds date-capable manual entry. Native retains the full prayer layout. No storage/schema or Site identity changes are involved.

All 157 tests across 22 files, catalog validation and production/entry verification pass locally. New checks cover inline real-repository saving, duplicate submissions, failed-save input retention, whole-minute validation, earlier-date logging, and feast/weekday/unavailable catalog states. Actual iPhone rendering, safe areas and Home Screen interaction remain device checks; managed browser control is unavailable.

## Compact prayer and separate tabs — 2026-11-30

The web app now has Prayer / Confession / Logs navigation. Daily Prayer uses a compact timer, retains Start/Pause/Resume/Finish and manual logging, and includes the Rosary checkbox before liturgy/intentions. Confession retains its existing confirmation and private-list clearing behavior on its own screen. Logs shows current/longest streaks, unique prayer days in rolling 7/30 day windows, logged minutes, and the existing journal ordered by saved local date. A day counts with positive saved prayer time or a Rosary, without a goal threshold. Current streaks may end yesterday until today is complete; future/deleted/zero-duration records and confession-only events do not inflate prayer consistency. Stats derive from existing records; no new schema, record regeneration or data reset is involved. Timer state survives tab changes.

All 152 tests across 20 files, catalog validation and production/entry verification pass locally. New checks cover day deduplication, imported/manual local dates, inclusive windows, yesterday's ongoing streak, fully missed days, Rosary unchecking, leap/daylight-saving date boundaries, tab separation, running-timer continuity and private confession-list isolation. No managed browser-control tool is available, so exact above-fold fit, Safari safe areas and actual iPhone interaction remain device verification checks. CSS compacts the existing panel and preserves accessible controls and the current Fold palette. The existing Site identity, production URL, IndexedDB and access audience are retained.

## Prayer-only online app — 2026-11-29

The user requested Prayer only, hosted as a Home Screen link like BSLifts, without user-managed Cloudflare setup. `main` now defaults to that online prayer app using the existing Fold design. It opens directly to Prayer; settings contains only appearance, goal, installation/storage guidance and encrypted prayer backups. The native/full app and all schema/history are preserved. Prayer mode skips task/preparation generation, Calendar refresh and native reminders. Existing local non-prayer records are preserved, not exposed or exported. Older full backups import only prayer/identity tables, detach intention-person links and sanitize preferences. Confession-list text and active timers do not transfer.

The Site identity is tracked in `.openai/hosting.json`, with address https://steward-prayer.jauntycapybara8.chatgpt.site. Publication status is verified through Sites at delivery. No new offline shell is registered; an old-worker retirement path leaves IndexedDB intact. Reopen online for current code; an open session can still save locally during a connection loss. Browser clearing/eviction still requires regular encrypted backups.

All 147 tests across 19 files, verified 2026 catalog validation, TypeScript/Vite web build and online-prayer entry verification pass. New tests cover prayer-only navigation and writes, no task generation, preservation of existing tasks, selective old-backup transfer, detached person references and encrypted prayer export. Real browser/Safari Home Screen installation, file downloads and persistence remain device checks; the required managed browser tool was not available in this chat.

## Historical full-app delivery notes (superseded as the primary product)

This is an implemented development build, **not a production-ready release**. The user confirmed installation, setup and launch on an iPhone after the SceneDelegate bridge-registration fix. The approved Fold redesign and profile-based suggestion update now require a fresh device check. Existing records are preserved through forward-only migrations: schema 3 added profiles, and schema 4 adds the private prayer journal. Platform behavior and editorial release gates below remain open.

## Canonical version — 2026-11-22

The user approved consolidating the complete Fold interface, planning/prayer changes, native fixes and installable web target into `main`. `main` is the default and canonical branch for development, Codex environments, Xcode and Cloudflare production. PR #1 brings the existing development history into main. The obsolete development branches are retired after preserving their tips in Git history/archive tags; the original v1 snapshot is `archive/steward-v1` and the unused design study is `archive/steward-design-preview`. This changes the source of builds, not installed device data or signing. Existing Cloudflare projects should switch their production branch to `main` while retaining the same URL; hosting still needs the account connection described below.

## Installable web app — 2026-11-22

The user accepted a free Home Screen web app in place of weekly native signing, including the browser limits on calendar/reminders. The existing Fold interface is preserved. The web build includes a manifest, existing Fold Home Screen icon, versioned offline shell, explicit safe update handoff, storage-persistence request, platform-specific capability descriptions and an encrypted-backup restore entry point in onboarding. Browser access requires a single-writer Web Lock; existing same-origin IndexedDB records keep their original database name. Native builds omit the generated service worker/registration and web-install metadata; Xcode's current-source bundling still uses the native target.

All 144 tests, catalog validation, TypeScript/Vite production build and offline-build verification pass locally. Worker/adapter tests cover offline files, interrupted downloads, explicit updates, cache isolation, multiple-writer exclusion, quota rollback/recovery and encrypted transfer into persistent independent browser storage. Portable checks, the web artifact upload, native iOS simulator compilation and packaged-asset verification passed for `1545ae7802cd3632a39289ccdb2d0df4980afd69`: https://github.com/bsarlo44/sarlo-apps/actions/runs/45019908216. Actual iPhone Safari installation/offline reopening, downloads, persistence and update behavior remain unverified. Managed browser QA is unavailable because the required Sites browser tooling is absent; no substitute preview was used for this change.

**Historical hosting proposal, superseded on November 29:** the former full web app proposed a Cloudflare Pages connection. The prayer app uses Sites instead. The exact existing branch and build settings are in [WEB.md](WEB.md). No public repository, server, analytics or personal-data upload is introduced. Native Calendar, scheduled notifications and PDF/image OCR remain native-only. Keep encrypted backups and the native installation until the transfer is verified. Browser storage can be cleared/evicted; persistence is a request, not a backup guarantee.

## Verified in this environment

- Linux x86_64, Node 24, compatible Capacitor major-8 dependencies installed with a lockfile.
- Automated domain, SQLite, persistence, backup, service and component tests pass. See the included verification report for the final test count.
- All 365 U.S. 2026 catalog dates pass structural/provenance and selected exception validation.
- TypeScript and Vite production build succeed. SQL/WebAssembly is bundled locally.
- The complete native app compiles unsigned for the iOS simulator on GitHub’s macOS runner with Xcode 26.6. Portable and native jobs both passed for commit `108c180920853c8cb1a95f700c0fb58ef965cba3`: https://github.com/bsarlo44/sarlo-apps/actions/runs/43600700861. This proves compilation, not device behavior.

- Fold update: portable and native simulator compilation jobs passed for `26f5077424db6535b0c7049306df4f10aa217864` in https://github.com/bsarlo44/sarlo-apps/actions/runs/43634890642. The redesigned build still requires an iPhone check.

## Approved area tabs and page order — 2026-11-19

The existing Fold colors, system typography, icons and navigation are preserved. The Prayer shortcut is a compact banner above the date. Schedule appears first below the page heading, followed by Things to do. Task accordions are replaced by wrapping area controls: All, Today, Inbox, populated life areas and a separate Suggestions view. All shows every personal open task, including earlier, future and undated items; Today narrows to due-today/actual-mileage work. Today tasks remain visible in their own area and Inbox includes unassigned tasks regardless of date. Counts update on completion and scheduling; an emptied selected area stays selected. Lists show up to 20 rows initially with a further-page action, not an accordion. Quick scheduling and completion/Undo remain available.

No storage, native integration, Prayer-screen or global-theme changes are included. All 137 tests, catalog validation and TypeScript/Vite build pass locally. Real Chromium checks cover filtering, scheduling, today/future visibility, banner navigation to the unchanged Prayer screen, Fold branding, Prayer-before-date and Schedule-before-tasks order, no task accordions, 320/390/1200px at text scales 1 and 1.4, and no external requests. Mobile and desktop screenshots were inspected. Portable checks, native iOS simulator compilation and packaged-web-asset verification passed for `28e3ca149119588909ac0c4fe6daf10dcaf69fd5`: https://github.com/bsarlo44/sarlo-apps/actions/runs/44624937072. An updated iPhone build remains necessary for device interaction checks.

## iOS stale-assets prevention — 2026-11-19

At the time of this fix the Fold work was on a development branch. It is now consolidated into `main`, the source for all current builds. Generated iOS web assets are ignored by Git and previously could stay at v1 even when newer source was present. The Fold Xcode target now rebuilds and copies current web assets before packaging on Run/Archive, with clear missing-Node/dependency/build failures. GitHub hashes the actual app’s packaged public files against the new build and verifies its source revision. All 136 tests, portable build, native simulator compilation and the packaged-asset verification passed for `c7b8b42e2d3e6d6b7f45e3ddff2683e3307905f5`: https://github.com/bsarlo44/sarlo-apps/actions/runs/44599948186. See docs/IOS.md for a clean `main` checkout and preserving the installed app’s team/bundle identifier. The actual Mac folder/app identifier used for the reported v1 installation could not be inspected remotely.

## Unified To Do and prayer review — 2026-11-19

The primary tab is now To Do. It starts with up to five tasks due today (or at actual entered mileage), followed by a prominent Inbox and expandable area lists for all other user tasks, including earlier and undated work. Existing tasks in hidden areas remain accessible. Each group shows its count and earliest scheduled date; undated tasks say No date. Optional generated suggestions have their own collapsed group below personal commitments. Calendar and Prayer access remain on the page. No database migration or record regeneration is involved.

Every planning row supports direct scheduling: Today, Tomorrow, a chosen date, no date, and area selection. Planning updates the current open task only; it does not reset a recurring anchor or silently move an independent reminder. Existing reminders are disclosed in the scheduling sheet and remain editable in full task details.

Prayer retains Rosary, intentions, Mass readings, confession and the journal. Logged duration replaces the prominent goal comparison; goal/reminder preferences remain available. Finish pauses and persists the timer before a review sheet. Save preserves exact measured seconds and local-midnight splits; Adjust records only the explicitly supplied minutes/date as a manual session. Closing keeps the session paused. Long/clock-changed sessions still require an explicit duration. Empty manual logs no longer prefill fifteen minutes.

All 136 automated tests, catalog validation and TypeScript/Vite build pass. Real Chromium checks cover capture, Inbox, moving to Home, immediate scheduling, adjusted prayer time after reload, 320/390/1200px overflow and no automatic external requests. Mobile and desktop screenshots were inspected. Portable checks and unsigned iOS simulator compilation passed for `1e7af0e3effefffe824d94ce8598e407f53a4ed0`: https://github.com/bsarlo44/sarlo-apps/actions/runs/44558748760. Native iPhone interaction still requires an updated device build.

## To Do planning views — 2026-11-18

Things to do now offers Today, Upcoming and All. Today stays focused on due work and keeps Earlier collapsed. Upcoming lists future-dated tasks and mileage maintenance before its actual entered threshold, without estimating mileage dates. All includes every open task, including undated Inbox and earlier work. Future/All lists sort by date with undated work last, show up to 20 rows initially and can expand. Tasks can be completed early through the existing completion/history/Undo flow; no additional recurrence occurrences are generated for browsing.

All 128 tests, catalog validation and TypeScript/Vite build pass locally. New interaction tests cover scope changes, completed/deleted exclusions, early completion and future mileage thresholds. This change has not been checked visually or on an iPhone in this session.

## Document import update — 2026-11-15

Reviewed JSON import, CARFAX Car Care detail parsing, and native Files/PDFKit/Vision extraction are implemented, with a private source-attributed ledger and schema 5 forward migration. Home appraisal facts currently use reviewed JSON; unsupported document layouts are reference notes only. No manufacturer schedule inference, automatic routine resetting, remote AI, or user-data bundling is included. See [support boundaries and setup](DOCUMENT-IMPORT.md). All 125 tests, portable production/catalog checks, iOS sync and Chromium import flows pass. Portable checks and unsigned iOS simulator compilation passed for `131af8fdb5f95e97953a94f01b161adfb54c4c15`: https://github.com/bsarlo44/sarlo-apps/actions/runs/43717446546. This proves compilation, not device runtime behavior. Actual iPhone PDF/image/picker/OCR behavior remains a device gate.

## Task feedback update — 2026-11-15

Search inputs now retain a minimum 16px font and offer Done. Task completion offers immediate Undo plus persistent completed-list controls; future work is separated under Upcoming. Marriage, Family and Spiritual Life suggestions are connected, with repeat controls and per-child attention prompts. All 110 tests and Chromium interaction checks pass. Portable checks and unsigned iOS simulator compilation passed for `eae3c37fcce23ed677c84405fd7eb9d1bd4c418f`: https://github.com/bsarlo44/sarlo-apps/actions/runs/43712702444. This confirms compilation, not iPhone runtime behavior. Native iPhone focus/zoom behavior still needs device verification. That task-feedback build predates the document importer described below.

## Prayer journal update

Compact intentions, a daily Rosary checkbox, a unified prayer log, and the private confession list are implemented. Confirming confession physically deletes its list in the same transaction that records the date-only journal event. Confession-list contents are excluded from portable backups; strict private scope is enforced in SQLite. The liturgical panel is reduced to season, observance and a prominent readings link, and Prayer uses a monstrance symbol. All 100 automated tests and browser checks pass. Native simulator compilation and portable CI also pass for `ed3ded2a7b292f1454ce3f542424630f40ffde90`: https://github.com/bsarlo44/sarlo-apps/actions/runs/43637696518. The update still requires an iPhone check.

## Implemented, awaiting native verification

SQLite file protection/backup exclusion/lock behavior, EventKit permissions/event queries/foreground and change refresh, Apple event-editor export, Files backup export/import, local notification delivery, app lifecycle timer recovery, Dynamic Type observation, app-switcher cover and privacy manifest/signing entitlements. See IOS.md for exact device checks.

## Release gates

1. Install and run on a physical iPhone using your Mac and signing identity. The GitHub macOS compilation gate now passes; simulator launch and real-device behavior still require verification.
2. Pass the real calendar, notification, timer, protected-storage, backup and offline network inspection matrix. Browser/service tests cannot substitute.
3. Complete independent liturgical editorial review of the source-checked 2026 extraction, local/jurisdiction qualifications, and relevant publication rights. Future years deliberately remain unavailable until separately verified and bundled.
4. Verify VoiceOver, larger Dynamic Type, keyboard/focus, contrast, small screens, dark mode, app background/lock, launch speed and hundreds-of-record scrolling on supported iPhones.
5. Run fault-injection and independent native database backup/restore tests, including denied Files access, canceled picker, low storage and protection while locked. Automated independent-database restoration currently covers portable SQLite.
6. Choose your bundle identifier, signing team, versioning/distribution and App Store privacy/encryption disclosures. The approved Fold icon is app-specific artwork; review its raster rendering before submission.

## Deliberate v1 boundaries and remaining product limits

- No server/account/cloud sync/household invitations. Local member names are assignment labels, not authenticated users. Anyone using the unlocked app can see local records.
- The installable web app uses IndexedDB without native file protection and can lose data through browser clearing/eviction. Use encrypted backups regularly. Native iPhone builds continue using the Swift SQLite adapter.
- Calendar imports are selected one-time snapshots. Export creates one all-day Apple event, not an automatically recurring calendar series. It never modifies an existing Apple event. Exact duplicate imports are rejected; ambiguous matches require review.
- A routine edit resets its anchor to the selected next due date. Deleted/canceled preparation milestones are not automatically resurrected after reverting an occasion edit. Completion history is preserved.
- Notification reminders use up to 60 pending slots and a rolling horizon refreshed when Steward runs. Long periods without opening the app may exhaust that horizon. Evening prayer reminders can be refreshed only while the app runs; no background worker knows whether a goal changed on another device.
- The imported catalog reports printed ranks where available; it is not a full precedence engine for diocesan/parish particular calendars. Only 2026 is bundled.
- Recommendations are a small source-attributed offline library, with general guidance and manufacturer/veterinarian/local conditions. They now feed the task list automatically from saved profiles, under the user-approved change to the original specification. Ignore persists per suggestion/profile. No model-specific service or veterinary interval is invented.
- Restore merges new IDs, keeps existing IDs/tombstones/preferences, and has no destructive replacement mode. File/password recovery is impossible if the passphrase is lost.
- Permanent deletion removes local app records and pending reminders, not Apple events, previously exported files or old system backups.

The complete source and development history are maintained in the private repository `bsarlo44/sarlo-apps`, with the project at the repository root. See README.md for local cloning and docs/CLOUD.md for selecting this repository in Codex Cloud.
