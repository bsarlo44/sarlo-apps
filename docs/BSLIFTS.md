# BSLifts in sarlo-apps

BSLifts is maintained as an isolated Vite/React app under `apps/bslifts`. Its dependencies, tests, browser database, manifest, service worker and build output are separate from Steward's root app.

## Maintain it here

```sh
cd apps/bslifts
npm ci
npm test
npm run dev      # local preview
npm run build    # output in apps/bslifts/dist
```

Do not run `npm install` from the repository root for BSLifts, and never publish the root `dist` as BSLifts.

## Hosting (no Sites)

`.github/workflows/pages.yml` tests and builds both apps on every pull request, and on a push to `main` it publishes them to GitHub Pages: BSLifts at `https://bsarlo44.github.io/sarlo-apps/bslifts/` (only `apps/bslifts/dist`) and Steward at `https://bsarlo44.github.io/sarlo-apps/steward/` (only the root `dist`). Each app keeps its own folder, scope, service worker and database. One-time setup: Settings → Pages → Source: **GitHub Actions**.

The app uses relative paths and a service worker scoped to its own folder, so it runs from any sub-path or domain root, installs to the Home Screen and starts offline.

GitHub Pages sites are reachable by anyone with the link, even when the repository is private, and Pages for a private repository needs a paid GitHub plan. Training data is never in the repository or the site. It stays in each browser's storage.

## Moving your data (browser storage does not cross origins)

1. In the old Sites app: Settings → Export JSON backup. Keep the file out of Git.
2. Open the new URL once and add it to the Home Screen.
3. In the new app: Settings → restore the backup. A fresh installation restores programs, workouts, runs, weigh-ins and settings exactly.
4. Check History and the Programs panel, then export a fresh backup from the new app.
5. Keep the Sites app untouched until step 4 is confirmed.

Each origin and each Home Screen install has its own data. After switching, do not log workouts in both places.
