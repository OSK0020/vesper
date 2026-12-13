# Vesper Chrome Extension (Manifest V3)

Save any website or link to Vesper in one click or shortcut (`Alt+Shift+V`), with **automatic local Favicon capture** directly from Chrome's local cache (zero external icon requests when using Vesper).

## Two Modes

### 1. Quick-Save Extension (connects to your Vercel or local Vesper URL)
1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select this `extension/` folder.
3. Open the extension's **Options** and enter your deployed Vesper URL (defaults to `http://localhost:5173`).

### 2. Full New Tab + Quick-Save Extension (100% offline inside Chrome)
1. Run `npm run build:extension` from the project root.
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the generated `dist-extension/` folder.
3. Every new tab (`Ctrl+T`) now opens Vesper locally, and clicking the toolbar icon / pressing `Alt+Shift+V` / right-clicking **Save to Vesper** saves directly into your offline Vesper tab with its real logo embedded.
