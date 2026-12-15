# Privacy Policy & Disclaimer

**Last updated:** December 2026

Vesper is an open-source, local-first bookmark workspace and Chrome extension (Manifest V3) licensed under the [MIT License](./LICENSE).

---

## 1. Single Purpose

Vesper has one purpose: helping you organize, search, back up, and quickly save your personal bookmarks inside your browser.

---

## 2. Data Storage & Collection

- **No accounts, no backend, no analytics, no ads:** Vesper does not operate a server that stores your bookmarks, browsing history, or personal information.
- **100% local storage (plus optional browser profile sync):** Your pages, boards, links, custom icons, wallpapers, and settings are stored locally in your browser's `localStorage` (`vesper_workspace_v3`). Inside the extension, Vesper also saves a compact, compressed copy of your bookmarks (without heavy custom images, up to ~84 KB) to your browser's built-in `chrome.storage.sync` / `browser.storage.sync` so your bookmarks follow your Chrome, Edge, Brave, or Firefox profile across computers. You can disable this anytime under **Settings -> Backup & Sync -> Browser profile sync**.
- **Optional online site logos:** For websites not included in Vesper's bundled icon catalog or Chrome's local favicon cache, Vesper may request site icons via `https://www.google.com/s2/favicons` or `https://icons.duckduckgo.com` using `referrerPolicy="no-referrer"` (sending only the domain name, never full URLs or page paths). You can disable this anytime under **Settings -> Appearance -> Online site logos** for strict zero-network offline mode.
- **Device sync links (`#sync=`):** Sync links and QR codes store compressed bookmark data strictly inside the URL hash fragment (`#sync=...`), which browsers do not send to web servers.

---

## 3. Chrome Extension Permissions

Vesper requests only the minimum Manifest V3 permissions needed for its features (no `host_permissions` and no `<all_urls>`):

| Permission | Why it is used |
| :--- | :--- |
| `tabs` | Keep a single Vesper tab open and update the toolbar badge when Vesper is open. |
| `activeTab` | Read the active tab's URL and title only when you explicitly click the toolbar button, press `Alt+Shift+V`, or use the right-click menu to save a page. |
| `contextMenus` | Add "Save page to Vesper" and "Save link to Vesper" items to Chrome's right-click menu. |
| `storage` | Save your extension preferences (auto-open on startup, pin tab, optional custom URL). |
| `favicon` | Read site icons from Chrome's local favicon cache without extra network requests. |
| `bookmarks` | Read your Chrome bookmark folders only when you explicitly click **Sync Chrome now** to merge bookmarks into Vesper. |

---

## 4. Chrome Web Store Limited Use Disclosure

The use and transfer of information received from Google APIs and Chrome browser APIs adheres to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-privacy), including the **Limited Use** requirements:

- User data is processed strictly on your device to provide Vesper's bookmark management features.
- User data is never sold, rented, or transferred to third parties, data brokers, or advertising platforms.
- User data is never used for personalized advertising, tracking, creditworthiness, or lending decisions.
- No human reads your bookmark data.

---

## 5. Disclaimer of Warranty & Limitation of Liability

Vesper is free, open-source software provided **"AS IS"**, without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose, accuracy, reliability, or non-infringement.

- **Local data responsibility:** Because Vesper stores your workspace locally in your browser without cloud hosting, data can be lost due to clearing browser data, uninstalling the extension, browser updates, device failure, or software bugs.
- **Regular backups:** You are solely responsible for maintaining backups of your bookmarks. Vesper includes built-in local JSON export and configurable backup reminders under **Settings -> Backup & Sync** to help you keep copies of your data.
- **No liability:** In no event shall the authors or copyright holders be liable for any claim, damages, data loss, or other liability, whether in an action of contract, tort, or otherwise, arising from, out of, or in connection with the software or the use or other dealings in the software.

See the full [MIT License](./LICENSE) for complete legal terms.
