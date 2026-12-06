/**
 * 存在使用者瀏覽器(localStorage)的資料:課表與志願序。
 *
 * 後端不存任何個人資料,課表在後端只是每個分頁 session 的工作副本(程序重啟就沒了);
 * 這裡存的才是這台裝置上的那一份。成績單與 Moodle 密碼刻意不存在這裡。
 *
 * 規則:
 * - key 一律加版本前綴 `nccu-helper:v1:`,日後改格式就換 v2,舊資料自然被忽略。
 * - 讀取時驗證格式,壞資料(手動改過、舊版、別的程式寫的)直接刪掉,當作沒有存。
 * - 所有讀寫經過 safeStorage,無痕模式或封鎖網站資料時靜默失敗。
 */
import {
  getStorage,
  safeGet,
  safeRemove,
  safeSet,
  type StorageLike,
} from "./safeStorage";

export const KEY_PREFIX = "nccu-helper:v1:";
export const SCHEDULE_KEY = `${KEY_PREFIX}schedule`;
export const PREFERENCE_KEY = `${KEY_PREFIX}preference`;
/** 還原時套不回去的課(停開、別的學期、後端資料暫時不對)。先保留,讓使用者決定再試或移除。 */
export const HELD_KEY = `${KEY_PREFIX}schedule-held`;

/** 舊版志願序存在 sessionStorage 的 key,載入時搬一次。 */
export const LEGACY_PREFERENCE_KEY = "course-preference-order";

/** 與後端 session_schedule.MAX_COURSES 一致。 */
export const MAX_SAVED_COURSES = 30;
/** 與 usePreference.MAX_ORDER 一致:超過 100 門的志願序不合理,多的丟掉。 */
export const MAX_SAVED_PREFERENCES = 100;

/**
 * 只接受 13 碼課號(4 碼學期 + 9 碼,9 碼裡可能有英文字母,如 1051088E01011)。
 * 9 碼會被後端用「目前學期」補前綴,讀回來就可能套到另一學期的課,所以不收。
 */
const COURSE_ID_RE = /^[0-9]{4}[0-9A-Za-z]{9}$/;
const TERM_RE = /^[0-9]{0,8}$/;
const MAX_TEXT = 200;

// ── 課表 ────────────────────────────────────────────────────────────────

/** 課表只存「套回後端」需要的最少資訊:課號,外加課名供失敗時提示。 */
export interface SavedCourse {
  course_id: string;
  name: string;
}

