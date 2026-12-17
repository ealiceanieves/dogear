# Developer manual

Internals, build targets, and the cross-browser gotchas this project has
already run into — read this before changing anything that touches
manifests, permissions, or content-script delivery.

## Stack

WXT (Manifest V3, Vue 3 `<script setup>`, TypeScript strict, Tailwind).
Storage is `browser.storage.sync` with a `storage.local` fallback — no
backend, nothing leaves the browser. Unit tests: Vitest. End-to-end: 
Playwright, with the built extension loaded in Chromium.

## Project layout

```
entrypoints/
  background.ts       service worker: badge messages, Alt+Shift+R command,
                       re-registers custom-book content scripts on startup
  content.ts           the one content script: capture + restore, static
                       `matches` built from src/config/books.ts
  popup/App.vue        toolbar popup: one card per book with a saved position
  options/App.vue       add/remove custom books, per-book history, export/import

src/config/books.ts    Book interface + the 3 built-in books
src/lib/
  storage.ts            ReadingPosition model, get/set/clearPosition
  custom-books.ts        user-added books: CRUD, getAllBooks() merge,
                          generateBookId, normalizeMatchPattern
  register-content-script.ts  dynamic content-script delivery for custom books
  history.ts             per-book history (last 10 chapters)
  toc-progress.ts         "X% of book" from a site's own table of contents
  export-import.ts        JSON backup/restore
  match-book.ts           URL -> Book matching (glob-to-regex)
  positions.ts            all books' latest positions, newest first
  restore.ts              anchorId -> textSnippet -> scrollPct restore cascade
  open-book.ts            opens a book's URL in the current or a new tab
  scroll.ts               scroll % math, nearest-heading/snippet detection
  time.ts                 relative-time formatting

docs/sites.md            live recon notes for each site's real DOM (scroll
                          container, title/TOC selectors) — update this,
                          don't guess, whenever a book's selectors change
```

## Data model

```ts
// src/config/books.ts
interface Book {
  id: string;
  title: string;
  match: string[];          // ['https://doc.rust-lang.org/book/*']
  scrollSelector?: string;  // inner scroll container, if not window
  titleSelector?: string;   // where the chapter title lives
  tocSelector?: string;     // ordered <a> links for "overall progress"
  icon: string;
}

// src/lib/storage.ts
interface ReadingPosition {
  bookId: string;
  url: string;
  chapterTitle: string;
  scrollPct: number;        // 0-100
  anchorId?: string;        // nearest heading id above the viewport
  textSnippet?: string;     // first ~80 chars of that paragraph, fallback
  tocProgressPct?: number;  // position within tocSelector's ordered links
  updatedAt: number;
  device?: 'desktop' | 'android';
}
```

Each book's position is stored under `pos:<bookId>` in both `sync` and
`local` storage areas; the newest `updatedAt` wins on read. History is the
same shape, capped at 10 entries per book under `history:<bookId>`, deduped
by URL. Custom books (added via the options page) live in `local` storage
only — permission grants aren't synced across profiles/browsers, so a
synced book list could reference an origin with no actual permission on
another device.

## Build targets

| Command | Target | Manifest version |
| --- | --- | --- |
| `npm run dev` / `build` | Chrome | MV3 |
| `npm run dev:firefox` / `build:firefox` | Firefox desktop | MV2 |
| `npm run dev:firefox-android` / `build:firefox-android` | Firefox Android | MV2 (forced via `--mv2`) |

`wxt.config.ts`'s `manifest` field is a function of `env.manifestVersion`
specifically because of gotcha #1 below — don't flatten it back into a
plain object without re-reading that section.

## Custom books: how a user-added site actually gets tracked

The content script's `matches` array is resolved by WXT at **build time**
from the static `books` list — a book added later through the options page
can never be in it. Instead:

