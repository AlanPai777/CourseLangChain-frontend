<template>
  <!-- 選課頁唯一的備註處：平常只露一行提醒，細節點開才看 -->
  <details class="usage-notes">
    <summary>選課前請以學校系統為準</summary>
    <ul>
      <li>資料是本學期的課程，助理可能出錯。</li>
      <li>課程代碼可在全校課程查詢系統找到。</li>
      <li>加入的課如果衝堂，或是同一門課的另一班，會替換掉舊的課並說明原因。</li>
      <li>課表與志願序存在這台裝置的瀏覽器；用公用電腦時，離開前請在課表面板清除。</li>
    </ul>
  </details>
</template>

<style scoped>
.usage-notes {
  padding-top: var(--space-2);
  font-size: var(--text-xs);
  color: var(--color-gray-600);
}
.usage-notes summary {
  cursor: pointer;
  text-align: center;
}
.usage-notes ul {
  margin-top: var(--space-2);
  padding-left: var(--space-6);
  list-style: disc;
}
</style>