export interface SavedSchedule {
  /** 存下時系統鎖定的學期(如 "1151");取不到時是空字串。 */
  term: string;
  courses: SavedCourse[];
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function text(x: unknown): string {
  if (typeof x === "string") return x.slice(0, MAX_TEXT);
  if (typeof x === "number" && Number.isFinite(x)) return String(x);
  return "";
}

/** 驗證課表格式。整體結構不對回 null;個別壞掉的課略過,重複課號只留第一個。 */
export function parseSchedule(raw: unknown): SavedSchedule | null {
  if (!isRecord(raw) || !Array.isArray(raw.courses)) return null;
  const term = typeof raw.term === "string" && TERM_RE.test(raw.term) ? raw.term : "";
  const seen = new Set<string>();
  const courses: SavedCourse[] = [];
  for (const c of raw.courses) {
    if (!isRecord(c) || typeof c.course_id !== "string") continue;
    if (!COURSE_ID_RE.test(c.course_id) || seen.has(c.course_id)) continue;
    seen.add(c.course_id);
    courses.push({ course_id: c.course_id, name: text(c.name) });
    if (courses.length >= MAX_SAVED_COURSES) break;
  }
  return { term, courses };
}

// ── 志願序 ──────────────────────────────────────────────────────────────

/** 與 usePreference.PreferenceCourse 同形;這裡另外宣告,免得工具模組依賴 Vue 元件層。 */
export interface SavedPreference {
  course_id: string;
  name: string;
  time: string;
  teacher: string;
  credits: string;
}

/**
 * 驗證志願序。接受新格式 `{courses: [...]}` 與舊版 sessionStorage 的純陣列。
 * 個別壞掉的項目略過(保序),整體不是清單才回 null。
 */
export function parsePreference(raw: unknown): SavedPreference[] | null {
  const list = Array.isArray(raw) ? raw : isRecord(raw) && Array.isArray(raw.courses) ? raw.courses : null;
  if (!list) return null;
  const seen = new Set<string>();
  const out: SavedPreference[] = [];
  for (const c of list) {
    if (!isRecord(c) || typeof c.course_id !== "string") continue;
    if (!COURSE_ID_RE.test(c.course_id) || seen.has(c.course_id)) continue;
    seen.add(c.course_id);
    out.push({
      course_id: c.course_id,
      name: text(c.name),
      time: text(c.time),
      teacher: text(c.teacher),
      credits: text(c.credits),
    });
    if (out.length >= MAX_SAVED_PREFERENCES) break;
  }
  return out;
}

// ── 讀寫 ────────────────────────────────────────────────────────────────

/** 解析 JSON 字串並驗證;任何一步失敗回 null。給 storage event 的 newValue 也用這個。 */
export function decode<T>(value: string | null, parse: (x: unknown) => T | null): T | null {
  if (value === null) return null;
  try {
    return parse(JSON.parse(value));
  } catch {
    return null;
  }
}

/** 讀一個 key;內容壞掉就順手刪掉,下次不必再解析一次。 */
function readKey<T>(storage: StorageLike | null, key: string, parse: (x: unknown) => T | null): T | null {
  const value = safeGet(storage, key);
  if (value === null) return null;
  const parsed = decode(value, parse);
  if (parsed === null) safeRemove(storage, key);
  return parsed;
}

export function encodeSchedule(s: SavedSchedule): string {
  return JSON.stringify({ term: s.term, courses: s.courses });
}

export function encodePreference(list: SavedPreference[]): string {
  return JSON.stringify({ courses: list });
}

/**
 * 讀課表。回 null 代表「從來沒存過或被清掉了」;`courses: []` 代表使用者把課表清空了。
 * 兩者語意不同:前者讓後端的現況為準,後者要把後端也清空。
 */
export function loadSchedule(storage = getStorage("local")): SavedSchedule | null {
  return readKey(storage, SCHEDULE_KEY, parseSchedule);
}

export function saveSchedule(s: SavedSchedule, storage = getStorage("local")): boolean {
  const clean = parseSchedule(s) ?? { term: "", courses: [] };
  return safeSet(storage, SCHEDULE_KEY, encodeSchedule(clean));
}

/**
 * 讀志願序;新 key 沒有資料時,把舊版 sessionStorage 的那份搬過來一次。
 * 搬完(或新 key 已經有資料)就刪掉舊 key,避免日後又被搬一次蓋掉新的。
 */
export function loadPreference(
  storage = getStorage("local"),
  legacy = getStorage("session")
): SavedPreference[] {
  const current = readKey(storage, PREFERENCE_KEY, parsePreference);
  const old = readKey(legacy, LEGACY_PREFERENCE_KEY, parsePreference);
  safeRemove(legacy, LEGACY_PREFERENCE_KEY);
  if (current !== null) return current;
  if (old && old.length) {
    savePreference(old, storage);
    return old;
  }
  return [];
}

/** 清單空了就刪 key,不留一個空殼。 */
export function savePreference(list: SavedPreference[], storage = getStorage("local")): boolean {
  if (!list.length) {
    safeRemove(storage, PREFERENCE_KEY);
    return true;
  }
  const clean = parsePreference(list) ?? [];
  return safeSet(storage, PREFERENCE_KEY, encodePreference(clean));
}

// ── 暫時保留的課 ────────────────────────────────────────────────────────

/** 套不回課表、先保留在這台裝置的課。reason 是給使用者看的原因,照實寫。 */
export interface HeldCourse extends SavedCourse {
  reason: string;
}

/** 與課表同樣的驗證規則,另外保留每門課的原因。 */
export function parseHeld(raw: unknown): HeldCourse[] | null {
  const base = parseSchedule(raw);
  if (!base || !isRecord(raw) || !Array.isArray(raw.courses)) return null;
  const reasons = new Map<string, string>();
  for (const c of raw.courses) {
    if (isRecord(c) && typeof c.course_id === "string" && !reasons.has(c.course_id)) {
      reasons.set(c.course_id, text(c.reason));
    }
  }
  return base.courses.map((c) => ({ ...c, reason: reasons.get(c.course_id) ?? "" }));
}

export function loadHeld(storage = getStorage("local")): HeldCourse[] {
  return readKey(storage, HELD_KEY, parseHeld) ?? [];
}

/** 空了就刪 key。 */
export function saveHeld(courses: HeldCourse[], storage = getStorage("local")): boolean {
  if (!courses.length) {
    safeRemove(storage, HELD_KEY);
    return true;
  }
  const clean = parseHeld({ courses }) ?? [];
  return safeSet(storage, HELD_KEY, JSON.stringify({ courses: clean }));
}

/** 「清除我在這台裝置的資料」:刪掉我們所有的 key(含舊版 key)。session id 不在此列。 */
export function clearAllLocal(
  storage = getStorage("local"),
  legacy = getStorage("session")
): void {
  safeRemove(storage, SCHEDULE_KEY);
  safeRemove(storage, PREFERENCE_KEY);
  safeRemove(storage, HELD_KEY);
  safeRemove(legacy, LEGACY_PREFERENCE_KEY);
}

/** 兩份課號清單是否相同(順序有意義:後端照加入順序處理衝堂)。 */
export function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}
