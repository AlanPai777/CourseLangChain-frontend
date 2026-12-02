<template>
  <AppModal :open="!!openId" size="lg" @close="close">
    <!-- 標頭:課名、基本資訊、動作。內容再長,這一塊都固定在上方 -->
    <template #title="{ id }">
      <template v-if="card">
        <h2 :id="id" class="text-xl font-bold">{{ card.name || "(未命名課程)" }}</h2>
        <p v-if="card.name_en" class="text-sm text-gray-600 mt-1">{{ card.name_en }}</p>
      </template>
      <template v-else>
        <h2 :id="id" class="sr-only">課程詳細資料</h2>
        <div class="flex flex-col gap-2" aria-hidden="true">
          <span class="ui-skeleton h-6 w-2/3"></span>
          <span class="ui-skeleton h-4 w-1/3"></span>
        </div>
      </template>
    </template>

    <div class="flex flex-col gap-6">
      <div v-if="card" class="flex flex-col gap-4">
        <ul class="flex flex-wrap gap-2" aria-label="課程資訊">
          <li v-for="chip in chips" :key="chip.icon" class="badge badge-primary gap-1 py-1">
            <Icon :icon="chip.icon" class="h-4 w-4" aria-hidden="true" />
            {{ chip.text }}
          </li>
        </ul>

        <div class="flex flex-wrap gap-2">
          <!-- 這個視窗的主要行動:加入課表 -->
          <button
            type="button"
            class="btn"
            :class="inSchedule ? '' : 'btn-primary'"
            :disabled="scheduleLoading || inSchedule"
            :title="inSchedule ? '這門課已經在你的課表裡' : ''"
            @click="addToSchedule"
          >
            <span v-if="adding" class="loading loading-spinner loading-sm" aria-hidden="true"></span>
            <Icon v-else :icon="inSchedule ? 'mingcute:check-line' : 'mingcute:add-line'" class="h-5 w-5" aria-hidden="true" />
            {{ inSchedule ? "已在課表" : "加入課表" }}
          </button>
          <button type="button" class="btn" :aria-pressed="inPreference" @click="togglePreference">
            <Icon :icon="inPreference ? 'mingcute:star-fill' : 'mingcute:star-line'" class="h-5 w-5" aria-hidden="true" />
            {{ inPreference ? "移出志願序" : "加入志願序" }}
          </button>
          <a
            v-if="card.syllabus_url"
            :href="card.syllabus_url"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-ghost"
          >
            <Icon icon="mingcute:external-link-line" class="h-5 w-5" aria-hidden="true" />
            官方課程大綱<span class="sr-only">(另開新分頁)</span>
          </a>
          <a
            v-if="card.teacher_url"
            :href="card.teacher_url"
            target="_blank"
            rel="noopener noreferrer"
            class="btn btn-ghost"
          >
            <Icon icon="mingcute:user-3-line" class="h-5 w-5" aria-hidden="true" />
            教師資訊<span class="sr-only">(另開新分頁)</span>
          </a>
        </div>
        <p v-if="message" class="ui-alert ui-alert-info" role="status">
          <Icon icon="mingcute:information-line" class="h-5 w-5" aria-hidden="true" />
          <span>{{ message }}</span>
        </p>
      </div>

      <!-- 內容:大綱各段落,常用的三段預設展開 -->
      <div class="flex flex-col gap-2">
        <template v-if="loading">
          <span v-for="n in 3" :key="n" class="ui-skeleton h-12 w-full" aria-hidden="true"></span>
          <span class="sr-only" role="status">課程資料載入中</span>
        </template>

        <div v-else-if="error" class="ui-alert ui-alert-danger" role="alert">
          <Icon icon="mingcute:warning-line" class="h-5 w-5" aria-hidden="true" />
          <div class="flex flex-col gap-2">
            <p>{{ error }}</p>
            <div>
              <button type="button" class="btn btn-sm" @click="retry">
                <Icon icon="mingcute:refresh-2-line" class="h-4 w-4" aria-hidden="true" />
                重試
              </button>
            </div>
          </div>
        </div>

        <template v-else-if="card">
          <div v-if="!sections.length" class="empty">
            <span class="ui-icon-chip empty-icon" aria-hidden="true">
              <Icon icon="mingcute:document-line" class="h-8 w-8" />
            </span>
            <p class="font-medium">這門課沒有填寫課程大綱</p>
            <p v-if="card.syllabus_url" class="text-sm text-gray-600">可以點上方的「官方課程大綱」看學校頁面。</p>
          </div>
          <details v-for="s in sections" :key="s.key" class="section group" :open="s.open">
            <summary class="section-head">
              <Icon :icon="s.icon" class="h-5 w-5 text-primary-text" aria-hidden="true" />
              {{ s.label }}
              <Icon
                icon="mingcute:down-line"
                class="h-5 w-5 ml-auto transition-transform duration-fast group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div class="section-body">
              <p v-for="(line, i) in s.lines" :key="i" class="whitespace-pre-line">{{ line }}</p>
            </div>
          </details>
        </template>
      </div>
    </div>

    <!-- 頁尾:科目代號(選課系統用得到)與資料來源 -->
    <template v-if="card" #footer>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm w-full">
        <span class="text-gray-600">科目代號</span>
        <span class="font-mono">{{ code }}</span>
        <button type="button" class="btn btn-ghost btn-sm" @click="copyCode">
          <Icon :icon="copied ? 'mingcute:check-line' : 'mingcute:copy-2-line'" class="h-4 w-4" aria-hidden="true" />
          {{ copied ? "已複製" : "複製代號" }}
        </button>
        <span class="text-xs text-gray-600 sm:ml-auto">資料來源:政大全校課程查詢系統,以學校公告為準</span>
      </div>
    </template>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import AppModal from "./AppModal.vue";
