# Vesper

Vesper is a personal, local-first bookmark dashboard for a browser start page. Each page holds boards of links. You can drag a board by its header, move links between boards, or use the editors to move items across pages. Vesper shows a starter collection on first use, after a reset or as a temporary fallback if it cannot read your saved workspace.

Vesper is an open-source bookmark dashboard inspired by LumiList.

![Vesper showing the Home dashboard with six boards](./docs/preview.jpg)

[See the mobile layout](./docs/mobile.jpg)

## Run locally

Use Node 24 and npm. The test runner uses Node's built-in TypeScript support.

```sh
npm ci
npm run dev
```

On Windows systems where PowerShell blocks npm scripts, use `npm.cmd` and `npx.cmd`. The production build is a static site in `dist/`. Serve it at the origin root.

## Build and deploy

Run `npm run build` from the repository root after `npm ci`. Install development dependencies too. The build checks TypeScript in the app, tests and tooling before Vite writes the site to `dist/`. Run `npm run preview` to inspect that output locally.

Vercel uses the repository root, the Vite preset and `dist/` as the output directory. The rewrite in `vercel.json` serves the app shell for client routes. The [Vercel upload rules](./.vercelignore) limit CLI uploads to build inputs and exclude local bookmark exports, documentation and agent tooling. For a static host, publish only the contents of `dist/`.

Bookmarks are stored in the browser for each origin. A deployment starts with its own workspace. Use **Settings → Backup and restore** to transfer a collection between origins.

## Using Vesper

| Action | How |
| --- | --- |
| Search this page | Press `/` and type a board, title, domain, URL or note. Enter opens the first match. |
| Find a link on any page | Press Ctrl+K or Cmd+K. Use the arrow keys and Enter to select a result. Escape closes the dialog. |
| Add a link | Choose **Add link** or a board’s plus button. Enter a web address and optionally a title and notes. You can create a board while saving. |
| Change a logo | Select **Choose logo** in the link editor to use a PNG, JPEG, WebP or ICO file up to 4 MB. **Reset logo** restores automatic selection. |
| Edit or move | Hover over or focus a link to reveal its pencil. On touch devices the pencil stays visible. A board’s options button opens its editor. |
| Customize a board | Tab into the color or icon picker, then use arrows to change the selection. Home and End select the first and last option. |
| Undo an edit | While the Undo message is visible, click Undo or press Ctrl+Z or Cmd+Z outside the search field and dialogs. |
| Organize pages | Use the plus beside the page tabs to create one. Rename or delete the current page from **Settings**. |
| Adjust the view | Switch between grid and list. Settings controls the clock, card finish, brightness, wallpaper, blur and opacity. |
| Share a summary | Download a 1200 × 630 PNG of the current page name and counts. No link titles or addresses appear in it. |

## Storage and privacy

Vesper saves a versioned document under `vesper_workspace_v3` in browser local storage. Each browser profile and origin has its own workspace. The first edit migrates any recognized older Vesper data while leaving the old keys intact. If storage is blocked, corrupt or full, a warning explains when edits are temporary. Export your current workspace before closing that tab.

The app stores your collection in this browser. Vesper checks your custom logo first, then a bundled catalog, then shows the site’s initial. It never sends a bookmark domain to a favicon service. You can keep editing an open page offline. A fresh load requires the site to be available. Following a link opens its destination in a new tab.

To customize the wallpaper, select a PNG, JPEG or WebP file up to 12 MB on this device. Vesper saves a smaller copy without file metadata. Older online wallpaper addresses remain in restored backups but display Dusk without contacting the host.

Privacy blur visually hides link details until you hover or focus them. In the command palette, use the arrow keys to reveal the selected link. The browser still stores readable data. JSON backups include URLs, notes, settings, custom images and any older wallpaper address. Backups are unencrypted. Keep them private.

**Settings → Backup and restore** exports the full workspace, previews a Vesper or LumiList backup, or resets to the starter collection. A restore replaces the current workspace after confirmation. Export a copy before replacing it or clearing browser data.

## Verification

```sh
npx playwright install chromium
npm run verify
```

`verify` runs lint, unit tests, strict TypeScript, a production build and Playwright against the built site. You can use an installed Chromium by setting `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable. For individual steps use `npm run lint`, `npm test`, `npm run typecheck`, `npm run build` or `npm run test:e2e`. Run `npm run format` to apply the project's Prettier settings.

See the [rebuild blueprint](./VESPER_REVISION_SPEC.md) for the design decisions, migration rules and asset credits.
