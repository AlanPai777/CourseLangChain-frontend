<template>
  <span class="state-chip" :class="chipClass(state)">{{ label }}</span>
</template>

<script setup lang="ts">
import { chipClass } from "../utils/progressStyle";
/**
 * 狀態標籤:文字由後端的 label 提供,顏色只看 state(進度清單與來源視窗共用)。
 * 字一律用主要文字色,狀態色只畫在前面的小圓點 —— 語意色當小字的顏色對比不夠(綠、橘都低於 4.5:1),
 * 而且狀態本來就寫在文字裡,不只靠顏色。
 */
defineProps<{ state: string; label: string }>();
</script>

<style scoped>
.state-chip {
  --dot: var(--color-gray-400);
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--space-1);
  padding: 0 var(--space-2);
  border: 1px solid var(--color-gray-200);
  border-radius: var(--radius-full);
  background-color: var(--color-gray-0);
  color: var(--color-gray-900);
  font-size: var(--text-xs);
  line-height: var(--leading-normal);
  white-space: nowrap;
}
.state-chip::before {
  content: "";
  width: var(--space-2);
  height: var(--space-2);
  border-radius: var(--radius-full);
  background-color: var(--dot);
}
.chip-ok {
  --dot: var(--color-success);
}
.chip-changed {
  --dot: var(--color-warning);
}
.chip-warn {
  --dot: var(--color-danger);
}
.chip-muted {
  --dot: var(--color-gray-400);
}
.chip-pending {
  --dot: var(--color-gray-400);
}
.chip-pending::before {
  animation: chip-pulse 1.2s ease-in-out infinite;
}
@keyframes chip-pulse {
  0%,
  100% {
    opacity: 0.4;
  }
  50% {
    opacity: 1;
  }
}
</style>
