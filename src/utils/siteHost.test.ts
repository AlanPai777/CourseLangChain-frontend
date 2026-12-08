/**
 * siteHost.ts 的測試:哪些 host 可以拿去載入網站標誌(favicon)。
 * pnpm test 會跑;單獨跑:pnpm exec tsx src/utils/siteHost.test.ts
 */
import { faviconUrl } from "./siteHost";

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

console.log("[政大網站]");
check(faviconUrl("nccu.edu.tw") === "https://nccu.edu.tw/favicon.ico", "主網域");
check(faviconUrl("aca.nccu.edu.tw") === "https://aca.nccu.edu.tw/favicon.ico", "子網域");
check(faviconUrl("WWW.NCCU.EDU.TW") === "https://www.nccu.edu.tw/favicon.ico", "大寫轉小寫");

console.log("[不載入]");
check(faviconUrl("") === null, "空字串");
check(faviconUrl("example.com") === null, "校外網站");
check(faviconUrl("nccu.edu.tw.evil.com") === null, "結尾不是 nccu.edu.tw");
check(faviconUrl("evilnccu.edu.tw") === null, "不是子網域,只是字尾相同");
check(faviconUrl("aca.nccu.edu.tw/x?y=1") === null, "夾帶路徑與查詢字串");
check(faviconUrl("user:@aca.nccu.edu.tw") === null, "夾帶帳號");
check(faviconUrl("aca.nccu.edu.tw:8443") === null, "夾帶連接埠");

console.log(`\n結果:${pass} passed, ${fail} failed`);
if (fail) throw new Error(`${fail} 項失敗`);
