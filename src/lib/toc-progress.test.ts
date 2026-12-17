import { describe, expect, it } from 'vitest';

import { computeTocProgress } from './toc-progress';

const tocLinks = [
  'https://doc.rust-lang.org/book/ch01.html',
  'https://doc.rust-lang.org/book/ch02.html',
  'https://doc.rust-lang.org/book/ch03.html',
  'https://doc.rust-lang.org/book/ch04.html',
];

describe('computeTocProgress', () => {
  it('returns 0 for the first entry', () => {
    expect(computeTocProgress(tocLinks, tocLinks[0]!)).toBe(0);
  });

  it('returns 100 for the last entry', () => {
    expect(computeTocProgress(tocLinks, tocLinks[3]!)).toBe(100);
  });

  it('returns a proportional value for a middle entry', () => {
    expect(computeTocProgress(tocLinks, tocLinks[1]!)).toBe(33);
  });

  it('ignores query params and hashes when matching', () => {
    expect(computeTocProgress(tocLinks, `${tocLinks[2]}?br-restore=1#some-section`)).toBe(67);
  });

  it('returns null when the current URL is not in the list', () => {
    expect(computeTocProgress(tocLinks, 'https://doc.rust-lang.org/book/ch99.html')).toBeNull();
  });

  it('returns null for an empty TOC', () => {
    expect(computeTocProgress([], 'https://doc.rust-lang.org/book/ch01.html')).toBeNull();
  });

  it('returns 0 for a single-entry TOC that matches', () => {
    expect(computeTocProgress([tocLinks[0]!], tocLinks[0]!)).toBe(0);
  });
});
