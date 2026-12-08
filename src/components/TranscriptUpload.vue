<template>
  <section class="ui-card p-4 sm:p-6 flex flex-col gap-3" aria-labelledby="transcript-title">
    <div class="flex items-center gap-3">
      <span class="ui-icon-chip" aria-hidden="true">
        <Icon icon="mingcute:file-import-line" class="h-5 w-5" />
      </span>
      <h3 id="transcript-title" class="font-bold">上傳成績單，讓排課更貼近你</h3>
      <span class="badge">選填</span>
    </div>

    <template v-if="!profile.has_profile">
      <p class="text-sm text-gray-600">
        到 iNCCU →「課業學習」下載成績單檔案（.json）後上傳，助理就會避開你修過的課，並優先補你還缺的畢業學分。
      </p>
      <div>
        <!-- 用真的按鈕觸發檔案選擇:原本是 label 包著隱藏的 input,鍵盤按不到 -->
        <button type="button" class="btn" :disabled="uploading" @click="fileInput?.click()">
          <span v-if="uploading" class="loading loading-spinner loading-sm" aria-hidden="true"></span>
          <Icon v-else icon="mingcute:upload-2-line" class="h-5 w-5" aria-hidden="true" />
          {{ uploading ? "讀取中…" : "選擇成績單檔案" }}
        </button>
        <input
          ref="fileInput"
          type="file"
          accept="application/json,.json"
          class="sr-only"
          tabindex="-1"
          aria-hidden="true"
          @change="handleFile"
        />
      </div>
    </template>

    <template v-else>
      <p class="ui-alert ui-alert-success" role="status">
        <Icon icon="mingcute:check-circle-line" class="h-5 w-5" aria-hidden="true" />
        <span>
          已讀取 <span class="font-medium">{{ profile.grade_label || profile.department }}</span>
          的修課狀況：已修 <span class="font-medium">{{ profile.completed_count }}</span> 門
          <template v-if="profile.earned_credits != null">
            ・ {{ profile.earned_credits }} / {{ profile.graduation_credits ?? "?" }} 學分
          </template>
        </span>
      </p>
      <div v-if="profile.graduation_gaps?.length" class="flex flex-col gap-2">
        <p class="text-sm text-gray-600">還缺的畢業學分</p>
        <ul class="flex flex-wrap gap-2">
          <li v-for="gap in profile.graduation_gaps" :key="gap" class="badge badge-primary">{{ gap }}</li>
        </ul>
      </div>
      <div>
        <button type="button" class="btn btn-ghost" @click="confirmRemove">
          <Icon icon="mingcute:delete-2-line" class="h-5 w-5" aria-hidden="true" />
          移除我的成績單資料
        </button>
      </div>
    </template>

    <p v-if="error" class="field-error" role="alert">
      <Icon icon="mingcute:warning-line" class="h-5 w-5" aria-hidden="true" />
      <span>{{ error }}</span>
    </p>

    <!-- 隱私聲明：上傳前後都在，預設收合 -->
    <details class="text-xs text-gray-600 border-t border-gray-200 pt-3">
      <summary class="cursor-pointer">
        <Icon icon="mingcute:lock-line" class="h-4 w-4 inline align-text-bottom" aria-hidden="true" />
        隱私說明
      </summary>
      <p class="mt-2">
        我們<span class="font-medium">不會儲存</span>你的成績單，瀏覽器裡也不會留下。只讀出修過的課和還缺的學分，不取用姓名、學號、聯絡方式、分數與排名。摘要只留在這次對話；關掉分頁、開新對話或系統更新後要重新上傳，也可以隨時移除。
      </p>
    </details>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from "vue";
import { Icon } from "@iconify/vue";
import { useProfile } from "../composables/useProfile";
import { useConfirm } from "../composables/useConfirm";
import { useToast } from "../composables/useToast";

const { profile, uploading, error, refresh, upload, remove } = useProfile();
const { confirm } = useConfirm();
const { show: toast } = useToast();
const fileInput = ref<HTMLInputElement | null>(null);

const handleFile = async (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  await upload(file);
  // 清掉 input,讓同一個檔案可以重選
  input.value = "";
  if (profile.value.has_profile) toast("已讀取你的成績單");
};

// 移除後要重新上傳才拿得回來,先確認
const confirmRemove = async () => {
  const ok = await confirm({
    title: "移除成績單資料？",
    body: "移除後助理就不會再參考你的修課紀錄；需要的話可以再上傳一次。",
    confirmText: "移除",
    danger: true,
  });
  if (!ok) return;
  await remove();
  toast("已移除成績單資料");
};

onMounted(() => {
  refresh().catch(() => {
    /* 讀不到就維持「尚未上傳」 */
  });
});
</script>
