<template>
  <!-- 純裝飾:旁邊一定有網站名稱或網址,所以圖片用 alt="" -->
  <span
    class="site-logo"
    :class="[shape, { 'is-fallback': !src || failed }]"
    :style="{ width: px, height: px }"
    :title="name || host"
    aria-hidden="true"
  >
    <img
      v-if="src && !failed"
      :src="src"
      alt=""
      :width="size"
      :height="size"
      referrerpolicy="no-referrer"
      loading="lazy"
      @error="failed = true"
    />
    <span v-else class="letter" :class="{ 'is-large': size >= 32 }">{{ letter }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { faviconUrl } from "../utils/siteHost";

/**
 * 網站標誌:先試網站自己的小圖示(favicon,由使用者的瀏覽器直接載入,不經我們的後端);
 * 載入失敗(沒有這個檔、被擋、憑證有問題)就退回名稱第一個字。
 * 退回的字一律用政大藍的淡底(只用一種品牌色),原本依網址算出的 8 種顏色不再使用。
 */
const props = withDefaults(defineProps<{ host: string; name?: string; size?: number; shape?: "circle" | "square" }>(), {
  size: 24,
  shape: "circle",
});

const failed = ref(false);
// 只載入政大網站的 favicon;host 格式不對或是校外網站就直接用名稱第一個字(見 utils/siteHost)
const src = computed(() => (props.host ? faviconUrl(props.host) : null));
const px = computed(() => `${props.size}px`);
const letter = computed(() => ((props.name || props.host || "?").trim()[0] ?? "?").toUpperCase());
</script>

<style scoped>
.site-logo {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  overflow: hidden;
  border: 1px solid var(--color-gray-200);
  /* favicon 多半是畫在白底上的深色圖,深色模式也墊白底才看得到 */
  background-color: var(--color-favicon-plate);
}
.site-logo.is-fallback {
  background-color: var(--color-primary-surface);
}
.site-logo.circle {
  border-radius: var(--radius-full);
}
.site-logo.square {
  border-radius: var(--radius-sm);
}
.site-logo img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.letter {
  color: var(--color-primary-text);
  font-size: var(--text-xs);
  font-weight: var(--weight-bold);
  line-height: 1;
}
.letter.is-large {
  font-size: var(--text-base);
}
</style>
