<template>
  <div v-if="layout.blocks.length || layout.undated.length" class="flex flex-col gap-3">
    <!-- 週課表像表格:窄螢幕放不下 6、7 天時,只有這一塊水平捲動,不撐破整頁 -->
    <div v-if="layout.blocks.length" class="overflow-x-auto">
      <div
        class="timetable"
        :style="{
          gridTemplateColumns: `var(--space-12) repeat(${layout.weekdays.length}, minmax(var(--space-12), 1fr))`,
          gridTemplateRows: `var(--space-8) repeat(${layout.rows.length}, var(--space-12))`,
        }"
      >
        <!-- 左上角空格 -->
        <div class="cell-head"></div>

        <!-- 星期標頭 -->
        <div v-for="wd in layout.weekdays" :key="`h-${wd}`" class="cell-head cell-day">
          {{ wd }}
        </div>

        <!-- 每一列:時間軸 + 空格線 -->
        <template v-for="(p, r) in layout.rows" :key="`r-${p}`">
          <div class="cell-time" :style="{ gridRow: r + 2, gridColumn: 1 }">
            <span class="text-gray-600">{{ periodStart(p) }}</span>
            <span class="font-medium">{{ p }}</span>
          </div>
          <div
            v-for="(wd, c) in layout.weekdays"
            :key="`c-${p}-${wd}`"
            class="cell"
            :style="{ gridRow: r + 2, gridColumn: c + 2 }"
          ></div>
        </template>

        <!-- 課程色塊:跨越連續節次。點了切到清單並標出這門課(清單才有移除鈕) -->
        <button
          v-for="b in layout.blocks"
          :key="b.key"
          type="button"
          class="course-block"
          :style="{ gridRow: `${b.rowStart} / span ${b.span}`, gridColumn: b.column }"
          :aria-label="`${b.course.name},${b.course.time},${b.course.credits} 學分${b.course.teacher ? ',' + b.course.teacher : ''}。在清單中查看`"
          :title="`${b.course.name}\n${b.course.time}・${b.course.credits} 學分\n${b.course.teacher || ''}\n${b.course.course_id}`"
          @click="emits('select', b.course)"
        >
          <span class="block-name" :class="{ 'is-multi': b.span > 1 }">{{ b.course.name }}</span>
          <span v-if="b.span > 1 && b.course.teacher" class="block-teacher">{{ b.course.teacher }}</span>
        </button>
      </div>
    </div>

    <!-- 時間未定的課排不進格子,單獨列出 -->
    <div v-if="layout.undated.length" class="text-sm">
      <p class="font-medium mb-1">時間未定或彈性時間</p>
      <ul class="flex flex-col gap-1 text-gray-600">
        <li v-for="c in layout.undated" :key="c.course_id" class="truncate">
          ・{{ c.name }}（{{ c.credits }} 學分）
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ScheduleCourse } from "../composables/useSchedule";
import { periodStart } from "../composables/usePeriods";
import { buildTimetable } from "../composables/useTimetableLayout";

const props = defineProps<{ courses: ScheduleCourse[] }>();
const emits = defineEmits<{ (e: "select", course: ScheduleCourse): void }>();

// 色塊一律用政大藍(useTimetableLayout 算出的每門課顏色不再使用):
// 顏色只用一種品牌色,課與課之間靠框線與課名區分。
const layout = computed(() => buildTimetable(props.courses));
</script>

<style scoped>
.timetable {
  display: grid;
  font-size: var(--text-xs);
  line-height: var(--leading-tight);
}
.cell-head {
  border-bottom: 1px solid var(--color-gray-200);
}
.cell-day {
  display: flex;
  align-items: center;
  justify-content: center;
  border-left: 1px solid var(--color-gray-200);
  color: var(--color-primary-text);
  font-weight: var(--weight-bold);
}
.cell-time {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  justify-content: center;
  padding-right: var(--space-1);
  border-bottom: 1px solid var(--color-gray-200);
}
.cell {
  border-bottom: 1px solid var(--color-gray-200);
  border-left: 1px solid var(--color-gray-200);
}
/* 課程色塊:淺藍底、左邊一條藍、政大藍字 */
.course-block {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
  min-width: 0;
  /* 半個 space-1:單節課的色塊高度仍有 44px(觸控下限) */
  margin: calc(var(--space-1) / 2);
  padding: var(--space-1);
  overflow: hidden;
  border-left: var(--space-1) solid var(--color-primary-600);
  border-radius: var(--radius-sm);
  background-color: var(--color-primary-surface-strong);
  color: var(--color-primary-text);
  text-align: left;
  transition: box-shadow var(--duration-fast) var(--ease-out);
}
.course-block:hover {
  box-shadow: var(--shadow-md);
}
.block-name {
  display: -webkit-box;
  overflow: hidden;
  font-weight: var(--weight-medium);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.block-name.is-multi {
  -webkit-line-clamp: 3;
}
.block-teacher {
  overflow: hidden;
  color: var(--color-gray-600);
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
