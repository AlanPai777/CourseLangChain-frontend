<template>
  <!-- 外觀切換:三個選項直接攤開(辨識優於回憶),鍵盤用左右方向鍵切換 -->
  <div role="radiogroup" aria-label="外觀" class="theme-switch" @keydown="onKey">
    <button
      v-for="o in OPTIONS"
      :key="o.value"
      ref="buttons"
      type="button"
      role="radio"
      class="theme-opt"
      :class="{ 'is-on': mode === o.value }"
      :aria-checked="mode === o.value"
      :tabindex="mode === o.value ? 0 : -1"
      :aria-label="o.label"
      :title="o.label"
      @click="mode = o.value"
    >
      <Icon :icon="o.icon" class="h-5 w-5" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { Icon } from "@iconify/vue";
import { useTheme, type ThemeMode } from "../composables/useTheme";

const { mode } = useTheme();
const buttons = ref<HTMLButtonElement[]>([]);

const OPTIONS: { value: ThemeMode; label: string; icon: string }[] = [
  { value: "system", label: "外觀：跟隨系統", icon: "mingcute:computer-line" },
  { value: "light", label: "外觀：淺色", icon: "mingcute:sun-line" },
  { value: "dark", label: "外觀：深色", icon: "mingcute:moon-line" },
];

const onKey = (e: KeyboardEvent) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  const i = OPTIONS.findIndex((o) => o.value === mode.value);
  const next = (i + step + OPTIONS.length) % OPTIONS.length;
  mode.value = OPTIONS[next].value;
  buttons.value[next]?.focus();
};
</script>

<style scoped>
.theme-switch {
  display: inline-flex;
  gap: var(--space-1);
  padding: var(--space-1);
  border-radius: var(--radius-md);
  background-color: var(--color-gray-100);
}
.theme-opt {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--control-h-sm);
  height: var(--control-h-sm);
  border-radius: var(--radius-sm);
  color: var(--color-gray-600);
  transition: background-color var(--duration-fast) var(--ease-out);
}
.theme-opt:hover {
  color: var(--color-gray-900);
}
.theme-opt.is-on {
  background-color: var(--color-gray-0);
  color: var(--color-primary-text);
  box-shadow: var(--shadow-sm);
}
@media (max-width: 767px), (pointer: coarse) {
  .theme-opt {
    width: var(--control-h-touch);
    height: var(--control-h-touch);
  }
}
</style>
