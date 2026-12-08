/**
 * 錯誤編號(request id):後端與 nginx 給每個請求一個 id,寫在回應的 X-Request-ID header,
 * 串流回答則在第一個 SSE 事件 {"type": "meta", "request_id": ...}。出錯時把它顯示給使用者,
 * 回報問題時附上,維運就能用它在 log 和 GlitchTip 找到同一個請求。
 */

/** 和後端接受的格式相同:8–64 個英數或連字號。其他內容一律不顯示。 */
const REQUEST_ID = /^[A-Za-z0-9-]{8,64}$/;

export function validRequestId(value: unknown): value is string {
  return typeof value === "string" && REQUEST_ID.test(value);
}

/** 從 axios 的 response headers 取出 request id;沒有或格式不對回 null。 */
export function requestIdFromHeaders(headers: unknown): string | null {
  if (!headers || typeof headers !== "object") return null;
  const h = headers as Record<string, unknown>;
  const value = h["x-request-id"] ?? h["X-Request-ID"];
  return validRequestId(value) ? value : null;
}

/** 畫面上顯示的短編號:前 8 碼就夠找;複製時給完整的。 */
export function shortRequestId(id: string): string {
  return id.slice(0, 8);
}

export function withErrorId(message: string, id: string | null): string {
  return id ? `${message}（錯誤編號 ${shortRequestId(id)}）` : message;
}

export interface AxiosLikeError {
  response?: { status?: number; headers?: unknown; data?: unknown };
  requestId?: string;
}

/**
 * axios 錯誤攔截器用:伺服器錯誤(5xx)時把錯誤編號接在後端給的 detail 後面,沿用現有的錯誤
 * 顯示,不必每個呼叫點各自處理。nginx 的 502/504 回的是 HTML,這時補一個 detail。4xx 是
 * 輸入問題(缺欄位、帳密錯),訊息照舊。回傳同一個物件,方便直接 reject。
 */
export function annotateError(err: AxiosLikeError): AxiosLikeError {
  const res = err?.response;
  const id = requestIdFromHeaders(res?.headers);
  if (!res || !id) return err;
  err.requestId = id;
  if ((res.status ?? 0) < 500) return err;
  const data = res.data;
  if (data && typeof data === "object" && typeof (data as { detail?: unknown }).detail === "string") {
    const d = data as { detail: string };
    d.detail = withErrorId(d.detail, id);
  } else {
    res.data = { detail: withErrorId("系統暫時無法使用，請稍後再試", id) };
  }
  return err;
}
