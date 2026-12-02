import { createRouter, createWebHistory } from "vue-router";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/",
      name: "landing",
      component: () => import("../pages/Landing.vue"),
      meta: { title: "Course LangChain" },
    },
    {
      path: "/schedule",
      name: "schedule",
      component: () => import("../pages/ScheduleApp.vue"),
      meta: { title: "政大選課助理" },
    },
    {
      path: "/assistant",
      name: "assistant",
      component: () => import("../pages/AssistantApp.vue"),
      meta: { title: "政大 AI 助手" },
    },
    {
      // 打錯網址不要留一片空白:說清楚找不到,給一個回首頁的按鈕
      path: "/:pathMatch(.*)*",
      name: "not-found",
      component: () => import("../pages/NotFound.vue"),
      meta: { title: "找不到這個頁面" },
    },
  ],
});

// 分頁標題跟著頁面走:同時開兩個助理時,看分頁就分得出來
router.afterEach((to) => {
  const title = to.meta.title as string | undefined;
  document.title = title ? `${title}` : "政大選課助理";
});

export default router;
