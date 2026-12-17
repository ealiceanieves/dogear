import { browser } from '#imports';

import type { Book } from '@/src/config/books';
import { addCustomBook } from '@/src/lib/custom-books';
import { getHistory, replaceHistory } from '@/src/lib/history';
import { injectIntoOpenTabs, registerBookContentScript } from '@/src/lib/register-content-script';
import { getPosition, setPosition, type ReadingPosition } from '@/src/lib/storage';

export interface ExportPayload {
  version: 1;
  exportedAt: number;
  customBooks: Book[];
  positions: ReadingPosition[];
  history: Record<string, ReadingPosition[]>;
}

export async function buildExport(staticBooks: Book[], customBooks: Book[]): Promise<ExportPayload> {
  const allBooks = [...staticBooks, ...customBooks];
  const [positionEntries, historyEntries] = await Promise.all([
    Promise.all(allBooks.map((book) => getPosition(book.id))),
    Promise.all(allBooks.map((book) => getHistory(book.id))),
  ]);

  const positions = positionEntries.filter((p): p is ReadingPosition => p != null);

  const history: Record<string, ReadingPosition[]> = {};
  allBooks.forEach((book, i) => {
    const entries = historyEntries[i];
    if (entries && entries.length > 0) history[book.id] = entries;
  });

  return { version: 1, exportedAt: Date.now(), customBooks, positions, history };
}

export interface ApplyImportResult {
  grantedBookIds: string[];
  deniedBookIds: string[];
}

export async function applyImport(payload: ExportPayload, existingCustomBookIds: string[]): Promise<ApplyImportResult> {
  const grantedBookIds: string[] = [];
  const deniedBookIds: string[] = [];

  for (const book of payload.customBooks) {
    const alreadyPresent = existingCustomBookIds.includes(book.id);
    const granted = alreadyPresent || (await browser.permissions.request({ origins: book.match }));
    if (!granted) {
      deniedBookIds.push(book.id);
      continue;
    }

    await addCustomBook(book);
    await registerBookContentScript(book);
    await injectIntoOpenTabs(book);
    grantedBookIds.push(book.id);
  }

  await Promise.all(payload.positions.map((position) => setPosition(position)));
  await Promise.all(
    Object.entries(payload.history).map(([bookId, entries]) => replaceHistory(bookId, entries)),
  );

  return { grantedBookIds, deniedBookIds };
}
