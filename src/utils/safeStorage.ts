/**
 * localStorage / sessionStorage 的安全包裝。
 *
 * 瀏覽器在這些情況會丟例外,而不是回 null:
 * - Safari 舊版無痕模式:setItem 丟 QuotaExceededError
 * - 使用者封鎖網站資料:連讀取 `window.localStorage` 這個屬性本身都會丟 SecurityError
 * - 容量滿了
 * 所以每一次讀寫都要包 try/catch,失敗時當作「沒有存」,不讓頁面壞掉。
 */

/** Storage 介面裡我們用到的部分;測試用一個 Map 就能假冒。 */
export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type StorageKind = "local" | "session";

/** 取得 storage 物件;連取都會丟例外(封鎖網站資料)時回 null。 */
export function getStorage(kind: StorageKind): StorageLike | null {
  try {
    const s = kind === "local" ? globalThis.localStorage : globalThis.sessionStorage;
    return s ?? null;
  } catch {
    return null;
  }
}

export function safeGet(storage: StorageLike | null, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/** 回傳是否真的寫進去了。 */
export function safeSet(storage: StorageLike | null, key: string, value: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function safeRemove(storage: StorageLike | null, key: string): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // 刪不掉也沒有別的辦法,至少不讓呼叫端壞掉
  }
}

/**
 * 這個 storage 能不能真的寫入。
 * 有些環境 getItem 正常、setItem 才丟例外,所以要實際寫一次試試。
 */
export function isWritable(storage: StorageLike | null): boolean {
  const probe = "nccu-helper:probe";
  if (!safeSet(storage, probe, "1")) return false;
  safeRemove(storage, probe);
  return true;
}
