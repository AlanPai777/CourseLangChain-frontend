<template>
  <header class="app-header">
    <nav class="app-header-inner" aria-label="主要導覽">
      <!-- Logo 在左上、連回首頁(Jakob's law:大家都這樣用);在子網域上連回主網域 -->
      <SiteLink :to="site.links.home" class="brand" :aria-label="`${title},回首頁`">
        <span class="brand-mark" aria-hidden="true">
          <Icon :icon="icon" class="h-5 w-5" />
        </span>
        <span class="brand-name">{{ title }}</span>
      </SiteLink>

      <div class="grow" />

      <!--
        頁面專屬的動作(切換助理、使用說明、Moodle)與外觀切換。
        寬螢幕直接排在右邊;窄螢幕收進「選單」,只把最常用的「新對話」留在外面(首頁只有外觀)。
        同一份 DOM 用 CSS 切換兩種排法,不渲染兩次 —— Moodle 元件掛兩份會重複打 API。
      -->
      <div
        id="nav-menu"
        ref="menuEl"
        class="nav-actions"
        :class="{ 'is-open': menuOpen }"
        @click="onMenuClick"
      >
        <SiteLink v-if="switchTo" :to="switchTo.to" class="btn btn-ghost">
          <Icon icon="mingcute:transfer-line" class="h-5 w-5" aria-hidden="true" />
          {{ switchTo.label }}
        </SiteLink>
        <slot name="actions" />
        <div class="nav-theme" data-keep-menu>
          <span class="nav-theme-label">外觀</span>
          <ThemeSwitch />
        </div>
      </div>

      <button
        v-if="showNewChat"
        type="button"
        class="btn nav-new"
        aria-label="新對話"
        :title="newChatHint"
        @click="emits('delete')"
      >
        <Icon icon="mingcute:add-line" class="h-5 w-5" aria-hidden="true" />
        <span class="hidden sm:inline">新對話</span>
      </button>

      <button
        ref="toggleEl"
        type="button"
        class="btn btn-ghost btn-square menu-toggle"
        aria-controls="nav-menu"
        :aria-expanded="menuOpen"
        :aria-label="menuOpen ? '關閉選單' : '開啟選單'"
        @click="menuOpen = !menuOpen"
      >
        <Icon :icon="menuOpen ? 'mingcute:close-line' : 'mingcute:menu-line'" class="h-6 w-6" aria-hidden="true" />
      </button>
    </nav>
  </header>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { onClickOutside } from "@vueuse/core";
import { Icon } from "@iconify/vue";
import ThemeSwitch from "./ThemeSwitch.vue";
import SiteLink from "./SiteLink.vue";
import { site } from "../site";

withDefaults(
  defineProps<{
    title?: string;
    icon?: string;
    /** to 用 site.links 的值:子網域之間是完整網址,同一個網址底下是路徑 */
    switchTo?: { to: string; label: string };
    /** 首頁、404 沒有對話,不顯示「新對話」 */
    showNewChat?: boolean;
    /** 「新對話」的滑鼠提示:各頁清掉的東西不同(選課助理還會清成績單、Moodle;課表與志願序保留) */
    newChatHint?: string;
  }>(),
  {
    title: "政大選課助理",
    icon: "mingcute:school-line",
    showNewChat: true,
    newChatHint: "開始新對話",
  }
);

const emits = defineEmits<{
  (e: "delete"): void;
}>();

const menuOpen = ref(false);
const menuEl = ref<HTMLElement | null>(null);
const toggleEl = ref<HTMLElement | null>(null);

// 點選單外面、按 Esc、換頁、點了選單裡的項目,都把選單收起來
onClickOutside(menuEl, () => (menuOpen.value = false), { ignore: [toggleEl] });

const onMenuClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement;
  if (target.closest("[data-keep-menu]")) return;
  if (target.closest("a, button")) menuOpen.value = false;
};

const onKey = (e: KeyboardEvent) => {
  if (e.key === "Escape" && menuOpen.value) {
    menuOpen.value = false;
    toggleEl.value?.focus();
  }
};
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));

const route = useRoute();
watch(() => route.fullPath, () => (menuOpen.value = false));
</script>

<style scoped>
/* 導覽列:淺藍底、政大藍字。跟首頁主視覺的漸層接在一起,整體輕、乾淨 */
.app-header {
  position: relative;
  z-index: 30;
  flex: none;
  border-bottom: 1px solid var(--color-primary-line);
  background-color: var(--color-primary-surface-strong);
  color: var(--color-primary-text);
}
.app-header-inner {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4);
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-width: 0;
  min-height: var(--control-h-touch);
  padding-right: var(--space-2);
  border-radius: var(--radius-sm);
  color: var(--color-primary-text);
  font-size: var(--text-lg);
  font-weight: var(--weight-bold);
  text-decoration: none;
}
/* Logo 方塊是導覽列上唯一的實心藍 */
.brand-mark {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--space-8);
  height: var(--space-8);
  border-radius: var(--radius-md);
  background-color: var(--color-primary-700);
  color: var(--color-on-primary);
}
.brand-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* 淺藍底上的按鈕:字用政大藍,hover 浮出白底 */
.app-header :deep(.btn-ghost),
.app-header :deep(.btn-ghost:hover) {
  color: var(--color-primary-text);
}
.app-header :deep(.btn-ghost:hover) {
  background-color: var(--color-gray-0);
}
.nav-new.btn {
  border-color: var(--color-primary-line);
  color: var(--color-primary-text);
}

/* ---- 窄螢幕:收進白底的下拉選單 ---- */
.nav-actions {
  display: none;
}
.nav-actions.is-open {
  position: absolute;
  top: 100%;
  right: var(--space-2);
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: var(--space-1);
  width: min(20rem, calc(100vw - 2 * var(--space-2)));
  margin-top: var(--space-1);
  padding: var(--space-2);
  border: 1px solid var(--color-gray-200);
  border-radius: var(--radius-lg);
  background-color: var(--color-gray-0);
  color: var(--color-gray-900);
  box-shadow: var(--shadow-lg);
}
.nav-actions.is-open :deep(.btn) {
  justify-content: flex-start;
  width: 100%;
}
.nav-actions.is-open :deep(.btn-ghost:hover) {
  background-color: var(--color-primary-surface);
}
.nav-theme {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-2) var(--space-1) var(--space-4);
  border-top: 1px solid var(--color-gray-200);
  margin-top: var(--space-1);
}
.nav-theme-label {
  color: var(--color-gray-600);
  font-size: var(--text-sm);
}

/* ---- 寬螢幕:直接排在導覽列右側 ---- */
@media (min-width: 1024px) {
  .nav-actions,
  .nav-actions.is-open {
    position: static;
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: var(--space-1);
    width: auto;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    box-shadow: none;
  }
  .nav-actions.is-open :deep(.btn) {
    width: auto;
  }
  .nav-actions.is-open :deep(.btn-ghost:hover) {
    background-color: var(--color-gray-0);
  }
  .nav-theme {
    margin: 0 var(--space-2);
    padding: 0;
    border: 0;
  }
  .nav-theme-label {
    display: none;
  }
  .nav-theme :deep(.theme-switch) {
    background-color: var(--color-gray-0);
    box-shadow: inset 0 0 0 1px var(--color-primary-line);
  }
  .nav-theme :deep(.theme-opt.is-on) {
    background-color: var(--color-primary-surface-strong);
    color: var(--color-primary-text);
    box-shadow: none;
  }
  .menu-toggle {
    display: none;
  }
}
</style>