import { useCourseDetail } from "../composables/useCourseDetail";
import { useSchedule } from "../composables/useSchedule";
import { usePreference } from "../composables/usePreference";
import { useToast } from "../composables/useToast";
import { SECTIONS, creditsText, paragraphs, subjectCode } from "../utils/courseText";

/**
 * 課程詳細資料卡片。
 *
 * 全頁只掛一份(ScheduleApp),由 useCourseDetail().open(courseId) 打開 ——
 * 聊天候選卡片、課表面板、排課方案、志願序清單點課名都走這裡。
 * 資料來自 GET /api/courses/{id},直接讀資料庫、不經 LLM,所以不會有轉述錯誤。
 */
const { openId, card, loading, error, close, retry } = useCourseDetail();
const { courses: scheduled, loading: scheduleLoading, lastMessage, addCourse } = useSchedule();
const { has, toggle } = usePreference();
const { show: toast } = useToast();

const chips = computed(() => {
  const c = card.value;
  if (!c) return [];
  return [
    { icon: "mingcute:user-3-line", text: c.teacher },
    { icon: "mingcute:time-line", text: c.time || "時間未定" },
    { icon: "mingcute:book-2-line", text: creditsText(c.credits) },
    { icon: "mingcute:location-line", text: c.classroom },
    { icon: "mingcute:building-2-line", text: c.unit },
    { icon: "mingcute:translate-line", text: c.language },
  ].filter((chip): chip is { icon: string; text: string } => !!chip.text);
});

const sections = computed(() => {
  const c = card.value;
  if (!c) return [];
  return SECTIONS.map((s) => ({ ...s, lines: paragraphs(c[s.key]) })).filter(
    (s) => s.lines.length > 0
  );
});

const code = computed(() => (card.value ? subjectCode(card.value.course_id) : ""));
const inSchedule = computed(() =>
  scheduled.value.some((c) => c.course_id === card.value?.course_id)
);
const inPreference = computed(() => !!card.value && has(card.value.course_id));

// 換一門課就清掉上一門的提示訊息
const message = ref("");
const copied = ref(false);
const adding = ref(false);
watch(openId, () => {
  message.value = "";
  copied.value = false;
});

const addToSchedule = async () => {
  if (!card.value) return;
  adding.value = true;
  await addCourse(card.value.course_id);
  adding.value = false;
  message.value = lastMessage.value;
};

const togglePreference = () => {
  const c = card.value;
  if (!c) return;
  const wasIn = inPreference.value;
  toggle({
    course_id: c.course_id,
    name: c.name ?? "",
    time: c.time ?? "",
    teacher: c.teacher ?? "",
    credits: c.credits === null ? "" : String(c.credits),
  });
  toast(wasIn ? `已把「${c.name}」移出志願序` : `已把「${c.name}」加入志願序`, { tone: wasIn ? "info" : "success" });
};

const copyCode = async () => {
  try {
    await navigator.clipboard.writeText(code.value);
    copied.value = true;
    window.setTimeout(() => (copied.value = false), 2000);
  } catch {
    // http 的區網位址沒有剪貼簿權限;代號就在畫面上,使用者可以自己選取
    toast("這個瀏覽器不允許自動複製,請手動選取科目代號", { tone: "danger" });
  }
};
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
.section {
  border: 1px solid var(--color-gray-200);
  border-radius: var(--radius-md);
}
.section-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-h-touch);
  padding: var(--space-3) var(--space-4);
  font-weight: var(--weight-medium);
  list-style: none;
  cursor: pointer;
}
.section-head::-webkit-details-marker {
  display: none;
}
.section-head:hover {
  background-color: var(--color-gray-50);
}
.section-body {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: 0 var(--space-4) var(--space-4);
  font-size: var(--text-sm);
}
</style>
