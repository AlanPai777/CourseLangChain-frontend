<template>
  <AppModal :open="open" title="來源" size="md" @close="emit('close')">
    <div class="flex flex-col gap-4">
      <p class="text-sm text-gray-600">{{ note }}</p>
      <ul class="sm-groups">
        <li v-for="(g, gi) in sources.groups" :key="groupKey(g)" class="sm-group">
          <button
            type="button"
            class="sm-ghead"
            :aria-expanded="isOpen(groupKey(g), gi)"
            @click="toggle(groupKey(g), gi)"
          >
            <SiteLogo :host="g.host === 'fixed' ? '' : g.host" :name="g.name" :size="32" :shape="logoShape" />
            <span class="sm-gtext">
              <span class="font-medium">{{ g.name }}</span>
              <span class="text-sm text-gray-600">{{ g.items.length }} 筆來源</span>
            </span>
            <Icon icon="mingcute:down-line" class="sm-chev" :class="{ 'is-open': isOpen(groupKey(g), gi) }" aria-hidden="true" />
          </button>
          <ul v-if="isOpen(groupKey(g), gi)" class="sm-items">
            <li v-for="it in g.items" :key="it.url + it.title" class="sm-item">
              <a v-if="it.url" :href="it.url" target="_blank" rel="noopener noreferrer" class="sm-link">
                {{ it.title }}<span class="sr-only">(另開新分頁)</span>
              </a>
              <span v-else class="sm-plain">{{ it.title }}</span>
              <StateChip :state="it.state" :label="it.label" />
              <span class="sm-time">{{ it.time }}</span>
              <p v-if="it.tlsUnverified" class="sm-small">系統讀取這個網站時沒有驗證憑證。</p>
            </li>
          </ul>
        </li>
      </ul>
    </div>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive } from "vue";
import { Icon } from "@iconify/vue";
import AppModal from "./AppModal.vue";
import SiteLogo from "./SiteLogo.vue";
import StateChip from "./StateChip.vue";
import { dateText } from "../utils/progressStyle";

/**
 * 來源視窗(仿 America.gov 的 Sources):依網站分組、每組可展開、每筆是連結並標示是現場核對還是資料庫。
 * 只列「內容真的進到答案資料裡的頁面」(由後端決定);內建固定資料沒有網址,只顯示名稱。
 */
const props = defineProps<{ sources: SourcesPayload; open: boolean; logoShape?: "circle" | "square" }>();
const emit = defineEmits<{ (e: "close"): void }>();

const state = reactive<Record<string, boolean>>({});
// 同一個主機可能分成兩組(moltke 的表單和活動網),所以用主機加名稱區分
const groupKey = (g: { host: string; name: string }) => `${g.host} ${g.name}`;
// 預設只展開第一組;使用者點過就照使用者的
const isOpen = (key: string, index: number) => (key in state ? state[key] : index === 0);
const toggle = (key: string, index: number) => {
  state[key] = !isOpen(key, index);
};

const note = computed(() =>
  props.sources.live
    ? "每筆來源都標示最近一次與官網核對的時間。這是本題讀過的頁面,不一定每一頁都用在答案裡。"
    : `這題關閉了「查現場」,答案來自資料庫(${dateText(props.sources.snapshotDate)}更新)。`
);
</script>

<style scoped>
.sm-group {
  border-top: 1px solid var(--color-gray-200);
}
.sm-ghead {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  min-height: var(--control-h-touch);
  padding: var(--space-3) 0;
  text-align: left;
}
.sm-ghead:hover .sm-gtext > :first-child {
  text-decoration: underline;
  text-underline-offset: 2px;
}
.sm-gtext {
  display: flex;
  flex: 1;
  flex-direction: column;
}
.sm-chev {
  flex: none;
  width: var(--space-4);
  height: var(--space-4);
  transition: transform var(--duration-fast) var(--ease-out);
}
.sm-chev.is-open {
  transform: rotate(180deg);
}
.sm-items {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: 0 0 var(--space-4) var(--space-12);
}
.sm-item {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--space-1) var(--space-3);
  font-size: var(--text-sm);
}
.sm-link {
  flex: 1 1 12rem;
  min-width: 0;
  color: var(--color-primary-text);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.sm-plain {
  flex: 1 1 12rem;
  min-width: 0;
}
.sm-time {
  flex: none;
  /* 換行之後也停在右邊 */
  margin-left: auto;
  min-width: 7rem;
  color: var(--color-gray-600);
  font-size: var(--text-xs);
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.sm-small {
  flex-basis: 100%;
  color: var(--color-gray-600);
  font-size: var(--text-xs);
}
@media (max-width: 639px) {
  .sm-items {
    padding-left: 0;
  }
  .sm-time {
    margin-left: 0;
    min-width: 0;
    text-align: left;
  }
}
</style>
