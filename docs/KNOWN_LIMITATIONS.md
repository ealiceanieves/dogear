# Known limitations

Current behavior worth knowing about — some by design, some tracked as
follow-up work in `book_reader_roadmap.md`'s Phase 7+ section (linked
below where that applies). This is about *today's* actual behavior, not a
wishlist — see the roadmap for planned fixes.

## By design, not going to change

- **Sync is per-browser, not cross-browser.** Chrome's `storage.sync` only
  syncs between Chrome profiles signed into the same account; Firefox's
  only syncs between Firefox profiles. Reading the same book in Chrome and
  Firefox keeps two independent positions — there's no backend to unify
  them (see the roadmap's original scope and the "Laravel sync API" future
  idea).
- **Custom books don't follow you across devices automatically.** They're
  stored in `local` storage only, never synced — a granted host permission
  isn't synced either, so a synced book list could reference an origin
  with no actual permission on another device. Use export/import
  (`src/lib/export-import.ts`) to move them manually; you'll need to
  re-grant the permission on the other device.
- **No accounts, no backend, nothing leaves the browser.** This is the
  whole point of the project, not a gap — see `README.md`'s Privacy
  section.
- **Highlight-on-restore doesn't always happen.** The yellow flash
  (`src/lib/restore.ts`) only fires when restore lands via a matched
  `textSnippet` or `anchorId` — pages with no heading `id`s and no
  re-findable paragraph text (Tour of Go has neither, by design per
  `docs/sites.md`'s Phase 0 recon) fall back to a plain percentage-based
  scroll with nothing specific to highlight. This is graceful degradation,
  not a bug, and can't fully be "fixed" for a page that genuinely has no
  stable anchors.
- **Firefox requires signing for a permanent install.** A temporary
  add-on (`Load Temporary Add-on`, or `web-ext run`) is removed every time
  Firefox restarts — that's Firefox's unsigned-extension policy, not
  something this project can work around. See
  `docs/DEVELOPMENT.md`'s signing walkthrough.

## Current gaps (tracked in the roadmap)

- **No TOC-based "overall progress" for custom books** — only the three
  built-in books get a `tocSelector`; the add-book form doesn't offer one.
  Custom books get last-position and history only.
- **History is capped at 10 entries per book**, oldest silently dropped
  (`MAX_HISTORY` in `src/lib/history.ts`) — a storage-size tradeoff, not
  configurable yet.
- **No editing an existing custom book** — fixing a typo'd selector means
  deleting and re-adding it. Roadmap Phase 8.
- **No duplicate-pattern guard** — adding two custom books whose match
  patterns overlap the same pages silently registers two content scripts
  against them. Roadmap Phase 8.
- **Storage write failures are silent in production.** If both the sync
  and local writes fail (e.g. quota exceeded), `setPosition`
  (`src/lib/storage.ts`) drops the save with only a dev-build console
  warning — a real user would see "it stopped working" with no signal.
  Roadmap Phase 9.
- **Import has no confirmation and replaces history outright.**
  `applyImport` (`src/lib/export-import.ts`) overwrites current positions
  (newest-`updatedAt`-wins, same as normal sync conflict resolution) but
  **replaces** history per book rather than merging it — restoring an old
  backup can lose newer history with no warning first. Roadmap Phase 9.
- **CI only builds and tests the Chrome target.** Three real Firefox-only
  bugs this project hit (see `docs/DEVELOPMENT.md`'s gotchas list) were
  found by manual testing, not CI. Roadmap Phase 7.
- **The options page's custom-book flow has no e2e test at all** — not
  even up to the native permission prompt. Roadmap Phase 7.

## Platform / tooling constraints

- **Playwright can't drive a native browser permission prompt** — it's
  browser-chrome UI, not page content. `permissions.request()` flows can
  only ever be e2e-tested up to that call (stubbed), never through an
  actual grant/deny. See `docs/DEVELOPMENT.md`'s Testing section.
- **`npm run dev:firefox-android` can target the wrong browser** if a test
  phone has both Firefox and Chrome debuggable over ADB at once — `web-ext`
  picked Chrome's runner during this project's own testing and failed with
  a manifest-version error. Workaround documented in
  `docs/DEVELOPMENT.md`'s Firefox Android section (run `web-ext` directly
  with `--firefox-apk org.mozilla.firefox`).
- **A freshly-added custom book's injection into already-open tabs is
  best-effort.** `injectIntoOpenTabs` (`src/lib/register-content-script.ts`)
  swallows per-tab errors silently (e.g. a tab navigating away mid-attempt)
  — if it fails, that one tab just won't track until reloaded, with no
  user-visible notice.
- **Match patterns are only as good as what the user types.**
  `normalizeMatchPattern` fixes the specific "missing wildcard excludes
  the bare page" gotcha found during testing, but doesn't validate that a
  pattern is otherwise sensible or appropriately scoped — the browser's
  own permission prompt is the only real guardrail.
