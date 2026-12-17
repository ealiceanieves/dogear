import { storage } from '#imports';

export interface ReadingPosition {
  bookId: string;
  url: string; // full URL without tracking params
  chapterTitle: string; // "8.2 Storing UTF-8 Encoded Text with Strings"
  scrollPct: number; // 0-100
  anchorId?: string; // nearest heading id above the viewport
  textSnippet?: string; // first ~80 chars of that paragraph, fallback
  tocProgressPct?: number; // position within book.tocSelector's ordered links, 0-100
  updatedAt: number; // epoch ms; newest wins on sync conflicts
  device?: 'desktop' | 'android';
}

function positionItem(area: 'sync' | 'local', bookId: string) {
  return storage.defineItem<ReadingPosition | null>(`${area}:pos:${bookId}`, {
    fallback: null,
  });
}

export async function getPosition(bookId: string): Promise<ReadingPosition | null> {
  const [syncPos, localPos] = await Promise.all([
    positionItem('sync', bookId).getValue(),
    positionItem('local', bookId).getValue(),
  ]);
  if (!syncPos) return localPos;
  if (!localPos) return syncPos;
  return syncPos.updatedAt >= localPos.updatedAt ? syncPos : localPos;
}

export async function setPosition(position: ReadingPosition): Promise<void> {
  try {
    await positionItem('sync', position.bookId).setValue(position);
  } catch {
    try {
      await positionItem('local', position.bookId).setValue(position);
    } catch (err) {
      // Both areas failed (e.g. quota exhausted on both) — drop the save
      // rather than letting it surface as an unhandled rejection from the
      // fire-and-forget callers in the content script.
      if (import.meta.env.DEV) {
        console.warn('[Bookmark Reader] failed to save position', err);
      }
    }
  }
}

export async function clearPosition(bookId: string): Promise<void> {
  await Promise.all([
    positionItem('sync', bookId).removeValue(),
    positionItem('local', bookId).removeValue(),
  ]);
}
