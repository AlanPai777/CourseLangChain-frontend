<template>
  <div class="navbar bg-base-200">
    <div class="navbar-start gap-1">
      <router-link to="/" class="btn btn-square btn-ghost" title="回首頁">
        <Icon icon="mingcute:home-3-line" class="h-5 w-5" />
      </router-link>
      <button class="btn btn-ghost gap-1" @click="emits('delete')" :title="newChatHint">
        <Icon icon="mingcute:add-circle-line" class="h-5 w-5" />
        <span class="hidden sm:inline">新對話</span>
      </button>
    </div>
    <div class="navbar-center">
      <router-link
        to="/"
        class="text-lg sm:text-xl font-bold flex items-center gap-2"
        style="text-decoration: none; color: inherit;"
      >
        <Icon :icon="icon" class="h-6 w-6" />
        {{ title }}
      </router-link>
    </div>
    <div class="navbar-end gap-1">
      <router-link
        v-if="switchTo"
        :to="switchTo.to"
        class="btn btn-ghost btn-sm gap-1"
        :title="switchTo.label"
      >
        <Icon icon="mingcute:transfer-line" class="h-4 w-4" />
        <span class="hidden sm:inline">{{ switchTo.label }}</span>
      </router-link>
      <!-- 只屬於某一頁的按鈕由頁面自己放進來:選課助理的「使用說明」與 Moodle 入口,
           AI 助手用不到(它的後端沒有 Moodle,使用說明的內容也是講選課)。 -->
      <slot name="actions" />
      <Theme v-if="!hideTheme" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";
import Theme from "./Theme.vue";

withDefaults(
  defineProps<{
    title?: string;
    icon?: string;
    switchTo?: { to: string; label: string };
    hideTheme?: boolean;
    /** 「新對話」的滑鼠提示:各頁清掉的東西不同(選課助理還會清課表、成績單、Moodle) */
    newChatHint?: string;
  }>(),
  {
    title: "政大選課助理",
    icon: "mingcute:school-line",
    hideTheme: false,
    newChatHint: "開始新對話",
  }
);

const emits = defineEmits<{
  (e: "delete"): void
}>()
</script>
