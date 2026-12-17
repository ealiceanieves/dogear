import { storage } from '#imports';

import type { Book } from '@/src/config/books';

// Custom books live in local storage only, never synced: a granted
// permission (browser.permissions) is never synced either, so a custom book
// synced to another device/profile would show up there with no permission
// to actually run its content script.
const customBooksItem = storage.defineItem<Book[]>('local:custom-books', {
  fallback: [],
});

export async function getCustomBooks(): Promise<Book[]> {
  return customBooksItem.getValue();
}

export async function addCustomBook(book: Book): Promise<void> {
  const current = await getCustomBooks();
  await customBooksItem.setValue([...current.filter((b) => b.id !== book.id), book]);
}

export async function removeCustomBook(id: string): Promise<void> {
  const current = await getCustomBooks();
  await customBooksItem.setValue(current.filter((b) => b.id !== id));
}

export async function getAllBooks(staticBooks: Book[]): Promise<Book[]> {
  return [...staticBooks, ...(await getCustomBooks())];
}

export function generateBookId(title: string, existingIds: string[]): string {
  const slug = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = slug || 'custom-book';

  if (!existingIds.includes(base)) return base;

  let suffix = 2;
  while (existingIds.includes(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}

// A pattern with no wildcard anchors to one exact URL (matchesPattern builds
// a fully-anchored regex from it), which defeats the point for a multi-page
// book — so a bare path gets a trailing wildcard. When there's an actual
// path, '*' is appended directly with no forced '/' first: a pattern like
// ".../docs/*" requires a literal '/' right after "docs" before anything can
// match, so it would exclude the bare ".../docs" page itself (confirmed
// live, 2026-12-17, against a real site whose index page has no trailing
// slash) — ".../docs*" covers both that page and every nested one. A bare
// origin with no path at all still needs the forced '/' first, since a
// match pattern's path component must start with one.
export function normalizeMatchPattern(pattern: string): string {
  if (pattern.includes('*')) return pattern;

  try {
    const { pathname } = new URL(pattern);
    if (pathname === '/' || pathname === '') {
      return pattern.endsWith('/') ? `${pattern}*` : `${pattern}/*`;
    }
  } catch {
    // Not a parseable URL — fall through and let permissions.request be the
    // one to reject it, rather than guessing at a fix here.
  }

  return `${pattern}*`;
}
