<template>
  <AppModal :open="open" title="志願序" size="md" @close="emits('close')">
    <div class="flex flex-col gap-4">
      <!-- 把課表整批帶進來。帶進來之後就是普通項目,可以個別刪掉 -->
      <div v-if="scheduleNotInList.length">
        <button type="button" class="btn" @click="addMany(scheduleNotInList)">
          <Icon icon="mingcute:add-line" class="h-5 w-5" aria-hidden="true" />
          加入課表裡的 {{ scheduleNotInList.length }} 門課
        </button>
      </div>

      <div v-if="!entries.length" class="empty">
        <span class="ui-icon-chip empty-icon" aria-hidden="true">
          <Icon icon="mingcute:list-ordered-line" class="h-8 w-8" />
        </span>
        <p class="font-medium">還沒有任何志願</p>
        <p class="text-sm text-gray-600">
          用上面的按鈕把課表帶進來,或在對話結果的課程卡片上按「加入志願序」。
        </p>
      </div>

      <template v-else>
        <p class="text-sm text-gray-600">
          共 {{ entries.length }} 門課。右邊的選上機率依官方分發結果計算(目前只有通識與體育)。
        </p>
        <!-- 編號規則是次要資訊:收起來,想知道再點開 -->
        <details class="text-sm">
          <summary class="cursor-pointer text-gray-600">編號為什麼是這些數字?</summary>
          <p class="mt-2 text-gray-600">
            編號以 100 均分(目前間距 {{ step }}),拉開是為了日後想在中間插一門新的課時,不必把後面整串重編。
            填的數字只決定先後,選課系統會重新編成第 1、2、3…志願。
          </p>
        </details>

        <ol class="flex flex-col gap-2">
          <li v-for="(e, i) in entries" :key="e.course_id" class="pref-row">
            <span class="order-no" :aria-label="`志願編號 ${e.order}`">{{ e.order }}</span>
            <div class="grow min-w-0">
              <button
                type="button"
                class="pref-name"
                :title="`${e.name}(看課程大綱)`"
                @click="openDetail(e.course_id)"
              >
                {{ e.name }}
              </button>
              <p class="text-xs text-gray-600 truncate">
                {{ e.time || "時間未定" }} ・ {{ e.teacher || "－" }}
              </p>
              <span
                v-if="badges[i]"
                class="badge mt-1"
                :class="TONE_CLASS[badges[i]!.tone]"
                :title="badges[i]!.title"
              >
                第 {{ i + 1 }} 志願 {{ badges[i]!.text }}
              </span>
            </div>
            <div class="flex shrink-0">
              <button
                type="button"
                class="btn btn-ghost btn-square btn-sm"
                :disabled="i === 0"
                :aria-label="`把「${e.name}」往前移`"
                :title="i === 0 ? '已經是第一志願' : '往前移'"
                @click="move(e.course_id, -1)"
              >
                <Icon icon="mingcute:up-line" class="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="btn btn-ghost btn-square btn-sm"
                :disabled="i === entries.length - 1"
                :aria-label="`把「${e.name}」往後移`"
                :title="i === entries.length - 1 ? '已經是最後一個志願' : '往後移'"
                @click="move(e.course_id, 1)"
              >
                <Icon icon="mingcute:down-line" class="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="btn btn-ghost btn-square btn-sm"
                :aria-label="`從志願序移除「${e.name}」`"
                title="從志願序移除"
                @click="removeWithUndo(e.course_id, e.name)"
              >
                <Icon icon="mingcute:close-line" class="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </li>
        </ol>

        <!-- 建議排序:期望選上門數最大的排法。只給建議,使用者按「套用」才會動清單 -->
        <section v-if="suggestion" class="ui-card p-4 flex flex-col gap-3 text-sm" aria-label="建議排序">
          <p v-if="applied" role="status">
            <Icon icon="mingcute:check-circle-line" class="h-5 w-5 inline align-text-bottom text-success" aria-hidden="true" />
            已套用建議排序,期望選上約 <b>{{ fmt(suggestion.after) }}</b> 門。
          </p>
          <template v-else-if="suggestion.changed">
            <p>
              目前排法期望選上 <b>{{ fmt(suggestion.before) }}</b> 門 → 建議排法
              <b>{{ fmt(suggestion.after) }}</b> 門
            </p>
            <ol class="list-decimal pl-6">
              <li v-for="id in suggestion.order" :key="id">
                {{ nameOf(id) }}
                <span v-if="suggestion.pinned.includes(id)" class="text-gray-600">(沒有官方資料,位置不動)</span>
              </li>
            </ol>
            <details>
              <summary class="cursor-pointer text-gray-600">建議是怎麼算的?</summary>
              <p class="mt-2 text-xs text-gray-600">
                體育最多算 1 門(選上一門後,後面的體育不分發),通識逐門相加。
                建議只看選上機率,不知道你比較想上哪一門;最想上的課被往後移的話,套用後可以再手動調回來。
                <template v-if="!suggestion.exact">課程較多,這是近似的排法。</template>
              </p>
            </details>
            <div class="flex flex-wrap gap-2">
              <button type="button" class="btn" @click="applySuggestion">套用建議排序</button>
              <button type="button" class="btn btn-ghost" @click="suggestion = null">保留原順序</button>
            </div>
          </template>
          <p v-else role="status">目前的排法已經是期望選上門數最高的排法(約 {{ fmt(suggestion.before) }} 門)。</p>
        </section>

        <p v-for="msg in errors" :key="msg" class="ui-alert ui-alert-warning" role="alert">
          <Icon icon="mingcute:warning-line" class="h-5 w-5" aria-hidden="true" />
          <span>{{ msg }}</span>
        </p>
      </template>
    </div>

    <template v-if="entries.length" #footer>
      <button type="button" class="btn btn-ghost mr-auto" @click="clearWithUndo">
        <Icon icon="mingcute:delete-2-line" class="h-5 w-5" aria-hidden="true" />
        清空志願序
      </button>
      <button
        type="button"
        class="btn"
        :disabled="suggesting"
        title="依選上機率,算出期望選上門數最多的排法"
        @click="suggest"
      >
        <span v-if="suggesting" class="loading loading-spinner loading-sm" aria-hidden="true"></span>
        <Icon v-else icon="mingcute:sort-descending-line" class="h-5 w-5" aria-hidden="true" />
        {{ suggesting ? "計算中…" : "建議排序" }}
      </button>
      <!-- 這個視窗最後要做的事:把清單帶去選課系統 -->
      <button type="button" class="btn btn-primary" @click="copy">
        <Icon :icon="copied ? 'mingcute:check-line' : 'mingcute:copy-2-line'" class="h-5 w-5" aria-hidden="true" />
        {{ copied ? "已複製" : "複製清單" }}
      </button>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import AppModal from "./AppModal.vue";
