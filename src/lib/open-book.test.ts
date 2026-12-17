import { describe, expect, it } from 'vitest';

import { RESTORE_QUERY_PARAM, withRestoreFlag } from './open-book';

describe('withRestoreFlag', () => {
  it('adds the restore query param', () => {
    const result = withRestoreFlag('https://doc.rust-lang.org/book/ch08-02-strings.html');
    expect(new URL(result).searchParams.get(RESTORE_QUERY_PARAM)).toBe('1');
  });

  it('preserves an existing URL hash', () => {
    const result = withRestoreFlag('https://go.dev/doc/effective_go#arrays');
    const parsed = new URL(result);
    expect(parsed.hash).toBe('#arrays');
    expect(parsed.searchParams.get(RESTORE_QUERY_PARAM)).toBe('1');
  });

  it('preserves existing query params', () => {
    const result = withRestoreFlag('https://go.dev/tour/moretypes/1?foo=bar');
    const parsed = new URL(result);
    expect(parsed.searchParams.get('foo')).toBe('bar');
    expect(parsed.searchParams.get(RESTORE_QUERY_PARAM)).toBe('1');
  });

  it('overwrites rather than duplicates an existing restore flag', () => {
    const result = withRestoreFlag('https://doc.rust-lang.org/book/ch08-02-strings.html?br-restore=1');
    const parsed = new URL(result);
    expect(parsed.searchParams.getAll(RESTORE_QUERY_PARAM)).toEqual(['1']);
  });
});
