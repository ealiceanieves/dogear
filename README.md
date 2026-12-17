# Dogear

If you read technical docs and tutorials across a dozen browser tabs and
sessions, you've lost your place in one more times than you'd like to
admit. Dogear fixes that: it quietly remembers exactly where you stopped —
which chapter, which paragraph, how far scrolled — and gets you back there
in one click. Like Kindle's "last page read," but for the web.

It works out of the box on:

- [A Tour of Go](https://go.dev/tour/)
- [Go docs and tutorials](https://go.dev/doc/) (e.g. *Effective Go*)
- [The Rust Programming Language](https://doc.rust-lang.org/book/) (the Rust book)

...and you can add any other tutorial or doc site yourself from the
options page — no code, just a title and a URL pattern.

## Features

- **Automatic** — saves as you scroll, no buttons to click
- **Precise restore** — lands on the actual paragraph you were reading,
  not just the top of the page, with a brief highlight so you know where
  you are
- **One-click "Continue reading"** — a popup card per book, or
  `Alt+Shift+R` to jump straight to the last one you read
- **Add your own books** — track any site, with the same restore
  precision, via a simple options-page form
- **History** — the last 10 chapters you read per book, so you can jump
  back further than just "where I left off"
- **Overall progress** — "43% of book," computed from the site's own
  table of contents, for books that have one
- **Export/import** — back up everything as a single JSON file
- **Works everywhere** — Chrome, Firefox desktop, and Firefox for Android,
  all from one codebase

## Install

### Chrome

1. `npm install && npm run build`
2. Open `chrome://extensions`, enable **Developer mode**
3. Click **Load unpacked**, select `.output/chrome-mv3`

This stays installed across browser restarts as long as the folder isn't
moved and Developer mode stays on.

### Firefox (desktop or Android)

Firefox requires signing for a permanent install — see
[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md#releasing--signing-for-firefox)
for the full signing walkthrough. For quick local testing instead:

- Desktop: `npm run build:firefox`, then load
  `.output/firefox-mv2/manifest.json` as a temporary add-on via
  `about:debugging#/runtime/this-firefox` (removed on restart)
- Android: see [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md#firefox-android)

## Develop

```bash
npm install
npm run dev            # Chrome, with hot reload
npm run dev:firefox    # Firefox desktop
npm run typecheck && npm test   # after any change
npm run e2e             # Playwright, builds first
```

See [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md) for architecture, the data
model, cross-browser gotchas found along the way, and the full release
process. See [`docs/KNOWN_LIMITATIONS.md`](docs/KNOWN_LIMITATIONS.md) for
what's intentionally out of scope versus what's just not built yet.

## Privacy

No backend, no analytics. Everything is stored in the browser's own
`storage.sync` (falling back to `storage.local`), which only syncs between
your own browser profiles. Nothing leaves the browser.
