# iOS setup and native verification

Minimum deployment target: **iOS 17.0**, intentionally higher than Capacitor 8’s iOS 15 floor. This permits EventKit’s `requestFullAccessToEvents()` and full-access permission states without deprecated fallback flows. Capacitor core/CLI/iOS are pinned to 8.6.2; App and Local Notifications resolve compatible major-8 versions in the lockfile. Node 22+ is required. Use Xcode 26+ on a supported Mac and Swift Package Manager.

1. Install dependencies with `npm ci`.
2. Run `npm run check`, then `npm run ios:sync`.
3. Open `ios/App/App.xcodeproj` (`npm run ios:open`).
4. Under Signing & Capabilities, select your development team and change `app.steward.local` to your own identifier. Review the Data Protection entitlement and signing profile.
5. Choose an iOS 17+ simulator, or pair an iPhone, enable Developer Mode if prompted, and Run the `App` scheme.
6. Accept calendar or notification permission only when you choose the corresponding feature in Steward.
7. Complete the device matrix below before a release. For TestFlight/App Store, archive in Xcode with your distribution signing, review privacy disclosures and encryption export compliance, and upload with your Apple developer account.

No signing identity, certificate, provisioning profile, or Apple account is included. The GitHub workflow compiles without signing; it cannot prove permission prompts, protected file behavior or notification delivery. The custom bridge files and privacy manifest are already in the Xcode target. Do not run `cap add ios` again over this project; `cap sync ios` preserves those app files.

## First install on your iPhone

The quickest route for one phone is Xcode on a Mac. You need an iPhone running iOS 17+, a cable for initial pairing, Xcode 26+ with its iOS platform installed, Node 22+ (24 recommended), and an Apple Account. A paid membership is not normally necessary for personal development installation. Free Personal Team provisioning typically expires after seven days; reconnect and run from Xcode again. Apple also limits free provisioning and available capabilities. If signing reports an unsupported entitlement, resolve that with the signing team rather than removing Steward's Data Protection entitlement.

1. Open Xcode once, finish installing required components, and add your Apple Account in **Xcode > Settings > Accounts**. Under **Settings > Locations**, select the installed Xcode in **Command Line Tools**.
2. Clone the private repository using your usual GitHub authentication, or open your existing checkout. In Terminal:

   ```sh
   git clone https://github.com/bsarlo44/sarlo-apps.git
   cd sarlo-apps
   bash scripts/ios-prepare.sh
   ```

   The script checks prerequisites before installing dependencies, runs the portable checks, bundles and syncs the app, and opens Xcode. It does not configure signing or install the app. On later runs, `npm run ios:prepare` does the same work.

3. In Xcode's left sidebar, click the blue **App** project, then select **TARGETS > App > Signing & Capabilities**. Enable **Automatically manage signing**, choose your team (or Personal Team), and replace `app.steward.local` with a unique identifier such as `com.yourname.steward`. Use the same identifier for later updates to this installation; changing it creates a separate app with separate storage.
4. Connect and unlock your iPhone. Accept **Trust This Computer** and any Xcode pairing prompts. On the phone, enable **Settings > Privacy & Security > Developer Mode** when available; follow the restart/confirmation prompts. Xcode's **Window > Devices and Simulators** shows pairing status.
5. Select the **App** scheme and your **iPhone's name** in the toolbar's run destination selector. Press **Command-R**. Let Xcode finish signing, installing and launching Steward. If iOS asks you to trust a developer, follow **Settings > General > VPN & Device Management** for your own development identity.
6. Open Steward from its Home Screen icon after disconnecting the cable. The web assets are bundled; no Vite server, hosting subscription or computer connection is needed for normal use.

If Xcode says **Signing requires a development team**, select the App target's team. If the bundle identifier is unavailable, choose a unique one. If the phone is unavailable, unlock it and check pairing, Developer Mode and whether the installed Xcode supports its iOS version. A missing `public` folder or Capacitor configuration means `npm run ios:sync` must complete before building. If Swift package resolution fails, confirm dependencies are installed and the Mac can reach GitHub, then use **File > Packages > Resolve Package Versions**.

For the first smoke test, use fictional records: skip onboarding, add a task, force quit and reopen to check persistence, complete the task, and repeat with Airplane Mode enabled. Then test calendar access, a near-term local reminder, prayer timer recovery and an encrypted Files backup/restore using the real-device matrix below. Record device model, iOS version, source commit and observed results; a successful install alone does not pass all release gates. Export an encrypted backup before uninstalling a build because deleting the app removes its local records.

## TestFlight and testing without your own Mac

TestFlight is the route for installation without connecting the iPhone to Xcode. It requires an active **paid Apple Developer Program membership**, an App Store Connect app record matching your chosen bundle identifier, and access to a Mac/Xcode or a configured macOS build service for the signed build. This repository currently has unsigned compilation CI only; no signed TestFlight delivery is configured. An unsigned simulator artifact, a source ZIP or a browser preview cannot install the native app on an iPhone.

With a Mac and your developer team configured, sync the app, select **Any iOS Device (arm64)** as the destination and use **Product > Archive**. In Organizer, choose **Distribute App > App Store Connect** and upload. Before each subsequent upload, increment the App target's build number. Complete Apple's encryption/export questions accurately for the app's encrypted-backup implementation; do not guess or disable encryption to bypass them.

