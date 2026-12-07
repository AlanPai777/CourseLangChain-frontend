/**
 * courseCode.ts 的測試。規則要跟後端 tools/course_code.py 一致。
 * pnpm test 會跑;單獨跑:pnpm exec tsx src/utils/courseCode.test.ts
 */
import { cleanCourseCode, isCourseCode } from "./courseCode";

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

console.log("[清理]");
check(cleanCourseCode(" 703 025 001 ") === "703025001", "去掉前後與中間的空白");
check(cleanCourseCode("zu1850001") === "ZU1850001", "轉大寫");
check(cleanCourseCode("1151\t044m01001") === "1151044M01001", "tab 也去掉");

console.log("[接受]");
check(isCourseCode("703025001"), "9 碼數字");
check(isCourseCode("1151703025001"), "13 碼數字");
check(isCourseCode("ZU1850001"), "字母在前 3 碼");
check(isCourseCode("044M01001"), "字母在中間 3 碼");
check(isCourseCode("1151044M01001"), "13 碼含字母");

console.log("[拒絕]");
check(!isCourseCode(""), "空字串");
check(!isCourseCode("70302500"), "8 碼");
check(!isCourseCode("12345678901"), "11 碼");
check(!isCourseCode("ABCD703025001"), "學期部分不是數字");
check(!isCourseCode("zu1850001"), "小寫要先 clean");
check(!isCourseCode("703-025-001"), "連字號");
check(!isCourseCode("703 025 001"), "空白要先 clean");

console.log(`\n結果:${pass} passed, ${fail} failed`);
if (fail) throw new Error(`${fail} 項失敗`);
