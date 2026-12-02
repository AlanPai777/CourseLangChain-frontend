<template>
  <aside
    class="panel ui-card flex w-full"
    :class="open ? 'md:w-96' : 'md:w-16'"
    aria-labelledby="panel-title"
  >
    <!-- 標題列:桌機可以收起;手機上整個面板就是一個分頁,不需要收 -->
    <div class="panel-head">
      <h2 id="panel-title" class="text-lg font-bold grow" :class="{ 'md:sr-only': !open }">我的課表</h2>
      <span class="badge badge-primary" :class="{ 'md:hidden': !open }">{{ totalCredits }} 學分</span>
      <button
        type="button"
        class="btn btn-ghost btn-square btn-sm hidden md:inline-flex relative"
        aria-controls="panel-body"
        :aria-expanded="open"
        :aria-label="open ? '收起課表' : `展開課表(目前 ${courses.length} 門課)`"
        :title="open ? '收起課表' : '展開課表'"
        @click="open = !open"
      >
        <Icon
          :icon="open ? 'mingcute:layout-right-line' : 'mingcute:calendar-2-line'"
          class="h-5 w-5"
          aria-hidden="true"
        />
        <span v-if="!open && courses.length" class="badge badge-primary count-dot">{{ courses.length }}</span>
      </button>
    </div>

    <div id="panel-body" class="panel-body" :class="{ 'md:hidden': !open }">
      <!--
        新增:先選學期,再輸入課程代碼。
        全校課程查詢系統顯示的是 9 碼科目代號,課表要用的是 13 碼(學期 + 9 碼),
        選單就是那 4 碼前綴——順帶讓「現在看的是哪個學期」在畫面上看得見。
      -->
      <form class="flex flex-col gap-2" novalidate @submit.prevent="submitAdd">
        <div class="flex items-end gap-2">
          <div class="field shrink-0">
            <label for="term-select" class="field-label">學期</label>
            <select
              id="term-select"
              v-model="term"
              class="select"
              :disabled="loading || terms.length <= 1"
              :title="terms.length <= 1 ? '目前只有這個學期的資料' : '課程代碼所屬學期'"
            >
              <option v-for="t in terms" :key="t.value" :value="t.value">
                {{ t.year }}-{{ t.semester }}
              </option>
            </select>
          </div>
          <div class="field grow">
            <label for="course-id" class="field-label">課程代碼</label>
            <input
              id="course-id"
              v-model="newId"
              type="text"
              inputmode="numeric"
              autocomplete="off"
              enterkeyhint="done"
              class="input w-full"
              :aria-invalid="!!idError"
              aria-describedby="course-id-hint course-id-error"
              :disabled="loading"
              @blur="onIdBlur"
            />
          </div>
          <button class="btn shrink-0" type="submit" :disabled="loading">
            <span v-if="adding" class="loading loading-spinner loading-sm" aria-hidden="true"></span>
            <Icon v-else icon="mingcute:add-line" class="h-5 w-5" aria-hidden="true" />
            加入
          </button>
        </div>
        <p v-if="idError" id="course-id-error" class="field-error">
          <Icon icon="mingcute:warning-line" class="h-5 w-5" aria-hidden="true" />
          <span>{{ idError }}</span>
        </p>
        <p v-else id="course-id-hint" class="field-hint">9 或 13 碼數字,可在全校課程查詢系統找到</p>
      </form>

      <p v-if="note" class="ui-alert ui-alert-info" role="status">
        <Icon icon="mingcute:information-line" class="h-5 w-5" aria-hidden="true" />
        <span>{{ note }}</span>
      </p>

      <!-- 檢視切換:週課表 / 清單;志願序是另一件事,放在旁邊的獨立按鈕 -->
      <div class="flex items-center gap-2">
        <div class="tabs tabs-boxed grow" role="tablist" aria-label="課表檢視方式">
          <button
            v-for="v in views"
            :key="v.value"
            type="button"
            role="tab"
            class="tab"
            :class="{ 'tab-active': view === v.value }"
            :aria-selected="view === v.value"
            @click="view = v.value"
          >
            {{ v.label }}
          </button>
        </div>
        <!--
          志願序是「選課系統要填的申請順序」,與這份已敲定的課表是兩件事
          (可以含最後沒選上的課),所以做成另一個畫面而不是課表的第三個分頁。
        -->
        <button
          type="button"
          class="btn shrink-0"
          :aria-label="entries.length ? `志願序(${entries.length} 門)` : '志願序'"
          @click="showPreference = true"
        >
          <Icon icon="mingcute:list-ordered-line" class="h-5 w-5" aria-hidden="true" />
          志願序
          <span v-if="entries.length" class="badge badge-primary" aria-hidden="true">{{ entries.length }}</span>
        </button>
      </div>

      <!-- 四種狀態:載入中 / 載入失敗 / 空 / 有資料 -->
      <div v-if="initialLoading" class="flex flex-col gap-2" aria-busy="true" aria-label="課表載入中">
        <span class="ui-skeleton h-6 w-full"></span>
        <div class="grid grid-cols-5 gap-2">
          <span v-for="n in 15" :key="n" class="ui-skeleton h-12" :style="{ opacity: n % 3 ? 1 : 0.5 }"></span>
        </div>
      </div>

      <div v-else-if="loadError" class="ui-alert ui-alert-danger" role="alert">
        <Icon icon="mingcute:warning-line" class="h-5 w-5" aria-hidden="true" />
        <div class="flex flex-col gap-2">
          <p>課表暫時載入不了,可能是網路斷了或伺服器在忙。</p>
          <div>
            <button type="button" class="btn btn-sm" @click="load">
              <Icon icon="mingcute:refresh-2-line" class="h-4 w-4" aria-hidden="true" />
              重試
            </button>
          </div>
        </div>
      </div>

      <div v-else-if="!courses.length" class="empty">
        <span class="ui-icon-chip empty-icon" aria-hidden="true">
          <Icon icon="mingcute:calendar-2-line" class="h-8 w-8" />
        </span>
        <p class="font-medium">還沒有加入任何課程</p>
        <p class="text-sm text-gray-600">在上面輸入課程代碼,或讓助理幫你排一份。</p>
        <button type="button" class="btn" @click="emits('suggest', '幫我排 15 學分的課,避開星期五')">
          <Icon icon="mingcute:chat-3-line" class="h-5 w-5" aria-hidden="true" />
          請助理幫我排課
        </button>
      </div>

      <template v-else>
        <WeekTimetable v-if="view === 'week'" :courses="courses" @select="scrollToCourse" />

        <template v-else>
          <ul class="flex flex-col gap-2">
            <li
              v-for="c in courses"
              :key="c.course_id"
              class="course-row"
              :class="{ 'is-highlight': highlightId === c.course_id }"
            >
              <div class="grow min-w-0">
                <button
                  type="button"
                  class="course-name"
                  :title="`${c.name}(看課程大綱)`"
                  @click="openDetail(c.course_id)"
                >
                  {{ c.name }}
                </button>
                <p class="text-sm text-gray-600">{{ c.time || "時間未定" }} ・ {{ c.credits }} 學分</p>
                <p class="text-xs text-gray-600 truncate">{{ c.teacher || "－" }} ・ {{ c.course_id }}</p>
              </div>
              <button
                type="button"
                class="btn btn-ghost btn-square btn-sm shrink-0"
                :disabled="loading"
                :aria-label="`從課表移除「${c.name}」`"
                :title="`從課表移除「${c.name}」`"
                @click="removeWithUndo(c)"
              >
                <Icon icon="mingcute:close-line" class="h-5 w-5" aria-hidden="true" />
              </button>
            </li>
          </ul>

          <div>
            <button type="button" class="btn btn-ghost" :disabled="loading" @click="clearWithUndo">
              <Icon icon="mingcute:delete-2-line" class="h-5 w-5" aria-hidden="true" />
              清空課表
            </button>
          </div>
        </template>
      </template>

      <p class="text-xs text-gray-600 border-t border-gray-200 pt-3">
        加入的課若與現有課程衝堂、或是同一門課的另一個班,會自動替換掉舊的那幾門,並告訴你原因。
      </p>
    </div>

    <!-- 只在打開時掛載:裡面的選上機率會隨清單變動向後端查詢,關著的時候不必查 -->
    <PreferenceList v-if="showPreference" :open="true" @close="showPreference = false" />
  </aside>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import WeekTimetable from "./WeekTimetable.vue";
