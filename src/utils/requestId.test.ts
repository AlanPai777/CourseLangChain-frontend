/**
 * requestId.ts 的純函式測試。pnpm test 會跑;單獨跑:pnpm exec tsx src/utils/requestId.test.ts
 */
import { annotateError, requestIdFromHeaders, shortRequestId, validRequestId, withErrorId } from "./requestId";
import type { AxiosLikeError } from "./requestId";

const detailOf = (e: AxiosLikeError) => (e.response?.data as { detail: string }).detail;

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

const ID = "0123456789abcdef0123456789abcdef";

console.log("[格式]");
check(validRequestId(ID), "32 碼 hex");
check(validRequestId("req-abcdefgh"), "含連字號");
check(!validRequestId("short"), "太短");
check(!validRequestId("has space 123456"), "有空白");
check(!validRequestId("<script>alert(1)</script>"), "標籤字元");
check(!validRequestId(123), "不是字串");

console.log("[headers]");
check(requestIdFromHeaders({ "x-request-id": ID }) === ID, "小寫 header");
check(requestIdFromHeaders({ "X-Request-ID": ID }) === ID, "原樣大小寫");
check(requestIdFromHeaders({}) === null, "沒有 header");
check(requestIdFromHeaders({ "x-request-id": "bad\nid" }) === null, "格式不對不採用");
check(requestIdFromHeaders(undefined) === null, "沒有 headers 物件");

console.log("[顯示]");
check(shortRequestId(ID) === "01234567", "前 8 碼");
check(withErrorId("查詢失敗", ID) === "查詢失敗（錯誤編號 01234567）", "接在訊息後面");
check(withErrorId("查詢失敗", null) === "查詢失敗", "沒有編號就不變");

console.log("[攔截器]");
const e500 = annotateError({ response: { status: 503, headers: { "x-request-id": ID }, data: { detail: "課程資料庫暫時無法查詢" } } });
check(detailOf(e500) === "課程資料庫暫時無法查詢（錯誤編號 01234567）", "5xx 的 detail 加上編號");
check(e500.requestId === ID, "error 物件帶完整編號");
const e502 = annotateError({ response: { status: 502, headers: { "x-request-id": ID }, data: "<html>Bad Gateway</html>" } });
check(detailOf(e502).includes("01234567"), "nginx 的 HTML 錯誤頁補上 detail");
const e400 = annotateError({ response: { status: 400, headers: { "x-request-id": ID }, data: { detail: "缺少 session_id" } } });
check(detailOf(e400) === "缺少 session_id", "4xx 的訊息照舊");
const eNet = annotateError({});
check(eNet.requestId === undefined, "沒有回應(網路錯誤)不變");

console.log(`\n結果:${pass} passed, ${fail} failed`);
if (fail) throw new Error(`${fail} 項未通過`);
