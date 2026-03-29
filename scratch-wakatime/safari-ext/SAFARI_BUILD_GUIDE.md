# Safari Web Extension — Build Guide

Safari extensions require wrapping the Chromium extension using Xcode's
`safari-web-extension-converter` tool on macOS.

## Prerequisites
- macOS 12+ with Xcode 14+
- Apple Developer account (free for testing)

## Conversion Steps

```bash
# 1. Install Xcode from the Mac App Store

# 2. Convert the Chromium extension to a Safari Web Extension
xcrun safari-web-extension-converter /path/to/scratch-wakatime \
  --project-location ./safari-build \
  --app-name "Scratch WakaTime" \
  --bundle-identifier com.yourname.scratch-wakatime \
  --swift

# 3. Open the generated Xcode project
open safari-build/Scratch\ WakaTime/Scratch\ WakaTime.xcodeproj

# 4. In Xcode:
#    - Set your Team in Signing & Capabilities
#    - Build & Run (Cmd+R)
#    - The app wrapper will install the Safari extension

# 5. Enable in Safari:
#    Safari > Preferences > Extensions > Enable "Scratch WakaTime"
```

## Safari-specific Notes

The manifest.json in this package uses MV3, which Safari 16+ supports.

For older Safari (< 16), use the Firefox MV2 manifest from the `firefox/` folder.

### Manifest Compatibility

Safari supports both MV2 and MV3. The main `manifest.json` (MV3) works
with Safari 16+. If you need Safari 14-15, copy `firefox/manifest.json`
as the base for the Safari conversion.

### Permissions

Safari may prompt the user to grant permissions for each domain separately.
This is expected behavior. Users should allow access to:
- scratch.mit.edu
- api.scratch.mit.edu
- wakatime.com (or waka.hackclub.com)

## Distribution

To distribute on the Mac App Store:
1. Archive the app in Xcode (Product > Archive)
2. Upload via Xcode Organizer
3. Submit for review with appropriate privacy disclosures

For testing without the App Store:
- Use "Run" in Xcode (debug build)
- Or enable developer mode: `defaults write com.apple.Safari AllowUnsignedExtensions YES`
