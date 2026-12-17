export interface ScrollMetrics {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
}

export function computeScrollPct({ scrollTop, scrollHeight, clientHeight }: ScrollMetrics): number {
  const maxScroll = scrollHeight - clientHeight;
  if (maxScroll <= 0) return 0; // page/container doesn't overflow its viewport
  const pct = (scrollTop / maxScroll) * 100;
  return Math.min(100, Math.max(0, pct));
}

export function getScrollMetrics(target: Window | Element): ScrollMetrics {
  if (target instanceof Element) {
    return {
      scrollTop: target.scrollTop,
      scrollHeight: target.scrollHeight,
      clientHeight: target.clientHeight,
    };
  }
  const el = document.scrollingElement ?? document.documentElement;
  return {
    scrollTop: el.scrollTop,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  };
}

export interface NearestHeading {
  anchorId?: string;
  textSnippet?: string;
}

// For window-scroll books, scope heading/text scans to <main> (falling back
// to <body>) rather than the whole document — pages like Effective Go and
// the Rust book have a persistent sidebar nav full of <li>s that would
// otherwise get mistaken for the nearest content block.
export function resolveContentScope(target: Window | Element): ParentNode {
  if (target instanceof Element) return target;
  return document.querySelector('main') ?? document.body;
}

function nearestAtOrAbove(elements: Element[], viewportTop: number): Element | null {
  let nearest: Element | null = null;
  for (const el of elements) {
    if (el.getBoundingClientRect().top <= viewportTop + 10) {
      nearest = el;
    } else {
      break;
    }
  }
  return nearest;
}

export function findNearestHeadingAndSnippet(target: Window | Element): NearestHeading {
  const scope = resolveContentScope(target);
  const viewportTop = target instanceof Element ? target.getBoundingClientRect().top : 0;

  const heading = nearestAtOrAbove(Array.from(scope.querySelectorAll('h1, h2, h3, h4, h5, h6')), viewportTop);

  // Independent of the heading: the text block (paragraph/list item/etc.)
  // nearest the viewport top, so restore can land on the exact paragraph
  // the user was reading rather than just the start of its section.
  const block = nearestAtOrAbove(
    Array.from(scope.querySelectorAll('p, li, td, th, blockquote')),
    viewportTop,
  );
  const blockText = block?.textContent?.trim();

  return {
    anchorId: heading && heading.id ? heading.id : undefined,
    textSnippet: blockText ? blockText.slice(0, 80) : undefined,
  };
}
