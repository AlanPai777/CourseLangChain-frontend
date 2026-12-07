import { createApp } from 'vue'
import axios from 'axios'
import './style.css'
import App from './App.vue'
import router from './router'
// 在掛載前就套用使用者選的深淺色,避免先閃一下另一種顏色
import './composables/useTheme'
import { annotateError } from './utils/requestId'

// 伺服器錯誤時把錯誤編號(X-Request-ID)接在後端給的訊息後面;所有用預設 axios 的呼叫都經過這裡。
axios.interceptors.response.use(undefined, (err) => Promise.reject(annotateError(err)))

const documentHeight = () => {
  const doc = document.documentElement;
  doc.style.setProperty("--doc-height", `${window.innerHeight}px`);
};
window.addEventListener("resize", documentHeight);
documentHeight();

createApp(App).use(router).mount('#app')
