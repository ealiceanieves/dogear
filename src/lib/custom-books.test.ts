import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import type { Book } from '@/src/config/books';
import {
  addCustomBook,
  generateBookId,
  getAllBooks,
  getCustomBooks,
  normalizeMatchPattern,
  removeCustomBook,
} from './custom-books';

const staticBooks: Book[] = [{ id: 'go-tour', title: 'A Tour of Go', match: ['https://go.dev/tour/*'], icon: '' }];

const customBook: Book = {
  id: 'go-by-example',
  title: 'Go by Example',
  match: ['https://gobyexample.com/*'],
  icon: '',
};

beforeEach(() => {
  fakeBrowser.reset();
});

describe('getCustomBooks', () => {
  it('is empty by default', async () => {
    expect(await getCustomBooks()).toEqual([]);
  });
});

describe('addCustomBook', () => {
  it('persists a new book', async () => {
    await addCustomBook(customBook);
    expect(await getCustomBooks()).toEqual([customBook]);
  });

  it('replaces an existing book with the same id rather than duplicating it', async () => {
    await addCustomBook(customBook);
    await addCustomBook({ ...customBook, title: 'Go by Example (updated)' });
    const books = await getCustomBooks();
    expect(books).toHaveLength(1);
    expect(books[0]?.title).toBe('Go by Example (updated)');
  });
});

describe('removeCustomBook', () => {
  it('removes a book by id', async () => {
    await addCustomBook(customBook);
    await removeCustomBook(customBook.id);
    expect(await getCustomBooks()).toEqual([]);
  });

  it('is a no-op for an unknown id', async () => {
    await addCustomBook(customBook);
    await removeCustomBook('unknown');
    expect(await getCustomBooks()).toEqual([customBook]);
  });
});

describe('getAllBooks', () => {
  it('merges static and custom books, static first', async () => {
    await addCustomBook(customBook);
    expect(await getAllBooks(staticBooks)).toEqual([...staticBooks, customBook]);
  });

  it('returns just the static books when there are no custom ones', async () => {
    expect(await getAllBooks(staticBooks)).toEqual(staticBooks);
  });
});

describe('generateBookId', () => {
  it('slugifies the title', () => {
    expect(generateBookId('Go by Example', [])).toBe('go-by-example');
  });

  it('strips punctuation and collapses whitespace', () => {
    expect(generateBookId('  The Rust Book!! ', [])).toBe('the-rust-book');
  });

  it('appends a numeric suffix on collision', () => {
    expect(generateBookId('Go by Example', ['go-by-example'])).toBe('go-by-example-2');
    expect(generateBookId('Go by Example', ['go-by-example', 'go-by-example-2'])).toBe('go-by-example-3');
  });

  it('falls back to a generic id for a title with no alphanumeric characters', () => {
    expect(generateBookId('!!!', [])).toBe('custom-book');
  });
});

describe('normalizeMatchPattern', () => {
  it('leaves a pattern that already has a wildcard untouched', () => {
    expect(normalizeMatchPattern('https://example.com/docs/*')).toBe('https://example.com/docs/*');
  });

  it('appends * directly to a bare path with no trailing slash, covering the page itself and nested ones', () => {
    expect(normalizeMatchPattern('https://example.com/docs')).toBe('https://example.com/docs*');
  });

  it('appends * to a bare path that already ends in a slash', () => {
    expect(normalizeMatchPattern('https://example.com/docs/')).toBe('https://example.com/docs/*');
  });

  it('appends /* to a bare origin with no path, since a match pattern path must start with /', () => {
    expect(normalizeMatchPattern('https://example.com')).toBe('https://example.com/*');
  });

  it('appends * directly even when the path has multiple segments', () => {
    expect(normalizeMatchPattern('https://laravel.com/rust/docs')).toBe('https://laravel.com/rust/docs*');
  });
});