import PreferenceList from "./PreferenceList.vue";
import { useCourseDetail } from "../composables/useCourseDetail";
import { useSchedule, type ScheduleCourse } from "../composables/useSchedule";
import { usePreference } from "../composables/usePreference";
import { useToast } from "../composables/useToast";

const emits = defineEmits<{
  /** 空狀態的「請助理幫我排課」:把範例問題交給頁面放進輸入框 */
  (e: "suggest", question: string): void;
}>();

const open = ref(true);
const newId = ref("");
const view = ref<"week" | "list">("week");
const views = [
  { value: "week", label: "週課表" },
  { value: "list", label: "清單" },
] as const;
const highlightId = ref("");
const showPreference = ref(false);
const { open: openDetail } = useCourseDetail();
const { show: toast } = useToast();

// 只為了在入口按鈕上顯示「已排幾門」;實際互動全在 PreferenceList 裡
const { entries } = usePreference();

/** 點週課表上的色塊 → 切到清單並高亮那門課(清單才有移除鈕)。 */
const scrollToCourse = (course: ScheduleCourse) => {
  view.value = "list";
  highlightId.value = course.course_id;
  setTimeout(() => {
    if (highlightId.value === course.course_id) highlightId.value = "";
  }, 2000);
};

const {
  courses,
  totalCredits,
  loading,
  lastMessage,
  terms,
  currentTerm,
  loadTerms,
  refresh,
  addCourse,
  applyPlan,
  removeCourse,
  clearSchedule,
} = useSchedule();

