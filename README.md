# Vesper

Vesper is a personal, local-first bookmark dashboard for a browser start page. Each page holds boards of links. You can drag a board by its header, move links between boards, or use the editors to move items across pages. The starter collection appears only when there is no saved workspace or you choose to reset.

This is a personal learning project by Ori Stern, inspired by **LumiList – Smart Bookmark Manager**. It is intended for experimentation and private use.

![Vesper showing the Home dashboard with six boards](./docs/preview.jpg)

[See the mobile layout](./docs/mobile.jpg)

## Run locally

Use Node 24 and npm. The test runner uses Node's built-in TypeScript support.

```sh
npm ci
npm run dev
```

On Windows systems where PowerShell blocks npm scripts, use `npm.cmd` and `npx.cmd`. The production build is a static site in `dist/`. Serve it at the origin root.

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

The default workspace loads its font, scenery and common site icons locally. You can keep editing an open page without connectivity. A fresh load needs the site to be available. Vesper uses a custom logo if one is saved, then checks its local library for the website or a matching parent domain. Unknown sites show initials unless you enable **Settings → Look up missing icons**. That option sends saved domains to Google for missing icons. Privacy blur suspends lookups. Editing an unsaved address never sends it to Google. A custom wallpaper loads from the HTTPS host you enter.

Privacy blur visually hides link details until you hover or focus them. In the command palette, use the arrow keys to reveal the selected link. The browser still stores readable data. JSON backups include URLs, notes, settings and any custom wallpaper address. Keep them private.

**Settings → Backup and restore** exports the full workspace, previews a Vesper or LumiList backup, or resets to the starter collection. A restore replaces the current workspace after confirmation. Export a copy before replacing it or clearing browser data.

## Verification

```sh
npx playwright install chromium
npm run verify
```

`verify` runs lint, unit tests, strict TypeScript, a production build and Playwright against the built site. You can use an installed Chromium by setting `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable. For individual steps use `npm run lint`, `npm test`, `npm run typecheck`, `npm run build` or `npm run test:e2e`. Run `npm run format` to apply the project's Prettier settings.

See the [rebuild blueprint](./VESPER_REVISION_SPEC.md) for the design decisions, migration rules and asset credits.
