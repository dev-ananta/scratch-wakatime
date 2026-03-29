# Scratch WakaTime

Track Scratch project activity and send WakaTime-compatible heartbeats from a browser extension.

The codebase currently includes:

- `scratch-wakatime/`: the main source tree, local build script, and Safari notes
- `scratch-wakatime-chromium/`: Chromium-ready extension bundle
- `scratch-wakatime-firefox/`: Firefox-ready extension bundle

The extension UI supports:

- WakaTime
- Hackatime
- Custom WakaTime-compatible endpoints
- Tracking pause/resume
- Connection testing
- Debug logging in the popup

The runtime currently targets Scratch project pages on `scratch.mit.edu` and project sessions on `turbowarp.org`.

## Docs

- [User Guide](./USER_GUIDE.md)
- [Developer Guide](./DEVELOPER_GUIDE.md)
- [Authors](./AUTHORS)
- [Changelog](./CHANGELOG.md)
- [License](./LICENSE)

## Repository Layout

```text
.
├── AUTHORS
├── CHANGELOG.md
├── DEVELOPER_GUIDE.md
├── LICENSE
├── README.md
├── USER_GUIDE.md
├── scratch-wakatime/
├── scratch-wakatime-chromium/
└── scratch-wakatime-firefox/
```

## Packaging

GitHub Actions now builds release artifacts from the checked-in browser-specific directories:

- Firefox: `.xpi`
- Chromium: `.zip`
- Chromium: `.crx`

The workflow is defined in `.github/workflows/package-extensions.yml`.

<!-- Placeholder: if you publish GitHub Releases, add the release page link here. -->
<!-- Placeholder: if you publish to AMO or the Chrome Web Store, add permanent store links here. -->

## Notes

- Firefox packaging uses `scratch-wakatime-firefox/`.
- Chromium packaging uses `scratch-wakatime-chromium/`.
- Safari is not part of the GitHub Actions packaging flow; the current conversion notes live in `scratch-wakatime/safari-ext/SAFARI_BUILD_GUIDE.md`.
- The root README intentionally stays short. Installation, usage, architecture, and release details live in the separate guides above.

<!-- Placeholder: replace any future absolute GitHub URLs with the final owner/repo path once the repository location is settled. -->
