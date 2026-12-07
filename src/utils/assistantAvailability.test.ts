/**
 * assistantAvailability.ts 的測試:GET /assistant-api/config 的回應怎麼判定服務有沒有上線。
 * pnpm test 會跑;單獨跑:pnpm exec tsx src/utils/assistantAvailability.test.ts
 */
import { availabilityFromProbe, probeAssistant } from "./assistantAvailability";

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

const JSON_CT = "application/json";
const probe = (status: number, contentType: string | null, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  contentType,
  body,
});

console.log("[上線]");
{
  const r = availabilityFromProbe(probe(200, JSON_CT, { live_available: true, snapshot_date: "2026-11-30" }));
  check(r.online && r.liveAvailable, "live_available true:上線,查現場可用");
}
{
  const r = availabilityFromProbe(probe(200, "application/json; charset=utf-8", { live_available: false }));
  check(r.online && !r.liveAvailable, "live_available false:上線,只是查現場被維運關掉");
}

console.log("[未上線]");
check(!availabilityFromProbe(probe(200, "text/html", "<!doctype html>")).online, "gateway 退回 index.html");
check(!availabilityFromProbe(probe(404, JSON_CT, { detail: "Not Found" })).online, "404");
check(!availabilityFromProbe(probe(503, JSON_CT, { live_available: true })).online, "503 即使帶 JSON");
check(!availabilityFromProbe(probe(502, "text/html", "Bad Gateway")).online, "502");
check(!availabilityFromProbe(probe(200, JSON_CT, undefined)).online, "宣稱 JSON 但解析不出來");
check(!availabilityFromProbe(probe(200, JSON_CT, {})).online, "JSON 但沒有 live_available");
check(!availabilityFromProbe(probe(200, JSON_CT, { live_available: "true" })).online, "live_available 不是布林值");
check(!availabilityFromProbe(probe(200, JSON_CT, [true])).online, "JSON 陣列");
check(!availabilityFromProbe(probe(200, JSON_CT, null)).online, "JSON null");
check(!availabilityFromProbe(probe(200, null, { live_available: true })).online, "沒有 Content-Type");

console.log("[probeAssistant]");
const fakeFetch = (status: number, contentType: string | null, text: string) =>
  (async () =>
    new Response(text, { status, headers: contentType ? { "Content-Type": contentType } : {} })) as typeof fetch;

const run = async () => {
  {
    const r = await probeAssistant("/assistant-api/config", fakeFetch(200, JSON_CT, '{"live_available":true}'));
    check(r.online && r.liveAvailable, "JSON 回應:上線");
  }
  {
    const r = await probeAssistant("/assistant-api/config", fakeFetch(200, "text/html", "<!doctype html><html></html>"));
    check(!r.online, "HTML 回應:未上線");
  }
  {
    const r = await probeAssistant("/assistant-api/config", fakeFetch(200, JSON_CT, "{not json"));
    check(!r.online, "壞掉的 JSON:未上線");
  }
  {
    const r = await probeAssistant("/assistant-api/config", fakeFetch(503, "text/plain", "Service Unavailable"));
    check(!r.online, "503:未上線");
  }
  {
    const failing = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    const r = await probeAssistant("/assistant-api/config", failing);
    check(!r.online, "連不上:未上線,不丟例外");
  }
  {
    // 一直不回應:逾時後當作未上線
    const hanging = ((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      })) as typeof fetch;
    const r = await probeAssistant("/assistant-api/config", hanging, 50);
    check(!r.online, "逾時:未上線");
  }

  console.log(`\n結果:${pass} passed, ${fail} failed`);
  if (fail) throw new Error(`${fail} 項失敗`);
};

await run();
