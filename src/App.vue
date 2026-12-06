<template>
  <div class="h-full flex flex-col">
    <NavBar @delete="startNewChat" />
    <div class="grow flex flex-col md:flex-row p-2 gap-2 overflow-hidden">
      <div class="grow flex flex-col gap-4 overflow-hidden">
        <div
          ref="scrollBox"
          class="h-full rounded-xl flex flex-col gap-4 py-6 px-2 overflow-auto"
        >
          <Chat
            :input="i"
            :session-id="sessionId"
            v-for="(i, idx) in history"
            :key="idx"
            @finish="finishChat"
            @error="finishErrorChat"
          />
          <Intro v-if="history.length == 0" @click="handleIntroClick" />
          <div v-else ref="scrollTarget" />
        </div>
        <form class="shrink flex gap-2 p-2 relative" @submit="chat">
          <div
            class="absolute top-0 flex justify-center w-full mt-[-3rem]"
            id="StopGeneration"
          ></div>
          <div class="form-control w-full">
            <input
              :disabled="chatting"
              type="text"
              v-model="input"
              placeholder="輸入問題,例如:星期三下午有什麼 AI 相關的課?"
              aria-label="輸入問題"
              class="input input-bordered w-full"
            />
          </div>
          <button class="btn btn-square btn-primary" type="submit" :disabled="chatting" title="送出">
            <Icon icon="mingcute:send-fill" class="h-6 w-6" />
          </button>
        </form>
        <p class="text-xs opacity-50 px-4 pb-1 -mt-2">
          按 Enter 送出。回答通常需要幾十秒;助理可能出錯,正式選課前請以學校系統為準。
        </p>
      </div>

      <SchedulePanel />
    </div>
    <!-- 全頁共用的彈出視窗:任何地方點課名、按「使用說明」都開這兩個 -->
    <CourseDetail />
    <HelpGuide />
  </div>
</template>

<script setup lang="ts">
import { themeChange } from "theme-change";
import { onMounted, ref, nextTick } from "vue";
import Chat from "./components/Chat.vue";
import NavBar from "./components/NavBar.vue";
import { Icon } from "@iconify/vue";
import Intro from "./components/Intro.vue";
import SchedulePanel from "./components/SchedulePanel.vue";
import CourseDetail from "./components/CourseDetail.vue";
import HelpGuide from "./components/HelpGuide.vue";
import { useSession } from "./composables/useSession";
import { useSchedule } from "./composables/useSchedule";
import { useProfile } from "./composables/useProfile";
import { useMoodle } from "./composables/useMoodle";
import { usePreference } from "./composables/usePreference";

const scrollTarget = ref<HTMLDivElement | null>(null);
const scrollBox = ref<HTMLDivElement | null>(null);

/**
 * 自動捲動只在「使用者本來就在底部」時才作用。
 *
 * 先前是無條件每 100ms 捲一次,生成期間往上滑會立刻被拉回底部 ——
 * 一題要跑數十分鐘,等於整段時間都無法回頭看先前的對話與耗時。
 * 80px 的容忍值讓「幾乎在底部」也算數,不必剛好貼齊。
 */
const isNearBottom = () => {
  const el = scrollBox.value;
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight < 80;
};

const startAutoScroll = () => {
  clearInterval(timer.value);
  // 300ms 就夠:最終答案現在是一次到位,不再逐 token 增長
  timer.value = setInterval(() => {
    if (isNearBottom()) scrollTarget.value?.scrollIntoView({ behavior: "smooth" });
  }, 300);
};
const chatting = ref(false);
const input = ref("");
const history = ref<string[]>([]);
const timer = ref(0);

// sessionId 會隨每則提問送到後端當 thread_id,多輪對話才接得起來
const { sessionId, resetSession } = useSession();
const {
  refresh: refreshSchedule,
  reconcile: reconcileSchedule,
  resetLocal: resetScheduleLocal,
  lastMessage: scheduleMessage,
  courses: scheduledCourses,
  syncOnLoad: syncSchedule,
  ensureRestored: ensureScheduleRestored,
} = useSchedule();
const { resetLocal: resetProfileLocal } = useProfile();
const { entries: preferenceEntries } = usePreference();
const { logout: logoutMoodle, resetLocal: resetMoodleLocal } = useMoodle();

/**
 * 清空畫面時一併換掉 session,否則後端仍記得剛剛被清掉的那段對話。
 * 成績單掛在 session 上,換 id 等於移除,本地狀態跟著清。
 * 課表與志願序存在這台裝置的瀏覽器裡,不跟著對話走:換了 session 之後把保存的課表
 * 套回新 session(要清掉它們請用課表面板的「清除我在這台裝置的資料」)。
 * Moodle 帳密同樣掛在 session 上,而且**必須在換 id 之前**登出 —— 換了 id 就再也
 * 叫不動舊 session 的登出,那組密碼會留在後端記憶體裡直到程序重啟。
 */
const startNewChat = () => {
  history.value = [];
  logoutMoodle(sessionId.value); // 不等回應:畫面不該卡在這一步
  resetMoodleLocal(); // 立刻把「已連結」拿掉;不能等 logout 的 Promise,那時 id 已經換了
  resetSession();
  resetScheduleLocal();
  resetProfileLocal();
  // 新對話不清課表與志願序,按下去畫面上卻沒有變化,使用者可能以為助理不該再知道課表。講一次。
  void syncSchedule().then(() => {
    if (scheduleMessage.value) return; // 還原時已經有話要說(例如連不上後端)
    if (scheduledCourses.value.length || preferenceEntries.value.length) {
      scheduleMessage.value =
        "已開新對話。課表與志願序保留在這台裝置,助理看得到課表;要清掉請按課表面板最下方的「清除我在這台裝置的資料」。";
    }
  });
};

/** 送出前最多等這麼久讓課表套回後端;等不到就照常送出,助理只是看不到課表。 */
const RESTORE_WAIT_MS = 5_000;

const chat = async (e?: Event) => {
  if (e) e.preventDefault();
  if (chatting.value || input.value.replace(" ", "") === "") return;
  const question = input.value;
  chatting.value = true;
  input.value = "";
  // 後端重啟過的話 agent 會看到一張空課表;送出前先把這台裝置保存的套回去。
  // 課表佇列裡若有請求卡住,不能讓提問一起卡住,最多等 RESTORE_WAIT_MS。
  await Promise.race([
    ensureScheduleRestored().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, RESTORE_WAIT_MS)),
  ]);
  history.value.push(question);
  startAutoScroll();
};

const finishChat = (message: ChatMessage) => {
  console.log(message);
  clearInterval(timer.value);
  chatting.value = false;
  if (message.ended === "complete") {
    // 助理可能在這輪用 my_schedule_tool 改過課表(包括清空),以後端為準寫回瀏覽器
    refreshSchedule();
  } else {
    // 連線中斷可能是後端重啟:新程序的空課表不能蓋掉保存的那份,先檢查、必要時套回
    reconcileSchedule();
  }
};

const finishErrorChat = () => {
  clearInterval(timer.value);
  chatting.value = false;
};

const handleIntroClick = (content: string) => {
  input.value = content;
  chat();
};

onMounted(() => {
  // theme-change 直接讀寫 localStorage,封鎖網站資料時會丟例外;主題設定記不住不影響使用
  try {
    themeChange(false);
  } catch {
    // 維持預設主題
  }
});
</script>
