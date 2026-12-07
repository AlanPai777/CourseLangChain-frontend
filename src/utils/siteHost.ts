/**
 * 網站標誌(SiteLogo)由使用者的瀏覽器直接載入 https://<host>/favicon.ico。
 * host 來自 AI 助手後端的 sources 事件,所以先檢查:只接受單純的主機名稱,而且是政大的網站
 * (與 nginx CSP 的 img-src 範圍一致)。其他一律不載入,退回名稱第一個字。
 */
const HOSTNAME = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/;
const NCCU = "nccu.edu.tw";

export function faviconUrl(host: string): string | null {
  const h = host.trim().toLowerCase();
  if (!HOSTNAME.test(h)) return null;
  if (h !== NCCU && !h.endsWith(`.${NCCU}`)) return null;
  return `https://${h}/favicon.ico`;
}
