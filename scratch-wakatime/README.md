# 🐱 Scratch WakaTime

> Professional time tracking for block-based programmers.  
> Track your Scratch coding time and report it to WakaTime or Hackatime.

---

## ✨ Features

- **Automatic tracking** — Detects block changes, sprite edits, and project saves
- **Project-aware** — Groups time by Scratch project name (not just "Scratch")
- **WakaTime + Hackatime** — Works with both services, plus custom self-hosted endpoints
- **Heartbeat throttling** — Follows WakaTime's 2-minute standard to avoid API flooding
- **Scratch VM hooks** — Deep integration with Scratch's internal event system
- **TurboWarp support** — Works on turbowarp.org as well as scratch.mit.edu
- **Save detection** — Marks heartbeats as `is_write=true` on project saves
- **Cross-browser** — Chrome, Edge, Arc, Zen, Firefox, and Safari

---

## 🚀 Installation

### Chrome / Edge / Arc / Zen (Chromium-based)

**Method 1: Load as unpacked extension (Development)**
1. Download or clone this repository
2. Open Chrome/Edge and go to `chrome://extensions`
3. Enable **Developer mode** (top right toggle)
4. Click **Load unpacked**
5. Select the `scratch-wakatime` folder (the one with `manifest.json`)
6. The extension icon will appear in your toolbar

**Method 2: Package as .crx**
```bash
# From Chrome's extension page, click "Pack extension"
# Select the scratch-wakatime folder
# Chrome will generate a .crx file
```

### Firefox

1. Open Firefox and go to `about:debugging`
2. Click **This Firefox**
3. Click **Load Temporary Add-on**
4. Navigate to the `firefox/` folder and select `manifest.json`

**For permanent installation:**
```bash
# Package the firefox/ folder as a .xpi
cd firefox/
zip -r ../scratch-wakatime-firefox.xpi .
# Then submit to addons.mozilla.org or load via about:addons
```

### Safari

See `safari-ext/SAFARI_BUILD_GUIDE.md` for full macOS/Xcode conversion steps.

---

## ⚙️ Configuration

1. Click the **Scratch WakaTime** extension icon in your browser toolbar
2. Go to the **Settings** tab
3. Choose your service: **WakaTime**, **Hackatime**, or **Custom**
4. Paste your **API key**:
   - WakaTime: https://wakatime.com/settings/api-key
   - Hackatime: https://waka.hackclub.com/settings
5. Click **Test Connection** to verify
6. Click **Save Settings**

---

## 🎮 Usage

Once configured:
1. Open any project on **scratch.mit.edu** or **turbowarp.org**
2. Start building! The extension tracks automatically
3. Check your dashboard:
   - WakaTime: https://wakatime.com/dashboard
   - Hackatime: https://waka.hackclub.com

**What triggers a heartbeat:**
- Opening a Scratch project
- Moving or modifying blocks
- Adding/deleting sprites or costumes
- Renaming variables
- Saving the project (marked as `is_write`)
- Switching between projects

**Throttling:** At most one heartbeat every 2 minutes per project (WakaTime standard). Saves and project switches send immediately.

---

## 🔧 Architecture

```
┌─────────────────────────────────────────────┐
│            Browser Extension                 │
│                                             │
│  ┌──────────────┐    ┌──────────────────┐   │
│  │ scratchHook  │    │  content.js      │   │
│  │ (page ctx)   │───▶│  (content script)│   │
│  │              │    │                  │   │
│  │ - VM hooks   │    │ - DOM observation│   │
│  │ - Blockly    │    │ - Keyboard events│   │
│  │ - Save detect│    │ - URL changes    │   │
│  └──────────────┘    └────────┬─────────┘   │
│                               │ message     │
│                     ┌─────────▼──────────┐  │
│                     │   background.js    │  │
│                     │                   │  │
│                     │ - Throttle logic  │  │
│                     │ - API calls       │  │
│                     │ - Settings mgmt   │  │
│                     └─────────┬─────────┘  │
└───────────────────────────────┼─────────────┘
                                │ HTTPS
                    ┌───────────▼───────────┐
                    │  WakaTime / Hackatime  │
                    │       API              │
                    └───────────────────────┘
```

**File structure:**
```
scratch-wakatime/
├── manifest.json          # Chromium MV3
├── popup.html             # Extension popup UI
├── icons/                 # Extension icons (16/32/48/128px)
├── src/
│   ├── background.js      # MV3 service worker
│   ├── background-mv2.js  # Firefox MV2 background
│   ├── content.js         # Injected into Scratch pages
│   ├── scratchHook.js     # Injected into page context (VM hooks)
│   └── popup.js           # Popup UI logic
└── firefox/
    └── manifest.json      # Firefox MV2 manifest
└── safari-ext/
    └── SAFARI_BUILD_GUIDE.md
```

---

## 🐛 Debugging

1. Open the extension popup → **Debug** tab
2. Enable **Debug Mode** in Settings
3. Reload a Scratch project
4. Watch logs appear in the Debug tab

For deeper debugging:
- Chrome: `chrome://extensions` → Inspect service worker → Console
- Firefox: `about:debugging` → Inspect → Console

---

## 🌐 Supported Sites

| Site | Support Level |
|------|--------------|
| scratch.mit.edu | ✅ Full (VM hooks + DOM) |
| turbowarp.org | ✅ Full (VM hooks + DOM) |
| llk.github.io | ✅ Partial (DOM only) |

---

## 📊 WakaTime Data

Your Scratch time appears in WakaTime/Hackatime as:
- **Language:** `Scratch`
- **Editor:** `Scratch`
- **Project:** Your project's title (fetched from Scratch API)
- **Category:** `coding`

---

## 🤝 Contributing

Pull requests welcome! Key areas for improvement:
- Better block count detection
- TurboWarp-specific event hooks
- Detecting costume/sound edits more precisely
- Safari extension packaging automation

---

## 📄 License

MIT License — see LICENSE file.

---

*Built with 🧡 for the Scratch community*
