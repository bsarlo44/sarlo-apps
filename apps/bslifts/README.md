# BSLifts

BSLifts is the local-first 5/3/1 training web app. Its complete source now lives at `apps/bslifts` in the private `bsarlo44/sarlo-apps` repository, alongside Steward. Workout records stay in browser storage; do not commit JSON backups, CSV exports, device databases, or credentials.

## Development

From this directory, use Node 24 LTS and run:

```sh
npm ci
npm test
npm run build
```

The app can be served locally with `npm run dev`. The existing public Sites deployment remains the production reference until a separate GitHub Pages deployment is configured. When moving to a new hostname, export a BSLifts JSON backup on the old installation and restore it on the new one; browser storage does not transfer between origins.

The source includes week navigation, date attribution separate from phone recording timestamps, JSON/CSV/report exports, accessory progression, TM refresh/reset, and the mobile activity form fixes from the current BSLifts release.
