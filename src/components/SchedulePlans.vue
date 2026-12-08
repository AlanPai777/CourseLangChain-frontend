<template>
  <section class="mt-4 flex flex-col gap-3" aria-label="推薦課表">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <p class="text-sm text-gray-600 grow">推薦課表，可以直接套用到「我的課表」：</p>
      <label class="keep-toggle">
        <input v-model="keepExisting" type="checkbox" class="checkbox checkbox-primary checkbox-sm" />
        <span class="text-sm">保留現有課程</span>
      </label>
    </div>

    <ul class="flex flex-col gap-3">
      <li v-for="p in plans" :key="p.index" class="ui-card plan">
        <div class="plan-head">
          <h4 class="font-bold grow">方案 {{ p.index }}</h4>
          <span class="badge badge-primary">{{ p.total_credits }} 學分</span>
          <span class="badge">{{ p.days || "時間未定" }}</span>
        </div>

        <ul class="flex flex-col gap-1 px-4">
          <li v-for="c in p.courses" :key="c.course_id" class="text-sm flex gap-3 items-baseline">
            <span class="text-gray-600 shrink-0 w-12 tabular-nums">{{ c.time || "未定" }}</span>
            <button
              type="button"
              class="truncate grow text-left text-primary-text hover:underline underline-offset-2"
              :title="`${c.name}（看課程大綱）`"
              @click="openDetail(c.course_id)"
            >
              {{ c.name }}
            </button>
            <span class="text-gray-600 shrink-0 truncate max-w-[6rem]">{{ c.teacher || "－" }}</span>
          </li>
        </ul>

        <div class="px-4 pb-4">
          <button
            type="button"
            class="btn btn-sm"
            :disabled="loading || isApplied(p)"
            :title="isApplied(p) ? '這個方案的課都已經在你的課表裡' : ''"
            @click="applyOne(p)"
          >
            <span v-if="applyingIndex === p.index" class="loading loading-spinner loading-xs" aria-hidden="true"></span>
            <Icon
              v-else
              :icon="isApplied(p) ? 'mingcute:check-line' : 'mingcute:add-line'"
              class="h-4 w-4"
              aria-hidden="true"
            />
            {{ buttonLabel(p) }}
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
import { useSchedule } from "../composables/useSchedule";
import { useCourseDetail } from "../composables/useCourseDetail";
import { useToast } from "../composables/useToast";

/**
 * 聊天結果下方的「套用推薦課表」卡片。
 *
 * 資料來自後端 SSE 側通道的 plans 事件(main.py 攔 schedule_tool 的 on_tool_end)。
 * 方案編號與回覆文字裡的「方案 N」一致,course_id 沒有經過 LLM 轉述 ——
 * 與 CourseCandidates.vue 的單門加課同一個原則,只是這裡一次送整組。
 *
 * 為什麼衝堂替換不在這裡判斷:方案內部已由後端 scheduler 保證兩兩不衝堂,
 * 而與「課表原有課程」的衝突由 /api/schedule/apply 照既有規則處理。前端算一次
 * 就會有第二套規則,遲早跟後端走鐘。
 */
defineProps<{ plans: SchedulePlan[] }>();

const { open: openDetail } = useCourseDetail();
const { show: toast } = useToast();

// courses / loading / lastMessage 是 useSchedule 的模組級共享狀態:
// 這裡套用後課表面板會同步更新,不必另外通知。
const { courses: scheduled, loading, lastMessage, applyPlan } = useSchedule();

/**
 * 預設是「整張課表換成這個方案」。
 * 勾起來才變成疊加 —— 使用者手動加過課、想留著時用。
 */
const keepExisting = ref(false);

// lastMessage 是全域共享的,直接顯示會讓每則訊息下方都跳出同一句;
// 只在自己這組卡片按下套用後才複製一份留在本地。
const message = ref("");
const applyingIndex = ref<number | null>(null);

/** 方案裡每一門都已在課表上 = 這個方案已經套用過(空方案不算)。 */
const isApplied = (plan: SchedulePlan) =>
  plan.courses.length > 0 &&
  plan.courses.every((c) =>
    scheduled.value.some((s) => s.course_id === c.course_id)
  );

const buttonLabel = (plan: SchedulePlan) => {
  if (isApplied(plan)) return "已在課表";
  return keepExisting.value ? "加進課表" : "套用此方案";
};

/** 套用會換掉整張課表:先記下原本的課,Toast 的「復原」整份換回去。 */
const applyOne = async (plan: SchedulePlan) => {
  const before = scheduled.value.map((c) => c.course_id);
  applyingIndex.value = plan.index;
  const ok = await applyPlan(
    plan.courses.map((c) => c.course_id),
    !keepExisting.value
  );
  applyingIndex.value = null;
  message.value = lastMessage.value;
  // 失敗不丟例外,原因寫在 message。課表完全沒變就不給「復原」;只套上一部分照實說。
  const after = scheduled.value.map((c) => c.course_id);
  const changed = after.length !== before.length || after.some((id, i) => id !== before[i]);
  if (!changed) return;
  toast(ok ? `已套用方案 ${plan.index}` : `方案 ${plan.index} 只套用了一部分`, {
    action: { label: "復原", run: () => applyPlan(before, true) },
  });
};
</script>

<style scoped>
.plan {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  overflow: hidden;
}
/* 方案標題列帶淡淡的政大藍 */
.plan-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-3) var(--space-4);
  background-color: var(--color-primary-surface);
  color: var(--color-primary-text);
}
.keep-toggle {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  min-height: var(--control-h-sm);
  cursor: pointer;
}
@media (max-width: 767px), (pointer: coarse) {
  .keep-toggle {
    min-height: var(--control-h-touch);
  }
}
</style>
