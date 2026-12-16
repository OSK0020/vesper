<div align="center">

<img src="./public/favicon.svg" alt="Vesper logo" width="68" height="68" />

# Vesper

**A fast, local-first bookmark workspace for your browser, Chrome extension, and phone.**

[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install%20Extension-c4b2ff?style=flat-square&logo=googlechrome&logoColor=white&labelColor=141528)](https://chromewebstore.google.com/detail/oppfbagdkobdeinlbedmnfpncnofgadi)
[![GitHub stars](https://img.shields.io/github/stars/OSK0020/vesper?style=flat-square&color=f5d777&labelColor=141528)](https://github.com/OSK0020/vesper/stargazers)
[![License: MIT](https://img.shields.io/badge/License-MIT-86e7c1?style=flat-square&labelColor=141528)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-81bafa?style=flat-square&labelColor=141528)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-67dfbe?style=flat-square&labelColor=141528)](https://react.dev/)
[![Chrome MV3](https://img.shields.io/badge/Chrome-MV3%20Extension-ffb681?style=flat-square&labelColor=141528)](#chrome-extension)
[![Zero Tracking](https://img.shields.io/badge/Data-100%25%20Local-86e7c1?style=flat-square&labelColor=141528)](#privacy-and-storage)

<br />

<img src="./docs/preview.jpg" alt="Vesper dashboard showing bookmark boards on the Home page" width="100%" />

</div>

---

## Why Vesper?

Most bookmark managers either lock your links behind an account or hijack every new tab you open. Vesper stays local in your browser, organizes links into clean pages and boards, and lets you customize the layout down to the pixel.

- **Pages, boards, and drag-and-drop**: Group links into pages and boards, drag boards across columns, move links between boards, and switch between Grid and List views.
- **Super Dark and custom layout**: Switch to pure black Super Dark mode, pick a custom accent color, adjust density (Comfortable, Compact, Ultra compact, or custom spacing/padding/font scale/corners), tune contrast and borders, or toggle monospace font.
- **Chrome Extension (MV3)**: Opens once as a single pinned tab on startup without touching normal `Ctrl+T`. Save any page with `Alt+Shift+V`, the toolbar button, or right-click.
- **Chrome bookmark sync without duplicates**: Inside the extension, pull all your Chrome bookmark folders in one click with optional sync reminders. On the web, merge any browser HTML bookmarks export (`Chrome`, `Edge`, `Firefox`, `Safari`) with zero duplicates.
- **Site logos that work everywhere**: 130+ bundled brand icons, local Chrome favicon cache lookup inside the extension, optional online icon lookup for unvisited sites, and custom image uploads.
- **Offline mobile PWA**: Install Vesper on your phone. Mobile view focuses on one page so it stays fast and uncluttered while keeping every other page saved.
- **30-step Undo/Redo**: Works with `Ctrl+Z` / `Ctrl+Shift+Z` (including non-English keyboard layouts).

> Mobile preview: [docs/mobile.jpg](./docs/mobile.jpg)

---

## Keyboard shortcuts

| Shortcut | Action |
| :--- | :--- |
| `/` | Filter boards and links on the current page (`Enter` opens the first match) |
| `Ctrl+K` / `Cmd+K` | Open the Command Palette (search all pages, sort A-Z, remove duplicates, copy bookmarklet) |
| `N` | Add a new link |
| `Ctrl+V` / `Cmd+V` | Paste any `https://` URL anywhere on the page to add it right away |
| `1` to `9` | Switch between pages |
| `P` | Toggle Privacy blur (hides link titles until hover or focus) |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo (up to 30 steps) |
| `?` | Open the Quick Guide |
| `Alt+Shift+V` | Save the active Chrome tab to Vesper (when the Chrome Extension is installed) |

---

## Run locally

Requires Node 24+ and npm.

```sh
git clone https://github.com/OSK0020/vesper.git
cd vesper
npm ci
npm run dev
```

On Windows PowerShell where `npm.ps1` is restricted, use `npm.cmd` and `npx.cmd`.

---

## Chrome Extension

Install **Vesper · Bookmarks** in one click from the **[Chrome Web Store](https://chromewebstore.google.com/detail/oppfbagdkobdeinlbedmnfpncnofgadi)** (works on Chrome, Brave, Edge, Arc, Opera, and Vivaldi).

Normal `Ctrl+T` new tabs stay untouched. Vesper opens once as a pinned tab, and you can save any page with `Alt+Shift+V`, the toolbar icon, or right-click. Configure auto-open, tab pinning, or a custom URL from the extension's **Options** page.

### Build from source (developers)

```sh
npm run build:extension
# or package vesper-extension.zip for Chrome Web Store upload:
npm run zip:extension
```

To load locally: open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `dist-extension/`.

---

## Privacy and storage

- **Local storage**: Workspaces are stored under `vesper_workspace_v3` in browser `localStorage` with automatic migration from older versions.
- **Backups and reminders**: Export a dated JSON copy anytime from **Settings -> Backup & Sync**, or set an automatic reminder (every 7, 14, 30, or custom days). Backups are plain JSON; keep them private.
- **Online site logos**: For sites that are not in the 130+ bundled icons or Chrome's local cache, Vesper can load favicons via Google/DuckDuckGo (`referrerPolicy="no-referrer"`). Turn off **Online site logos** in **Settings -> Appearance** for strict zero-network offline mode.
- **Locked-down CSP**: `connect-src 'none'` on app pages, `frame-ancestors 'none'`, `object-src 'none'`, and no third-party scripts or analytics.
- **Privacy Policy & Disclaimer**: Read [PRIVACY.md](./PRIVACY.md) for Chrome permission disclosures, Chrome Web Store Limited Use compliance, and the MIT "as-is" warranty disclaimer. Always export regular JSON backups.

---

## Build, test, and deploy

```sh
# Full verification (lint, unit tests, typecheck, production build, Playwright E2E)
npx playwright install chromium
npm run verify

# Individual checks
npm run lint
npm test
npm run typecheck
npm run build
npm run test:e2e
```

For Vercel or any static host, build with `npm run build` and publish `dist/`. `vercel.json` is preconfigured with SPA rewrites and security headers.

---

<div align="center">

If Vesper is useful to you, consider giving it a **Star** on [GitHub](https://github.com/OSK0020/vesper).

</div>
