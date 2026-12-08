import axios from "axios";

/**
 * 課表相關的後端 API(tools/session_schedule,每個 session 一份,存在後端記憶體)。
 *
 * 抽成介面是為了讓 scheduleStore 的同步邏輯可以用假 API 測試(scheduleStore.test.ts)。
 */

/** 每個請求最多等多久。沒有上限的話,一個卡住的請求會讓整個課表佇列(與送出問題)一起卡死。 */
export const API_TIMEOUT_MS = 15_000;

export interface ScheduleCourse {
  course_id: string;
  name: string;
  credits: number;
  time: string;
  teacher: string;
  slots: [string, string][];
}

export interface SchedulePayload {
  courses: ScheduleCourse[];
  total_credits: number;
}

/** 衝堂或同一門課的另一班被替換掉的原因。 */
export type RemovedReasons = Record<string, "same_name" | "conflict" | string>;

export interface AddPayload extends SchedulePayload {
  added: ScheduleCourse;
  removed: ScheduleCourse[];
  removed_reasons: RemovedReasons;
  already: boolean;
}

export interface FailedCourse {
  course_id: string;
  error: string;
}

export interface ApplyPayload extends SchedulePayload {
  applied: ScheduleCourse[];
  failed: FailedCourse[];
  removed: ScheduleCourse[];
  removed_reasons: RemovedReasons;
}

export interface ScheduleApi {
  get(): Promise<SchedulePayload>;
  /** term 只在 9 碼課號時用來補前綴 */
  add(courseId: string, term: string): Promise<AddPayload>;
  apply(courseIds: string[], replace: boolean): Promise<ApplyPayload>;
  remove(courseId: string): Promise<SchedulePayload>;
  clear(): Promise<SchedulePayload>;
}

/** 後端錯誤的 detail(HTTPException),拿不到就用 fallback。 */
export function errorDetail(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const detail = (err.response?.data as { detail?: unknown } | undefined)?.detail;
    if (typeof detail === "string" && detail) return detail;
    if (err.code === "ECONNABORTED") return "後端回應逾時，請稍後再試";
  }
  return fallback;
}

/** 接真正後端的實作。sessionId 用 getter,開新對話換 id 後下一個請求就用新的。 */
export function createHttpScheduleApi(sessionId: () => string): ScheduleApi {
  const timeout = API_TIMEOUT_MS;
  return {
    async get() {
      const res = await axios.get("/api/schedule", { params: { session_id: sessionId() }, timeout });
      return res.data;
    },
    async add(courseId, term) {
      const res = await axios.post(
        "/api/schedule",
        { session_id: sessionId(), course_id: courseId, term },
        { timeout }
      );
      return res.data;
    },
    async apply(courseIds, replace) {
      const res = await axios.post(
        "/api/schedule/apply",
        { session_id: sessionId(), course_ids: courseIds, replace },
        { timeout }
      );
      return res.data;
    },
    async remove(courseId) {
      const res = await axios.delete("/api/schedule", {
        params: { session_id: sessionId(), course_id: courseId },
        timeout,
      });
      return res.data;
    },
    async clear() {
      const res = await axios.delete("/api/schedule", { params: { session_id: sessionId() }, timeout });
      return res.data;
    },
  };
}
