import { readonly, ref } from "vue";
import { ASSISTANT_CONFIG_URL } from "../config/assistant";
import { probeAssistant } from "../utils/assistantAvailability";

/**
 * 政大 AI 助手的服務狀態,全站共用一份(首頁的入口卡片與 AI 助手頁都看它)。
 *
 * 判定規則在 utils/assistantAvailability:GET /assistant-api/config 回 JSON 才算上線。
 * 服務還沒部署時入口顯示即將推出、頁面顯示服務尚未上線;部署好之後重新整理就會自動變成可用,
 * 前端不用改。
 */
export type AssistantServiceState = "checking" | "online" | "offline";

const state = ref<AssistantServiceState>("checking");
// 後端總開關(LIVE_FETCH=off)關著時,查現場開關灰掉。這題實際有沒有查現場以串流的 meta 事件為準。
const liveAvailable = ref(false);
let inflight: Promise<void> | null = null;

/** 重新檢查一次。同時多處呼叫共用同一個請求;結果出來前保留上一次的狀態。 */
function check(): Promise<void> {
  inflight ??= probeAssistant(ASSISTANT_CONFIG_URL)
    .then((r) => {
      state.value = r.online ? "online" : "offline";
      liveAvailable.value = r.liveAvailable;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** 還沒確認上線才檢查:已經上線就不再打 /config,避免一次網路抖動把正在用的頁面鎖住。 */
function ensureChecked(): Promise<void> {
  return state.value === "online" ? Promise.resolve() : check();
}

export function useAssistantAvailability() {
  return { state: readonly(state), liveAvailable: readonly(liveAvailable), check, ensureChecked };
}
