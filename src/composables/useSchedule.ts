import axios from "axios";
import { ref } from "vue";
import { useSession } from "./useSession";
import { API_TIMEOUT_MS, createHttpScheduleApi } from "./scheduleApi";
import { createScheduleStore } from "./scheduleStore";
import { getStorage } from "../utils/safeStorage";

export type { ScheduleCourse } from "./scheduleApi";

/**
 * 「目前已排定的課表」。同步邏輯在 scheduleStore(可注入假 API 測試),
 * 這裡把它接上真正的後端、這個分頁的 session id 與瀏覽器的 storage event。
 */

/** 學期選單的一個選項。選項來自後端(data.db 實際有資料的學期),前端不寫死年份。 */
export interface Term {
  value: string; // "1142" —— 4 碼,course_id 的前綴
  // data.db 的 y / s 欄位是 TEXT,所以實際拿到的是字串;只用於顯示,不做算術
  year: string | number;
  semester: string | number;
  count: number;
}

const terms = ref<Term[]>([]);
const currentTerm = ref("");

const { sessionId } = useSession();
const store = createScheduleStore({
  api: createHttpScheduleApi(() => sessionId.value),
  storage: getStorage("local"),
  currentTerm: () => currentTerm.value,
});

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => store.handleStorage(e.key));
}

let termsLoading: Promise<void> | null = null;

/**
 * 載入學期選單。選項一律由後端給(data.db 實際有的學期),前端不寫死 112~115 之類的
 * 範圍——寫死的話使用者會選到沒有資料的學期,拿到「找不到課程代碼」而以為是 bug。
 * 同一個分頁只載一次;失敗的話下次呼叫再試。
 */
function loadTerms(): Promise<void> {
  termsLoading ??= axios
    .get("/api/terms", { timeout: API_TIMEOUT_MS })
    .then((res) => {
      terms.value = res.data.terms ?? [];
      if (!currentTerm.value) {
        currentTerm.value = res.data.current ?? terms.value[0]?.value ?? "";
      }
    })
    .catch((err) => {
      termsLoading = null;
      throw err;
    });
  return termsLoading;
}

/** 先等學期載入(保存課表時要記學期),失敗也照常同步。 */
async function syncOnLoad() {
  await loadTerms().catch(() => undefined);
  return store.syncOnLoad();
}

export function useSchedule() {
  return {
    courses: store.courses,
    totalCredits: store.totalCredits,
    loading: store.loading,
    lastMessage: store.lastMessage,
    persistAvailable: store.persistAvailable,
    held: store.held,
    terms,
    currentTerm,
    loadTerms,
    syncOnLoad,
    ensureRestored: store.ensureRestored,
    refresh: store.refresh,
    reconcile: store.reconcile,
    /** term 省略時用系統鎖定學期(只有 9 碼課號才用得到) */
    addCourse: (courseId: string, term?: string) => store.addCourse(courseId, term ?? currentTerm.value),
    applyPlan: store.applyPlan,
    removeCourse: store.removeCourse,
    clearSchedule: store.clearSchedule,
    retryHeld: store.retryHeld,
    discardHeld: store.discardHeld,
    beginClear: store.beginClear,
    forgetAll: store.forgetAll,
    resetLocal: store.resetLocal,
  };
}
