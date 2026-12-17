function normalizeForCompare(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, '');
  } catch {
    return url;
  }
}

// Pure so it's testable without a DOM: the content script is responsible for
// turning book.tocSelector into the ordered `tocLinks` href list.
export function computeTocProgress(tocLinks: string[], currentUrl: string): number | null {
  if (tocLinks.length === 0) return null;

  const target = normalizeForCompare(currentUrl);
  const index = tocLinks.findIndex((link) => normalizeForCompare(link) === target);
  if (index === -1) return null;
  if (tocLinks.length === 1) return 0;

  return Math.round((index / (tocLinks.length - 1)) * 100);
}
