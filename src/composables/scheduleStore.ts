import { ref } from "vue";
import {
  errorDetail,
  type FailedCourse,
  type ScheduleApi,
  type ScheduleCourse,
  type SchedulePayload,
} from "./scheduleApi";
import {
  HELD_KEY,
  SCHEDULE_KEY,
  loadHeld,
  loadSchedule,
  saveHeld,
  saveSchedule,
  sameIds,
  type HeldCourse,
  type SavedCourse,
  type SavedSchedule,
} from "../utils/persisted";
import { isWritable, type StorageLike } from "../utils/safeStorage";

/**
 * 課表的兩份資料與它們之間的同步。
 *
 * - 後端(ScheduleApi):每個分頁 session 一份,存在記憶體。agent 看的、改的都是這份,
 *   衝堂判斷由後端決定。後端重啟或換 session 就沒了。
 * - 瀏覽器(utils/persisted):這台裝置的那一份,只存課號與課名。
 *
 * 以哪一份為準:
 * - 頁面載入、開新對話(syncOnLoad):以瀏覽器為準,兩邊不同就套回後端。
 * - 加課、刪課、套用方案、對話正常結束後(refresh):以後端回傳為準,寫回瀏覽器。
 * - 動作與提問之前(restoreIfLost)、對話異常結束後(reconcile):後端是空的而瀏覽器有課,
 *   視為後端重啟過,先套回,不拿空課表蓋掉保存的那份。
 *
 * 套不回去的課(停開、別的學期、後端資料暫時不對)不直接刪掉,搬到「暫時保留」(held),
 * 讓使用者決定再試或移除。
 *
 * 用工廠函式而不是模組層級狀態,是為了讓測試能注入假 API 與假 storage。
 */

export interface ScheduleStoreDeps {
  api: ScheduleApi;
  storage: StorageLike | null;
  /** 系統鎖定學期(如 "1151");還沒載入時回空字串 */
  currentTerm: () => string;
}

type Live = () => boolean;

const ids = (list: { course_id: string }[]) => list.map((c) => c.course_id);

