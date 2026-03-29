# User Guide

## What This Extension Does

Scratch WakaTime tracks activity in browser-based Scratch editors and sends heartbeats to:

- WakaTime
- Hackatime
- A custom WakaTime-compatible API endpoint

Supported project environments in the current code:

- `https://scratch.mit.edu/projects/*`
- `https://turbowarp.org/*`

## Install

### Chromium Browsers

Use `scratch-wakatime-chromium/`.

1. Open your Chromium-based browser.
2. Go to `chrome://extensions`.
3. Enable Developer mode.
4. Click Load unpacked.
5. Select the `scratch-wakatime-chromium/` directory.

If you have a packaged build from GitHub Actions, keep the generated `.zip` for distribution and the `.crx` for signed Chromium packaging workflows.

### Firefox

Use `scratch-wakatime-firefox/`.

For temporary local loading:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click Load Temporary Add-on.
3. Select `scratch-wakatime-firefox/manifest.json`.

For packaged builds, use the generated `.xpi`.

## Configure

1. Click the extension icon.
2. Open the Settings tab.
3. Choose an API service:
   - `WakaTime`
   - `Hackatime`
   - `Custom Endpoint`
4. Enter your API key.
5. If you selected Custom Endpoint, enter the base API URL.
6. Optionally use Test Connection.
7. Save settings.

The popup also exposes:

- `Tracking Active`: pauses or resumes heartbeats
- `Debug Mode`: stores recent logs in extension local storage

## What Counts As Activity

The extension sends heartbeats from a mix of Scratch VM hooks and DOM/input fallbacks. Current triggers include:

- Project load
- Block changes
- Variable changes
- Workspace interaction
- Keyboard activity in the editor
- Save actions
- Project switches

Heartbeat sending is throttled to roughly one beat every 120 seconds unless a save or project change forces an immediate send.

## What Appears In WakaTime-Compatible Services

Current payload behavior labels activity as:

- Editor: `Scratch`
- Language: `Scratch`
- Category: `coding`
- Project: the detected Scratch project title when available

## Troubleshooting

### No activity appears

- Confirm you opened an actual Scratch project page, not the Scratch homepage.
- Confirm the API key was saved.
- Confirm Tracking Active is enabled.
- Use Test Connection from the Settings tab.

### Firefox add-on disappears after restart

That is expected for temporary loading from `about:debugging`. Use the packaged `.xpi` for distributable installs.

### Need logs

1. Open the popup.
2. Go to Debug.
3. Enable Debug Mode in Settings if it is not already enabled.
4. Reproduce the issue.
5. Return to Debug and inspect the stored log entries.
