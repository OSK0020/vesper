# Vesper Chrome Extension (Manifest V3)

Keep your private Vesper bookmark workspace open as a **single auto-opened pinned tab** (without hijacking `Ctrl+T`!), and save any website or link in one click or shortcut (`Alt+Shift+V`) with **automatic local favicon capture** directly from Chrome's local cache.

## How It Works

- **Normal New Tabs Stay Untouched**: Opening a new tab (`Ctrl+T`) always keeps Chrome's default new tab page.
- **Auto-Open Singleton Pinned Tab**: When Chrome starts (or when you install the extension), Vesper opens once as a pinned tab (both auto-open and pinning can be toggled in **Extension Options**).
- **Live Open Indicator Badge**: A mint dot (`●`) appears on the toolbar icon whenever a Vesper tab is open, and clears if you close it.
- **Zero Duplicate Tabs on Quick-Save**: Clicking the toolbar icon, pressing `Alt+Shift+V`, or right-clicking **Save page/link to Vesper** captures the site's favicon locally and updates the existing Vesper tab in place (or opens a single pinned Vesper tab if you closed it). Clicking the icon on `chrome://` tabs or on Vesper itself simply opens or focuses Vesper.

## Two Modes

### 1. Quick-Save Extension (connects to your Vercel or local Vesper URL)

1. Open `chrome://extensions` in Chrome and enable **Developer mode**.
2. Click **Load unpacked** and select this `extension/` folder.
3. Open the extension's **Options** and enter your deployed Vesper URL (defaults to `http://localhost:5173`).

### 2. Bundled Offline Extension (100% offline inside Chrome)

1. Run `npm run build:extension` from the project root.
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the generated `dist-extension/` folder.
3. Vesper runs completely offline from inside the extension as a single pinned tab — normal `Ctrl+T` stays Chrome's default, and Quick-Save saves directly into your single offline Vesper tab with its real logo embedded.
