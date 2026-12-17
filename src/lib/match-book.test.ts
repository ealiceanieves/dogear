import { describe, expect, it } from 'vitest';

import type { Book } from '@/src/config/books';
import { matchBook, matchesPattern } from './match-book';

const books: Book[] = [
  { id: 'go-tour', title: 'A Tour of Go', match: ['https://go.dev/tour/*'], icon: '' },
  { id: 'go-docs', title: 'Go docs', match: ['https://go.dev/doc/*'], icon: '' },
  { id: 'rust-book', title: 'The Rust Book', match: ['https://doc.rust-lang.org/book/*'], icon: '' },
];

describe('matchesPattern', () => {
  it('matches a trailing wildcard', () => {
    expect(matchesPattern('https://go.dev/tour/moretypes/1', 'https://go.dev/tour/*')).toBe(true);
  });

  it('rejects a different host', () => {
    expect(matchesPattern('https://example.com/tour/1', 'https://go.dev/tour/*')).toBe(false);
  });

  it('rejects a sibling path that only shares a prefix', () => {
    expect(matchesPattern('https://go.dev/doc/effective_go', 'https://go.dev/tour/*')).toBe(false);
  });
});

describe('matchBook', () => {
  it('finds the Go Tour book', () => {
    expect(matchBook('https://go.dev/tour/moretypes/1', books)?.id).toBe('go-tour');
  });

  it('finds the Go docs book', () => {
    expect(matchBook('https://go.dev/doc/effective_go', books)?.id).toBe('go-docs');
  });

  it('finds the Rust book', () => {
    expect(matchBook('https://doc.rust-lang.org/book/ch08-02-strings.html', books)?.id).toBe('rust-book');
  });

  it('returns undefined for an unrelated page', () => {
    expect(matchBook('https://example.com/', books)).toBeUndefined();
  });
});
