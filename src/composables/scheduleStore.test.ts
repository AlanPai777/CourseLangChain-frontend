/**
 * 課表同步邏輯(scheduleStore)的測試:假後端 + 假 storage,不需要瀏覽器。
 *
 * 跑法(專案沒有測試框架,與其他 *.test.ts 同一套):
 *   npx tsx src/composables/scheduleStore.test.ts
 */
import { createScheduleStore } from "./scheduleStore";
import type { ApplyPayload, ScheduleApi, ScheduleCourse, SchedulePayload } from "./scheduleApi";
import { HELD_KEY, SCHEDULE_KEY, loadHeld, loadSchedule, saveSchedule } from "../utils/persisted";
import type { StorageLike } from "../utils/safeStorage";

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

const STAT = "1151000359031";
const ECON = "1151000219571";
const CALC = "1151000101011";
const ECON_B = "1151000219121"; // 經濟學的另一班(同名,後端會互相替換)
const OLD = "1142000360021"; // 上學期的課,本學期查不到
const CATALOG: Record<string, string> = { [STAT]: "統計學（一）", [ECON]: "經濟學", [CALC]: "微積分" };

/** 假後端:一個 session 的課表,可以模擬重啟、延遲與失敗。不模擬衝堂。 */
class FakeBackend implements ScheduleApi {
  ids: string[] = [];
  /** 下一個請求要等這個 promise 才回(模擬卡住或慢) */
  gate: Promise<void> | null = null;
  failNext = false;
  /** 下一次呼叫這個方法時丟錯(模擬 502),只作用一次 */
  failMethod: string | null = null;
  /** replace=true 的 apply:"fail" 不執行就丟錯(502);"lie" 執行了但回應丟錯(逾時、回應途中斷線) */
  replaceMode: "ok" | "fail" | "lie" = "ok";
  calls: string[] = [];

  restart() {
    this.ids = [];
  }
  private payload(): SchedulePayload {
    const courses: ScheduleCourse[] = this.ids.map((id) => ({
      course_id: id,
      name: CATALOG[id],
      credits: 3,
      time: "",
      teacher: "",
      slots: [],
    }));
    return { courses, total_credits: courses.length * 3 };
  }
  private async wait(name: string) {
    this.calls.push(name);
    if (this.gate) {
      const g = this.gate;
      this.gate = null;
      await g;
    }
    if (this.failNext) {
      this.failNext = false;
      throw new Error("network");
    }
    if (this.failMethod === name) {
      this.failMethod = null;
      throw new Error("502");
    }
  }
  /** 加一門:同名(同一門課的另一班)的舊課讓位,與後端 session_schedule 的規則相同 */
  private put(id: string, removed: ScheduleCourse[], reasons: Record<string, string>) {
    if (this.ids.includes(id)) return;
    for (const old of this.ids.filter((o) => o !== id && CATALOG[o] === CATALOG[id])) {
      removed.push(this.course(old));
      reasons[old] = "same_name";
      this.ids = this.ids.filter((o) => o !== old);
    }
    this.ids = [...this.ids, id];
  }
  private course(id: string): ScheduleCourse {
    return { course_id: id, name: CATALOG[id], credits: 3, time: "", teacher: "", slots: [] };
  }
  async get() {
    await this.wait("get");
    return this.payload();
  }
  async add(courseId: string) {
    await this.wait("add");
    if (!CATALOG[courseId]) throw new Error("找不到課程代碼");
    const already = this.ids.includes(courseId);
    const removed: ScheduleCourse[] = [];
    const reasons: Record<string, string> = {};
    this.put(courseId, removed, reasons);
    const p = this.payload();
    return { ...p, added: this.course(courseId), removed, removed_reasons: reasons, already };
  }
  async apply(courseIds: string[], replace: boolean): Promise<ApplyPayload> {
    await this.wait("apply");
    if (replace && this.replaceMode === "fail") throw new Error("502");
    if (replace) this.ids = [];
    const failed = courseIds
      .filter((id) => !CATALOG[id])
      .map((id) => ({ course_id: id, error: `找不到課程代碼 ${id}(本學期 115-1 無此課)` }));
    const removed: ScheduleCourse[] = [];
    const reasons: Record<string, string> = {};
    for (const id of courseIds) if (CATALOG[id]) this.put(id, removed, reasons);
    const p = this.payload();
    const kept = removed.filter((c) => !this.ids.includes(c.course_id));
    if (replace && this.replaceMode === "lie") throw new Error("timeout");
    return { ...p, applied: p.courses.filter((c) => courseIds.includes(c.course_id)), failed, removed: kept, removed_reasons: reasons };
  }
  async remove(courseId: string) {
    await this.wait("remove");
    this.ids = this.ids.filter((i) => i !== courseId);
    return this.payload();
  }
  async clear() {
    await this.wait("clear");
    this.ids = [];
    return this.payload();
  }
}