// 選單目前選到的學期。預設跟隨後端回報的「系統鎖定學期」;
// currentTerm 是模組級共享狀態,元件重新掛載時可能已經有值,所以初值也要讀一次。
const term = ref(currentTerm.value);
watch(currentTerm, (v) => {
  if (v && !term.value) term.value = v;
});

// 貼進 13 碼時,前 4 碼本來就是學期,把選單同步過去,免得畫面顯示的學期跟實際加的課不一致
watch(newId, (v) => {
  const id = v.trim();
  if (id.length === 13 && terms.value.some((t) => t.value === id.slice(0, 4))) {
    term.value = id.slice(0, 4);
  }
  serverError.value = "";
});

// ── 課程代碼驗證:離開欄位時檢查格式(空的不吵),按「加入」時一定檢查 ──
const idTouched = ref(false);
const serverError = ref("");
const adding = ref(false);
const note = ref("");
const formatError = computed(() => {
  if (!idTouched.value) return "";
  const v = newId.value.trim();
  if (!v) return "請先輸入課程代碼";
  if (!/^(\d{9}|\d{13})$/.test(v)) return "課程代碼是 9 或 13 碼數字,例如 703025001";
  return "";
});
const idError = computed(() => formatError.value || serverError.value);
const onIdBlur = () => {
  if (newId.value.trim()) idTouched.value = true;
};

const submitAdd = async () => {
  idTouched.value = true;
  note.value = "";
  if (formatError.value) return;
  adding.value = true;
  const ok = await addCourse(newId.value.trim(), term.value);
  adding.value = false;
  if (ok) {
    newId.value = "";
    idTouched.value = false;
    note.value = lastMessage.value;
  } else {
    serverError.value = lastMessage.value;
  }
};

// ── 移除與清空:先做,再給 4 秒「復原」(比每次都跳確認框更不打斷) ──
const removeWithUndo = async (c: ScheduleCourse) => {
  note.value = "";
  try {
    await removeCourse(c.course_id);
  } catch {
    toast("移除失敗,請稍後再試", { tone: "danger" });
    return;
  }
  toast(`已從課表移除「${c.name}」`, {
    tone: "info",
    action: { label: "復原", run: () => addCourse(c.course_id) },
  });
};

const clearWithUndo = async () => {
  note.value = "";
  const ids = courses.value.map((c) => c.course_id);
  try {
    await clearSchedule();
  } catch {
    toast("清空失敗,請稍後再試", { tone: "danger" });
    return;
  }
  toast(`已清空課表(${ids.length} 門課)`, {
    tone: "info",
    action: { label: "復原", run: () => applyPlan(ids, true) },
  });
};

// ── 第一次載入:學期選單 + 目前課表 ──
const initialLoading = ref(true);
const loadError = ref(false);
const load = async () => {
  initialLoading.value = true;
  loadError.value = false;
  try {
    await Promise.all([loadTerms(), refresh()]);
  } catch {
    loadError.value = true;
  } finally {
    initialLoading.value = false;
  }
};

onMounted(load);
</script>

<style scoped>
.panel {
  flex-direction: column;
  flex: none;
  min-height: 0;
  overflow: hidden;
  transition: width var(--duration-base) var(--ease-out);
}
@media (max-width: 767px) {
  .panel {
    flex: 1 1 auto;
  }
}
/* 標題列帶淡淡的政大藍,把「我的課表」跟對話區分開 */
.panel-head {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-3) var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-gray-200);
  background-color: var(--color-primary-surface);
  color: var(--color-primary-text);
}
.count-dot {
  position: absolute;
  top: calc(-1 * var(--space-2));
  right: calc(-1 * var(--space-2));
}
.panel-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: var(--space-4);
  min-height: 0;
  overflow-y: auto;
  padding: var(--space-4);
}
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
.empty .btn {
  margin-top: var(--space-2);
}
.course-row {
  display: flex;
  align-items: flex-start;
  gap: var(--space-2);
  padding: var(--space-3);
  border: 1px solid var(--color-gray-200);
  border-left: var(--space-1) solid var(--color-primary-600);
  border-radius: var(--radius-md);
  transition: box-shadow var(--duration-base) var(--ease-out);
}
.course-row.is-highlight {
  outline: 2px solid var(--color-focus);
  outline-offset: 2px;
}
/* 課名可以點開大綱,用連結的藍色表示 */
.course-name {
  display: block;
  width: 100%;
  overflow: hidden;
  color: var(--color-primary-text);
  font-weight: var(--weight-medium);
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.course-name:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>
