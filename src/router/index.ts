import { createRouter, createWebHistory } from "vue-router";
import { site } from "../site";
import { buildRoutes } from "./routes";

// 路由表依網址的主機名稱決定(主網域 / course. / docs.,見 router/routes.ts)
const router = createRouter({
  history: createWebHistory(),
  routes: buildRoutes(site),
});

// 舊網址指到另一個子網域(例如 course.<base>/assistant):整頁換過去,不留在這個 origin
router.beforeEach((to) => {
  const url = to.meta.externalTo;
  if (!url) return true;
  window.location.replace(url);
  return false;
});

// 分頁標題跟著頁面走:同時開兩個助理時,看分頁就分得出來
router.afterEach((to) => {
  const title = to.meta.title;
  document.title = title ? `${title}` : "政大選課助理";
});

export default router;
