import { ref } from "vue";
import { useSchedule } from "./useSchedule";
import { usePreference } from "./usePreference";
import { useProfile } from "./useProfile";
import { useMoodle } from "./useMoodle";
import { KEY_PREFIX, clearAllLocal } from "../utils/persisted";
import { getStorage, safeRemove, safeSet } from "../utils/safeStorage";

/**
 * 「清除我在這台裝置的資料」。
 *
 * 清掉的東西:
 * - 瀏覽器:課表、暫時保留的課、志願序(含舊版 sessionStorage 的志願序)
 * - 後端這個分頁 session 的課表、成績單摘要、Moodle 連結(帳密在後端記憶體)
 * - 同一台裝置其他開著的分頁:透過 storage event 收到通知,各自清掉自己 session 的同一批東西
 *
 * 不清:session id(對話上下文本來就只活在這個分頁)、主題設定。
 */

/** 只用來通知其他分頁「清除」的 key;寫入後立刻刪掉,不留任何內容。 */
const CLEAR_SIGNAL_KEY = `${KEY_PREFIX}clear-signal`;

const clearing = ref(false);

/** 清後端這個 session 的資料,回傳沒清成功的項目名稱。 */
async function clearThisSession(): Promise<string[]> {
  const { forgetAll } = useSchedule();
  const { remove: removeProfile } = useProfile();
  const { logout } = useMoodle();
  const failed: string[] = [];
  // 三個互不相干,一起送;forgetAll 會等課表佇列裡之前的動作跑完
  const [scheduleOk, profileOk, moodleOk] = await Promise.all([
    forgetAll(),
    removeProfile().then(
      () => true,
      () => false
    ),
    logout(),
  ]);
  if (!scheduleOk) failed.push("課表");
  if (!profileOk) failed.push("成績單");
  if (!moodleOk) failed.push("Moodle 連結");
  return failed;
}

function clearLocalState() {
  usePreference().clear();
  clearAllLocal();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== CLEAR_SIGNAL_KEY || e.newValue === null) return;
    // 先擋住進行中的動作寫回(forgetAll 內同步執行 beginClear),再刪 key;
    // 等佇列跑完、後端清完之後再刪一次,確保離開時瀏覽器裡沒有我們的資料
    const done = clearThisSession();
    clearLocalState();
    void done.then(clearLocalState);
  });
}

export function useLocalData() {
  /** 回傳後端沒清成功的項目(空陣列代表全部清乾淨)。 */
  const clearDeviceData = async (): Promise<string[]> => {
    clearing.value = true;
    try {
      // 先通知其他分頁,讓它們盡早擋住進行中的動作寫回
      const local = getStorage("local");
      safeSet(local, CLEAR_SIGNAL_KEY, String(Date.now()));
      safeRemove(local, CLEAR_SIGNAL_KEY);
      const done = clearThisSession();
      clearLocalState();
      const failed = await done;
      clearLocalState();
      return failed;
    } finally {
      clearing.value = false;
    }
  };

  return { clearing, clearDeviceData };
}
