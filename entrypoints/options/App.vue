<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue';

import { browser } from '#imports';
import { books, type Book } from '@/src/config/books';
import { addCustomBook, generateBookId, getCustomBooks, normalizeMatchPattern, removeCustomBook } from '@/src/lib/custom-books';
import { applyImport, buildExport, type ExportPayload } from '@/src/lib/export-import';
import { clearHistory, getHistory } from '@/src/lib/history';
import { openBookPosition } from '@/src/lib/open-book';
import { injectIntoOpenTabs, registerBookContentScript, unregisterBookContentScript } from '@/src/lib/register-content-script';
import type { ReadingPosition } from '@/src/lib/storage';
import { formatRelativeTime } from '@/src/lib/time';

const customBooks = ref<Book[]>([]);
const error = ref('');
const submitting = ref(false);
const historyByBook = ref<Record<string, ReadingPosition[]>>({});
const importMessage = ref('');
const importError = ref('');

const title = ref('');
const matchPattern = ref('');
const scrollSelector = ref('');
const titleSelector = ref('');

const allBooks = computed<Book[]>(() => [...books, ...customBooks.value]);

onMounted(async () => {
  customBooks.value = await getCustomBooks();
  await loadHistory();
});

async function loadHistory() {
  const entries = await Promise.all(allBooks.value.map((book) => getHistory(book.id)));
  historyByBook.value = Object.fromEntries(allBooks.value.map((book, i) => [book.id, entries[i] ?? []]));
}

function resetForm() {
  title.value = '';
  matchPattern.value = '';
  scrollSelector.value = '';
  titleSelector.value = '';
}

async function addBook() {
  error.value = '';

  const trimmedTitle = title.value.trim();
  const trimmedPattern = matchPattern.value.trim();
  if (!trimmedTitle || !trimmedPattern) {
    error.value = 'Title and URL pattern are required.';
    return;
  }
  const normalizedPattern = normalizeMatchPattern(trimmedPattern);

  submitting.value = true;
  try {
    let granted: boolean;
    try {
      granted = await browser.permissions.request({ origins: [normalizedPattern] });
    } catch (err) {
      console.error('[Bookmark Reader] invalid URL pattern', err);
      error.value = 'That URL pattern was not valid — try something like https://example.com/*.';
      return;
    }
    if (!granted) {
      error.value = 'Permission was not granted, so the site was not added.';
      return;
    }

    const existingIds = [...books, ...customBooks.value].map((b) => b.id);
    const book: Book = {
      id: generateBookId(trimmedTitle, existingIds),
      title: trimmedTitle,
      match: [normalizedPattern],
      scrollSelector: scrollSelector.value.trim() || undefined,
      titleSelector: titleSelector.value.trim() || undefined,
      icon: '/icon/48.png',
    };

    await addCustomBook(book);
    await registerBookContentScript(book);
    await injectIntoOpenTabs(book);

    customBooks.value = [...customBooks.value, book];
    resetForm();
    await loadHistory();
  } catch (err) {
    console.error('[Bookmark Reader] failed to add book', err);
    error.value = 'Permission was granted, but something failed while setting up the site — check the browser console for details.';
  } finally {
    submitting.value = false;
  }
}

async function removeBook(book: Book) {
  // Best-effort: a failure revoking the browser permission or unregistering
  // the content script shouldn't block removing the book from the app's own
  // list — the user should always be able to get rid of a broken entry.
  try {
    await browser.permissions.remove({ origins: book.match });
  } catch (err) {
    console.error('[Bookmark Reader] failed to remove permission', err);
  }
  await unregisterBookContentScript(book.id);
  await removeCustomBook(book.id);
  await clearHistory(book.id);
  customBooks.value = customBooks.value.filter((b) => b.id !== book.id);
  delete historyByBook.value[book.id];
}

async function openHistoryEntry(book: Book, position: ReadingPosition) {
  await openBookPosition(book, position);
}

async function exportData() {
  const payload = await buildExport(books, customBooks.value);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dogear-export.json';
  a.click();
  URL.revokeObjectURL(url);
}

function isExportPayload(value: unknown): value is ExportPayload {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<ExportPayload>;
  return v.version === 1 && Array.isArray(v.customBooks) && Array.isArray(v.positions) && typeof v.history === 'object';
}

async function importData(event: Event) {
  importMessage.value = '';
  importError.value = '';

  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  try {
    const payload: unknown = JSON.parse(await file.text());
    if (!isExportPayload(payload)) {
      importError.value = 'That file is not a recognized Bookmark Reader export.';
      return;
    }

    const existingIds = customBooks.value.map((b) => b.id);
    const result = await applyImport(payload, existingIds);

    customBooks.value = await getCustomBooks();
    await loadHistory();

    importMessage.value =
      result.deniedBookIds.length > 0
        ? `Imported. Skipped (permission denied): ${result.deniedBookIds.join(', ')}.`
        : 'Import complete.';
  } catch {
    importError.value = 'Could not read that file as a Bookmark Reader export.';
  } finally {
    input.value = '';
  }
}
</script>

