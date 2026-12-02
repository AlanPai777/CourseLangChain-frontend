<template>
  <button
    type="button"
    role="switch"
    class="live-switch"
    :class="{ 'is-on': modelValue && !disabled }"
    :aria-checked="modelValue && !disabled"
    :disabled="disabled"
    :title="disabled ? '管理者目前關閉了「查現場」,答案會直接用資料庫的內容' : '開啟時,回答前會先到官網核對資料(比較慢,但比較新)'"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span class="track" aria-hidden="true"><span class="knob" /></span>
    <span>查現場</span>
  </button>
</template>

<script setup lang="ts">
/** 「查現場」開關(仿 Claude 的搜尋開關)。旁邊刻意不寫預估時間。 */
defineProps<{ modelValue: boolean; disabled?: boolean }>();
const emit = defineEmits<{ (e: "update:modelValue", value: boolean): void }>();
</script>

<style scoped>
.live-switch {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-h);
  padding: 0 var(--space-3) 0 var(--space-2);
  border: 1px solid var(--color-gray-200);
  border-radius: var(--radius-full);
  background-color: var(--color-gray-0);
  color: var(--color-gray-900);
  font-size: var(--text-sm);
  font-weight: var(--weight-medium);
  cursor: pointer;
  user-select: none;
  transition: background-color var(--duration-fast) var(--ease-out);
}
.live-switch:hover {
  background-color: var(--color-gray-100);
}
.live-switch.is-on {
  border-color: var(--color-primary-100);
  background-color: var(--color-primary-surface);
  color: var(--color-primary-text);
}
.live-switch:disabled {
  color: var(--color-gray-400);
  cursor: not-allowed;
}
.track {
  position: relative;
  width: var(--space-8);
  height: var(--space-4);
  border-radius: var(--radius-full);
  /* 關閉狀態的軌道也要跟底色有 3:1 對比,才看得出這是一個開關 */
  background-color: var(--color-gray-600);
  transition: background-color var(--duration-fast) var(--ease-out);
}
.is-on .track {
  background-color: var(--color-primary-600);
}
.live-switch:disabled .track {
  background-color: var(--color-gray-200);
}
.knob {
  position: absolute;
  /* 軌道 16px、圓點 12px,上下左右各留半個 space-1 */
  top: calc(var(--space-1) / 2);
  left: calc(var(--space-1) / 2);
  width: var(--space-3);
  height: var(--space-3);
  border-radius: var(--radius-full);
  background-color: var(--color-on-primary);
  transition: transform var(--duration-fast) var(--ease-out);
}
.is-on .knob {
  transform: translateX(var(--space-4));
}
@media (max-width: 767px), (pointer: coarse) {
  .live-switch {
    min-height: var(--control-h-touch);
  }
}
</style>