After Apple processes the build, enable it for an internal TestFlight group in App Store Connect and add your eligible App Store Connect user. Install Apple's TestFlight app on the iPhone and accept the invitation. External testers use a separate flow that can require beta review. TestFlight builds expire after 90 days.

Without a Mac, a signed cloud build still requires your developer team, registered bundle identifier and signing/upload configuration. Configure signing credentials through the build provider's secret storage, never in Git or chat. Until that setup exists, borrowing a compatible Mac for the direct-install steps is the shortest route. Neither this Linux workspace nor the existing unsigned GitHub workflow can generate an installable signed build on its own.

## Required real-device checks

### Avoid installing the original interface by mistake

The current Fold interface and all subsequent improvements are on `main`. Use `main` for every native build. Source files and the generated native `public` directory are separate: opening Xcode or switching Git branches alone does not regenerate that directory. If an older Xcode project window is used, it can install v1 again.

The Fold Xcode target now runs `scripts/ios-bundle.sh` before copying app resources. This rebuilds the checked-out React app and copies it into iOS every Run/Archive, failing the build if Node/dependencies/building are unavailable. Node installed under `/opt/homebrew/bin` or `/usr/local/bin` is supported directly; other Node managers must make Node available to Xcode’s build environment. Initial `npm ci` and `npm run ios:sync` are still needed to install/update native plugin dependencies. The build script never changes signing, bundle identifier or the device’s records. GitHub CI also hashes the actual packaged web files against the current build and checks their source revision.

For a clean update, close the older Xcode project window, then clone the explicit branch into a new folder as described below. Do not delete the installed app or discard your old signing changes. After Run, expect the Fold icon, To Do / My Life / Prayer tabs, the Prayer banner above the date, Schedule first, and All / Today / Inbox / area task tabs. If v1 still appears, check that Xcode opened the project inside the new current-version folder and that you are launching the matching installed bundle identifier.

### Install the current version from main

The current `main` branch includes the scene-controller startup fix, new icon/launch screen, native appearance control, schema 3 care profiles and automatic suggested tasks. To avoid conflicts with locally edited Xcode signing files, clone the update into a new folder rather than replacing your working checkout:

```sh
git clone --branch main https://github.com/bsarlo44/sarlo-apps.git sarlo-apps-current
cd sarlo-apps-current
bash scripts/ios-prepare.sh
```

In Xcode select the **same signing team and exact bundle identifier as the installed app** (for this tester, `com.benjaminsarlo.steward`), select the iPhone and Run. Matching both updates the existing app and retains its container. A different identifier creates a separate app. Keep the installed app; uninstalling it removes its local records. Your earlier checkout remains available as a local backup; close its Xcode window and use the current `main` checkout for future builds.

Verify the Fold icon, dark launch, To Do/My Life/Prayer tabs, adding a home or pet profile in My Life → Profiles & suggestions, source details via a task’s More menu, Ignore/relaunch/Restore, and the Settings time fields. Confirm the previous tasks, dates and prayer sessions remain after the schema update. Use Appearance to check dark/light/system status-bar readability on the real phone.

- Install, offline launch, rapid task creation and completion; force quit/relaunch and reboot persistence.
- Locked-device file access, backup-exclusion flags, SQLite protection and crash/interrupted-transaction behavior. Check the Steward Application Support directory and temporary export files. Test restore from Files and cancellation of the picker.
- iOS Dynamic Type (including accessibility sizes), VoiceOver, reduced motion, light/dark mode, small iPhones, safe areas, keyboard and landscape.
- Calendar grant/denial/revocation, shared iCloud edits on another phone, calendar rename/deletion, repeated events/exceptions/cancellations, all-day/multi-day events, travel and DST. Observe refresh on foreground and EventKit changes. Confirm no unexpected writes.
- Export an occasion through Apple’s editor, cancel it, save it, export again, remove the Apple event, then try again. Existing linked exports are returned without silently modifying them.
- Prayer: lock/background/call interruption, force quit, reboot, paused sessions, midnight, clock rollback and unattended confirmation. Timestamp arithmetic has unit coverage; actual lifecycle delivery still needs iOS tests.
- Notifications: grant/denial/revocation, quiet hours, DST, completing/retiming a task, changing an occasion, >64 candidates, generic lock-screen text, prayer goal completed before evening. Refresh relies on reopening/foreground changes; suspended apps do not continuously reschedule.
- Verify network activity during normal offline flows and backup exclusions using Apple tooling. Confirm no app-created personal data goes to a remote service.

Never use production family data as an issue attachment or CI fixture.

## Document import device checks

Back up first. On the same app installation, open Profiles & suggestions → Import documents. Verify JSON pickup from local Files, cancel picker/Cancel reading, review all groups, map existing vehicles/home, and confirm selected records only. Repeat import and check duplicates; confirm no existing routines/identity/odometer changed without input. Compare every PDF service card and its provider/date/miles/page references against the original, including page-spanning cards and the duplicate left index. Test a locked PDF, over-limit document, a rotated photo, a scanned page and unreadable content. Verify OCR warnings and reference-only handling for unsupported layouts. Import a source with a missing card and confirm rejection rather than partial silent success. Quit/relaunch, inspect imported ledger, export an encrypted backup, and verify protection/offline behavior. No browser test establishes this native extraction behavior.