function setup(saved?: string[], backend: string[] = []) {
  const storage = new MemStorage();
  const api = new FakeBackend();
  api.ids = [...backend];
  if (saved) saveSchedule({ term: "1151", courses: saved.map((id) => ({ course_id: id, name: CATALOG[id] ?? "舊課" })) }, storage);
  const store = createScheduleStore({ api, storage, currentTerm: () => "1151" });
  const savedIds = () => loadSchedule(storage)?.courses.map((c) => c.course_id) ?? null;
  return { storage, api, store, savedIds };
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => (resolve = r));
  return { promise, resolve };
}

const j = (a: string[] | null) => (a ? a.join(",") : "null");

console.log("syncOnLoad 四個分支");
{
  const { store, api, savedIds } = setup(undefined, [STAT]);
  await store.syncOnLoad();
  check(j(store.courses.value.map((c) => c.course_id)) === STAT, "沒存過:以後端為準");
  check(j(savedIds()) === STAT && j(api.ids) === STAT, "並把後端的課表存起來");
}
{
  const { store, api } = setup([STAT], [STAT]);
  await store.syncOnLoad();
  check(!api.calls.includes("apply") && !api.calls.includes("clear"), "相同:不呼叫 apply / clear");
}
{
  const { store, api, savedIds } = setup([], [STAT]);
  await store.syncOnLoad();
  check(api.ids.length === 0 && store.courses.value.length === 0, "存的是空課表:後端也清空");
  check(j(savedIds()) === "", "保存的仍是空課表");
}
{
  const { store, api, savedIds } = setup([STAT, ECON], []);
  await store.syncOnLoad();
  check(j(api.ids) === `${STAT},${ECON}`, "不同(新分頁 / 後端重啟):套回後端");
  check(j(savedIds()) === `${STAT},${ECON}`, "保存的不變");
}

console.log("對話結束:正常結束以後端為準,異常結束不拿空課表蓋掉保存的(HIGH 回歸)");
{
  // 助理在這輪清空了課表,串流正常結束
  const { store, api, savedIds } = setup([STAT, ECON], [STAT, ECON]);
  await store.syncOnLoad();
  api.ids = [];
  await store.refresh();
  check(j(savedIds()) === "", "正常結束(助理清空):保存的也清空");
}
{
  // 對話途中後端重啟:SSE 斷線,新程序的課表是空的
  const { store, api, savedIds } = setup([STAT, ECON], [STAT, ECON]);
  await store.syncOnLoad();
  api.restart();
  await store.reconcile();
  check(j(savedIds()) === `${STAT},${ECON}`, "異常結束(後端重啟):保存的課表沒有被清空");
  check(j(api.ids) === `${STAT},${ECON}`, "並套回新程序的後端");
}
{
  // 異常結束但後端還活著(例如 proxy 逾時),助理已經加了一門
  const { store, api, savedIds } = setup([STAT], [STAT]);
  await store.syncOnLoad();
  api.ids = [STAT, CALC];
  await store.reconcile();
  check(j(savedIds()) === `${STAT},${CALC}`, "異常結束但後端有課:以後端為準,助理的變更保留");
}

console.log("動作前發現後端重啟:先套回再動作");
{
  const { store, api, savedIds } = setup([STAT, ECON], [STAT, ECON]);
  await store.syncOnLoad();
  api.restart();
  await store.addCourse(CALC, "1151");
  check(j(savedIds()) === `${STAT},${ECON},${CALC}`, "加課:保存的整份沒有被單門課蓋掉");
  api.restart();
  await store.removeCourse(ECON);
  check(j(savedIds()) === `${STAT},${CALC}`, "刪課:先套回再刪");
  api.restart();
  await store.ensureRestored();
  check(j(api.ids) === `${STAT},${CALC}`, "提問前 ensureRestored 套回");
}

