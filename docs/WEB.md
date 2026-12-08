# Steward Prayer on the web

Current product direction (2026-11-29): a prayer-only website hosted through Sites, like BSLifts. No user-managed Cloudflare account, domain purchase, Xcode or weekly signing is needed. The former Cloudflare Pages instructions are superseded.

Address: https://bsarlo44.github.io/sarlo-apps/steward/ (GitHub Pages, published by `.github/workflows/pages.yml` from `main`). The earlier Sites address, https://steward-prayer.jauntycapybara8.chatgpt.site, is retired; Home Screen installs and browser data do not carry over.

Moving from Sites: in the old app export an encrypted `.steward` backup, open the new address, add it to the Home Screen, then use Prayer settings → Restore prayer from backup. GitHub Pages cannot send the headers in `public/_headers`; the in-page Content-Security-Policy still applies.

## Install and transfer

1. Open the hosted address in Safari while online. Sign in if the Site's current access setting requires it.
2. Tap Share → Add to Home Screen; enable Open as Web App if offered.
3. Open the new Steward icon. Settings is the gear button at the top. Use Restore prayer from backup to import an encrypted backup from the original app. Install first: browser and Home Screen storage can differ.
4. Verify prayer history, intentions, Rosary and confession dates before retiring the original app. A running timer and confession-list text do not transfer. No tasks, people, vehicles, occasions or other life areas are imported. Export encrypted prayer backups regularly.

If the original native app's free signing expired and you do not already have a backup, renew it once using the existing signing team/bundle identifier to export your records. Do not uninstall it to fix signing. No device data is uploaded to the website or this chat.

## Online behavior

The website opens directly to the compact Prayer interface. Prayer / Confession / Logs navigation separates daily controls from confession and history. Daily Prayer groups the timer, manual log and Rosary above liturgy and intentions. Logs derives streaks and rolling 7/30 day activity from existing records, counting positive saved prayer time or a Rosary once per local day, without a minimum goal. A streak may end yesterday while today is still open. These statistics stay on the device. It has no service-worker registration or offline application cache. Reopening online loads the current deployed version; external Mass readings also require internet. An already-open session can continue to save locally when the connection drops, and timer state uses persisted timestamps. An offline first launch/relaunch is not promised.

A migration-only `sw.js` retires an earlier full Steward offline shell, if that code was previously deployed at the same origin. It does not intercept navigation or cache responses; existing update controls can activate it safely. New prayer sessions do not register it. Cleanup removes only Steward shell caches, never IndexedDB, records or another origin's data.

## Records and backups

SQLite/WebAssembly snapshots persist in IndexedDB under the original database name, preserving any existing same-origin records. A Web Lock allows a single open writer; close another Steward window before opening this one. Prayer mode never generates suggestions/preparation tasks, refreshes Apple Calendar or schedules native notifications. Legacy task data already present at the same origin is preserved without being displayed or exported in prayer backups.

Encrypted exports contain prayer sessions, intentions, Rosary and received-confession events, necessary local identities, and sanitized appearance/prayer-goal preferences. Confession text and active timers are omitted. Full Steward backup imports are validated, filtered to those same tables, previewed and merged transactionally. Intention person links are detached; new prayer backups remain compatible with the existing portable encrypted envelope. Existing IDs/tombstones/preferences win during a merge. The original native backup is unchanged.

Hosting serves only app code and public imagery, with normal HTTP request metadata. Prayer records remain local and are not protected by a server account, remote synchronization or native file encryption. Browser storage clearing/eviction can remove them. Request persistence in settings and keep separate encrypted backups. Anyone using the unlocked browser/app can see its records.

## Publication and future development

`main` in private GitHub repository `bsarlo44/sarlo-apps` is the canonical source. `.openai/hosting.json` holds the existing Site identity and static output directory. Reuse that ID for every edit, save and deployment. Source must also be pushed to the Site's configured source repository before saving/deploying the matching build archive. No credentials belong in source, Git config, docs, browser code or deployment assets.

Run `npm run check`: 152 tests, liturgical validation, TypeScript/Vite build, and verification of the prayer-only online entry and Home Screen manifest. `npm run build:native` retains the prior full native app and omits web-install metadata. Browser-agent QA was unavailable for this change; jsdom/real-SQLite interaction and service tests do not prove Safari installation or file handling. Test those on the actual phone.

A new deployment keeps this same URL and local records. Do not delete/re-add the icon or change the URL as an update method. Avoid rolling older code over a newer schema without compatibility review. Prefer a forward fix and keep a backup.
