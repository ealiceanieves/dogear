import type { Book } from '@/src/config/books';
import { getScrollMetrics, resolveContentScope } from '@/src/lib/scroll';
import type { ReadingPosition } from '@/src/lib/storage';

function resolveScrollTarget(book: Book): Window | Element {
  return book.scrollSelector ? (document.querySelector(book.scrollSelector) ?? window) : window;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitForScrollTarget(book: Book, timeoutMs = 3000): Promise<Window | Element> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const target = resolveScrollTarget(book);
    const metrics = getScrollMetrics(target);
    if (metrics.scrollHeight > metrics.clientHeight) return target;
    await sleep(100);
  }
  return resolveScrollTarget(book);
}

function scrollToTop(target: Window | Element, top: number): void {
  if (target instanceof Element) target.scrollTop = top;
  else target.scrollTo(0, top);
}

function highlight(el: Element): void {
  const node = el as HTMLElement;
  const prevBg = node.style.backgroundColor;
  const prevTransition = node.style.transition;
  node.style.transition = 'background-color 0.3s ease';
  node.style.backgroundColor = 'rgba(250, 204, 21, 0.55)';
  setTimeout(() => {
    node.style.backgroundColor = prevBg;
    setTimeout(() => {
      node.style.transition = prevTransition;
    }, 350);
  }, 2000);
}

function findSnippetElement(scope: ParentNode, snippet: string): Element | null {
  const needle = snippet.trim().slice(0, 40).toLowerCase();
  if (!needle) return null;
  const candidates = scope.querySelectorAll('p, li, td, th, blockquote');
  for (const el of candidates) {
    if (el.textContent?.trim().toLowerCase().includes(needle)) return el;
  }
  return null;
}

// textSnippet is tried first: it points at the exact paragraph nearest the
// viewport at save time, so it lands more precisely than anchorId, which
// only marks the start of that paragraph's *section*. anchorId is the
// fallback for when the text search comes up empty (e.g. the page's content
// changed since the save), and scrollPct is the last resort.
function attemptRestore(book: Book, position: ReadingPosition): Element | null {
  const scrollTarget = resolveScrollTarget(book);
  const scope = resolveContentScope(scrollTarget);
  let landedEl: Element | null = position.textSnippet ? findSnippetElement(scope, position.textSnippet) : null;
  let via = 'textSnippet';

  if (!landedEl && position.anchorId) {
    landedEl = scope.querySelector(`#${CSS.escape(position.anchorId)}`);
    via = 'anchorId';
  }

  if (landedEl) {
    landedEl.scrollIntoView({ block: 'center' });
  } else {
    via = 'scrollPct';
    const metrics = getScrollMetrics(scrollTarget);
    const maxScroll = metrics.scrollHeight - metrics.clientHeight;
    if (maxScroll > 0) {
      scrollToTop(scrollTarget, (position.scrollPct / 100) * maxScroll);
    } else {
      via = 'nothing-to-scroll';
    }
  }

  if (import.meta.env.DEV) {
    console.debug('[Bookmark Reader] restore', { via, position, landedEl });
  }

  return landedEl;
}

export function restorePosition(book: Book, position: ReadingPosition): void {
  const landedEl = attemptRestore(book, position);
  if (landedEl) highlight(landedEl);

  // SPA books (e.g. Tour of Go's Angular app) can re-render and replace the
  // scroll container's DOM node shortly after we restore, resetting scroll
  // back to 0. Re-resolve everything fresh (not the possibly-now-detached
  // references above) and redo the restore once if that looks like it happened.
  setTimeout(() => {
    const scrollTarget = resolveScrollTarget(book);
    const metrics = getScrollMetrics(scrollTarget);
    if (metrics.scrollTop < 2 && metrics.scrollHeight > metrics.clientHeight) {
      const retryEl = attemptRestore(book, position);
      if (retryEl) highlight(retryEl);
    }
  }, 300);
}
