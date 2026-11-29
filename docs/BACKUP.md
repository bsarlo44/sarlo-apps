# Current prayer-only backups

The online app's Prayer settings exports/imports only prayer sessions, intentions, Rosary and confession dates, necessary local identities and sanitized appearance/goal preferences. Full Steward backups are accepted and filtered before preview/merge. People links are detached and no tasks/other life areas are imported. Confession-list text and active timers do not transfer. Existing unrelated local records and the original backup remain untouched. The encrypted envelope and merge rules below are retained. See [WEB.md](WEB.md).

# Backup and recovery

Settings → Export encrypted backup. Use a long, unique passphrase (minimum 12 characters), confirm it, and choose a destination. Keep the passphrase separately: it is not saved and cannot be recovered. Choosing a cloud provider in Files transfers the encrypted file to that provider.

Format v1: AES-256-GCM, random 96-bit nonce and 128-bit salt, PBKDF2-HMAC-SHA256 with 600,000 iterations, 256-bit derived key, and authenticated format/KDF metadata. Web Crypto provides the primitives. A passphrase never enters SQLite, preferences, logs or native export calls. The native file picker receives only the encrypted envelope. This is passphrase-based portable backup encryption, not a synchronization protocol or end-to-end sharing system.

Exports contain owned records except confession-list entries, including tombstones/history/private data, identity/category/settings data and explicit calendar links. Rosary and received-confession dates are included; confession-list text is deliberately excluded so a backup cannot resurrect erased entries. Raw Apple event caches, notification schedules and the immutable liturgical catalog are excluded (they can be refreshed or are bundled with the app). A running prayer timer is included in the encrypted snapshot but deliberately not resumed on restore.

Restore → select `.steward` file → enter passphrase → review record counts/conflicts → Confirm merge. Authentication, size limits (approximately 25 MB plaintext), format/schema, strict fields and row types are validated before writing. One transaction enforces referential integrity. Wrong passwords, damaged envelopes or unsupported future schemas do not write anything.

Merge-only semantics deliberately keep every existing record/tombstone ID and existing preferences. New IDs are added. No overwrite or destructive replace mode exists. On a fresh install, restored preferences disable calendar access, system backup opt-in and timer resumption until the user explicitly enables them again. Existing export files and Apple events remain unchanged. Preparation/notification data is reconciled after restoration.

Schema 1–3 restore into schema 4. Older payloads receive empty care_profiles and/or prayer_events tables as appropriate; existing fields are preserved. Restoring does not erase or import a confession list. Care profiles, generated tasks and persistent ignored-suggestion preferences are included in new encrypted backups. Before introducing new fields or incompatible changes, add an explicit portable payload migration and tests with an independently created database.

If storage fails an integrity check, Steward does not replace it. Preserve the device/container for a developer to investigate, then restore a known backup into a clean verified installation. Never put an actual database or backup into a public issue.

Permanent local deletion also deletes pending local notifications. It cannot erase files already exported to Files, older system backups or external Apple Calendar events.

## Native to web transfer

Keep the existing native installation, renew its free signing once if necessary, finish an active timer and export an encrypted backup. Install the hosted web address on the Home Screen first, then restore inside that app and verify the records. Browsers/Home Screen apps can have separate storage, and there is no synchronization. Confession-list text remains excluded. Do not send the backup/passphrase to chat, GitHub or the hosting provider. See [WEB.md](WEB.md) for the complete procedure and storage limitations.
