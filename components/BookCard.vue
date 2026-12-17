<script lang="ts" setup>
import type { Book } from '@/src/config/books';
import type { ReadingPosition } from '@/src/lib/storage';
import { formatRelativeTime } from '@/src/lib/time';

defineProps<{
  book: Book;
  position: ReadingPosition;
}>();

defineEmits<{
  open: [];
  clear: [];
}>();
</script>

<template>
  <div
    role="button"
    tabindex="0"
    class="flex w-full cursor-pointer touch-manipulation items-start gap-3 rounded-lg border border-neutral-200 p-3 text-left transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-neutral-800"
    @click="$emit('open')"
    @keydown.enter="$emit('open')"
  >
    <img :src="book.icon" alt="" class="mt-0.5 h-6 w-6 shrink-0" />
    <div class="min-w-0 flex-1">
      <p class="truncate text-sm font-medium">{{ book.title }}</p>
      <p class="truncate text-xs text-neutral-500 dark:text-neutral-400">{{ position.chapterTitle }}</p>
      <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
        <div class="h-full rounded-full bg-blue-500" :style="{ width: `${Math.round(position.scrollPct)}%` }" />
      </div>
      <p class="mt-1 flex items-center gap-2 text-[11px] text-neutral-400 dark:text-neutral-500">
        <span>{{ formatRelativeTime(position.updatedAt) }}</span>
        <span v-if="position.tocProgressPct != null">· {{ Math.round(position.tocProgressPct) }}% of book</span>
      </p>
    </div>
    <button
      type="button"
      class="-m-2 shrink-0 touch-manipulation p-2 text-xs leading-none text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
      aria-label="Clear saved position"
      @click.stop="$emit('clear')"
    >
      ✕
    </button>
  </div>
</template>
