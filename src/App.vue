<template>
  <a href="#main" class="skip-link">跳到主要內容</a>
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
  <!-- 全站共用:操作結果的 Toast 與破壞性操作的確認對話框 -->
  <ToastHost />
  <ConfirmHost />
</template>

<script setup lang="ts">
import ToastHost from "./components/ToastHost.vue";
import ConfirmHost from "./components/ConfirmHost.vue";
</script>

<style>
/* 鍵盤使用者按 Tab 第一個碰到的連結:可以直接跳過導覽列 */
.skip-link {
  position: fixed;
  top: var(--space-2);
  left: var(--space-2);
  z-index: 100;
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  background-color: var(--color-gray-900);
  color: var(--color-gray-0);
  font-size: var(--text-sm);
  transform: translateY(-200%);
}
.skip-link:focus {
  transform: none;
}
</style>