import {
  MAX_ORDER,
  chanceBadge,
  fetchOrderSuggestion,
  usePreference,
  usePreferenceChances,
  type ChanceTone,
  type OrderSuggestion,
} from "../composables/usePreference";
import { useCourseDetail } from "../composables/useCourseDetail";
import { useToast } from "../composables/useToast";

/**
 * 志願序表單。
 *
 * 加課有兩條路:聊天候選卡片上的「加入志願序」、以及這裡的「加入課表裡的 N 門課」。
 * **兩者都是明確動作**,清單裡不會有使用者沒點過的東西 —— 所以每一列都刪得掉。
 *
 * 編號規則在 usePreference.orderNumber(n 門課把 1~100 均分),
 * 這裡只負責互動與呈現,數字一律問 composable,不在畫面上自己算一套。
 */
defineProps<{ open: boolean }>();
const emits = defineEmits<{ (e: "close"): void }>();

const { entries, addMany, remove, move, clear, reorder, snapshot, restore, scheduleNotInList, asText } =
  usePreference();
const { open: openDetail } = useCourseDetail();
const { chances, error: chanceError } = usePreferenceChances();
const { show: toast } = useToast();

// class 名稱要完整寫出來:Tailwind 只認得原始碼裡字面出現的 class,`badge-${tone}` 會在 build 時被刪掉
const TONE_CLASS: Record<ChanceTone, string> = {
  success: "badge-success",
  warning: "badge-warning",
  error: "badge-error",
  ghost: "badge-outline",
};

