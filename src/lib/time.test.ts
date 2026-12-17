import { describe, expect, it } from 'vitest';

import { formatRelativeTime } from './time';

const NOW = new Date('2026-12-16T12:00:00Z').getTime();

describe('formatRelativeTime', () => {
  it('shows "just now" for very recent timestamps', () => {
    expect(formatRelativeTime(NOW - 10_000, NOW)).toBe('just now');
  });

  it('shows "just now" for a timestamp slightly in the future (clock skew)', () => {
    expect(formatRelativeTime(NOW + 5_000, NOW)).toBe('just now');
  });

  it('formats minutes', () => {
    expect(formatRelativeTime(NOW - 5 * 60_000, NOW)).toBe('5 min ago');
  });

  it('formats hours', () => {
    expect(formatRelativeTime(NOW - 2 * 60 * 60_000, NOW)).toBe('2 h ago');
  });

  it('formats days', () => {
    expect(formatRelativeTime(NOW - 3 * 24 * 60 * 60_000, NOW)).toBe('3 d ago');
  });

  it('falls back to a short date beyond two weeks', () => {
    const result = formatRelativeTime(NOW - 30 * 24 * 60 * 60_000, NOW);
    expect(result).not.toMatch(/ago/);
  });
});
