# Steward development instructions

This private repository contains the Steward iPhone app at its root. Read README.md, docs/SPECIFICATION.md and docs/STATUS.md before significant work. Preserve the local-first privacy model: no backend, analytics, cloud database, remote AI, or personal-data uploads. Household labels do not enable synchronization.

- React + TypeScript + Vite + Capacitor 8; minimum iOS 17. Node 22+ (24 recommended).
- Set up with `npm ci` or `bash scripts/cloud-setup.sh`.
- Verify meaningful changes with `npm run check`. Use targeted tests while implementing. Do not claim native behavior works from browser/service tests.
- Native build: `npm run ios:sync`, then Xcode via `npm run ios:open` on a Mac. Custom Swift bridges are tracked in ios/App/App. Use cap sync, not cap add, for the existing iOS project.
- Keep SQLite/native calls behind service boundaries. Parameterize SQL, use transactions, and add forward migrations rather than editing released migrations.
- Preserve date-only versus UTC timestamp semantics, private defaults, stable UUIDs, revisions, tombstones, and historical maintenance records.
- Use fictional data in tests. Never commit device databases, backup files, signing certificates, credentials, or personal records. No personal data in logs.
- Liturgical data needs authoritative year-specific provenance. Do not generate unverified future celebrations. Keep native/device/editorial release gates explicit in docs/STATUS.md.
- Canonical branch: `main` contains the current Fold interface and both web/native targets. Use it for environments, builds and production hosting; do not revive archived design previews as a release source.
- GitHub repository: https://github.com/bsarlo44/sarlo-apps. Preserve existing work and history. Report checks actually run and any unverified behavior.
