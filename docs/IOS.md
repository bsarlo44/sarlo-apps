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

## Required real-device checks

- Install, offline launch, rapid task creation and completion; force quit/relaunch and reboot persistence.
- Locked-device file access, backup-exclusion flags, SQLite protection and crash/interrupted-transaction behavior. Check the Steward Application Support directory and temporary export files. Test restore from Files and cancellation of the picker.
- iOS Dynamic Type (including accessibility sizes), VoiceOver, reduced motion, light/dark mode, small iPhones, safe areas, keyboard and landscape.
- Calendar grant/denial/revocation, shared iCloud edits on another phone, calendar rename/deletion, repeated events/exceptions/cancellations, all-day/multi-day events, travel and DST. Observe refresh on foreground and EventKit changes. Confirm no unexpected writes.
- Export an occasion through Apple’s editor, cancel it, save it, export again, remove the Apple event, then try again. Existing linked exports are returned without silently modifying them.
- Prayer: lock/background/call interruption, force quit, reboot, paused sessions, midnight, clock rollback and unattended confirmation. Timestamp arithmetic has unit coverage; actual lifecycle delivery still needs iOS tests.
- Notifications: grant/denial/revocation, quiet hours, DST, completing/retiming a task, changing an occasion, >64 candidates, generic lock-screen text, prayer goal completed before evening. Refresh relies on reopening/foreground changes; suspended apps do not continuously reschedule.
- Verify network activity during normal offline flows and backup exclusions using Apple tooling. Confirm no app-created personal data goes to a remote service.

Never use production family data as an issue attachment or CI fixture.
