# Implementation plan

React 19 + TypeScript + Vite, Capacitor 8, iOS 17 minimum. SQLite through a local Swift bridge on iOS; sql.js with IndexedDB persistence for explicitly labeled browser development. No servers, accounts, telemetry, cloud services, or remote fonts.

0. Inspect environment and dependency compatibility. Linux/Node 24 available; Xcode, Swift, simulator and connected iPhone unavailable. Native functionality requires Mac/device verification.
1. Establish normalized SQLite schema, transactional migrations, service interfaces, privacy defaults, three-tab shell and settings. Verify database reopen and rollback.
2. Tasks, inbox, recurrence, history, categories. Verify early/late completion, skip, missed occurrences, leap dates.
3. Occasions, people, ideas and idempotent preparation. Verify short notice, anniversary years, annual rollover.
4. Implement custom Swift EventKit bridge and foreground refresh. Test service boundaries; leave device matrix explicitly pending.
5. Persistent prayer timer and intentions; factual year-specific USCCB data with provenance. Verify recovery, midnight, long sessions.
6. Offline curated recommendations, vehicles, actual mileage and maintenance history.
7. Authenticated encrypted backups, restore preview/merge, notifications, accessibility, release checklist and GitHub handoff. No production-ready claim until device gates pass.

Each phase is committed and verified before progressing. See STATUS.md for results and remaining gates.
