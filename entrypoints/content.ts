import { books } from '@/src/config/books';
import { getAllBooks } from '@/src/lib/custom-books';
import { appendHistory } from '@/src/lib/history';
import { matchBook } from '@/src/lib/match-book';
import { RESTORE_QUERY_PARAM } from '@/src/lib/open-book';
import { restorePosition, waitForScrollTarget } from '@/src/lib/restore';
import { computeScrollPct, findNearestHeadingAndSnippet, getScrollMetrics } from '@/src/lib/scroll';
import { getPosition, setPosition, type ReadingPosition } from '@/src/lib/storage';
import { computeTocProgress } from '@/src/lib/toc-progress';

const SAVE_DEBOUNCE_MS = 2000;
const MIN_MEANINGFUL_SCROLL_PCT = 2;

export default defineContentScript({
  // Intentionally the static books only: WXT resolves `matches` at build
  // time, so a custom book added later can never appear here. Custom-book
  // origins instead get this same compiled script delivered dynamically via
  // src/lib/register-content-script.ts — don't "fix" this by trying to make
  // it dynamic.
  matches: books.flatMap((book) => book.match),
  async main() {
    let saveTimer: ReturnType<typeof setTimeout> | undefined;

    function resolveScrollTarget(book: (typeof books)[number]): Window | Element {
      return book.scrollSelector ? (document.querySelector(book.scrollSelector) ?? window) : window;
    }

    function reportBadge(pct: number) {
      void browser.runtime.sendMessage({ type: 'update-badge', pct }).catch(() => {});
    }

    // Re-resolve everything from the live DOM/URL on every save, rather than
    // caching it at content-script startup: SPA books (e.g. Tour of Go's
    // Angular app) can replace the scroll container's DOM node, or navigate
    // between lessons client-side, after the content script first runs.
    async function capture() {
      const book = matchBook(location.href, await getAllBooks(books));
      if (!book) return;

      const scrollTarget = resolveScrollTarget(book);
      const scrollPct = computeScrollPct(getScrollMetrics(scrollTarget));
      reportBadge(scrollPct);

      const titleEl = book.titleSelector ? document.querySelector(book.titleSelector) : null;
      const chapterTitle = titleEl?.textContent?.trim() || document.title;
      const { anchorId, textSnippet } = findNearestHeadingAndSnippet(scrollTarget);
      const url = location.href;
      const device = /Android/i.test(navigator.userAgent) ? 'android' : 'desktop';

      const existing = await getPosition(book.id);
      if (scrollPct < MIN_MEANINGFUL_SCROLL_PCT && existing && existing.url !== url) return;

      const tocLinks = book.tocSelector
        ? Array.from(document.querySelectorAll<HTMLAnchorElement>(book.tocSelector)).map((a) => a.href)
        : [];
      const tocProgressPct = book.tocSelector ? (computeTocProgress(tocLinks, url) ?? undefined) : undefined;

      const position: ReadingPosition = {
        bookId: book.id,
        url,
        chapterTitle,
        scrollPct,
        anchorId,
        textSnippet,
        tocProgressPct,
        updatedAt: Date.now(),
        device,
      };

      await setPosition(position);
      // Only a real chapter change belongs in history — not every 2s
      // scroll-only save of the same chapter.
      if (!existing || existing.url !== url) {
        await appendHistory(position);
      }
      if (import.meta.env.DEV) {
        console.debug('[Bookmark Reader] saved', position);
      }
    }

    function scheduleCapture() {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(capture, SAVE_DEBOUNCE_MS);
    }

    function flush() {
      clearTimeout(saveTimer);
      void capture();
    }

    // A capture-phase listener on `document` sees scroll events from any
    // descendant scrollable container, not just the window — scroll events
    // don't bubble, but they do propagate through the capture phase, so this
    // one listener covers both window-scroll books and inner-container books
    // (and keeps working even if the page replaces that container's node).
    document.addEventListener('scroll', scheduleCapture, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    window.addEventListener('pagehide', () => {
      flush();
      // Only clear on an actual unload, not on visibilitychange (which also
      // fires for a plain tab-switch-away, where the badge should persist).
      void browser.runtime.sendMessage({ type: 'clear-badge' }).catch(() => {});
    });

    const book = matchBook(location.href, await getAllBooks(books));
    if (book) {
      const scrollTarget = resolveScrollTarget(book);
      reportBadge(computeScrollPct(getScrollMetrics(scrollTarget)));

      const url = new URL(location.href);
      if (url.searchParams.get(RESTORE_QUERY_PARAM) === '1') {
        const position = await getPosition(book.id);
        if (position) {
          await waitForScrollTarget(book);
          restorePosition(book, position);
        }
      }
    }
  },
});
