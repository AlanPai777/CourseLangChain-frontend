<template>
  <section class="mt-4 flex flex-col gap-3" aria-label="查到的課程">
    <p class="text-sm text-gray-600">查到的課程:點課名看完整大綱,或直接加入課表、志願序。</p>

    <ul class="flex flex-col gap-3">
      <li v-for="c in courses" :key="c.course_id" class="ui-card candidate">
        <div class="min-w-0">
          <button
            type="button"
            class="course-name"
            :title="`${c.name}(看課程大綱)`"
            @click="openDetail(c.course_id)"
          >
            {{ c.name }}
          </button>
          <div class="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-sm text-gray-600">
            <span class="inline-flex items-center gap-1">
              <Icon icon="mingcute:user-3-line" class="h-4 w-4" aria-hidden="true" /><span class="sr-only">授課教師</span>{{ c.teacher || "－" }}
            </span>
            <span class="inline-flex items-center gap-1">
              <Icon icon="mingcute:time-line" class="h-4 w-4" aria-hidden="true" /><span class="sr-only">上課時間</span>{{ c.time || "時間未定" }}
            </span>
            <span class="inline-flex items-center gap-1">
              <Icon icon="mingcute:book-2-line" class="h-4 w-4" aria-hidden="true" />{{ c.credits || "?" }} 學分
            </span>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="btn btn-sm"
            :disabled="loading || inSchedule(c.course_id)"
            :title="inSchedule(c.course_id) ? '這門課已經在你的課表裡' : ''"
            @click="add(c.course_id)"
          >
            <span v-if="addingId === c.course_id" class="loading loading-spinner loading-xs" aria-hidden="true"></span>
            <Icon
              v-else
              :icon="inSchedule(c.course_id) ? 'mingcute:check-line' : 'mingcute:add-line'"
              class="h-4 w-4"
              aria-hidden="true"
            />
            {{ inSchedule(c.course_id) ? "已在課表" : "加入課表" }}
          </button>
          <!--
            加進志願序。刻意與「加入課表」分開:志願序是選課系統要填的申請順序,
            可以包含最後沒選上的課;課表是已經敲定的那份。混成同一顆按鈕會讓
            「我到底排了什麼」變得說不清楚。
          -->
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            :aria-pressed="inPreference(c.course_id)"
            @click="togglePreference(toPreference(c))"
          >
            <Icon
              :icon="inPreference(c.course_id) ? 'mingcute:star-fill' : 'mingcute:star-line'"
              class="h-4 w-4"
              :class="{ 'text-primary-text': inPreference(c.course_id) }"
              aria-hidden="true"
            />
            {{ inPreference(c.course_id) ? "已在志願序" : "加入志願序" }}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" @click="openDetail(c.course_id)">
            <Icon icon="mingcute:document-line" class="h-4 w-4" aria-hidden="true" />
            看大綱
          </button>
        </div>
      </li>
    </ul>

    <p v-if="message" class="ui-alert ui-alert-info" role="status">
      <Icon icon="mingcute:information-line" class="h-5 w-5" aria-hidden="true" />
      <span>{{ message }}</span>
    </p>
  </section>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { Icon } from "@iconify/vue";
import { useCourseDetail } from "../composables/useCourseDetail";
import { useSchedule } from "../composables/useSchedule";
import {
  usePreference,
  type PreferenceCourse,
} from "../composables/usePreference";

/**
 * 聊天結果下方的「加入課表」候選卡片。
 *
 * 課程資料來自後端 SSE 側通道(main.py 攔 on_tool_end),13 位 course_id 沒有
 * 經過 LLM 轉述,所以不會有抄錯/捏造的問題——這正是不讓模型把 id 印在表格裡的原因。
 * 加課走既有的 useSchedule().addCourse(),衝堂替換與學分計算全由後端 scheduler 決定。
 *
 * 一則回答可能有好幾張卡片,所以卡片上的按鈕都用 Secondary/Ghost:
 * 整頁的主要按鈕只有輸入框旁的「送出」。
 */
defineProps<{ courses: CourseCandidate[] }>();

// 點課名或「看大綱」打開課程卡片(全頁共用一張)
const { open: openDetail } = useCourseDetail();

// courses / loading / lastMessage 是 useSchedule 的模組級共享狀態:
// 這裡按下加入,課表面板會同步更新,不必另外通知。
const {
  courses: scheduled,
  loading,
  lastMessage,
  addCourse,
} = useSchedule();

// 志願序清單同樣是模組級共享狀態:這裡加進去的課,面板的「志願序」直接就看得到。
const { has: inPreference, toggle: togglePreference } = usePreference();

/** 候選課 → 志願序卡片。兩邊只有 credits 的型別不同(這裡是字串)。 */
const toPreference = (c: CourseCandidate): PreferenceCourse => ({
  course_id: c.course_id,
  name: c.name,
  time: c.time,
  teacher: c.teacher,
  credits: c.credits,
});

// lastMessage 是全域共享的,直接顯示會讓每則訊息下方都跳出同一句;
// 只在自己這組卡片按下加入後才複製一份留在本地。
const message = ref("");
const addingId = ref("");

const inSchedule = (id: string) =>
  scheduled.value.some((c) => c.course_id === id);

const add = async (id: string) => {
  addingId.value = id;
  await addCourse(id);
  addingId.value = "";
  message.value = lastMessage.value;
};
</script>

<style scoped>
.candidate {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-4);
  border-left: var(--space-1) solid var(--color-primary-600);
}
.course-name {
  display: -webkit-box;
  overflow: hidden;
  color: var(--color-primary-text);
  font-weight: var(--weight-medium);
  text-align: left;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.course-name:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}
</style>
