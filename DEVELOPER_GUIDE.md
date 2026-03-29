# Developer Guide

## Repository Structure

The repository currently contains three extension trees:

- `scratch-wakatime/`: main source tree with shared docs, local `build.sh`, nested Firefox manifest, and Safari notes
- `scratch-wakatime-chromium/`: Chromium-ready bundle
- `scratch-wakatime-firefox/`: Firefox-ready bundle

At the moment, the browser-specific top-level directories are checked-in copies rather than generated outputs. If you modify shared runtime files, keep the corresponding Chromium and Firefox trees in sync.

## Runtime Components

### `content.js`

- Runs on matching Scratch/TurboWarp pages
- Detects project IDs and titles
- Injects `scratchHook.js`
- Sends activity messages to the background script

### `scratchHook.js`

- Runs in page context
- Attempts to hook Scratch VM and Blockly events
- Posts project and workspace events back to the content script

### `background.js`

- Chromium Manifest V3 service worker
- Resolves the configured API endpoint
- Throttles and sends heartbeats
- Stores status/debug data in extension storage

### `background-mv2.js`

- Firefox Manifest V2 background script
- Mirrors the same core behavior with MV2-compatible background wiring

### `popup.html` and `popup.js`

- Provide dashboard, settings, and debug tabs
- Manage API key storage, endpoint selection, connection testing, and log viewing

## Browser Manifests

- `scratch-wakatime/manifest.json`: Chromium MV3
- `scratch-wakatime/firefox/manifest.json`: Firefox MV2
- `scratch-wakatime-chromium/manifest.json`: Chromium-ready top-level bundle
- `scratch-wakatime-firefox/manifest.json`: Firefox-ready top-level bundle

## Local Development

### Chromium

1. Load `scratch-wakatime-chromium/` unpacked in `chrome://extensions`.
2. Edit files in that directory, or copy validated changes from `scratch-wakatime/` into it.
3. Reload the extension after changes.

### Firefox

1. Load `scratch-wakatime-firefox/manifest.json` from `about:debugging#/runtime/this-firefox`.
2. Reload the temporary add-on after changes.

## Local Packaging

The repository already includes `scratch-wakatime/build.sh`, which packages:

- `dist/scratch-wakatime-chromium-v1.0.0.zip`
- `dist/scratch-wakatime-firefox-v1.0.0.xpi`

That script packages from `scratch-wakatime/`, not from the top-level split browser directories.

## GitHub Actions Packaging

The workflow at `.github/workflows/package-extensions.yml` packages from the top-level browser-specific directories:

- Firefox from `scratch-wakatime-firefox/` into `.xpi`
- Chromium from `scratch-wakatime-chromium/` into `.zip`
- Chromium from `scratch-wakatime-chromium/` into `.crx`

### Chromium Key Handling

The workflow supports a repository secret named `CHROMIUM_EXTENSION_KEY`.

- If the secret is present, it is written to a PEM file and used to sign the `.crx`.
- If the secret is absent, the workflow generates an ephemeral key so the `.crx` build can still complete, but the extension ID will not be stable across runs.

## Safari

Safari is not part of the GitHub Actions packaging flow.

Current Safari notes live at:

- `scratch-wakatime/safari-ext/SAFARI_BUILD_GUIDE.md`

## Known Maintenance Caveat

This repo currently carries duplicated browser trees. That is workable for packaging, but it creates sync risk. If the project continues, the cleaner next step would be generating `scratch-wakatime-chromium/` and `scratch-wakatime-firefox/` from a single source tree during build/release automation instead of maintaining all three trees manually.
