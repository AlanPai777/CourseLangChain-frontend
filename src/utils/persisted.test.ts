/**
 * 瀏覽器端保存(課表、志願序)的讀寫與驗證測試。純邏輯,不需要瀏覽器。
 *
 * 跑法(專案沒有測試框架,與其他 *.test.ts 同一套):
 *   npx tsx src/utils/persisted.test.ts
 */
import {
  HELD_KEY,
  LEGACY_PREFERENCE_KEY,
  MAX_SAVED_COURSES,
  PREFERENCE_KEY,
  SCHEDULE_KEY,
  clearAllLocal,
  decode,
  loadHeld,
  loadPreference,
  loadSchedule,
  parsePreference,
  parseSchedule,
  saveHeld,
  savePreference,
  saveSchedule,
  sameIds,
} from "./persisted";
import { isWritable, safeGet, safeSet, type StorageLike } from "./safeStorage";

let pass = 0;
let fail = 0;

function check(cond: boolean, msg: string) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${msg}`);
  } else {
    fail++;
    console.log(`  ✗ ${msg}`);
  }
}

class MemStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, String(v));
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

/** 無痕模式 / 封鎖網站資料:每個操作都丟例外。 */
const throwing: StorageLike = {
  getItem() {
    throw new Error("SecurityError");
  },
  setItem() {
    throw new Error("QuotaExceededError");
  },
  removeItem() {
    throw new Error("SecurityError");
  },
};

const course = (id: string, name = "課") => ({ course_id: id, name });
const pref = (id: string) => ({ course_id: id, name: `課${id}`, time: "一234", teacher: "某", credits: "3" });

console.log("key 帶版本前綴");
check(SCHEDULE_KEY === "nccu-helper:v1:schedule", "課表 key");
check(PREFERENCE_KEY === "nccu-helper:v1:preference", "志願序 key");

console.log("parseSchedule");
check(parseSchedule(null) === null, "null → null");
check(parseSchedule([]) === null, "陣列不是課表 → null");
check(parseSchedule({ term: "1151" }) === null, "沒有 courses → null");
{
  const s = parseSchedule({
    term: "1151",
    courses: [course("1151000123456"), { course_id: 42 }, course("1151000123456"), "x", course("bad id!"), course("1151000654321")],
  });
  check(s !== null && s.courses.length === 2, "壞項目與重複課號略過,留下 2 門");
  check(s?.courses[0].course_id === "1151000123456" && s?.courses[1].course_id === "1151000654321", "保序");
}
check(parseSchedule({ term: "<script>", courses: [] })?.term === "", "學期格式不對 → 空字串");
{
  const s = parseSchedule({
    term: "1151",
    courses: [course("000123456"), course("1051088E01011"), course("11510001234567"), course("115A000123456")],
  });
  check(s?.courses.map((c) => c.course_id).join() === "1051088E01011", "只收 13 碼(前 4 碼是數字,後 9 碼可含字母);9 碼、14 碼、學期含字母都丟掉");
}
{
  const many = Array.from({ length: 50 }, (_, i) => course(`1151${String(i).padStart(9, "0")}`));
  check(parseSchedule({ term: "1151", courses: many })?.courses.length === MAX_SAVED_COURSES, "超過上限截斷");
}
check(parseSchedule({ term: "1151", courses: [{ course_id: "1151000123456", name: 123 }] })?.courses[0].name === "123", "課名非字串轉字串");

console.log("parsePreference");
check(parsePreference("x") === null, "字串 → null");
check(parsePreference({ nope: 1 }) === null, "物件沒有 courses → null");
check(parsePreference([pref("1151000000001")])?.length === 1, "接受舊版純陣列");
check(parsePreference({ courses: [pref("1151000000001"), { course_id: "1151000000002" }] })?.[1].time === "", "缺欄位補空字串");
check(parsePreference({ courses: [pref("1151000000001"), pref("1151000000001")] })?.length === 1, "重複課號只留一個");

console.log("decode");
check(decode("{not json", parseSchedule) === null, "不是 JSON → null");
check(decode(null, parseSchedule) === null, "null → null");
check(decode('{"term":"1151","courses":[]}', parseSchedule)?.courses.length === 0, "空課表是合法值,不等於 null");

console.log("課表讀寫");
{
  const st = new MemStorage();
  check(loadSchedule(st) === null, "沒存過 → null");
  check(saveSchedule({ term: "1151", courses: [course("1151000123456", "統計學")] }, st), "寫入成功");
  const back = loadSchedule(st);
  check(back?.term === "1151" && back.courses[0].name === "統計學", "讀回一樣的內容");
  saveSchedule({ term: "1151", courses: [] }, st);
  check(loadSchedule(st)?.courses.length === 0, "清空後存的是空清單,不是刪 key");
  st.setItem(SCHEDULE_KEY, "{broken");
  check(loadSchedule(st) === null, "壞資料 → null");
  check(st.getItem(SCHEDULE_KEY) === null, "壞資料被刪掉");
  st.setItem(SCHEDULE_KEY, JSON.stringify({ courses: "nope" }));
  check(loadSchedule(st) === null && st.getItem(SCHEDULE_KEY) === null, "格式不對也刪掉");
}

console.log("志願序讀寫與搬家");
{
  const local = new MemStorage();
  const session = new MemStorage();
  session.setItem(LEGACY_PREFERENCE_KEY, JSON.stringify([pref("1151000000001"), pref("1151000000002")]));
  const list = loadPreference(local, session);
  check(list.length === 2, "舊 sessionStorage 的資料搬過來");
  check(session.getItem(LEGACY_PREFERENCE_KEY) === null, "舊 key 刪掉");
  check(local.getItem(PREFERENCE_KEY) !== null, "新 key 寫入");
  session.setItem(LEGACY_PREFERENCE_KEY, JSON.stringify([pref("1151000000009")]));
  const again = loadPreference(local, session);
  check(again.length === 2 && again[0].course_id === "1151000000001", "新 key 已有資料時不被舊 key 蓋掉");
  check(session.getItem(LEGACY_PREFERENCE_KEY) === null, "舊 key 仍然清掉");
  savePreference([], local);
  check(local.getItem(PREFERENCE_KEY) === null, "清單空了就刪 key");
  session.setItem(LEGACY_PREFERENCE_KEY, "{broken");
  check(loadPreference(local, session).length === 0 && session.getItem(LEGACY_PREFERENCE_KEY) === null, "舊 key 壞掉直接丟");
}

console.log("暫時保留的課");
{
  const st = new MemStorage();
  check(loadHeld(st).length === 0, "沒有 → 空清單");
  saveHeld([{ ...course("1142000360021", "統計學（二）"), reason: "與課表中的某門課衝堂" }], st);
  check(loadHeld(st)[0]?.name === "統計學（二）", "讀回");
  check(loadHeld(st)[0]?.reason === "與課表中的某門課衝堂", "每門課的原因一起存");
  st.setItem(HELD_KEY, JSON.stringify({ courses: [course("1142000360021", "舊版")] }));
  check(loadHeld(st)[0]?.reason === "", "舊格式沒有 reason:補空字串");
  saveHeld([], st);
  check(st.getItem(HELD_KEY) === null, "空了就刪 key");
  st.setItem(HELD_KEY, "nope");
  check(loadHeld(st).length === 0 && st.getItem(HELD_KEY) === null, "壞資料刪掉");
}

console.log("清除我在這台裝置的資料");
{
  const local = new MemStorage();
  const session = new MemStorage();
  saveSchedule({ term: "1151", courses: [course("1151000123456")] }, local);
  savePreference([pref("1151000000001")], local);
  saveHeld([{ ...course("1142000360021"), reason: "" }], local);
  session.setItem(LEGACY_PREFERENCE_KEY, "[]");
  local.setItem("theme", "dark");
  session.setItem("course-chat-session-id", "abc");
  clearAllLocal(local, session);
  check(local.getItem(SCHEDULE_KEY) === null && local.getItem(PREFERENCE_KEY) === null, "課表與志願序刪掉");
  check(local.getItem(HELD_KEY) === null, "暫時保留的課也刪掉");
  check(session.getItem(LEGACY_PREFERENCE_KEY) === null, "舊 key 刪掉");
  check(local.getItem("theme") === "dark", "不碰別人的 key(主題設定)");
  check(session.getItem("course-chat-session-id") === "abc", "session id 不在此列");
}

console.log("無痕模式 / 封鎖網站資料");
{
  let ok = true;
  try {
    check(loadSchedule(throwing) === null, "讀課表 → null");
    check(saveSchedule({ term: "", courses: [] }, throwing) === false, "寫課表回 false");
    check(loadPreference(throwing, throwing).length === 0, "讀志願序 → 空清單");
    check(savePreference([pref("1151000000001")], throwing) === false, "寫志願序回 false");
    clearAllLocal(throwing, throwing);
    check(!isWritable(throwing), "isWritable 回 false");
    check(safeGet(null, "x") === null && safeSet(null, "x", "y") === false, "storage 取不到(null)也不壞");
  } catch {
    ok = false;
  }
  check(ok, "全程沒有例外外漏");
  check(isWritable(new MemStorage()), "正常 storage 可寫");
}

console.log("sameIds");
check(sameIds(["a", "b"], ["a", "b"]), "相同");
check(!sameIds(["a", "b"], ["b", "a"]), "順序不同算不同");
check(!sameIds(["a"], ["a", "b"]), "長度不同");

console.log(`\n結果:${pass} passed, ${fail} failed`);
// 與其他測試同樣用 throw 讓退出碼非零,不必為了型別引入 @types/node
if (fail) throw new Error(`${fail} 項未通過`);