export function createScheduleStore({ api, storage, currentTerm }: ScheduleStoreDeps) {
  const courses = ref<ScheduleCourse[]>([]);
  const totalCredits = ref(0);
  const loading = ref(false);
  const lastMessage = ref("");
  /** 這個瀏覽器能不能保存(封鎖網站資料時不能)。不能的話一切照舊,只是關分頁就沒了。 */
  const persistAvailable = ref(isWritable(storage));
  /** 套不回課表、先保留在這台裝置的課,每門帶著自己的原因 */
  const held = ref<HeldCourse[]>(persistAvailable.value ? loadHeld(storage) : []);

  // ── 佇列 ──────────────────────────────────────────────────────────────
  // 還原、其他分頁的同步、使用者的加刪課可能同時發生;全部排隊,一次只有一個在改後端課表。
  // epoch:按下「清除」時加一。清除前就排進來的動作完成後不得寫回瀏覽器,
  // 否則剛清掉的課表會被一個還在等後端回應的加課寫回去。
  let queue: Promise<unknown> = Promise.resolve();
  let epoch = 0;
  /**
   * 發現後端是空的、想套回卻失敗了(5xx、逾時)。這時後端的空課表**不是**使用者或助理清的,
   * 不能被寫回瀏覽器:對話正常結束的 refresh 遇到它要改走 reconcile,加課等動作要先停下。
   * 套回成功、或使用者自己整張換掉 / 清空時清掉。
   */
  let restorePending = false;

  function task<T>(fn: (live: Live) => Promise<T>): Promise<T> {
    const mine = epoch;
    const live: Live = () => mine === epoch;
    const run = queue.then(async () => {
      loading.value = true;
      try {
        return await fn(live);
      } finally {
        loading.value = false;
      }
    });
    queue = run.catch(() => undefined); // 一個失敗不擋住後面的
    return run;
  }

  // ── 本地狀態與保存 ────────────────────────────────────────────────────

  function setState(data: SchedulePayload | null) {
    courses.value = data?.courses ?? [];
    totalCredits.value = data?.total_credits ?? 0;
  }

  function persist(live: Live) {
    if (!persistAvailable.value || !live()) return;
    const list = courses.value;
    const ok = saveSchedule(
      {
        // 系統鎖定學期還沒載入時,用課號前 4 碼(13 碼課號 = 4 碼學期 + 9 碼)
        term: currentTerm() || list[0]?.course_id.slice(0, 4) || "",
        courses: list.map((c) => ({ course_id: c.course_id, name: c.name })),
      },
      storage
    );
    if (!ok) persistAvailable.value = false; // 容量滿了或中途被封鎖
  }

  function setHeld(list: HeldCourse[], live: Live = () => true) {
    if (!live()) return;
    held.value = list;
    if (persistAvailable.value) saveHeld(list, storage);
  }

  type ResultLike = {
    courses?: ScheduleCourse[];
    failed?: FailedCourse[];
    removed_reasons?: Record<string, string>;
  };

  /**
   * 一門課為什麼沒進課表,照後端給的資訊實說:被同名或衝堂的課擠掉、後端回報的錯誤;
   * 都沒有時用呼叫端知道的情境(fallback),再沒有就說原因不明,不猜。
   */
  function reasonFor(id: string, data: ResultLike, fallback?: string): string {
    const why = data.removed_reasons?.[id];
    if (why === "same_name") return "與課表中的某門課同名(同一門課的另一班)";
    if (why === "conflict") return "與課表中的某門課衝堂";
    const failed = data.failed?.find((f) => f.course_id === id)?.error;
    if (failed) return failed;
    return fallback ?? "後端回傳的課表裡沒有這門課,原因不明";
  }

  /**
   * 要套的課裡,結果沒有出現的那幾門併進「暫時保留」,不直接丟掉。
   * 用「目標減去結果」判斷,不只看後端的 failed:請求在途中被改、多副本部署版本不一致、
   * 衝堂讓位等情況,課沒進課表卻不會列在 failed 裡,只看 failed 會靜默少一門。
   */
  function holdMissing(target: SavedCourse[], data: ResultLike, live: Live, fallback?: string) {
    const got = new Set(ids(data.courses ?? []));
    const missing = target.filter((c) => !got.has(c.course_id));
    if (!missing.length) return;
    const next = [...held.value];
    for (const c of missing) {
      const entry: HeldCourse = { course_id: c.course_id, name: c.name, reason: reasonFor(c.course_id, data, fallback) };
      const i = next.findIndex((h) => h.course_id === c.course_id);
      if (i >= 0) next[i] = { ...entry, name: entry.name || next[i].name };
      else next.push(entry);
    }
    setHeld(next, live);
  }

  /** 把保存的課表套回後端(replace=true:這個 session 的課表就是保存的那份)。 */
  async function restoreSaved(saved: SavedSchedule, live: Live) {
    const data = await api.apply(ids(saved.courses), true);
    setState(data);
    holdMissing(saved.courses, data, live);
    persist(live);
  }

  /**
   * 後端是空的、瀏覽器卻有課 → 後端重啟過(或 session 剛換),先套回。
   * 回傳 false 代表該套回卻沒套成;呼叫端不能在這張空課表上繼續動作,否則結果會蓋掉保存的整份。
   */
  async function restoreIfLost(live: Live): Promise<boolean> {
    if (!persistAvailable.value) return true;
    const saved = loadSchedule(storage);
    if (!saved || !saved.courses.length) return true;
    try {
      const data = await api.get();
      if (!data.courses?.length) await restoreSaved(saved, live);
      restorePending = false;
      return true;
    } catch {
      restorePending = true;
      return false;
    }
  }

  const RESTORE_FAILED_MESSAGE = "保存的課表還沒套回後端(系統可能剛更新),請稍後再試";

  /**
   * 對話異常結束、或套回曾經失敗之後:後端是空的而瀏覽器有課就套回,不拿空課表蓋掉保存的那份;
   * 後端有課則以後端為準(助理改過的保留)。
   *
   * 套回曾經失敗(restorePending)而後端有課,代表助理是在重啟後的空課表上改的:
   * 後端的課表不包含保存的那份。以後端為準,但保存的課裡後端沒有的先移進暫時保留,不丟掉。
   */
  async function reconcileNow(live: Live) {
    const wasPending = restorePending;
    try {
      const data = await api.get();
      const saved = persistAvailable.value ? loadSchedule(storage) : null;
      if (!data.courses?.length && saved?.courses.length) {
        await restoreSaved(saved, live);
      } else {
        setState(data);
        if (wasPending && saved?.courses.length) {
          holdMissing(saved.courses, data, live, "系統更新後沒能套回課表,期間課表又被改過,這門課先保留");
        }
        persist(live);
      }
      restorePending = false;
    } catch {
      // 後端還沒起來;旗標留著,下一個動作前的 restoreIfLost 或下一次 refresh 會再試
      if (persistAvailable.value && loadSchedule(storage)?.courses.length) restorePending = true;
    }
  }

  // ── 對外的動作 ────────────────────────────────────────────────────────

  /**
   * 頁面載入、開新對話時呼叫:以瀏覽器保存的那份為準。
   * - 沒存過(第一次用、或清除過裝置資料):以後端現況為準
   * - 存的是空課表:後端也清空
   * - 兩邊不同:把保存的套回後端(新分頁、後端重啟都走這條)
   */
  const syncOnLoad = () =>
    task(async (live) => {
      try {
        const data = await api.get();
        const saved = persistAvailable.value ? loadSchedule(storage) : null;
        if (!saved) {
          setState(data);
          if (courses.value.length) persist(live);
        } else if (sameIds(ids(data.courses ?? []), ids(saved.courses))) {
          setState(data);
        } else if (!saved.courses.length) {
          setState(await api.clear());
        } else {
          await restoreSaved(saved, live);
        }
      } catch (err) {
        lastMessage.value = errorDetail(err, "暫時連不上後端,課表稍後再載入");
        // 沒能對齊;在確認之前,後端的空課表不能寫回瀏覽器
        if (persistAvailable.value && loadSchedule(storage)?.courses.length) restorePending = true;
      }
    });

  /** 對話送出前:確保 agent 看到的後端課表不是重啟後的空課表。失敗會記下 restorePending。 */
  const ensureRestored = () => task(async (live) => void (await restoreIfLost(live)));

  /**
   * 對話**正常**結束後:助理可能在這輪改過課表(包括清空),以後端為準寫回瀏覽器。
   * 送出前已經 ensureRestored,這裡的差異只會來自助理 —— 除非送出前的套回失敗了
   * (restorePending),那時後端的空課表是重啟留下的,改走 reconcile。
   *
   * 已知漏洞(要改後端才能補,見 docs/backend-instance-id-draft.md):提問剛送出、瀏覽器還沒收到任何
   * 位元組時連線被重設,Chrome 會自動重送同一個 GET /api/ask,EventSource 收不到 error。
   * 若這時後端剛好重啟,問題會在新程序的空課表上重跑並「正常」結束,這裡分不出是重啟
   * 還是助理清空,會把空課表寫回。補法:後端在課表回應帶 instance_id(程序啟動時產生),
   * 並在串流一開始送 {"type":"session","instance_id":...};前端記下最後看到的 id,
   * refresh 時 id 變了就視為重啟,改走 reconcile。
   */
  const refresh = () =>
    task(async (live) => {
      if (restorePending) return reconcileNow(live);
      try {
        setState(await api.get());
        persist(live);
      } catch {
        // 讀不到就維持畫面現況;下一個動作或重新整理會再對齊
      }
    });

  /**
   * 對話**異常**結束後(連線中斷、使用者按停止):可能是後端重啟了,不能拿空課表蓋掉
   * 保存的那份。後端是空的而瀏覽器有課就套回;後端有課則以後端為準(助理改過的保留)。
   */
  const reconcile = () => task((live) => reconcileNow(live));

  /**
   * 加課。後端遇衝堂、或加入同一門課的另一個班時,會自動移除舊的那幾門,
   * 並回傳 removed 與 removed_reasons 供提示。
   */
  const addCourse = (courseId: string, term: string) =>
    task(async (live) => {
      lastMessage.value = "";
      try {
        // 後端重啟過的話先套回,否則回傳的單門課表會蓋掉保存的整份;套不回去就先不加
        if (!(await restoreIfLost(live))) {
          lastMessage.value = RESTORE_FAILED_MESSAGE;
          return false;
        }
        const data = await api.add(courseId.trim(), term);
        setState(data);
        persist(live);
        const removed = data.removed ?? [];
        const reasons = data.removed_reasons ?? {};
        if (data.already) {
          lastMessage.value = `${data.added.name} 已經在課表裡了`;
        } else if (removed.length) {
          // 一律照後端標記的原因講 —— 同名換班時說「衝堂」是假的,會讓人以為時間撞了
          const names = removed
            .map((c) => {
              const why = reasons[c.course_id] === "same_name" ? "同一門課的另一班" : "衝堂";
              return `${c.name}(${c.time},${why})`;
            })
            .join("、");
          lastMessage.value = `已加入 ${data.added.name},已移除:${names}`;
        } else {
          lastMessage.value = `已加入 ${data.added.name}`;
        }
        return true;
      } catch (err) {
        lastMessage.value = errorDetail(err, "加入失敗,請確認課程代碼");
        return false;
      }
    });

  /**
   * 一鍵套用聊天裡推薦的整份排課方案(course_ids 來自 SSE 側通道,未經 LLM 轉述)。
   * replace=true 整張換掉;false 疊加在現有課表上。單門失敗收在 failed,要講出來。
   */
  const applyPlan = (courseIds: string[], replace = true) =>
    task(async (live) => {
      lastMessage.value = "";
      try {
        // 整張換掉時不必先還原;疊加時要疊在保存的那份上面
        if (!replace && !(await restoreIfLost(live))) {
          lastMessage.value = RESTORE_FAILED_MESSAGE;
          return false;
        }
        const data = await api.apply(courseIds, replace);
        setState(data);
        persist(live);
        if (replace) restorePending = false; // 使用者整張換掉,舊的不必再套回
        const parts = [`已套用 ${(data.applied ?? []).length} 門課`];
        const removed = data.removed ?? [];
        const failed = data.failed ?? [];
        if (removed.length) parts.push(`替換掉原本的 ${removed.map((c) => c.name).join("、")}`);
        if (failed.length) parts.push(`${failed.length} 門沒能加入(${failed[0].error})`);
        lastMessage.value = parts.join(",");
        return failed.length === 0;
      } catch (err) {
        lastMessage.value = errorDetail(err, "套用失敗,請稍後再試");
        return false;
      }
    });

  const removeCourse = (courseId: string) =>
    task(async (live) => {
      try {
        if (!(await restoreIfLost(live))) {
          lastMessage.value = RESTORE_FAILED_MESSAGE;
          return;
        }
        setState(await api.remove(courseId));
        persist(live);
        lastMessage.value = "";
      } catch (err) {
        lastMessage.value = errorDetail(err, "移除失敗,請稍後再試");
      }
    });

  const clearSchedule = () =>
    task(async (live) => {
      try {
        setState(await api.clear());
        persist(live);
        restorePending = false; // 使用者自己清空
        lastMessage.value = "";
      } catch (err) {
        lastMessage.value = errorDetail(err, "清空失敗,請稍後再試");
      }
    });

  /**
   * 把暫時保留的課再套一次;還是套不回去的留著。
   *
   * **課表裡現有的課優先。** 保留的課多半是舊的(上學期、之前停開),課表裡的則是使用者
   * 後來排的。後端加課時會讓同名或衝堂的舊課讓位,所以一門一門試:某一門把現有的課換掉,
   * 就用 replace=true 把試之前的課表原樣(含順序)換回來,那門留在保留清單並說明原因。
   * 結果:課表維持原樣,沒有任何一門課無聲消失;想換的話,使用者先刪掉課表裡那門再試。
   */
  const retryHeld = () =>
    task(async (live) => {
      const list = held.value;
      if (!list.length) return;
      if (!(await restoreIfLost(live))) {
        lastMessage.value = RESTORE_FAILED_MESSAGE;
        return;
      }
      lastMessage.value = "";
      const reasons = new Map<string, string>();
      let backCount = 0;
      let errorMessage = "";
      try {
        for (const h of list) {
          const beforeCourses = courses.value.map((c) => ({ course_id: c.course_id, name: c.name }));
          const before = ids(beforeCourses);
          const data = await api.apply([h.course_id], false);
          const displaced = data.removed ?? [];
          if (displaced.length) {
            const why = Object.values(data.removed_reasons ?? {});
            reasons.set(
              h.course_id,
              why.length && why.every((r) => r === "same_name")
                ? "課表裡已經有同一門課的另一班,保留課表裡原本的"
                : "和課表裡的課衝堂,保留課表裡原本的"
            );
            try {
              setState(await api.apply(before, true));
            } catch {
              // 復原收到錯誤:後端可能根本沒執行(502),也可能執行了只是回應沒回來(逾時、
              // 中途斷線)。手上的 data 不可信,重新讀後端;讀不到才退回用 data 推測。
              // 試之前在課表裡、現在不在的課移進保留並說明,不讓它消失。
              try {
                setState(await api.get());
              } catch {
                setState(data);
              }
              holdMissing(beforeCourses, { courses: courses.value }, live, "再試一次時被換掉,復原沒有成功");
              persist(live);
              throw new Error("revert failed");
            }
          } else {
            setState(data);
            const failed = (data.failed ?? []).find((f) => f.course_id === h.course_id);
            if (failed) reasons.set(h.course_id, failed.error);
            else if (ids(data.courses ?? []).includes(h.course_id)) backCount += 1;
          }
        }
      } catch (err) {
        errorMessage = errorDetail(err, "再試一次沒有完成,請稍後再試");
      }
      persist(live);

      const got = new Set(ids(courses.value));
      const still = held.value
        .filter((c) => !got.has(c.course_id))
        .map((c) => ({ ...c, reason: reasons.get(c.course_id) ?? c.reason }));
      setHeld(still, live);
      lastMessage.value =
        errorMessage ||
        (backCount
          ? `已把 ${backCount} 門課套回課表` + (still.length ? `,${still.length} 門仍保留` : "")
          : "仍然套不回去,原因見上方提示");
    });

  /** 使用者確認不要了:從這台裝置移除暫時保留的課。 */
  const discardHeld = () => {
    setHeld([]);
  };

  /**
   * 其他分頁改了 localStorage(storage event)。
   * 目標在**執行時**才從 localStorage 讀,不用事件當下的 newValue:事件可能排在本分頁
   * 自己的動作後面,等輪到它時 newValue 已經過期,兩個分頁會停在不同的課表。
   * 課號清單相同就不動;套用後結果等於目標就不寫回,所以不會在分頁之間來回彈。
   */
  const handleStorage = (key: string | null) => {
    if (key === HELD_KEY || key === null) held.value = persistAvailable.value ? loadHeld(storage) : [];
    if (key !== SCHEDULE_KEY && key !== null) return;
    void task(async (live) => {
      const saved = loadSchedule(storage);
      const target = saved?.courses ?? [];
      if (sameIds(ids(courses.value), ids(target))) return;
      try {
        if (!target.length) {
          setState(await api.clear());
          // 目標是「key 被刪掉」(清除裝置資料)時不寫回,免得又建出一個空的 key
          if (saved) persist(live);
        } else {
          const data = await api.apply(ids(target), true);
          setState(data);
          holdMissing(target, data, live);
          if (!sameIds(ids(courses.value), ids(target))) persist(live);
        }
        lastMessage.value = "已同步另一個分頁的課表變更";
      } catch {
        lastMessage.value = "另一個分頁改了課表,但這個分頁同步失敗,重新整理即可";
      }
    });
  };

  /** 清除開始:之前排進來、還沒跑完的動作一律不得再寫回瀏覽器。 */
  const beginClear = () => {
    epoch += 1;
  };

  /**
   * 「清除我在這台裝置的資料」用:清掉後端這個 session 的課表,不寫回瀏覽器
   * (瀏覽器那邊由呼叫端整批刪 key)。回傳後端是否清成功。
   */
  const forgetAll = () => {
    beginClear();
    restorePending = false;
    held.value = [];
    return task(async () => {
      lastMessage.value = "";
      try {
        setState(await api.clear());
        return true;
      } catch {
        setState(null);
        return false;
      }
    });
  };

  /** 換 session(開新對話)後清掉面板狀態;接著呼叫 syncOnLoad 套回保存的課表。 */
  const resetLocal = () => {
    setState(null);
    lastMessage.value = "";
  };

  return {
    courses,
    totalCredits,
    loading,
    lastMessage,
    persistAvailable,
    held,
    syncOnLoad,
    ensureRestored,
    refresh,
    reconcile,
    addCourse,
    applyPlan,
    removeCourse,
    clearSchedule,
    retryHeld,
    discardHeld,
    handleStorage,
    beginClear,
    forgetAll,
    resetLocal,
  };
}

export type ScheduleStore = ReturnType<typeof createScheduleStore>;