console.log("套不回去的課不直接刪掉(換學期、後端資料不對)");
{
  const { store, api, storage, savedIds } = setup([OLD, STAT], []);
  await store.syncOnLoad();
  check(j(api.ids) === STAT, "套得回去的照常套回");
  check(j(savedIds()) === STAT, "保存的課表只剩套得回去的");
  check(store.held.value.map((c) => c.course_id).join() === OLD, "套不回去的搬到暫時保留");
  check(loadHeld(storage)[0]?.name === "舊課", "暫時保留寫進瀏覽器,課名還在");
  check(store.held.value[0]?.reason.includes("無此課"), "每門課記下後端的原因");
  await store.retryHeld();
  check(store.held.value.length === 1, "再試一次仍失敗:繼續保留");
  store.discardHeld();
  check(store.held.value.length === 0 && storage.getItem(HELD_KEY) === null, "使用者按移除才真的刪");
}
{
  // 後端暫時載錯資料包:全部套不回去,之後恢復
  const { store, api, savedIds } = setup([OLD], []);
  await store.syncOnLoad();
  check(store.held.value.length === 1 && j(savedIds()) === "", "全部失敗:進暫時保留");
  CATALOG[OLD] = "統計學（二）"; // 後端恢復
  await store.retryHeld();
  check(j(api.ids) === OLD && store.held.value.length === 0, "恢復後再試一次:套回並清掉保留");
  check(j(savedIds()) === OLD, "套回後寫回保存的課表");
  delete CATALOG[OLD];
}

console.log("其他分頁的變更:執行時才讀 localStorage(MEDIUM:過期事件)");
{
  // 情境:分頁 A 寫入 [x,a];分頁 B 正在加課,A 的事件排在 B 的加課之後;
  // B 寫入 [x,b] 後才處理 A 的舊事件。舊做法會把 B 換成 [x,a] 且不寫回,兩分頁分歧。
  const { store, api, storage, savedIds } = setup([STAT], [STAT]);
  await store.syncOnLoad();
  const gate = deferred();
  api.gate = gate.promise;
  const adding = store.addCourse(CALC, "1151"); // B 的加課,卡在後端
  // A 寫入 [STAT, ECON] 並發事件
  saveSchedule({ term: "1151", courses: [{ course_id: STAT, name: "" }, { course_id: ECON, name: "" }] }, storage);
  store.handleStorage(SCHEDULE_KEY);
  gate.resolve();
  await adding; // B 寫入 [STAT, CALC](B 的 restoreIfLost 不會動,後端有課)
  await store.ensureRestored(); // 等佇列跑完
  check(j(store.courses.value.map((c) => c.course_id)) === j(savedIds()), "分頁 B 的畫面與 localStorage 一致,沒有分歧");
  check(j(api.ids) === j(savedIds()), "分頁 B 的後端與 localStorage 一致");
}
{
  const { store, api, storage } = setup([STAT], [STAT]);
  await store.syncOnLoad();
  storage.removeItem(SCHEDULE_KEY);
  store.handleStorage(SCHEDULE_KEY);
  await store.ensureRestored();
  check(api.ids.length === 0 && storage.getItem(SCHEDULE_KEY) === null, "key 被刪(清除):後端清空,不建空 key");
}
{
  const { store, api, storage } = setup([STAT], [STAT]);
  await store.syncOnLoad();
  saveSchedule({ term: "1151", courses: [{ course_id: STAT, name: "" }, { course_id: OLD, name: "舊課" }] }, storage);
  store.handleStorage(SCHEDULE_KEY);
  await store.ensureRestored();
  check(store.held.value.some((c) => c.course_id === OLD), "同步時套不回去的課進暫時保留,不是無聲消失");
  check(j(api.ids) === STAT, "套得回去的照常同步");
}

{
  // 請求在途中少了一門(pK 的合成重現:B 的 apply 少送最後一門),後端的 failed 不會列出它
  const { store, api, storage } = setup([STAT], [STAT]);
  await store.syncOnLoad();
  const realApply = api.apply.bind(api);
  api.apply = (courseIds: string[], replace: boolean) => realApply(courseIds.slice(0, -1), replace);
  saveSchedule({ term: "1151", courses: [{ course_id: STAT, name: "統計學（一）" }, { course_id: ECON, name: "經濟學" }] }, storage);
  store.handleStorage(SCHEDULE_KEY);
  await store.ensureRestored();
  check(store.held.value.some((c) => c.course_id === ECON && c.name === "經濟學"), "結果少一門但 failed 是空的:仍進暫時保留,不是靜默消失");
  check(store.held.value.find((c) => c.course_id === ECON)?.reason === "後端回傳的課表裡沒有這門課，原因不明", "原因不明就照實說不明,不寫成後端沒有套用");
}