1. The options page calls `browser.permissions.request({ origins: [...] })`
   for the specific pattern the user entered (narrow grant, even though the
   manifest optionally allows requesting any origin — see gotcha #1).
2. On grant, `registerBookContentScript()` reads the **already-built**
   content script's file list straight off `browser.runtime.getManifest()`
   and calls `browser.scripting.registerContentScripts()` with the new
   book's `match` patterns. One code path covers all three build targets:
   Firefox supports `scripting` under MV2 too (since Firefox 102), unlike
   Chrome, which restricts it to MV3.
3. `injectIntoOpenTabs()` immediately runs that same script into any
   already-open tab matching the new pattern, so it works without a reload.
4. `entrypoints/content.ts` merges `books` (static) with
   `getCustomBooks()` (storage) before every `matchBook()` call, so the
   dynamically-delivered copy of the script recognizes the book it's
   running on.
5. `background.ts` re-registers every stored custom book on
   `runtime.onStartup`/`onInstalled`, since dynamic registrations aren't
   guaranteed to persist across restarts on every build target.

## Cross-browser gotchas found by live testing (not guessed)

These were each found by actually running the extension in the named
browser, not by reading the spec — if you touch the related code, test in
that browser again rather than assuming the fix generalizes.

1. **`optional_permissions` vs `optional_host_permissions`.** Chrome MV3
   validates `optional_permissions` against a closed list of named
   permissions and warns `Permission '*://*/*' is unknown` if a host
   pattern ends up there; the host-pattern equivalent for MV3 is
   `optional_host_permissions`. MV2 (both Firefox builds here) has no such
   split — host patterns go directly under `optional_permissions`. `wxt.config.ts`
   declares only one of the two, chosen by `env.manifestVersion`, never both.
2. **`browser.runtime.getManifest()` path format differs.** Chrome returns
   content-script file paths as written (relative, e.g.
   `content-scripts/content.js`); Firefox returns them as fully-resolved
   `moz-extension://<uuid>/...` URLs. `scripting.registerContentScripts`
   and `executeScript` both require a relative path and reject Firefox's
   form with `must be a relative URL`. `toRelativePath()` in
   `register-content-script.ts` strips the origin back off when present —
   don't read `getManifest()` paths directly anywhere else without going
   through it.
3. **Match-pattern trailing-slash gotcha.** A pattern like
   `https://site.com/docs/*` requires a literal `/` immediately before the
   wildcard, so it never matches the bare `https://site.com/docs` page
   itself (no trailing slash) — only nested pages under it.
   `normalizeMatchPattern()` appends `*` directly (no forced slash) when
   the input already has a real path, so both the index page and nested
   ones match. This bit a real site (`laravel.com/rust/docs`) during
   testing — the custom book silently never matched its own landing page
   until this was fixed.
4. **Don't let one failed side-effect block the whole operation.** The
   add/remove-book handlers in `entrypoints/options/App.vue` each do
   several things (permission call, storage write, content-script
   (un)registration, local UI state update). Wrap only the step that can
   legitimately fail for reasons the user can't control (permission
   revoke, invalid pattern) in its own try/catch with a specific message —
   never let one such failure silently abort cleanup steps after it (that
   previously made "Remove" appear to do nothing on Firefox).

## TOC-based "overall progress"

`Book.tocSelector` points at the ordered `<a>` elements of a site's real
table of contents; `computeTocProgress()` (pure, in `toc-progress.ts`)
finds the current URL's index in that list and turns it into a percentage.
Selectors for the built-in books were derived by fetching the sites' actual
served JS/template source (not guessed) — see `docs/sites.md` for exactly
how and why each selector is what it is. Before changing or adding one,
recon the real site first the same way; don't assume a plausible-looking
selector is correct.

Go docs intentionally has no `tocSelector` — it's a single long page, so
`scrollPct` already is the overall progress. Custom books added via the
options page never get a `tocSelector` (the add form doesn't offer one) —
they get last-position and history only.

## Testing

```bash
npm run typecheck && npm test   # after every change — see CLAUDE.md
npm run e2e                     # Playwright, loads the built Chromium extension
```

Playwright can't drive a native browser permission prompt (that's
browser-chrome UI, not page content), so `permissions.request()` flows for
custom books are not covered end-to-end — only up to that call. Exercise
the actual add-a-book flow manually in each browser after touching
`register-content-script.ts` or the options page.

Manual checklist (run after any change touching capture/restore, and
before a release):

- Rust book: scroll to the middle of a chapter, close the browser, reopen,
  click the popup card, land on the same section.
