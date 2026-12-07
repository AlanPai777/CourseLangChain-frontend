/**
 * AI 助手要不要送出這個問題。回 null 就不送,呼叫端也不能清空輸入框:
 * 服務狀態還在確認(/config 最多等 5 秒)或上一題還在回答時按 Enter,打好的字要留著。
 *
 * 同一個 session_id 一次只能跑一輪 LangGraph,所以回答中不送第二題。
 */
export function questionToSend(raw: string, state: { chatting: boolean; online: boolean }): string | null {
  const q = raw.trim();
  if (!q || state.chatting || !state.online) return null;
  return q;
}
