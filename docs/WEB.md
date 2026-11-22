# Installable Steward web app

The web build keeps the current Fold interface, To Do area tabs, Prayer, Rosary, intentions, dates, tasks, routines and encrypted backups. It uses local SQLite/WebAssembly persisted atomically in IndexedDB. It has no runtime backend, analytics, account system or personal-data uploads. Static HTTPS hosting serves only code and public assets. Hosting providers still receive normal requests for those files (including IP/network metadata).

Apple signing and Xcode are unnecessary for this version. Native Apple Calendar access, scheduled closed-app notifications and PDF/image OCR remain native-only. Open Apple Calendar separately. Reviewed JSON document import works on the web. The USCCB readings link needs internet; locally bundled features work offline after the shell finishes installing. Only verified 2026 liturgical data is currently bundled.

## One-time free hosting setup

Use **Cloudflare Pages → Connect to Git** with the existing **private** `bsarlo44/sarlo-apps` repository. A Cloudflare Free account and authorization to read this repository are required; neither connection is available to this cloud task. Do not make the repository public and do not send access tokens in chat.

Configure:

| Setting                | Value                                          |
| ---------------------- | ---------------------------------------------- |
| Production branch      | `main`                                         |
| Framework preset       | Vite (or None with the explicit command below) |
| Build command          | `npm run check`                                |
| Build output directory | `dist`                                         |
| Root directory         | Repository root (leave blank)                  |
| Environment variable   | `NODE_VERSION` = `24`                          |

Deploy, then use the **production** `https://<chosen-project-name>.pages.dev` address. The name is chosen in your account, not predetermined in source. Do not use a commit/branch preview URL for real records. Preview origins have separate storage. No domain purchase is needed. Free service limits/terms are controlled by Cloudflare.

Future pushes to `main` rebuild the same address automatically. `main` contains the current Fold interface and is the production source. If Pages was previously configured with the retired Fold development branch, change its production branch to `main` in the existing Pages project, preserving the same production URL and browser storage. GitHub Actions also validates and attaches a `steward-web` artifact containing only the static build. Cloudflare's Git integration runs `npm run check` itself, so a failed test or build prevents publication. For a stricter release process later, use a dedicated release branch updated after checks pass.

## Install on iPhone and move existing records

1. **Keep the native app installed.** If its free signing expired, run it once more through Xcode using the existing team and bundle identifier, without deleting it. In the native app, finish any active timer, then Settings → Export encrypted backup. Save the `.steward` file in Files and keep its passphrase separately.
2. Open the production web address in Safari while online. Tap Share → Add to Home Screen; enable Open as Web App if offered. Keep the Home Screen name Steward.
3. Open the new Home Screen icon. In the welcome screen choose **Restore existing backup**, or use Settings → Restore from backup. Choose the encrypted file from Files, enter the passphrase, review counts, then confirm the merge. Decryption and restoration happen on your phone, without uploading the file.
4. Verify tasks, prayer history, intentions, Rosary and dates. Confession-list text is deliberately excluded from backups; running timers do not resume. Restore preserves existing IDs/preferences, so an already-used destination is a merge, not a mirror. Keep the original app and backup until you verify the transfer.
5. In the Home Screen app's Settings, wait for **Ready to open offline** and choose **Request storage protection**. Close Steward, enable airplane mode, and reopen the icon to verify local use on your phone.

Install first and restore inside the Home Screen app: Safari, Home Screen installs and other browsers can have separate storage. There is no automatic native/browser/device synchronization.

## Updates and recovery

Steward checks for updates when reopened online. A complete new shell downloads before it becomes available. An **Update and reopen** banner lets you choose when to load it; open dialogs or an active save block activation. Updates keep IndexedDB and existing records. Each deployed shell precaches its matching HTML, JS, CSS, imagery, catalog (in JS) and SQLite WASM. External links and user files are never runtime-cached. Native builds omit service-worker registration and the generated worker.

The SQLite adapter requires the Web Locks API and allows one open writer per origin. If Steward is already open elsewhere, close that window and reopen this one. This avoids stale windows overwriting a newer full-database snapshot. The original `steward-development` IndexedDB name is intentionally retained to avoid stranding existing same-origin browser records.

**Make encrypted backups regularly and before changing the URL, browser or installation.** Browser storage is best-effort unless persistence is granted; even persistent data is lost if you clear website data or remove it through browser/system controls. Private Browsing is unsuitable. The web database is not separately encrypted and has no native NSFileProtectionComplete guarantee or native app-switcher privacy cover. Device/browser security applies. A hosting URL is not a backup and cannot recover lost local records. Browser storage/download behavior still requires an actual iPhone check.

If a download is interrupted, the previous installed shell remains active; reopen online to retry. An update changes code, not the URL, so do not delete/re-add the icon as an update method. Avoid rolling older code back over a newer database schema without compatibility review. Prefer a forward fix and an encrypted backup.

## Development verification

`npm ci && npm run check` runs domain/storage/component tests, source catalog validation, TypeScript/Vite production build and offline-build verification. `npm run build:native` omits the service worker and web-install metadata; `npm run ios:sync` uses that target. Both native and web builds retain the same Fold source and forward migrations.

Automated worker tests exercise offline shell fetches, ignored external/user-file/POST requests, interrupted installation, explicit activation and cache isolation. IndexedDB tests cover restart persistence, quota rollback/recovery and encrypted transfer into an independent browser database. Browser ownership and safe-update guard tests run too. These are service/adapter tests, not proof of iPhone installation, download delivery or Safari lifecycle behavior.
