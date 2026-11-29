<template>
  <!--
    KeepAlive:在選課助理與 AI 助手之間切換時,保留另一頁的對話與進行中的串流。
    沒有它,切走就會卸載頁面元件 —— 畫面上的對話消失、正在跑的回答被丟掉,
    但 session_id 還在 sessionStorage,後端仍記得前文:使用者切回來看到空白頁,
    追問卻接著舊的脈絡。處室助理一題常要一兩分鐘,切去看課表再回來是很自然的操作。
  -->
  <router-view v-slot="{ Component }">
    <KeepAlive>
      <component :is="Component" />
    </KeepAlive>
  </router-view>
</template>

<script setup lang="ts">
import { onMounted } from "vue";
import { themeChange } from "theme-change";

onMounted(() => {
  themeChange(false);
});
</script>
