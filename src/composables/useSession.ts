import { ref, Ref } from "vue";
import { getStorage, safeGet, safeRemove, safeSet } from "../utils/safeStorage";
import type { StorageLike } from "../utils/safeStorage";

/**
 * 對話 session 識別碼。
 *
 * 後端 `/api/ask?session_id=...` 用它當 LangGraph 的 thread_id:
 * 同一個 id 的多輪提問才共用上下文(追問「那第二門課的課綱?」要靠它)。
 *
 * 存在 sessionStorage 而非 localStorage —— 分頁關掉就消失,
 * 與後端刻意採用的 in-memory checkpointer 語意一致(對話不長期留存)。
 * 課表與志願序不靠它保存,見 utils/persisted。
 *
 * 依 namespace 分流:排課系統與政大 AI 助手是兩個不同後端(不同 LangGraph graph),
 * 共用同一個 session_id 會讓後端把兩邊的對話誤認成同一條 thread。
 *
 * 封鎖網站資料時連 sessionStorage 都會丟例外;那時 id 只活在記憶體,重新整理就換新的。
 */
export type SessionNamespace = "schedule" | "assistant";

const STORAGE_PREFIX = "course-chat-session-id";

function newSessionId(): string {
  // crypto.randomUUID 需要安全上下文(https / localhost);沒有時退回時間戳 + 亂數
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function storageKey(namespace: SessionNamespace): string {
  return `${STORAGE_PREFIX}:${namespace}`;
}

/**
 * 分 namespace 之前唯一的 key,當時只有選課助理。上線時已經開著的分頁重新整理後,
 * 要沿用這個 session:成績單、Moodle 連結與對話脈絡都掛在它上面,換新 id 就全沒了,
 * 舊 session 的 Moodle 帳密也會因為沒人登出而留在後端記憶體。
 */
export const LEGACY_STORAGE_KEY = STORAGE_PREFIX;

/** 讀這個 namespace 的 session id;沒有就產生並寫回。storage 是 null(封鎖網站資料)時只回新 id。 */
export function loadSessionId(
  storage: StorageLike | null,
  namespace: SessionNamespace,
  makeId: () => string = newSessionId
): string {
  const key = storageKey(namespace);
  const saved = safeGet(storage, key);
  if (saved) return saved;
  if (namespace === "schedule") {
    const legacy = safeGet(storage, LEGACY_STORAGE_KEY);
    if (legacy) {
      // 新 key 寫不進去(sessionStorage 滿了)也沿用舊 session,只是舊 key 留著,下次再搬
      if (safeSet(storage, key, legacy)) safeRemove(storage, LEGACY_STORAGE_KEY);
      return legacy;
    }
  }
  const id = makeId();
  safeSet(storage, key, id);
  return id;
}

function load(namespace: SessionNamespace): string {
  return loadSessionId(getStorage("session"), namespace);
}

// namespace 各自一個模組層級 ref,同一個 namespace 在整個 app 共用同一個 session
const sessionRefs = new Map<SessionNamespace, Ref<string>>();

function getSessionRef(namespace: SessionNamespace): Ref<string> {
  let sessionId = sessionRefs.get(namespace);
  if (!sessionId) {
    sessionId = ref(load(namespace));
    sessionRefs.set(namespace, sessionId);
  }
  return sessionId;
}

export function useSession(namespace: SessionNamespace = "schedule") {
  const sessionId = getSessionRef(namespace);

  /** 開一段新對話:換掉 id,後端那條 thread 的上下文就不再沿用。 */
  const resetSession = () => {
    const id = newSessionId();
    safeSet(getStorage("session"), storageKey(namespace), id);
    sessionId.value = id;
  };

  return { sessionId, resetSession };
}
