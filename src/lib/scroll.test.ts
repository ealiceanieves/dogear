import { describe, expect, it } from 'vitest';

import { computeScrollPct } from './scroll';

describe('computeScrollPct', () => {
  it('returns 0 at the top', () => {
    expect(computeScrollPct({ scrollTop: 0, scrollHeight: 2000, clientHeight: 500 })).toBe(0);
  });

  it('returns 50 at the midpoint', () => {
    expect(computeScrollPct({ scrollTop: 750, scrollHeight: 2000, clientHeight: 500 })).toBe(50);
  });

  it('returns 100 at the bottom', () => {
    expect(computeScrollPct({ scrollTop: 1500, scrollHeight: 2000, clientHeight: 500 })).toBe(100);
  });

  it('clamps overscroll to 100', () => {
    expect(computeScrollPct({ scrollTop: 9999, scrollHeight: 2000, clientHeight: 500 })).toBe(100);
  });

  it('returns 0 when the content does not overflow the viewport', () => {
    expect(computeScrollPct({ scrollTop: 0, scrollHeight: 400, clientHeight: 500 })).toBe(0);
  });

  it('returns 0 when content exactly fits the viewport', () => {
    expect(computeScrollPct({ scrollTop: 0, scrollHeight: 500, clientHeight: 500 })).toBe(0);
  });
});
