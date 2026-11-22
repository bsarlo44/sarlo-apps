# Architecture

React components call domain services and a repository. Only adapters touch native plugins or SQLite. No application server is involved.

```
src/ui → tasks / recommendations / occasions / prayer / calendar / notifications / backup
                  ↓
             Repository → Database interface
                             ├ iOS: Swift SQLite3, protected local file
                             └ development: sql.js + IndexedDB
```

`src/storage/models.ts` defines records. `schema.ts` contains versioned normalized SQLite migrations. `repository.ts` owns parameterized record writes and explicit private/household queries. Native bridges are ordinary app-local Capacitor plugins registered in `StewardViewController`; there is no external native plugin dependency for SQLite or EventKit. Capacitor App handles foreground events; Local Notifications handles iOS local reminders.

The schema has local care profiles (home, pet, family), users/households, categories, vehicles/readings, people, routines, tasks/completions, occasions, preparation links/templates, ideas, prayer sessions/intentions, calendar links, notification metadata, settings and a reserved liturgical table. Immutable liturgical catalog data is shipped as JSON, separate from user data; active preparation template preferences are stored in settings. The normalized preparation-link table records generated milestones. Calendar event contents are memory-only.

Absolute instants are ISO UTC timestamps. Date-only fields are `YYYY-MM-DD`, never UTC midnight birthdays. Prayer sessions retain the session’s starting IANA time zone and are split at its local midnight. Calendar events distinguish all-day data from timed events. No time-zone arithmetic uses fixed 24-hour offsets for local reminder scheduling.

Record IDs are UUIDs. Steward-owned personal records carry creator, assignee, completer, household, visibility, revision and deletion metadata. User-facing deletion normally creates a tombstone. Foreign keys prevent orphaning, and multi-record mutations run in a transaction. Only the complete local-deletion operation physically removes records. Revisions/tombstones support a future design; no synchronization engine or shared-device access control is implemented. A household label is not a security boundary between users of the same unlocked phone.

## Scheduling semantics

- A routine has at most one open occurrence in normal use. Missing many intervals leaves one outstanding task, never an expanding overdue history.
- Completion-based intervals restart at the actual local completion date. Skipping advances the schedule but records `skipped`; canceling stops it.
- Calendar-anchored intervals advance from the original anchor to the first occurrence after both completion and the current due occurrence. Completing early does not immediately reissue the same occurrence.
- Monthly schedules clamp to the last valid day, recalculating each month from the original anchor (January 31 → February 28 → March 31).
- Editing a routine uses the selected next due date as the new anchor. It cancels the previous open occurrence, creates one replacement, and keeps completion history. Deleting a routine removes its open occurrence and preserves history.
- Mileage uses entered readings only. No daily mileage estimate exists. Completing with a newer reading also updates the vehicle/readings. Skipping advances the mileage threshold without marking completion.
- Occasion generation keys include occasion UUID, occurrence date and milestone offset. Only still-upcoming milestones within the preparation horizon are generated. Past and completed history remains. Explicitly canceled milestones are not automatically resurrected if an occasion is edited back to an earlier date.

Undo completion reopens the original record, tombstones its active completion entries, and retires an untouched generated successor in one transaction. Routine thresholds are restored; actual vehicle mileage readings remain. Later activity or successor edits block unsafe rewinds. Retired successors retain audit metadata with a distinct generation key so re-completion can create one new occurrence.

## Migrations

`PRAGMA user_version` selects ordered migrations; each migration and its version update are one transaction. Startup performs `quick_check`. A corrupt database is reported, never silently replaced. Backups include an explicit schema version and are validated against strict row schemas. Schema 1 and 2 share record fields; migration 2 adds indexes. Migration 3 adds care_profiles without altering existing tables. Migration 4 adds private prayer_events and confession_items, guarded against household scope. Confession items are transient, excluded from backups, and physically cleared by an atomic received-confession operation; only event metadata remains. Stable per-day Rosary keys and per-confirmation request keys prevent duplicates. Schema 1/2 backup payloads gain an empty care_profiles table and schema 1/2/3 payloads gain an empty prayer_events table before validation/merge; new preference fields have backward-compatible defaults. Suggestion state lives in task generation keys, completion history and ignoredSuggestions preferences. Future field changes must add a payload migration and fixtures before accepting older backups.

## Imported document ledger

Schema 5 adds private `imported_records` with exactly one vehicle/profile foreign key, date-only service dates, nullable historical miles, original actions, structured property/component key-values, provider and source/page references. It does not reuse `task_completions`: a source report is not a task performed in Steward. SHA-256 content/target keys deduplicate imports and retained tombstones. Per-group target/record/current-reading writes are atomic; existing profile identity and recurrence anchors remain unchanged. Old backups gain an empty ledger before validation. Imported records are restored after their targets and erased before them. Personal import packages never enter source or app assets.
