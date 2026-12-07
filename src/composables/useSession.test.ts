/**
 * useSession.ts 的 loadSessionId:sessionStorage 的 key 從 course-chat-session-id 改成
 * course-chat-session-id:<namespace> 之後,已經開著的分頁要沿用原本的 session。
 * pnpm test 會跑;單獨跑:pnpm exec tsx src/composables/useSession.test.ts
 */
import { LEGACY_STORAGE_KEY, loadSessionId } from "./useSession";
import type { StorageLike } from "../utils/safeStorage";

let pass = 0;
let fail = 0;
function check(cond: boolean, name: string) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name}`);
  }
}

const memoryStorage = (init: Record<string, string> = {}): StorageLike & { data: Map<string, string> } => {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
};

let n = 0;
const makeId = () => `new-${++n}`;

console.log("[沿用]");
{
  const s = memoryStorage({ "course-chat-session-id:schedule": "kept" });
  check(loadSessionId(s, "schedule", makeId) === "kept", "已有新 key 就沿用");
}

console.log("[舊 key 搬家]");
{
  const s = memoryStorage({ [LEGACY_STORAGE_KEY]: "old-id" });
  check(loadSessionId(s, "schedule", makeId) === "old-id", "選課助理沿用舊 key 的 session");
  check(s.data.get("course-chat-session-id:schedule") === "old-id", "寫到新 key");
  check(!s.data.has(LEGACY_STORAGE_KEY), "舊 key 刪掉,不會再被搬第二次");
}
{
  const s = memoryStorage({ [LEGACY_STORAGE_KEY]: "old-id" });
  const id = loadSessionId(s, "assistant", makeId);
  check(id !== "old-id", "AI 助手不接手舊 key:那是選課助理後端的 thread");
  check(s.data.get(LEGACY_STORAGE_KEY) === "old-id", "舊 key 留給選課助理");
}
{
  const s = memoryStorage({ [LEGACY_STORAGE_KEY]: "old-id", "course-chat-session-id:schedule": "kept" });
  check(loadSessionId(s, "schedule", makeId) === "kept", "新舊都有時以新 key 為準");
}

{
  // sessionStorage 滿了或被鎖住:新 key 寫不進去
  const s = memoryStorage({ [LEGACY_STORAGE_KEY]: "old-id" });
  s.setItem = () => {
    throw new DOMException("full", "QuotaExceededError");
  };
  check(loadSessionId(s, "schedule", makeId) === "old-id", "新 key 寫不進去仍沿用舊 session");
  check(s.data.get(LEGACY_STORAGE_KEY) === "old-id", "舊 key 留著,下次再搬");
}

console.log("[新分頁]");
{
  const s = memoryStorage();
  const id = loadSessionId(s, "schedule", makeId);
  check(id.startsWith("new-"), "沒有存過就產生新的");
  check(s.data.get("course-chat-session-id:schedule") === id, "產生後寫進 storage");
}
{
  const id = loadSessionId(null, "schedule", makeId);
  check(id.startsWith("new-"), "封鎖網站資料(storage 是 null)時仍有 id");
}

console.log(`\n結果:${pass} passed, ${fail} failed`);
if (fail) throw new Error(`${fail} 項失敗`);
