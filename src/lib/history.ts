import { storage } from '#imports';

import type { ReadingPosition } from '@/src/lib/storage';

const MAX_HISTORY = 10;

function historyItem(area: 'sync' | 'local', bookId: string) {
  return storage.defineItem<ReadingPosition[]>(`${area}:history:${bookId}`, {
    fallback: [],
  });
}

// Exported standalone (and pure) so it's testable without mocking storage.
// Dedups by URL (newest write for a given chapter wins), newest first, capped.
export function mergeHistories(a: ReadingPosition[], b: ReadingPosition[]): ReadingPosition[] {
  const byUrl = new Map<string, ReadingPosition>();
  for (const entry of [...a, ...b]) {
    const existing = byUrl.get(entry.url);
    if (!existing || entry.updatedAt > existing.updatedAt) byUrl.set(entry.url, entry);
  }
  return [...byUrl.values()].sort((x, y) => y.updatedAt - x.updatedAt).slice(0, MAX_HISTORY);
}

export async function getHistory(bookId: string): Promise<ReadingPosition[]> {
  const [syncHistory, localHistory] = await Promise.all([
    historyItem('sync', bookId).getValue(),
    historyItem('local', bookId).getValue(),
  ]);
  return mergeHistories(syncHistory, localHistory);
}

export async function appendHistory(position: ReadingPosition): Promise<void> {
  const current = await getHistory(position.bookId);
  const deduped = mergeHistories([position], current);

  try {
    await historyItem('sync', position.bookId).setValue(deduped);
  } catch {
    await historyItem('local', position.bookId).setValue(deduped).catch(() => {});
  }
}

export async function clearHistory(bookId: string): Promise<void> {
  await Promise.all([historyItem('sync', bookId).removeValue(), historyItem('local', bookId).removeValue()]);
}

// Unlike appendHistory, replaces the stored list outright rather than
// merging — used by import, where the file's history should win rather
// than being deduped against whatever's already on this device.
export async function replaceHistory(bookId: string, entries: ReadingPosition[]): Promise<void> {
  const capped = entries.slice(0, MAX_HISTORY);
  try {
    await historyItem('sync', bookId).setValue(capped);
  } catch {
    await historyItem('local', bookId).setValue(capped).catch(() => {});
  }
}
