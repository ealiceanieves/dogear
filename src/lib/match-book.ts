import type { Book } from '@/src/config/books';

export function matchesPattern(url: string, pattern: string): boolean {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^${escaped.replace(/\*/g, '.*')}$`);
  return regex.test(url);
}

export function matchBook(url: string, bookList: Book[]): Book | undefined {
  return bookList.find((book) => book.match.some((pattern) => matchesPattern(url, pattern)));
}
