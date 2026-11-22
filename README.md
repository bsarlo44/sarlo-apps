# Steward

A private, local-first iPhone and installable web app for the people and responsibilities entrusted to you.

**Status: implemented development build, with the Fold update ready for iPhone testing.** All 144 automated tests, liturgical validation, production build and native simulator compilation pass. The latest task-feedback update still needs an iPhone check. The user confirmed installation and startup of the earlier build; the redesigned build still needs physical-device verification. See the [release gates](docs/STATUS.md).

**Current version: Fold on `main`.** Use `main` for new checkouts, Codex environments, iPhone builds and Cloudflare production. Earlier versions remain in Git history and archive tags.

## Start developing

Requires Node 22+ (tested with Node 24) and npm.

```sh
npm ci
npm run check
npm run dev
```

Open the local Vite address for development. The production web build is installable on an iPhone Home Screen, with SQLite/WebAssembly in IndexedDB and an offline application shell. It keeps the current Fold interface. It cannot access Apple Calendar or deliver scheduled native notifications. Browser storage needs regular encrypted backups and does not have native iOS file protection. Use fictional data in development.

## Free Home Screen installation

Build with `npm run build`; deploy `dist` on HTTPS using Cloudflare Pages' free Git integration with this private repository. **Use production branch `main`, which contains the current Fold interface and web app.** Open the resulting production address in Safari and choose Share → Add to Home Screen. Future pushes update the same address; Steward offers an Update and reopen button after downloading a complete new version. No Apple developer membership or weekly signing is required.

Full [hosting, installation and backup-transfer instructions](docs/WEB.md). Hosting has not yet been connected in the user's account. Keep the native app until its encrypted backup has been restored and checked inside the new Home Screen app.

## Build for iPhone

Use a Mac with Xcode 26 or later, its command line tools, a supported iOS simulator, and an iPhone running **iOS 17+** for final verification. The project uses Capacitor 8.6.2 and Swift Package Manager; CocoaPods is not required.

```sh
npm ci
npm run ios:sync
npm run ios:open
```

In Xcode, choose your development team and a unique bundle identifier, then select a simulator or paired iPhone and Run. Full steps: [iOS setup and verification](docs/IOS.md).

For a first installation, `bash scripts/ios-prepare.sh` checks the Mac tools, installs dependencies, runs checks, syncs the app and opens Xcode. A free Apple Account can generally install a development build on your own phone, with provisioning limits and periodic reinstalling. TestFlight requires a paid Apple Developer Program membership and a signed upload; the unsigned GitHub simulator build cannot be installed on an iPhone. See the [first-install guide](docs/IOS.md#first-install-on-your-iphone).

## What is implemented

- To Do with a top Prayer banner, Schedule first, area tabs, Inbox, quick scheduling and separate suggestions
- My Life, Prayer, persistent Quick Add, skippable onboarding and settings
- Offline SQLite storage, migrations, integrity checks, transactions and private defaults
- Inbox, tasks, completion Undo, completion/skip/cancel history, editable areas and local assignments
- Calendar-anchored, completion-based and actual-mileage routines
- People, private ideas, annual and one-time occasions, movable holidays and preparation templates
- Timestamp-based prayer timer with measured/adjusted finish review, compact intentions, Rosary checkbox and unified prayer log
- Private confession list with confirmed clearing and a dated confession log
- Source-checked factual U.S. 2026 liturgical catalog, diocesan alternatives and official readings link
- Profile-based offline suggested tasks with persistent Ignore/Restore controls
- Vehicle profiles, mileage readings and maintenance history
- Reviewed document import with private service/property records and source provenance
- AES-GCM encrypted manual backup, integrity validation, restore preview and merge
- Swift SQLite/file-protection, EventKit and Files bridges; native local notification scheduling

No backend, account, analytics, advertising, AI service, cloud database, or multi-device synchronization. The app makes no automatic external API calls. External source/readings links open only when chosen. Native calendar synchronization is controlled by Apple.

## Continue development

Steward is maintained in the private repository [bsarlo44/sarlo-apps](https://github.com/bsarlo44/sarlo-apps). The project files live at the repository root, and the original development history is preserved.

On your Mac:

```sh
git clone https://github.com/bsarlo44/sarlo-apps.git
cd sarlo-apps
npm ci
npm run check
```

After installing Xcode 26+, run `npm run ios:sync` and `npm run ios:open` to begin iPhone testing. Authenticate to GitHub through your usual browser/credential manager when cloning the private repository; never paste tokens into source files.

For Codex Cloud, select this repository and the `main` branch in the environment/repository settings. Use `bash scripts/cloud-setup.sh` as the setup command. The cloud machine supports portable development and tests; iPhone installation/signing still uses Xcode on your Mac. See [Cloud setup](docs/CLOUD.md).

GitHub Actions runs portable checks and an unsigned iOS simulator compilation. Keep personal data, backups, signing files, and credentials out of Git. The native app needs no host; the web app uses static HTTPS hosting only.

## Project guide

- [Original product specification](docs/SPECIFICATION.md)

- [Free installable web app](docs/WEB.md)
- [Cloud setup](docs/CLOUD.md)
- [Architecture and schema](docs/ARCHITECTURE.md)
- [iOS build and device checklist](docs/IOS.md)
- [Privacy and protection boundaries](docs/PRIVACY.md)
- [Calendar behavior](docs/CALENDAR.md)
- [Encrypted backups and recovery](docs/BACKUP.md)
- [Liturgical data provenance and yearly updates](docs/LITURGY.md)
- [Recommendation sources](docs/RECOMMENDATIONS.md)
- [Local document import and limits](docs/DOCUMENT-IMPORT.md)
- [Tests and limitations](docs/TESTING.md)
- [Implementation plan](docs/PLAN.md)
- [Current status and release gates](docs/STATUS.md)

Run `npm run format` for source formatting. SQL schema migrations are explicit; never edit a released migration in place.

Original application source is supplied for your continued development. No open-source license has been selected on your behalf. Third-party dependencies and referenced publications retain their own licenses and rights.
