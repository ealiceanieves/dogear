import type { Book } from '@/src/config/books';
import { getPosition, type ReadingPosition } from '@/src/lib/storage';

export interface BookPosition {
  book: Book;
  position: ReadingPosition;
}

export async function getAllBookPositions(bookList: Book[]): Promise<BookPosition[]> {
  const entries = await Promise.all(
    bookList.map(async (book) => {
      const position = await getPosition(book.id);
      return position ? { book, position } : null;
    }),
  );

  return entries
    .filter((entry): entry is BookPosition => entry !== null)
    .sort((a, b) => b.position.updatedAt - a.position.updatedAt);
}
