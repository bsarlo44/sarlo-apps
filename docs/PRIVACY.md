# Privacy and local security

Steward has no backend, accounts, authentication server, analytics, ads, crash-upload SDK or AI calls. All user-created records are local. No data is sent to OpenAI/ChatGPT by the application. Developing this source in a cloud workspace does not make that workspace a runtime backend. Do not put real family data in development fixtures.

iOS SQLite lives under Application Support/Steward. The native bridge applies `NSFileProtectionComplete` to its directory and files and excludes that directory from system backups by default. It uses a serialized background queue, foreign keys, a rollback journal and secure-delete. A Data Protection entitlement is included. Snapshot covering conceals app content when it resigns active.

SQLCipher is **not** used. Standard SQLite with Apple file protection reduces dependency and key-management risk for a single-device v1. The database file itself is not separately encrypted by Steward. Its protection depends on iOS device/passcode security, unlock state and sandbox integrity; an unlocked compromised device can access app data. No end-to-end encryption claim is made. There is no persistent app encryption secret or service credential, so no secret needs to be written to Keychain in v1. If database encryption or credentials are introduced, use Keychain instead of preferences or source files.

The system-backup setting is off by default. Enabling it opts the Steward directory into Apple-managed device backups; those backups follow the selected provider’s protection. Native-plugin metadata and platform data (e.g. permission/notification settings) are managed by iOS/Capacitor. Generic notification text is the default. Verify actual backup contents on a signed device before release; file-exclusion behavior has not been tested here.

Manual backups are separately encrypted before leaving the app. Files destinations, including iCloud/other providers, receive only the encrypted backup. Passwords are never persisted. Backups include private records except confession-list contents; they are not household exports. Rosary and confession journal events contain dates and event types, never the cleared confession text. Calendar event caches are excluded; explicit imported occasions and the minimum link identifiers needed for duplicate detection are Steward-owned data and are included.

Browser development uses SQLite bytes in IndexedDB. It has neither iOS file protection nor reliable browser backup exclusion, and the browser may evict storage. It is not the production iPhone storage/security implementation. The Content Security Policy limits resource/network loads to the app’s own origin. No remotely loaded fonts or images exist.

A household visibility label currently changes queries only. It does not enable sharing or isolate records from someone using the unlocked app. Ideas, intentions, notes and prayer records default private. Future household synchronization must start from explicit household-only queries, never complete backup queries.

Confession items are an explicit exception to historical retention: removing an item or confirming confession physically deletes the affected rows. Confirmation and the new date-only log event are one transaction. SQLite secure-delete is enabled in native and browser adapters. The current list is excluded from portable backups.

Other user-facing record deletion uses tombstones to preserve history and future migration compatibility. Settings → permanent local deletion removes all Steward records/settings and recreates only empty defaults. Native deletion removes the database directory and pending notifications. Deleted flash pages and older device/exported backups cannot be guaranteed forensically erased; users must delete their exported copies separately. Apple Calendar events are never removed by local deletion.

No application logging includes titles, notes, intentions, VINs, calendars or passphrases. Native errors are generic. Capacitor bridge logging is disabled to prevent diagnostic traces from including bound SQL values. Review future dependencies and changes against these boundaries.