- Go Tour: move from step 3 to step 7, the card shows step 7.
- Same book open in two tabs: newest scroll wins, no flicker.
- Opening chapter 1 briefly without scrolling doesn't wipe chapter 9's
  saved position (`MIN_MEANINGFUL_SCROLL_PCT` guard in `content.ts`).
- Add a custom book from the options page, visit it, confirm it appears in
  the popup and its history.
- Firefox: the same flows, since several of the gotchas above only surface
  there.

## Firefox Android

`npm run dev:firefox-android` wraps `web-ext run -t firefox-android`, which
auto-detects a debuggable browser over ADB. If the test phone has **both**
Firefox and Chrome with USB debugging enabled, `web-ext` can pick the wrong
one and fail with `Cannot install extension because it uses an unsupported
manifest version` (it picked Chrome's runner). WXT's `webExt` config field
has no pass-through for web-ext's Android-disambiguation flags, so when
that happens, run `web-ext` directly instead:

```bash
npm run build:firefox-android
adb devices                     # get the device id
npx web-ext run \
  --source-dir .output/firefox-android-mv2 \
  --target firefox-android \
  --firefox-apk org.mozilla.firefox \
  --adb-device <device-id>
```

(ADB ships with Android Studio's SDK; if it's not on PATH, it's typically
at `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe`.)

## Releasing / signing for Firefox

Chrome's unpacked install (`Load unpacked`) already persists across
restarts as long as Developer mode stays on — no further steps needed there
for personal use. Firefox requires every add-on to be signed by Mozilla,
even for private, never-published use; a temporary add-on (`Load Temporary
Add-on`, or `web-ext run`) is removed every time Firefox restarts.

1. `npm run zip:firefox` — produces `.output/dogear-<version>-firefox.zip`
   (the build to upload) and `.output/dogear-<version>-sources.zip` (source
   code, since the submitted build is bundled/minified and Mozilla's review
   may ask for it).
2. Create a free account at <https://addons.mozilla.org/developers/>.
3. **Submit a New Add-on** → distribution: **"On your own"** (unlisted —
   skips public review/listing, just signs it for private use).
4. Upload the `-firefox.zip`; attach the `-sources.zip` if prompted — the
   submission form asks whether the build uses a minifier/bundler (yes,
   Vite does both); include step-by-step build instructions (`Node 20+`,
   `npm install`, `npm run build:firefox`) in the reviewer notes so it can
   be reproduced from the source zip.
5. Once validated and signed, download the resulting `.xpi`.
6. Install it:
   - Desktop: drag the `.xpi` into Firefox, or `about:addons` → gear icon
     → **Install Add-on From File**.
   - Android: get the same `.xpi` onto the phone (download link, or
     `adb push` + open from Files) and tap it.

The same signed `.xpi` works on both desktop and Android — `wxt.config.ts`
already declares `browser_specific_settings.gecko_android` for this.

> **Gotcha #5**: AMO rejects any *new* submission with "The
> `data_collection_permissions` property is missing" (a Mozilla policy
> added November 2025 — existing, already-signed add-ons are exempt, but a
> first-time submission isn't). `wxt.config.ts`'s
> `browser_specific_settings.gecko.data_collection_permissions` already
> declares `{ required: ['none'] }`, which is accurate since Dogear sends
> nothing anywhere — if this error resurfaces, that key either got removed
> or Mozilla's schema changed again.

## Releasing an update

1. Bump `version` in `package.json` — WXT reads it into every
   `manifest.json`, and AMO rejects an update with the same or a lower
   version number than what's already signed.
2. `npm run typecheck && npm test && npm run e2e`.
3. **Chrome**: `npm run build`, then click **Reload** on the extension
   card in `chrome://extensions` (it's loaded unpacked, not published to
   the Chrome Web Store, so there's no upload step).
4. **Firefox**: `npm run build:firefox && npm run zip:firefox`, then on the
   add-on's page in the AMO Developer Hub use **Upload New Version** (not
   "Submit a New Add-on," which is first-submission only) — same source-zip
   and reviewer-notes steps as the initial submission above.
5. **Firefox Android**: same new signed `.xpi` as desktop; reinstall it on
   the phone.

AMO-signed add-ons (including unlisted ones) update automatically through
Firefox's normal add-on update check, but verify manually (check the
version under `about:addons`) for at least the first couple of releases
rather than assuming it updated silently.
