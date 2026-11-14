# Apple Calendar behavior

EventKit is authoritative. Steward never replaces Apple Calendar and does not promise upstream iCloud freshness or real-time behavior while suspended.

The custom Swift Capacitor bridge requests full event access only after the user enables it. An iOS 17+ usage explanation is in Info.plist. Users select individual calendars, including shared calendars exposed by EventKit. Selected identifiers survive restarts; missing identifiers are filtered out. Renamed calendars use current names. If permission is revoked, the service clears displayed copies and reports the state.

The bridge queries a rolling 30-day range. EventKit expands recurring events and their exceptions, applies rescheduling, and returns cancellations (which Steward filters). All-day events carry an explicit local date; timed values carry UTC instants and an optional IANA zone. Multi-day events overlap Today appropriately. Calendar contents are held in memory only and omitted from backups. The persisted calendar list contains only selected IDs, not copies of event content.

Refresh runs on launch, foreground return, manual refresh and debounced EventKit change events. Failure retains a visibly stale snapshot; permission denial clears it. Local tasks render independently. Apple controls upstream synchronization and calendar availability.

Selected event import always has a preview and confirmation. It creates a private one-time occasion, with exact duplicate detection and a separate override for similar title/date matches. Import is a snapshot, not a live link: editing the Apple event does not silently rewrite Steward’s record. A rescheduled recurring occurrence with a new external identifier can require the similar-match review. No bulk automatic import is performed.

Export is explicit from an occasion, uses Apple’s event edit controller, and requires the user’s Save action. It creates an all-day event without annual recurrence; subsequent repeated export reuses the saved identifier without modifying the existing event. An invalid saved identifier permits a fresh preview. v1 does not edit or delete existing Apple events. Full access already includes write permission; no lower-permission read approximation is used.

All native claims await the device checklist in IOS.md. Service contract tests use test-only adapters and do not prove EventKit behavior.
