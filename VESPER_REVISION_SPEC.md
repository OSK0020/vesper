# Vesper rebuild blueprint

## Product scope

Vesper is one React application at `/`. Pages are saved collections selected by tabs. The workspace, search results, command palette and edit, settings, backup and sharing dialogs run in the browser. There is no application server, sign-in or remote database.

| Audit finding | Rebuild decision |
| --- | --- |
| Page names came from link rows, so empty pages vanished. An empty saved collection repopulated on reload. | Store pages, boards and links as an ordered tree. Save the active page and an explicit empty state. |
| Deletes matched URLs and board actions matched names across pages. | Identify entities by stable IDs. Allow duplicate URLs and scope board names to their page. Confirm deletes and offer undo. |
| The search field opened a dialog on focus and could not filter the page. | Separate in-page filtering from global commands. Both search link titles, URLs and notes. |
| Hover-only actions and independently managed overlays were difficult to use with touch and keyboards. | Use one native modal at a time, restore focus and provide explicit edit controls. Offer one through four board columns and a list view. |
| Local state and JSON imports had divergent validation. Some storage failures were silent. | Decode at the boundary, preview imports, persist the whole workspace in one write and warn when changes cannot be saved. |
| The hero used space for promotional copy. Glass settings lacked a working visual change. | Give the header a local clock and search. Use a dusk landscape, selectable card finishes and reduced-motion support. Keep board controls stationary during drag. |
| The build skipped TypeScript and no browser tests covered existing behavior. | Type-check source, tests and config at build time. Exercise production output with Playwright. |

## Code map

- `src/workspace/model.ts` defines the workspace and validates colors, columns and HTTP(S) addresses. `operations.ts` owns edits and ordering. `search.ts` produces page results in display order.
- `src/workspace/codec.ts` and `storage.ts` handle import, export and browser persistence. `sample.ts` supplies new-workspace data.
- `src/workspace/useDashboard.ts` coordinates navigation, panels, history, warnings and cross-tab updates.
- `src/features/` contains the workspace, editors, drag interactions, palette, settings, backup and share card. `src/ui/` contains the shared dialog, icon rendering and download utility.
- `src/styles/theme.css` defines the daisyUI theme and Tailwind tokens for type, color, spacing, corners, shadows and motion. `src/index.css` loads the component styles and global interaction rules. Tailwind scans the application shell, features and shared UI.
- The TypeScript project checks all source files, tests and tooling with strict optional properties, indexed access, overrides and return paths. Oxlint rejects explicit `any` and non-null assertions.
- `tests/` covers the model, ordering, search, serialization and migration. `tests/e2e/` covers real browser interactions, including touch emulation.

## Compatibility

- Legacy storage reads `vesper_bookmarks_data`, `vesper_boards_meta`, `vesper_glass_mode` and `vesper_brightness_mode`.
- Early backups use `importedBookmarks` with optional `importedBoardsMeta` and `importedPreferences`. Version 2 uses `bookmarks` and `customBoardsMeta`. Deleted and trashed links stay excluded.
- LumiList portability files import active links in page, column, board and bookmark order. Empty placeholder entries are ignored.
- Version 3 exports the whole tree and preferences. Invalid structures and unsupported URL schemes fail before replacement. Old clients cannot read the new format.
- An idle tab follows changes from another tab. An editing tab keeps its draft in memory and warns before a stale copy can overwrite newer saved work.

## Visual system

Board headers echo the dusk scene with a layered mountain silhouette and a constellation shaded by the saved accent. Boards with a generic folder icon use their stable IDs to vary the star pattern. The editor previews the icon and color together before saving.

Board container queries stack the site name and domain when individual cards get narrow. At tablet widths, multi-column layouts flow into two balanced columns without splitting a card or rewriting its stored position. Small vector logos stay inline. Raster and larger vector logos load from local assets as they enter the viewport.

`useBoardMotion` records positions around view changes and drops. It animates visible items using transforms and opacity through the browser’s Web Animations API. The active view indicator slides between grid and list. Hover highlights stay inside board boundaries so drag targets stay in place. Reduced motion removes animations, and touch layouts keep edit buttons visible. The board editor uses a single Tab stop for each group of choices and supports arrow navigation.

## Local assets

[Inter](./public/Inter-LICENSE.txt) is bundled via Fontsource under the SIL Open Font License. UI icons come from Lucide. Site marks in `src/assets/brands/` identify their respective services. Vector marks come from the sites themselves, [SVG Logos](https://icon-sets.iconify.design/logos/) via Iconify and [Simple Icons](https://simpleicons.org/) for NextUI. Some marks have contrast adjustments for dark backgrounds. Raster icons come from the sites’ public favicon files, Google Workspace icons on gstatic.com, and the Google favicon service. The education shortcuts use a locally drawn graduation cap for HaMakpetza and an open book from the Ministry of Education portal for Students.

The built-in image generator produced the original wallpaper. The app serves its WebP version at [public/dusk.webp](./public/dusk.webp). Night and Ocean use CSS filters.

<details>
<summary>Wallpaper generation prompt</summary>

Use case: stylized-concept. A beautiful ultra-wide panoramic 2.6:1 edge-to-edge wallpaper illustration for a relaxing productivity app. Artwork alone, absolutely NO text, no UI, no typography. Looking across layers of alpine mountains and pine forests receding into hazy violet mist at late dusk. Lyrical atmospheric hand-painted digital scenery, expressive clean stylized silhouettes, premium illustrated indie adventure game landscape, delicate brushwork in the sky, subtle paper grain. Top 25% of sky is deep midnight navy indigo scattered with a few fine glinting stars, shifting smoothly to soft periwnkle purple, dusty mauve then radiant peach pink along the horizon. Wispy streaks of painterly pink clouds lit from below, mainly on the far left and far right edges. One small luminous cream full moon with subtle halo hanging slightly ABOVE the mountain skyline on the far RIGHT at x=79% y=32%, diameter just 4% of the image width. A tiny trail of 4 silhouetted soaring birds on the left. Middle of image at x=50% must be calm open violet twilight sky. The horizon is HALF WAY down the image. Dark beautifully detailed mountain silhouettes frame BOTH sides rising to peaks around y=40% at the sides, descending towards the center at y=62%; subtle pale pink light on some edges, layers of distant lavender hills disappearing into the hazy horizon, rich depth and perspective. Silhouettes of craggy conifer trees at edges, deep inky blue foreground forest fills the entire bottom 30% of image fading to solid very dark navy. Peaceful, vivid, enchanting and cinematic. No buildings, no people, no signs, no borders, no icons, no lettering, no watermark, no planets or extra moons.

</details>
