/**
 * questionToSend.ts 的測試:AI 助手的輸入框什麼時候真的送出。
 * 回 null 時呼叫端不送、也不清空輸入框,使用者打好的字要留著。
 * pnpm test 會跑;單獨跑:pnpm exec tsx src/utils/questionToSend.test.ts
 */
import { questionToSend } from "./questionToSend";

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

const ready = { chatting: false, online: true };

console.log("[送出]");
check(questionToSend("怎麼申請休學?", ready) === "怎麼申請休學?", "服務上線、沒有在回答");
check(questionToSend("  怎麼申請休學?  ", ready) === "怎麼申請休學?", "去掉前後空白");

console.log("[不送,輸入框保留]");
check(questionToSend("怎麼申請休學?", { chatting: false, online: false }) === null, "服務狀態確認中或未上線");
check(questionToSend("怎麼申請休學?", { chatting: true, online: true }) === null, "上一題還在回答");
check(questionToSend("", ready) === null, "空字串");
check(questionToSend("   ", ready) === null, "只有空白");

console.log(`\n結果:${pass} passed, ${fail} failed`);
if (fail) throw new Error(`${fail} 項失敗`);
