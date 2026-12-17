import { books } from '@/src/config/books';
import { getAllBooks, getCustomBooks } from '@/src/lib/custom-books';
import { openBookPosition } from '@/src/lib/open-book';
import { getAllBookPositions } from '@/src/lib/positions';
import { registerBookContentScript } from '@/src/lib/register-content-script';

type BadgeMessage = { type: 'update-badge'; pct: number } | { type: 'clear-badge' };

// Chrome (MV3) exposes `browser.action`; Firefox's MV2 build only has
// `browser.browserAction`. The polyfill doesn't alias one to the other.
function getActionApi() {
  return browser.action ?? browser.browserAction;
}

// Dynamically-registered content scripts aren't guaranteed to persist across
// restarts on every build target, so re-register all known custom books on
// every startup/install — harmless if the build already kept them.
async function reregisterAllCustomBooks() {
  const customBooks = await getCustomBooks();
  await Promise.all(customBooks.map(registerBookContentScript));
}

export default defineBackground(() => {
  browser.runtime.onStartup.addListener(() => void reregisterAllCustomBooks());
  browser.runtime.onInstalled.addListener(() => void reregisterAllCustomBooks());

  browser.runtime.onMessage.addListener((message: BadgeMessage, sender) => {
    const tabId = sender.tab?.id;
    if (tabId == null) return;

    const action = getActionApi();
    if (message.type === 'update-badge') {
      void action.setBadgeText({ tabId, text: `${Math.round(message.pct)}%` });
      void action.setBadgeBackgroundColor({ tabId, color: '#2563eb' });
    } else if (message.type === 'clear-badge') {
      void action.setBadgeText({ tabId, text: '' });
    }
  });

  // The commands API doesn't exist on Firefox for Android (no keyboard, no
  // shortcuts), so this needs to be optional rather than crashing on load.
  browser.commands?.onCommand.addListener(async (command) => {
    if (command !== 'open-last-read') return;
    const entries = await getAllBookPositions(await getAllBooks(books));
    const latest = entries[0];
    if (latest) await openBookPosition(latest.book, latest.position);
  });
});
