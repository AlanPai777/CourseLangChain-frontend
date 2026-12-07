<template>
  <!-- 跨子網域(完整網址)是一般連結,整頁換過去;站內路徑用 router-link,不重新載入 -->
  <a v-if="isExternal(to)" :href="to"><slot /></a>
  <router-link v-else :to="to"><slot /></router-link>
</template>

<script setup lang="ts">
import { isExternal } from "../utils/siteArea";

/** to:site.links 的值(見 src/site.ts),可能是站內路徑或另一個子網域的網址 */
defineProps<{ to: string }>();
</script>
