<template>
  <div class="flex flex-col gap-8 py-4">
    <!-- 開頭的淺藍橫幅:跟首頁主視覺同一套樣子 -->
    <div class="intro-banner">
      <p class="text-sm font-medium banner-eyebrow">政大選課助理</p>
      <h2 class="text-2xl sm:text-3xl font-bold">想找什麼課?</h2>
      <p class="banner-sub max-w-reading">
        用說的就能找課、看課綱、排出不衝堂的課表,還能估算志願序要排第幾才選得上。
      </p>
    </div>

    <section aria-labelledby="intro-examples">
      <h3 id="intro-examples" class="text-sm font-medium text-gray-600 mb-3">試試這些問題(點一下直接送出)</h3>
      <ul class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <li v-for="f in visibleFeatures" :key="f.title">
          <button type="button" class="ui-card ui-card-link example" @click="emits('click', f.example)">
            <span class="ui-icon-chip" aria-hidden="true">
              <Icon :icon="f.icon" class="h-5 w-5" />
            </span>
            <span class="min-w-0 grow">
              <span class="block font-medium">{{ f.title }}</span>
              <span class="block text-sm text-gray-600 mt-1">「{{ f.example }}」</span>
            </span>
            <Icon icon="mingcute:arrow-right-up-line" class="h-5 w-5 shrink-0 text-primary-text" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </section>

    <section aria-labelledby="intro-steps">
      <h3 id="intro-steps" class="text-sm font-medium text-gray-600 mb-3">怎麼用</h3>
      <ol class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <li v-for="(s, i) in steps" :key="s" class="flex items-start gap-3">
          <span class="step-no" aria-hidden="true">{{ i + 1 }}</span>
          <span class="text-sm">{{ s }}</span>
        </li>
      </ol>
    </section>

    <TranscriptUpload />

    <p class="text-sm text-gray-600">
      第一次使用?
      <button type="button" class="link help-link" @click="openHelp">看完整使用說明</button>
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import TranscriptUpload from "./TranscriptUpload.vue";
import { useMoodle } from "../composables/useMoodle";
import { useHelpGuide } from "../composables/useHelpGuide";

/**
 * 對話還沒開始時的首頁:說明能做什麼、給可以直接點的範例、三步驟引導。
 * 範例的事件名稱(click)沿用原本的介面,ScheduleApp 收到後直接當成提問送出。
 */
const emits = defineEmits<{
  (e: "click", content: string): void;
}>();

const { status: moodle } = useMoodle();
const { open: openHelp } = useHelpGuide();

const features = [
  { icon: "mingcute:search-line", title: "找課", example: "星期三下午有什麼 AI 相關的課?" },
  { icon: "mingcute:calendar-2-line", title: "排課表", example: "幫我排 15 學分的課,避開星期五" },
  { icon: "mingcute:document-line", title: "看課程細節", example: "統計學的評分方式是什麼?" },
  { icon: "mingcute:list-ordered-line", title: "志願序要排第幾", example: "羽球初級 二12 要排第幾才選得上?" },
  { icon: "mingcute:book-5-line", title: "Moodle 課業", example: "我這週有哪些作業還沒交?", moodle: true },
];

const steps = ["輸入問題,或點上面的範例", "點課名看大綱,按「加入課表」", "在「我的課表」調整、整理志願序"];

// Moodle 範例只在後端有啟用時才出現:不給使用者一個問了只會得到「無法使用」的範例
const visibleFeatures = computed(() =>
  features.filter((f) => !f.moodle || moodle.value.enabled)
);
</script>

<style scoped>
.intro-banner {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  padding: var(--space-6);
  border: 1px solid var(--color-primary-line);
  border-radius: var(--radius-lg);
  background:
    radial-gradient(
      60% 90% at 100% 0%,
      color-mix(in srgb, var(--color-primary-500) 16%, transparent),
      transparent 70%
    ),
    linear-gradient(135deg, var(--color-primary-surface-strong), var(--color-primary-surface));
  color: var(--color-primary-text);
}
.banner-sub {
  color: var(--color-gray-600);
}
@media (min-width: 640px) {
  .intro-banner {
    padding: var(--space-8);
  }
}
.example {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  width: 100%;
  height: 100%;
  padding: var(--space-4);
  text-align: left;
}
/* 觸控螢幕上把文字連結的可點範圍撐到 44px 高 */
@media (max-width: 767px), (pointer: coarse) {
  .help-link {
    min-height: var(--control-h-touch);
  }
}
.step-no {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: var(--space-6);
  height: var(--space-6);
  border-radius: var(--radius-full);
  background-color: var(--color-primary-surface-strong);
  color: var(--color-primary-text);
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
}
</style>