{
  // 同步目標裡有兩班同名的課:後一班把前一班擠掉,原因照後端的 removed_reasons 寫
  CATALOG[ECON_B] = "經濟學";
  const { store, storage } = setup([STAT], [STAT]);
  await store.syncOnLoad();
  saveSchedule({ term: "1151", courses: [{ course_id: ECON, name: "經濟學" }, { course_id: ECON_B, name: "經濟學" }] }, storage);
  store.handleStorage(SCHEDULE_KEY);
  await store.ensureRestored();
  const r = store.held.value.find((c) => c.course_id === ECON)?.reason ?? "";
  check(r.includes("同名"), `被同名課擠掉:原因照實寫(${r})`);
  delete CATALOG[ECON_B];
}

console.log("清除後,進行中的動作不得寫回(MEDIUM)");
{
  const { store, api, storage } = setup([STAT], [STAT]);
  await store.syncOnLoad();
  const gate = deferred();
  api.gate = gate.promise;
  const adding = store.addCourse(ECON, "1151"); // 還在等後端
  const clearing = store.forgetAll(); // 清除開始
  storage.removeItem(SCHEDULE_KEY); // 呼叫端刪 key
  gate.resolve();
  await adding;
  const ok = await clearing;
  check(storage.getItem(SCHEDULE_KEY) === null, "加課完成後沒有把課表寫回 localStorage");
  check(ok && api.ids.length === 0, "forgetAll 等前面的動作跑完才清後端,最後後端是空的");
}

console.log("提問前套回失敗,對話又正常結束(第二輪 MEDIUM 1)");
{
  // pK 的重現:後端重啟,提問前 restoreIfLost 的 apply 回 502,提問照常送出並正常結束
  const { store, api, savedIds } = setup([STAT, ECON], [STAT, ECON]);
  await store.syncOnLoad();
  api.restart();
  api.failMethod = "apply";
  await store.ensureRestored();
  check(j(api.ids) === "", "前提:套回失敗,後端仍是空的");
  await store.refresh(); // 對話正常結束
  check(j(savedIds()) === `${STAT},${ECON}`, "正常結束後保存的課表沒有被空課表蓋掉");
  check(j(api.ids) === `${STAT},${ECON}`, "refresh 改走 reconcile,把課表套回後端");
  // 套回成功後旗標清掉:之後助理真的清空,照後端寫回
  api.ids = [];
  await store.refresh();
  check(j(savedIds()) === "", "套回成功後,助理清空照常寫回(旗標已清掉)");
}
{
  // 套回失敗時,加課不能疊在空課表上把保存的整份蓋掉
  const { store, api, savedIds } = setup([STAT, ECON], [STAT, ECON]);
  await store.syncOnLoad();
  api.restart();
  api.failMethod = "apply";
  const ok = await store.addCourse(CALC, "1151");
  check(ok === false && j(savedIds()) === `${STAT},${ECON}`, "加課前套回失敗:不加課,保存的不變");
  check(store.lastMessage.value.includes("稍後"), `提示稍後再試:${store.lastMessage.value}`);
  await store.addCourse(CALC, "1151");
  check(j(savedIds()) === `${STAT},${ECON},${CALC}`, "下一次加課:先套回再加");
}

{
  // 第三輪 MEDIUM:套回失敗後,助理在空課表上加了課,對話正常結束
  const { store, api, savedIds } = setup([STAT, ECON], [STAT, ECON]);
  await store.syncOnLoad();
  api.restart();
  api.failMethod = "apply";
  await store.ensureRestored();
  api.ids = [CALC]; // 助理在空課表上加了微積分
  await store.refresh();
  check(j(savedIds()) === CALC, "課表以後端為準(助理加的微積分)");
  check(store.held.value.map((c) => c.course_id).join() === `${STAT},${ECON}`, "保存的兩門移進暫時保留,沒有消失");
  check(store.held.value.every((c) => c.reason.includes("沒能套回")), `原因照實寫:${store.held.value[0]?.reason}`);
}

