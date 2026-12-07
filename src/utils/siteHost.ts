/**
 * 網站標誌(SiteLogo)由使用者的瀏覽器直接載入 https://<host>/favicon.ico。
 * host 來自 AI 助手後端的 sources 事件,所以先檢查:只接受單純的主機名稱,而且是政大的網站
 * (與前端 repo nginx.conf 的 CSP img-src 範圍一致)。其他一律不載入,退回名稱第一個字。
 *
 * 正式環境走 CourseLangChain-all 的 gateway,它的 CSP 目前是 img-src 'self' data:,
 * 會擋掉這些 favicon(@error 後同樣退回文字)。要在正式環境顯示,得在 -all 同步放寬 gateway 的 CSP。
 */
const HOSTNAME = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/;
const NCCU = "nccu.edu.tw";

export function faviconUrl(host: string): string | null {
  const h = host.trim().toLowerCase();
  if (!HOSTNAME.test(h)) return null;
  if (h !== NCCU && !h.endsWith(`.${NCCU}`)) return null;
  return `https://${h}/favicon.ico`;
}
