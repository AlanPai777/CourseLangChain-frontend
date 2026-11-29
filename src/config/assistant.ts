/**
 * 政大 AI 助手(nccu-agentic-rag 的 server.py)是另一個後端,但跟選課助理放在同一個網址底下:
 * 正式環境由 nginx 把 /assistant-api/ 轉給它(去掉前綴),開發時由 vite.config.ts 的 proxy 做同一件事。
 * 同源就不需要 CORS,也不用在後端設定 ASSISTANT_FRONTEND_ORIGIN。
 *
 * 要直接連另一台主機時(例如後端在別處、沒有經過 nginx),在 .env 設 VITE_ASSISTANT_API_BASE
 * 為絕對網址;這個值在 build 時寫進 JS,改了要重新 build。空字串也當作沒設定。
 */
export const ASSISTANT_API_BASE = import.meta.env.VITE_ASSISTANT_API_BASE || "/assistant-api";

export const ASSISTANT_ASK_URL = `${ASSISTANT_API_BASE}/ask`;
export const ASSISTANT_CONFIG_URL = `${ASSISTANT_API_BASE}/config`;
