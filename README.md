# Steward Prayer and BSLifts

This repository contains two local-first web apps:

- **Steward Prayer** is the root app and existing prayer web target.
- **BSLifts** is the isolated 5/3/1 workout app in [`apps/bslifts`](apps/bslifts/).

BSLifts development checks run from its own directory. See [`docs/BSLIFTS.md`](docs/BSLIFTS.md) for the migration and release boundary.

Steward is now an online prayer app, with the existing Fold colors, icon and Prayer interface. Open its hosted link in Safari and choose **Share → Add to Home Screen**. No Cloudflare account, Xcode or Apple developer membership is needed for the web app.

Site address: https://steward-prayer.jauntycapybara8.chatgpt.site

The app opens directly to Prayer: an actual date heading and compact Daily Prayer panel put quick minute logging, Rosary and Start timer first. Liturgy sits in a separate quiet panel above intentions. Earlier-date entries are available from Trends. Bottom navigation separates Prayer, Confession and Trends. Trends uses the Rhythm dashboard: a current/longest streak, daily prayer dots, and prayer minutes plus Rosaries in one view. It opens to 30 days, with a 7-day switch, above the unified history. Rosary days have a yellow outline and confession dates have a red outline; both rings appear when events share a day. Tap a date for details. Settings covers appearance, your personal prayer goal and encrypted backup/restore. There is no task, household, vehicle or calendar navigation in the web app.

Prayer records stay in SQLite/IndexedDB on this device. Online hosting serves the app, not your records. Reopen online for updates; no offline startup is promised. Browser clearing/eviction can remove local records, so keep encrypted backups. Different browsers, Home Screen installations and devices can have separate data.

## Move your existing prayer records

Keep the original Steward app installed until you have exported an encrypted `.steward` backup and verified restoration in the new Home Screen app. Use **Prayer settings → Restore prayer from backup**. A full Steward backup imports only prayer sessions, intentions, Rosary and confession dates, with the necessary local identities. Tasks, people and other life-area records are excluded, and intention person links are detached. Confession-list text and active timers do not transfer. Decryption stays on your device.

## Development

The canonical source is the private [bsarlo44/sarlo-apps](https://github.com/bsarlo44/sarlo-apps) repository, branch `main`.

```sh
npm ci --cache .npm-cache
npm run check
npm run dev
```

Node 22+ is required (24 recommended). `npm run build` produces the online prayer app in `dist`. All 162 automated tests, year-specific liturgical validation, TypeScript/Vite build and prayer-entry verification pass. Actual iPhone Home Screen installation and file-picker behavior still require device verification.

The tracked `.openai/hosting.json` binds this source to its existing Sites project. Updates must push the exact tested source to both GitHub and that Site's source remote, save its matching build and publish a Site version. A GitHub push alone does not publish Sites. Reuse the existing project ID and production URL; do not create a replacement Site for updates. See [web hosting and recovery](docs/WEB.md).

## Preserved native project

The prior full stewardship app remains in source and Git history for recovery and future reference; no records or migrations were deleted. `npm run build:native`, `npm run ios:sync` and `npm run ios:open` retain the full native target, including Apple Calendar/notifications/document extraction. Those commands are unnecessary for the new prayer website. Existing device data is not changed by publishing a website.

See [iOS recovery](docs/IOS.md), [privacy](docs/PRIVACY.md), [backups](docs/BACKUP.md), [liturgical provenance](docs/LITURGY.md) and [status/limits](docs/STATUS.md). Only verified U.S. 2026 liturgical data is bundled; later years honestly show unavailable until separately verified. Original source is private; no open-source license has been selected.
