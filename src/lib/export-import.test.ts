import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { browser } from '#imports';
import type { Book } from '@/src/config/books';
import { getCustomBooks } from '@/src/lib/custom-books';
import { getHistory } from '@/src/lib/history';
import { getPosition, setPosition, type ReadingPosition } from '@/src/lib/storage';
import { applyImport, buildExport } from './export-import';

vi.mock('@/src/lib/register-content-script', () => ({
  registerBookContentScript: vi.fn().mockResolvedValue(undefined),
  injectIntoOpenTabs: vi.fn().mockResolvedValue(undefined),
}));

const staticBooks: Book[] = [{ id: 'rust-book', title: 'The Rust Book', match: ['https://doc.rust-lang.org/book/*'], icon: '' }];

const customBook: Book = {
  id: 'go-by-example',
  title: 'Go by Example',
  match: ['https://gobyexample.com/*'],
  icon: '',
};

function position(bookId: string, overrides: Partial<ReadingPosition> = {}): ReadingPosition {
  return { bookId, url: `https://example.com/${bookId}`, chapterTitle: 'Chapter', scrollPct: 50, updatedAt: Date.now(), ...overrides };
}

// permissions.request is overloaded (promise form vs. callback form), which
// confuses vi.spyOn's return-type inference — assign the mock directly
// instead, cast to the API's own type rather than widened to `any`.
function mockPermissionsRequest(granted: boolean): ReturnType<typeof vi.fn> {
  const mock = vi.fn().mockResolvedValue(granted);
  browser.permissions.request = mock as unknown as typeof browser.permissions.request;
  return mock;
}

beforeEach(() => {
  fakeBrowser.reset();
  vi.clearAllMocks();
});

describe('buildExport', () => {
  it('includes saved positions and history for known books, and the custom book list', async () => {
    await setPosition(position('rust-book'));

    const payload = await buildExport(staticBooks, [customBook]);

    expect(payload.version).toBe(1);
    expect(payload.customBooks).toEqual([customBook]);
    expect(payload.positions).toEqual([await getPosition('rust-book')]);
  });

  it('omits books with no saved position', async () => {
    const payload = await buildExport(staticBooks, []);
    expect(payload.positions).toEqual([]);
  });

  it('omits history entries for books with no history', async () => {
    const payload = await buildExport(staticBooks, []);
    expect(payload.history).toEqual({});
  });
});

describe('applyImport', () => {
  it('adds a custom book once permission is granted', async () => {
    mockPermissionsRequest(true);

    const result = await applyImport(
      { version: 1, exportedAt: Date.now(), customBooks: [customBook], positions: [], history: {} },
      [],
    );

    expect(result.grantedBookIds).toEqual([customBook.id]);
    expect(result.deniedBookIds).toEqual([]);
    expect(await getCustomBooks()).toEqual([customBook]);
  });

  it('skips a custom book whose permission is denied', async () => {
    mockPermissionsRequest(false);

    const result = await applyImport(
      { version: 1, exportedAt: Date.now(), customBooks: [customBook], positions: [], history: {} },
      [],
    );

    expect(result.grantedBookIds).toEqual([]);
    expect(result.deniedBookIds).toEqual([customBook.id]);
    expect(await getCustomBooks()).toEqual([]);
  });

  it('does not re-request permission for a book that already exists locally', async () => {
    const requestSpy = mockPermissionsRequest(true);

    const result = await applyImport(
      { version: 1, exportedAt: Date.now(), customBooks: [customBook], positions: [], history: {} },
      [customBook.id],
    );

    expect(requestSpy).not.toHaveBeenCalled();
    expect(result.grantedBookIds).toEqual([customBook.id]);
  });

  it('writes imported positions and replaces (not merges) imported history', async () => {
    const importedPosition = position('rust-book', { chapterTitle: 'Imported chapter' });
    const importedHistory = [position('rust-book', { url: 'https://example.com/old', updatedAt: 1 })];

    await applyImport(
      {
        version: 1,
        exportedAt: Date.now(),
        customBooks: [],
        positions: [importedPosition],
        history: { 'rust-book': importedHistory },
      },
      [],
    );

    expect(await getPosition('rust-book')).toEqual(importedPosition);
    expect(await getHistory('rust-book')).toEqual(importedHistory);
  });
});
