<script lang="ts" setup>
import { onMounted, ref } from 'vue';

import BookCard from '@/components/BookCard.vue';
import { books } from '@/src/config/books';
import { getAllBooks } from '@/src/lib/custom-books';
import { openBookPosition } from '@/src/lib/open-book';
import { getAllBookPositions, type BookPosition } from '@/src/lib/positions';
import { clearPosition } from '@/src/lib/storage';

const entries = ref<BookPosition[]>([]);

onMounted(async () => {
  entries.value = await getAllBookPositions(await getAllBooks(books));
});

async function clearBook(bookId: string) {
  await clearPosition(bookId);
  entries.value = entries.value.filter((entry) => entry.book.id !== bookId);
}
</script>

<template>
  <main
    class="flex min-h-[200px] w-full max-w-[360px] flex-col gap-2 bg-white p-4 text-neutral-900 dark:bg-neutral-900 dark:text-neutral-100"
  >
    <h1 class="text-sm font-semibold">Bookmark Reader</h1>

    <p v-if="entries.length === 0" class="text-sm text-neutral-500 dark:text-neutral-400">No books yet</p>

    <TransitionGroup v-else tag="div" name="card" class="flex flex-col gap-2">
      <BookCard
        v-for="entry in entries"
        :key="entry.book.id"
        :book="entry.book"
        :position="entry.position"
        @open="openBookPosition(entry.book, entry.position)"
        @clear="clearBook(entry.book.id)"
      />
    </TransitionGroup>
  </main>
</template>

<style scoped>
.card-enter-active,
.card-leave-active,
.card-move {
  transition: all 0.2s ease;
}
.card-enter-from,
.card-leave-to {
  opacity: 0;
  transform: scale(0.96);
}
</style>
