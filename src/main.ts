import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'
// 在掛載前就套用使用者選的深淺色,避免先閃一下另一種顏色
import './composables/useTheme'

const documentHeight = () => {
  const doc = document.documentElement;
  doc.style.setProperty("--doc-height", `${window.innerHeight}px`);
};
window.addEventListener("resize", documentHeight);
documentHeight();

createApp(App).use(router).mount('#app')
