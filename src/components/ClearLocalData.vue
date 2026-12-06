<template>
  <div class="flex flex-col gap-1">
    <button
      class="btn btn-ghost btn-xs w-fit"
      :disabled="clearing"
      @click="open"
      title="刪掉這台裝置保存的課表與志願序,以及這次對話上傳的成績單、Moodle 連結"
    >
      <Icon icon="mingcute:delete-2-line" class="h-4 w-4" />
      清除我在這台裝置的資料
    </button>
    <p v-if="result" class="text-xs opacity-70 leading-relaxed" role="status">{{ result }}</p>

    <!-- 頁內確認,不用瀏覽器的 confirm():與志願序面板同樣是 daisyUI modal -->
    <div
      v-if="confirming"
      class="modal modal-open"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-local-title"
      @click.self="cancel"
      @keydown.esc="cancel"
    >
      <div class="modal-box max-w-md flex flex-col gap-3">
        <h3 id="clear-local-title" class="font-bold text-lg">清除這台裝置的資料?</h3>
        <ul class="text-sm leading-relaxed list-disc pl-5">
          <li>這台裝置保存的課表與志願序(含暫時保留、套不回去的課)</li>
          <li>這次對話上傳的成績單摘要與 Moodle 連結</li>
          <li>同一台裝置其他開著的分頁也會一併清掉</li>
        </ul>
        <p class="text-xs opacity-70">對話內容不受影響。清掉之後無法復原。</p>
        <div class="modal-action mt-0">
          <button ref="cancelButton" class="btn btn-sm btn-ghost" @click="cancel">取消</button>
          <button class="btn btn-sm btn-error" :disabled="clearing" @click="run">
            <span v-if="clearing" class="loading loading-spinner loading-xs"></span>
            確定清除
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref } from "vue";
import { Icon } from "@iconify/vue";
import { useLocalData } from "../composables/useLocalData";

const { clearing, clearDeviceData } = useLocalData();
const confirming = ref(false);
const result = ref("");
const cancelButton = ref<HTMLButtonElement | null>(null);
let opener: HTMLElement | null = null;

/** 開啟時把焦點移進對話框(預設停在「取消」,按 Enter 不會誤清),Esc 可關閉。 */
const open = async () => {
  opener = document.activeElement as HTMLElement | null;
  confirming.value = true;
  await nextTick();
  cancelButton.value?.focus();
};

/** 關閉後焦點回到原本的按鈕,鍵盤使用者不會迷路。 */
const cancel = () => {
  confirming.value = false;
  opener?.focus();
};

const run = async () => {
  const failed = await clearDeviceData();
  cancel();
  result.value = failed.length
    ? `這台裝置的資料已清除;後端的${failed.join("、")}沒能清掉(連線失敗),會在系統重啟後消失。`
    : "已清除這台裝置的資料。";
};
</script>