/** 每一列的機率徽章;第 i 列 = 第 i+1 志願(選課系統會把填的數字重新編號)。 */
const badges = computed(() =>
  entries.value.map((e, i) => chanceBadge(chances.value[e.course_id], i + 1))
);

const step = computed(() =>
  Math.max(1, Math.floor(MAX_ORDER / Math.max(1, entries.value.length)))
);

// ── 移除與清空:直接做,Toast 給「復原」 ──
const removeWithUndo = (id: string, name: string) => {
  const saved = snapshot();
  remove(id);
  toast(`已從志願序移除「${name}」`, { tone: "info", action: { label: "復原", run: () => restore(saved) } });
};
const clearWithUndo = () => {
  const saved = snapshot();
  clear();
  toast(`已清空志願序(${saved.length} 門課)`, { tone: "info", action: { label: "復原", run: () => restore(saved) } });
};

// ── 建議排序 ──
const suggestion = ref<OrderSuggestion | null>(null);
const suggesting = ref(false);
const suggestError = ref("");
const applied = ref(false);

const fmt = (x: number) => x.toFixed(2);
const nameOf = (id: string) => entries.value.find((e) => e.course_id === id)?.name ?? id;

const suggest = async () => {
  suggesting.value = true;
  suggestError.value = "";
  applied.value = false;
  try {
    suggestion.value = await fetchOrderSuggestion(entries.value);
  } catch {
    suggestion.value = null;
    suggestError.value = "建議排序暫時算不出來,伺服器沒有回應。請稍後再按一次。";
  } finally {
    suggesting.value = false;
  }
};

const applySuggestion = () => {
  if (!suggestion.value) return;
  const saved = snapshot();
  reorder(suggestion.value.order);
  toast("已套用建議排序", { action: { label: "復原", run: () => restore(saved) } });
};

// 清單變成建議的順序 = 剛按了套用;變成別的順序(手動調整、加刪課)= 建議作廢
watch(
  () => entries.value.map((e) => e.course_id).join(","),
  (ids) => {
    if (!suggestion.value) return;
    const same = ids === suggestion.value.order.join(",");
    applied.value = same && suggestion.value.changed;
    if (!same) suggestion.value = null;
  }
);

const copied = ref(false);
const copyError = ref("");

const copy = async () => {
  copyError.value = "";
  try {
    // navigator.clipboard 需要安全上下文(https / localhost);http 的區網位址會沒有
    await navigator.clipboard.writeText(asText());
    copied.value = true;
    toast(`已複製 ${entries.value.length} 門課,可以貼到選課系統了`);
    window.setTimeout(() => (copied.value = false), 2000);
  } catch {
    copyError.value = "這個瀏覽器不允許自動複製,請手動選取上面的清單。";
  }
};

const errors = computed(() => [suggestError.value, copyError.value, chanceError.value].filter(Boolean));
</script>

<style scoped>
.empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-8) var(--space-4);
  text-align: center;
}
.empty-icon {
  width: var(--space-16);
  height: var(--space-16);
  margin-bottom: var(--space-2);
  border-radius: var(--radius-full);
}
.pref-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-3);
  border: 1px solid var(--color-gray-200);
  border-radius: var(--radius-md);
}
/* 志願編號:淺藍圓角方塊,一眼看出順序 */
.order-no {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  min-width: var(--space-8);
  height: var(--space-8);
  padding: 0 var(--space-1);
  border-radius: var(--radius-sm);
  background-color: var(--color-primary-surface-strong);
  color: var(--color-primary-text);
  font-size: var(--text-sm);
  font-weight: var(--weight-bold);
  font-variant-numeric: tabular-nums;
}
.pref-name {
  display: block;
  width: 100%;
  overflow: hidden;
  color: var(--color-primary-text);
  font-weight: var(--weight-medium);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pref-name:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>
