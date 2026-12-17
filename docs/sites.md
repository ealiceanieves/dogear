# Site recon (Phase 0)

Findings from inspecting the three book sites live in Chrome (DOM + computed styles), 2026-12-16.

## A Tour of Go — `https://go.dev/tour/moretypes/1`

- **Scroll container**: not the window. The lesson text panel is `.slide-content` (a single `<div class="slide-content ng-binding">` inside `#left-side`). `document.scrollingElement` doesn't scroll at all (`scrollHeight === clientHeight`); only `.slide-content` has `overflow-y: auto` with `scrollHeight > clientHeight`.
- **Title**: `.slide-content h2` — exactly one `<h2>` per step (e.g. `Pointers`), no `id` attribute.
- **Heading ids**: none. There's only the single lesson-title `h2` per page; no sub-headings to anchor on.
- **Implication**: restore should rely on the URL (`/tour/<lesson>/<step>`) plus `scrollPct` of `.slide-content`. `anchorId` restore doesn't apply here — this is the one book where the URL step number already pins the position almost exactly, matching the roadmap's own note.

```ts
scrollSelector: '.slide-content'
titleSelector: '.slide-content h2'
```

## Go docs and tutorials — `https://go.dev/doc/effective_go`

- **Scroll container**: the window. `document.scrollingElement` is `<html>`, `scrollHeight` (47976px) ≫ `clientHeight`; no inner `overflow:auto` container found anywhere on the page.
- **Title**: plain `h1` (`Effective Go`), no `id`.
- **Heading ids**: all of them — 59/59 `h2`/`h3` elements have real `id`s (`introduction`, `formatting`, `names`, …), generated from each section title. Excellent for the `anchorId`-first restore strategy.
- **Implication**: `scrollSelector` is unnecessary (omit it to mean "use window"). `scrollPct` matters most here since it's one very long page, but the heading ids give a solid anchor fallback too.

```ts
scrollSelector: undefined // window scrolls
titleSelector: 'h1'
```

## The Rust Programming Language — `https://doc.rust-lang.org/book/ch08-02-strings.html`

- **Scroll container**: the window (same as Effective Go) — no inner scrollable container.
- **Title — important gotcha**: the page's actual `<h1>` is the *site* title in the sidebar (`<h1 class="menu-title">The Rust Programming Language</h1>`), **not** the chapter title. The real chapter heading is the first `<h2>` inside `<main>` (nested under `#mdbook-content`), e.g. `<h2 id="storing-utf-8-encoded-text-with-strings">Storing UTF-8 Encoded Text with Strings</h2>`. Using `h1` as the roadmap's data model loosely suggested would have grabbed the wrong text — this is exactly the kind of thing Phase 0 recon is supposed to catch.
- **Heading ids**: 12 of 13 `h2`/`h3`/`h4` elements have ids matching their slugified text (`defining-strings`, `creating-a-new-string`, `updating-a-string`, `appending-with-push_str-or-push`, …). The one exception is a hidden `h2` ("Keyboard shortcuts") belonging to mdBook's help dialog, not page content — harmless to ignore.
- **Implication**: anchor-first restore works well here too, just make sure `anchorId` lookups skip the keyboard-shortcuts dialog (e.g. by scoping queries to `#mdbook-content`).

```ts
scrollSelector: undefined // window scrolls
titleSelector: '#mdbook-content h2:first-of-type'
```

## Summary table

| Book | Scroll container | Title selector | Heading ids? |
| --- | --- | --- | --- |
| Tour of Go | `.slide-content` | `.slide-content h2` | None (single title per step) |
| Go docs (Effective Go) | window | `h1` | Yes, 59/59 |
| Rust book | window | `#mdbook-content h2:first-of-type` | Yes, 12/13 (one unrelated exception) |

## TOC recon for Phase 6 "overall book progress" (2026-12-17)

Both of these were confirmed by fetching the actual client-side template/script
source the site serves (not executed live in a browser — claude-in-chrome wasn't
available for this session — but the exact markup the page's own JS produces, read
directly rather than guessed).

### Rust book

The sidebar (`<mdbook-sidebar-scrollbox class="sidebar-scrollbox"></mdbook-sidebar-scrollbox>`)
is empty in the server-rendered HTML; it's filled in by a small script
(`toc-<hash>.js`, fetched live from `https://doc.rust-lang.org/book/toc-0e4ce700.js`
on 2026-12-17) that sets `this.innerHTML` directly — light DOM, no shadow root, so a
normal `querySelectorAll` reaches it fine. That innerHTML is one flat ordered list of
every page in the book (title page, foreword, intro, all chapters and
sub-sections, appendices), each as `<li class="chapter-item ..."><a href="...">`. The
script also marks the current page's link with an `active` class, but this
project's restore/progress code always matches by URL rather than a DOM class, so
that's just incidental confirmation, not what's used.

```ts
tocSelector: 'mdbook-sidebar-scrollbox a'
```

### Tour of Go

The whole page is an Angular 1.x app (`ng-app="tour"`); the body only has
`<div table-of-contents></div>` (a sibling of the route-swapped `<div ng-view>`, so
it persists across lesson/step navigation, not destroyed per-route) plus a
`table-of-contents-button` toggle. Its directive (`tour/script.js`, function
`tableOfContents`) points at `templateUrl: '/tour/static/partials/toc.html'`, whose
actual content (fetched live, same date) is:

```html
<div class="toc"><ul>
  <li class="toc-module" ng-repeat="m in toc.modules">...
    <ul><li class="toc-lesson" ng-repeat="l in m.lessons">...
      <ul><li class="toc-page" ng-repeat="p in m.lesson[l].Pages">
        <a href="/tour/{{l}}/{{$index+1}}">{{p.Title}}</a>
      </li></ul>
    </li></ul>
  </li>
</ul></div>
```

Flattened via `querySelectorAll`, this is every step of every lesson across the
entire tour, in document order — a true "step N of the whole tour" progress, which
is more informative than per-lesson scroll (lessons are often one short screen).

```ts
tocSelector: '.toc .toc-page a'
```

### Go docs (Effective Go)

Unchanged from the Phase 0 finding above: one long page, no multi-page TOC to walk.
`tocSelector` is intentionally left unset for this book — `scrollPct` already is
"overall progress" here, and a TOC-based bar would add no information.
