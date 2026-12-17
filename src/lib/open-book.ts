import { browser } from '#imports';
import { books, type Book } from '@/src/config/books';
import { getAllBooks } from '@/src/lib/custom-books';
import { matchBook } from '@/src/lib/match-book';
import type { ReadingPosition } from '@/src/lib/storage';

export const RESTORE_QUERY_PARAM = 'br-restore';

export function withRestoreFlag(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set(RESTORE_QUERY_PARAM, '1');
  return parsed.toString();
}

export async function openBookPosition(book: Book, position: ReadingPosition): Promise<void> {
  const url = withRestoreFlag(position.url);
  const [activeTab] = await browser.tabs.query({ active: true, currentWindow: true });
  const alreadyOnBook = activeTab?.url ? matchBook(activeTab.url, await getAllBooks(books))?.id === book.id : false;

  if (alreadyOnBook && activeTab?.id != null) {
    await browser.tabs.update(activeTab.id, { url });
  } else {
    await browser.tabs.create({ url });
  }
}
