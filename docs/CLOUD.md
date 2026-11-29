# Codex Cloud project environment

Repository: https://github.com/bsarlo44/sarlo-apps (private). Branch: `main`. Steward is at the repository root, not a nested subdirectory. Use this repository and `main` for subsequent project development. `main` contains the current online prayer app, Fold interface and preserved native target; no separate Fold branch or user-managed Cloudflare setup is needed.

## Select the reusable environment

In the Codex environment/repository settings, select `bsarlo44/sarlo-apps`, choose `main`, and set:

- Runtime: Linux with Node 24 (22+ supported).
- Setup command: `bash scripts/cloud-setup.sh`.
- Working directory: the repository root provided by the checkout.
- Development command, when needed: `npm run dev`.
- Test/build command: `npm run check`.

The setup script installs the locked dependencies and runs tests, liturgical validation and the web build. Setup needs access to the npm registry. GitHub access must permit this private repository. No application API keys, personal data, Apple credentials, or signing secrets are required for portable development.

The current chat's existing checkout is connected to the repository as `origin`, with `main` tracking `origin/main`. Changing a local remote is not the same as changing Codex's reusable environment configuration. This chat did not expose an environment-configuration mutation tool; the repository selection must therefore be saved in the Codex interface. If a Promote action is offered for a running environment, review and use it to make the configuration available for future tasks. Otherwise create/select a reusable environment for this repository, save it, and start future tasks from it.

## Mac and iPhone testing

Cloud Linux cannot run Xcode. GitHub Actions includes a macOS unsigned simulator compilation, but real iPhone testing requires your Mac:

```sh
git clone https://github.com/bsarlo44/sarlo-apps.git
cd sarlo-apps
npm ci
npm run ios:sync
npm run ios:open
```

Install Xcode 26+, open it once for required components, choose your development team and bundle identifier, connect your iPhone and run. See IOS.md for the device verification matrix. Keep signing files on the Mac unless you deliberately configure a secure distribution workflow.