console.log("再試一次:不默默換掉課表裡現有的課(第二輪 MEDIUM 2)");
{
  // pK 的重現:課表有經濟學(五234)與統計學,暫時保留裡是經濟學另一班
  const { store, api, storage, savedIds } = setup([ECON, STAT, ECON_B], []);
  delete CATALOG[ECON_B];
  await store.syncOnLoad(); // ECON_B 套不回去 → 暫時保留
  CATALOG[ECON_B] = "經濟學"; // 後端恢復,同名的另一班
  check(j(savedIds()) === `${ECON},${STAT}` && store.held.value.length === 1, "前提:課表 2 門,保留 1 門(同名的另一班)");
  store.lastMessage.value = "舊訊息";
  await store.retryHeld();
  check(j(api.ids) === `${ECON},${STAT}` && j(savedIds()) === `${ECON},${STAT}`, "課表裡原本的經濟學沒有被換掉,順序也不變");
  check(store.held.value.map((c) => c.course_id).join() === ECON_B, "另一班留在暫時保留,沒有消失");
  check(store.held.value[0]?.reason.includes("同一門課的另一班"), `保留原因說明:${store.held.value[0]?.reason}`);
  check(store.lastMessage.value === "仍然套不回去，原因見上方提示", `沒有誤報套回,也沒留著舊訊息:${store.lastMessage.value}`);
  check(loadHeld(storage).length === 1, "暫時保留寫在瀏覽器");
  delete CATALOG[ECON_B];
}
{
  // 沒有衝突時照常套回,門數照實際進了課表的算
  const { store, api, savedIds } = setup([STAT, CALC], []);
  delete CATALOG[CALC];
  await store.syncOnLoad();
  CATALOG[CALC] = "微積分";
  await store.retryHeld();
  check(j(api.ids) === `${STAT},${CALC}` && j(savedIds()) === `${STAT},${CALC}`, "沒有衝突:套回");
  check(store.held.value.length === 0 && store.lastMessage.value.includes("已把 1 門課套回"), `訊息照實:${store.lastMessage.value}`);
}

console.log("再試一次的復原請求失敗(第三輪 LOW)");
{
  // 復原已在後端執行,前端卻收到錯誤:重新讀後端,不信手上的舊資料
  const { store, api, savedIds } = setup([ECON, STAT, ECON_B], []);
  delete CATALOG[ECON_B];
  await store.syncOnLoad();
  CATALOG[ECON_B] = "經濟學";
  api.replaceMode = "lie";
  await store.retryHeld();
  check(j(store.courses.value.map((c) => c.course_id)) === `${ECON},${STAT}`, "前端重新讀後端,與後端一致");
  check(j(savedIds()) === `${ECON},${STAT}`, "保存的課表與後端一致");
  check(store.held.value.map((c) => c.course_id).join() === ECON_B, "三234 那班仍在暫時保留");
  delete CATALOG[ECON_B];
}
{
  // 復原沒有執行(502):後端停在被換掉之後的狀態,被換掉的課移進保留並說明
  const { store, api, savedIds } = setup([ECON, STAT, ECON_B], []);
  delete CATALOG[ECON_B];
  await store.syncOnLoad();
  CATALOG[ECON_B] = "經濟學";
  api.replaceMode = "fail";
  await store.retryHeld();
  check(j(savedIds()) === `${STAT},${ECON_B}` && j(api.ids) === `${STAT},${ECON_B}`, "前後端一致(三234 留在課表)");
  const econ = store.held.value.find((c) => c.course_id === ECON);
  check(!!econ && econ.reason.includes("復原沒有成功"), `五234 移進保留,原因照實寫:${econ?.reason}`);
  check(!store.held.value.some((c) => c.course_id === ECON_B), "三234 已在課表,不在保留");
  delete CATALOG[ECON_B];
}

console.log("佇列:一個請求失敗不擋住後面的");
{
  const { store, api } = setup(undefined, []);
  api.failNext = true;
  const first = await store.addCourse(STAT, "1151");
  const second = await store.addCourse(ECON, "1151");
  check(first === false && second === true, "第一個失敗、第二個照常執行");
  check(store.lastMessage.value.includes("經濟學"), "訊息是第二個的結果");
}

console.log("無法保存(封鎖網站資料)");
{
  const throwing: StorageLike = {
    getItem() {
      throw new Error("SecurityError");
    },
    setItem() {
      throw new Error("SecurityError");
    },
    removeItem() {
      throw new Error("SecurityError");
    },
  };
  const api = new FakeBackend();
  const store = createScheduleStore({ api, storage: throwing, currentTerm: () => "1151" });
  check(store.persistAvailable.value === false, "persistAvailable = false");
  await store.syncOnLoad();
  await store.addCourse(STAT, "1151");
  api.restart();
  await store.reconcile();
  check(j(api.ids) === "" && store.courses.value.length === 0, "不保存時只以後端為準,也不會丟例外");
}

console.log(`\n結果:${pass} passed, ${fail} failed`);
// 與其他測試同樣用 throw 讓退出碼非零,不必為了型別引入 @types/node
if (fail) throw new Error(`${fail} 項未通過`);
