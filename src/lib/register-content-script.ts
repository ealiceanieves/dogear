import { browser } from '#imports';
import type { ScriptPublicPath } from 'wxt/utils/inject-script';

import type { Book } from '@/src/config/books';

// Chrome restricts browser.scripting to MV3, but Firefox (102+, both MV2 and
// MV3) supports it too, so this one API covers every build target here
// (Chrome MV3, Firefox desktop MV3, Firefox-Android MV2) — no separate
// legacy-Firefox content-script API needed.
function contentScriptId(bookId: string): string {
  return `custom-${bookId}`;
}

// browser.runtime.getManifest() returns content-script paths as written in
// Chrome (relative, e.g. "content-scripts/content.js") but as fully-resolved
// moz-extension://<uuid>/... URLs in Firefox — and registerContentScripts /
// executeScript both require a relative path, rejecting the Firefox form
// with "must be a relative URL" (confirmed live, 2026-12-17). Strip the
// origin back off when present so both browsers get a relative path.
export function toRelativePath(path: string): string {
  try {
    return new URL(path).pathname.replace(/^\//, '');
  } catch {
    return path;
  }
}

function getStaticContentScriptFiles(): { js: string[]; css: string[] } {
  const entry = browser.runtime.getManifest().content_scripts?.[0];
  return {
    js: (entry?.js ?? []).map(toRelativePath),
    css: (entry?.css ?? []).map(toRelativePath),
  };
}

export async function registerBookContentScript(book: Book): Promise<void> {
  const { js, css } = getStaticContentScriptFiles();
  const id = contentScriptId(book.id);

  // Re-registering under an id that already exists is rejected, so clear any
  // stale registration first; this also makes re-running this function on
  // every browser startup (needed in case a given build doesn't persist
  // registrations across restarts) safely idempotent.
  await browser.scripting.unregisterContentScripts({ ids: [id] }).catch(() => {});
  await browser.scripting.registerContentScripts([
    {
      id,
      matches: book.match,
      js,
      // This project has no CSS content scripts, so css is always [] —
      // only send the key when there's actually something in it.
      ...(css.length > 0 ? { css } : {}),
      runAt: 'document_idle',
      persistAcrossSessions: true,
    },
  ]);
}

export async function unregisterBookContentScript(bookId: string): Promise<void> {
  await browser.scripting.unregisterContentScripts({ ids: [contentScriptId(bookId)] }).catch(() => {});
}

// A freshly-granted permission + registration doesn't retroactively reach
// tabs that were already open on the new origin — inject into them directly
// so the book works immediately, without requiring a manual reload.
export async function injectIntoOpenTabs(book: Book): Promise<void> {
  const { js } = getStaticContentScriptFiles();
  if (js.length === 0) return;

  for (const pattern of book.match) {
    const tabs = await browser.tabs.query({ url: pattern });
    for (const tab of tabs) {
      if (tab.id == null) continue;
      // The manifest-declared paths are plain strings at runtime; the cast
      // only satisfies WXT's branded ScriptPublicPath type (derived from the
      // same build's known output paths), it doesn't change the value.
      await browser.scripting
        .executeScript({ target: { tabId: tab.id }, files: js as ScriptPublicPath[] })
        .catch(() => {});
    }
  }
}
