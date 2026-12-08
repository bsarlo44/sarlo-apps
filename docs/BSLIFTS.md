# BSLifts in sarlo-apps

BSLifts is maintained as an isolated Vite/React app under `apps/bslifts`. Its dependencies, tests, browser storage database, manifest, service worker and build output are separate from Steward's root app.

Run BSLifts checks from its directory:

```sh
cd apps/bslifts
npm ci
npm test
npm run build
```

Do not run `npm install` from the repository root for BSLifts. The root build remains Steward's web target. Do not publish the root `dist` as BSLifts or combine their service workers. If BSLifts moves to GitHub Pages, deploy `apps/bslifts/dist` with its own Pages project or repository workflow and keep its base paths relative to that app's URL.

The old BSLifts Sites app and its public URL remain available while the GitHub copy is reviewed. Export a fresh BSLifts JSON backup before changing origins and restore it only on the new installation. Never place that backup in Git.
