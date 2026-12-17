import { describe, expect, it } from 'vitest';

import type { ReadingPosition } from '@/src/lib/storage';
import { mergeHistories } from './history';

function entry(url: string, updatedAt: number, overrides: Partial<ReadingPosition> = {}): ReadingPosition {
  return { bookId: 'rust-book', url, chapterTitle: url, scrollPct: 50, updatedAt, ...overrides };
}

describe('mergeHistories', () => {
  it('dedups by URL, keeping the newest entry', () => {
    const older = entry('https://doc.rust-lang.org/book/ch01.html', 100, { chapterTitle: 'old' });
    const newer = entry('https://doc.rust-lang.org/book/ch01.html', 200, { chapterTitle: 'new' });
    const result = mergeHistories([older], [newer]);
    expect(result).toHaveLength(1);
    expect(result[0]?.chapterTitle).toBe('new');
  });

  it('sorts newest first', () => {
    const a = entry('https://doc.rust-lang.org/book/ch01.html', 100);
    const b = entry('https://doc.rust-lang.org/book/ch02.html', 300);
    const c = entry('https://doc.rust-lang.org/book/ch03.html', 200);
    const result = mergeHistories([a, b], [c]);
    expect(result.map((e) => e.url)).toEqual([b.url, c.url, a.url]);
  });

  it('caps the result at 10 entries', () => {
    const entries = Array.from({ length: 15 }, (_, i) =>
      entry(`https://doc.rust-lang.org/book/ch${i}.html`, i),
    );
    expect(mergeHistories(entries, [])).toHaveLength(10);
  });

  it('keeps the 10 most recent when capping', () => {
    const entries = Array.from({ length: 15 }, (_, i) =>
      entry(`https://doc.rust-lang.org/book/ch${i}.html`, i),
    );
    const result = mergeHistories(entries, []);
    expect(result[0]?.updatedAt).toBe(14);
    expect(result[9]?.updatedAt).toBe(5);
  });

  it('returns an empty list for two empty inputs', () => {
    expect(mergeHistories([], [])).toEqual([]);
  });
});
