/**
 * 政大 AI 助手(nccu-agentic-rag 的 server.py)有沒有上線,看 GET <base>/config 的回應。
 *
 * 服務還沒部署時,gateway 沒有 /assistant-api/ 路由,請求會落到 SPA 的 try_files,
 * 回 200 的 index.html;也可能是 404、502、503 或根本連不上。只有回 2xx 的 JSON 物件、
 * 而且帶布林值 live_available 時才算上線(這是 server.py /config 的回應格式)。
 *
 * live_available 是 false 仍然算上線:那只代表維運用 LIVE_FETCH=off 關掉查現場,
 * 服務照常用資料庫回答,前端把查現場開關灰掉即可。
 */
export interface ConfigProbe {
  ok: boolean;
  status: number;
  contentType: string | null;
  /** 解析過的 JSON;不是 JSON 或解析失敗時是 undefined */
  body: unknown;
}

export interface Availability {
  online: boolean;
  liveAvailable: boolean;
}

export const OFFLINE: Availability = Object.freeze({ online: false, liveAvailable: false });

/** 等 /config 最多這麼久;逾時當作未上線。 */
export const PROBE_TIMEOUT_MS = 5_000;

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export function availabilityFromProbe(probe: ConfigProbe): Availability {
  if (!probe.ok) return OFFLINE;
  if (!probe.contentType || !probe.contentType.toLowerCase().includes("application/json")) return OFFLINE;
  if (!isPlainObject(probe.body)) return OFFLINE;
  const live = probe.body.live_available;
  if (typeof live !== "boolean") return OFFLINE;
  return { online: true, liveAvailable: live };
}

/** 打一次 /config 並判定。任何錯誤(連不上、逾時、不是 JSON)都回未上線,不丟例外。 */
export async function probeAssistant(
  url: string,
  fetchImpl: typeof fetch = globalThis.fetch,
  timeoutMs: number = PROBE_TIMEOUT_MS
): Promise<Availability> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller.signal,
    });
    const text = await res.text();
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      body = undefined;
    }
    return availabilityFromProbe({
      ok: res.ok,
      status: res.status,
      contentType: res.headers.get("content-type"),
      body,
    });
  } catch {
    return OFFLINE;
  } finally {
    clearTimeout(timer);
  }
}
