/**
 * siteArea.ts 的測試:依網址的主機名稱決定是哪一區,以及各區之間的連結。
 * pnpm test 會跑;單獨跑:pnpm exec tsx src/utils/siteArea.test.ts
 *
 * 用 example.org 當網域:repo 裡不寫實際上線的網域。
 */
import { resolveSite } from "./siteArea";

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
const https = (hostname: string, port = "") => ({ protocol: "https:", hostname, port });
const http = (hostname: string, port = "") => ({ protocol: "http:", hostname, port });

console.log("[主網域:有子網域]");
{
  const s = resolveSite(https("example.org"));
  check(s.area === "main", "area 是 main");
  check(s.base === "example.org", "base 就是主機名稱");
  check(s.links.home === "/", "首頁用站內路徑");
  check(s.links.schedule === "https://course.example.org/", "選課助理連到 course 子網域");
  check(s.links.assistant === "https://docs.example.org/", "AI 助手連到 docs 子網域");
}
{
  const s = resolveSite(https("Example.ORG."));
  check(s.base === "example.org", "大寫與結尾的點都正規化");
}

console.log("[www.<base>:當成主網域,不組出 course.www.<base>]");
{
  const s = resolveSite(https("www.example.org"));
  check(s.area === "main", "area 是 main");
  check(s.base === "example.org", "base 拿掉 www.");
  check(s.links.home === "/", "首頁用站內路徑");
  check(s.links.schedule === "https://course.example.org/", "選課助理連到 course.<base>");
  check(s.links.assistant === "https://docs.example.org/", "AI 助手連到 docs.<base>");
}
check(resolveSite(https("WWW.Example.ORG.")).base === "example.org", "大寫與結尾的點正規化後再拿掉 www.");
check(resolveSite(https("wwwx.example.org")).base === "wwwx.example.org", "只是開頭字母相同,不拿掉");
check(resolveSite(https("www.org")).base === "www.org", "www.org:剩下的 org 不是網域,不拿掉");
check(resolveSite(http("www.localhost", "3000")).links.schedule === "/schedule", "www.localhost 跟 localhost 一樣用路徑");

console.log("[主網域:沒有子網域,照舊用路徑]");
for (const loc of [
  http("localhost", "3000"),
  http("127.0.0.1", "8080"),
  http("[::1]", "3000"),
  http("192.168.1.20"),
  http("intranet"),
]) {
  const s = resolveSite(loc);
  const ok =
    s.area === "main" &&
    s.base === null &&
    s.links.home === "/" &&
    s.links.schedule === "/schedule" &&
    s.links.assistant === "/assistant";
  check(ok, `${loc.hostname} 用 /schedule、/assistant`);
}

console.log("[course 子網域]");
{
  const s = resolveSite(https("course.example.org"));
  check(s.area === "course", "area 是 course");
  check(s.base === "example.org", "base 去掉 course.");
  check(s.links.home === "https://example.org/", "回首頁連到主網域");
  check(s.links.schedule === "/", "選課助理就是本站的 /");
  check(s.links.assistant === "https://docs.example.org/", "AI 助手連到 docs 子網域");
}

console.log("[docs 子網域]");
{
  const s = resolveSite(https("docs.example.org"));
  check(s.area === "docs", "area 是 docs");
  check(s.links.home === "https://example.org/", "回首頁連到主網域");
  check(s.links.schedule === "https://course.example.org/", "選課助理連到 course 子網域");
  check(s.links.assistant === "/", "AI 助手就是本站的 /");
}

console.log("[本機測子網域:course.localhost,保留連接埠]");
{
  const s = resolveSite(http("course.localhost", "3000"));
  check(s.area === "course", "course.localhost 是 course");
  check(s.links.home === "http://localhost:3000/", "回首頁保留 http 與連接埠");
  check(s.links.assistant === "http://docs.localhost:3000/", "AI 助手保留 http 與連接埠");
}

console.log("[不算子網域]");
check(resolveSite(https("course.org")).area === "main", "course.org:剩下的 org 不是網域");
check(resolveSite(https("mycourse.example.org")).area === "main", "只是開頭字母相同");
check(resolveSite(https("www.course.example.org")).area === "main", "course 不在最前面");
check(resolveSite(https("course.example.org")).base === "example.org", "多層網域保留完整 base");
check(resolveSite(https("docs.course.example.org")).base === "course.example.org", "只拿掉最前面一層");

console.log(`\n結果:${pass} passed, ${fail} failed`);
if (fail) throw new Error(`${fail} 項失敗`);