<template>
  <main class="mx-auto flex max-w-xl flex-col gap-6 bg-white p-6 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100">
    <h1 class="text-lg font-semibold">Bookmark Reader — Options</h1>

    <section class="flex flex-col gap-2">
      <h2 class="text-sm font-semibold text-neutral-700 dark:text-neutral-300">Built-in books</h2>
      <ul class="flex flex-col gap-1 text-sm text-neutral-600 dark:text-neutral-400">
        <li v-for="book in books" :key="book.id">{{ book.title }} — <code>{{ book.match.join(', ') }}</code></li>
      </ul>
    </section>

    <section class="flex flex-col gap-2">
      <h2 class="text-sm font-semibold text-neutral-700 dark:text-neutral-300">Your books</h2>
      <p v-if="customBooks.length === 0" class="text-sm text-neutral-500 dark:text-neutral-400">
        No custom books yet.
      </p>
      <ul v-else class="flex flex-col gap-2">
        <li
          v-for="book in customBooks"
          :key="book.id"
          class="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-700"
        >
          <div class="min-w-0">
            <p class="truncate font-medium">{{ book.title }}</p>
            <p class="truncate text-xs text-neutral-500 dark:text-neutral-400">{{ book.match.join(', ') }}</p>
          </div>
          <button
            type="button"
            class="shrink-0 rounded px-2 py-1 text-xs text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-neutral-100"
            @click="removeBook(book)"
          >
            Remove
          </button>
        </li>
      </ul>
    </section>

    <section class="flex flex-col gap-3 rounded-lg border border-neutral-200 p-4 dark:border-neutral-700">
      <h2 class="text-sm font-semibold text-neutral-700 dark:text-neutral-300">Add a site</h2>

      <label class="flex flex-col gap-1 text-sm">
        Title
        <input
          v-model="title"
          type="text"
          placeholder="Go by Example"
          class="rounded border border-neutral-300 px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-800"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        URL pattern
        <input
          v-model="matchPattern"
          type="text"
          placeholder="https://gobyexample.com/*"
          class="rounded border border-neutral-300 px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-800"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Scroll container selector (optional)
        <input
          v-model="scrollSelector"
          type="text"
          placeholder="Leave blank if the whole page scrolls"
          class="rounded border border-neutral-300 px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-800"
        />
      </label>

      <label class="flex flex-col gap-1 text-sm">
        Chapter title selector (optional)
        <input
          v-model="titleSelector"
          type="text"
          placeholder="Leave blank to use the page title"
          class="rounded border border-neutral-300 px-2 py-1 text-sm dark:border-neutral-700 dark:bg-neutral-800"
        />
      </label>

      <p v-if="error" class="text-sm text-red-600 dark:text-red-400">{{ error }}</p>

      <button
        type="button"
        :disabled="submitting"
        class="self-start rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        @click="addBook"
      >
        Add site
      </button>
    </section>

    <section class="flex flex-col gap-2">
      <h2 class="text-sm font-semibold text-neutral-700 dark:text-neutral-300">History</h2>
      <details
        v-for="book in allBooks"
        :key="book.id"
        class="rounded-lg border border-neutral-200 p-3 text-sm dark:border-neutral-700"
      >
        <summary class="cursor-pointer font-medium">
          {{ book.title }}
          <span class="text-xs font-normal text-neutral-500 dark:text-neutral-400">
            ({{ historyByBook[book.id]?.length ?? 0 }})
          </span>
        </summary>
        <p v-if="!historyByBook[book.id]?.length" class="mt-2 text-xs text-neutral-500 dark:text-neutral-400">
          No history yet.
        </p>
        <ul v-else class="mt-2 flex flex-col gap-1">
          <li v-for="entry in historyByBook[book.id]" :key="entry.url">
            <button
              type="button"
              class="w-full truncate rounded px-2 py-1 text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-800"
              @click="openHistoryEntry(book, entry)"
            >
              {{ entry.chapterTitle }}
              <span class="text-neutral-400 dark:text-neutral-500">— {{ formatRelativeTime(entry.updatedAt) }}</span>
            </button>
          </li>
        </ul>
      </details>
    </section>

    <section class="flex flex-col gap-2">
      <h2 class="text-sm font-semibold text-neutral-700 dark:text-neutral-300">Backup</h2>
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="rounded border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
          @click="exportData"
        >
          Export as JSON
        </button>
        <label
          class="cursor-pointer rounded border border-neutral-300 px-3 py-1.5 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
        >
          Import JSON
          <input type="file" accept="application/json" class="hidden" @change="importData" />
        </label>
      </div>
      <p v-if="importMessage" class="text-sm text-neutral-600 dark:text-neutral-400">{{ importMessage }}</p>
      <p v-if="importError" class="text-sm text-red-600 dark:text-red-400">{{ importError }}</p>
    </section>
  </main>
</template>
