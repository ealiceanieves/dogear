export interface Book {
  id: 'go-tour' | 'go-docs' | 'rust-book' | string;
  title: string;
  match: string[];
  scrollSelector?: string; // inner scroll container, if not window
  titleSelector?: string; // where the chapter title lives
  // Ordered table-of-contents links for "overall book progress" (see
  // docs/sites.md). Only set where a real multi-page TOC exists — e.g. Go
  // docs is one long page, so there's nothing to walk.
  tocSelector?: string;
  icon: string;
}

export const books: Book[] = [
  {
    id: 'go-tour',
    title: 'A Tour of Go',
    match: ['https://go.dev/tour/*'],
    // The lesson panel scrolls inside its own container; the window doesn't scroll.
    scrollSelector: '.slide-content',
    titleSelector: '.slide-content h2',
    // Angular's table-of-contents directive renders every step of every
    // lesson, in order, as .toc-page a (see docs/sites.md).
    tocSelector: '.toc .toc-page a',
    icon: '/icon/48.png',
  },
  {
    id: 'go-docs',
    title: 'Go docs and tutorials',
    match: ['https://go.dev/doc/*'],
    // Window scrolls; no inner container.
    scrollSelector: undefined,
    titleSelector: 'h1',
    // Single long page, no multi-page TOC to walk — scrollPct already is the
    // overall progress here.
    icon: '/icon/48.png',
  },
  {
    id: 'rust-book',
    title: 'The Rust Programming Language',
    match: ['https://doc.rust-lang.org/book/*'],
    // Window scrolls. The page's <h1> is the sidebar site title, not the
    // chapter title, so the chapter heading is the first <h2> in the content.
    scrollSelector: undefined,
    titleSelector: '#mdbook-content h2:first-of-type',
    // mdBook's sidebar custom element fills its innerHTML with the full,
    // flat, ordered book TOC (see docs/sites.md).
    tocSelector: 'mdbook-sidebar-scrollbox a',
    icon: '/icon/48.png',
  },
];
