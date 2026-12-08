<template>
  <div class="progress-list">
    <template v-for="it in items" :key="it.id">
      <p v-if="it.type === 'note'" class="pl-note">{{ it.text }}</p>

      <div v-else class="pl-group">
        <button type="button" class="pl-head" :aria-expanded="!!open[it.id]" @click="toggle(it.id)">
          <span class="pl-verb">{{ VERB_LABEL[it.verb] ?? it.verb }}</span>
          <span class="pl-title">{{ it.title }}</span>
          <Icon icon="mingcute:right-line" class="pl-chev" :class="{ 'is-open': open[it.id] }" aria-hidden="true" />
        </button>

        <div v-if="open[it.id]" class="pl-rows">
          <p v-if="!it.rows.length" class="pl-empty">沒有找到相關頁面</p>
          <template v-for="r in it.rows" :key="r.id">
            <component
              :is="r.url ? 'a' : 'div'"
              class="pl-row"
              v-bind="r.url ? { href: r.url, target: '_blank', rel: 'noopener noreferrer' } : {}"
            >
              <SiteLogo :host="r.host" :name="r.siteName" :shape="logoShape" />
              <span class="pl-main">
                <span class="pl-row-title">{{ r.title }}</span>
                <span v-if="r.host" class="pl-host">{{ r.host }}</span>
              </span>
              <StateChip :state="r.state" :label="r.label" />
              <span class="pl-time">{{ r.time }}</span>
              <template v-if="r.url">
                <Icon icon="mingcute:arrow-right-up-line" class="pl-open" aria-hidden="true" />
                <span class="sr-only">（另開新分頁）</span>
              </template>
            </component>
            <p v-if="r.tlsUnverified" class="pl-small">系統讀取這個網站時沒有驗證憑證。</p>
          </template>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { reactive } from "vue";
import { Icon } from "@iconify/vue";
import SiteLogo from "./SiteLogo.vue";
import StateChip from "./StateChip.vue";
import { VERB_LABEL } from "../composables/useChat";

/**
 * 進度清單(仿 Claude 的 Searched the web):依時間順序混排說明行與動作區塊;區塊預設收合,點開是頁面列,
 * 整列是連結,點了直接開官網頁面(開新分頁)。區塊旁刻意不加「執行中」記號——最上面那一行已經寫了現在在做什麼。
 */
defineProps<{ items: ProgressItem[]; logoShape?: "circle" | "square" }>();

const open = reactive<Record<string, boolean>>({});
const toggle = (id: string) => {
  open[id] = !open[id];
};
</script>

<style scoped>
.progress-list {
  overflow: hidden;
  padding: var(--space-1) 0;
  border: 1px solid var(--color-gray-200);
  border-left: var(--space-1) solid var(--color-primary-100);
  border-radius: var(--radius-md);
  background-color: var(--color-gray-0);
  font-size: var(--progress-text, var(--text-sm));
}
/* 狀態標籤跟清單裡的次要文字同一個大小;只改清單裡的,來源視窗的標籤不動 */
.progress-list :deep(.state-chip) {
  font-size: var(--progress-note, var(--text-xs));
}
.pl-note {
  padding: var(--space-2) var(--space-4);
  color: var(--color-gray-600);
}
.pl-head {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  min-height: var(--control-h);
  padding: var(--space-2) var(--space-4);
  color: var(--color-gray-900);
  text-align: left;
}
.pl-head:hover {
  background-color: var(--color-primary-surface);
}
.pl-verb {
  flex: none;
  color: var(--color-primary-text);
  font-weight: var(--weight-medium);
}
.pl-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pl-chev {
  flex: none;
  width: var(--space-4);
  height: var(--space-4);
  color: var(--color-gray-600);
  transition: transform var(--duration-fast) var(--ease-out);
}
.pl-chev.is-open {
  transform: rotate(90deg);
}
.pl-rows {
  margin: var(--space-1) 0;
  border-top: 1px solid var(--color-gray-200);
  border-bottom: 1px solid var(--color-gray-200);
  background-color: var(--color-gray-50);
}
.pl-empty {
  padding: var(--space-2) var(--space-8);
  color: var(--color-gray-600);
}
.pl-row {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--control-h);
  padding: var(--space-2) var(--space-4) var(--space-2) var(--space-8);
  border-top: 1px solid var(--color-gray-200);
  color: var(--color-gray-900);
  text-decoration: none;
}
.pl-row:first-child {
  border-top: 0;
}
a.pl-row:hover {
  background-color: var(--color-primary-surface);
}
.pl-main {
  display: flex;
  flex: 1;
  align-items: baseline;
  gap: var(--space-2);
  min-width: 0;
}
.pl-row-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pl-host,
.pl-time {
  flex: none;
  color: var(--color-gray-600);
  font-size: var(--progress-note, var(--text-xs));
}
.pl-time {
  min-width: 6rem;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.pl-open {
  flex: none;
  width: var(--space-4);
  height: var(--space-4);
  color: var(--color-primary-text);
}
.pl-small {
  padding: 0 var(--space-4) var(--space-2) var(--space-16);
  color: var(--color-gray-600);
  font-size: var(--progress-note, var(--text-xs));
}
@media (max-width: 639px) {
  .pl-host,
  .pl-time {
    display: none;
  }
  /* 名稱完整顯示,狀態標籤排到下一行 */
  .pl-row {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas:
      "logo name open"
      ". state .";
    row-gap: var(--space-1);
    padding-left: var(--space-4);
  }
  .pl-row > .site-logo {
    grid-area: logo;
  }
  .pl-main {
    grid-area: name;
  }
  .pl-row-title {
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .pl-row > .state-chip {
    grid-area: state;
    justify-self: start;
  }
  .pl-open {
    grid-area: open;
  }
  .pl-small {
    padding-left: var(--space-4);
  }
}
@media (max-width: 767px), (pointer: coarse) {
  .pl-head,
  a.pl-row {
    min-height: var(--control-h-touch);
  }
}
</style>
