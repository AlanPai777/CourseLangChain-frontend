/**
 * Design Tokens —— 全站唯一的顏色、字級、間距來源(對應 docs/DESIGN.md 第 2 節)。
 *
 * tailwind.config.js 會把這裡的值用在三個地方:
 *   1. 輸出成 CSS 變數(:root 與深色模式),元件的 <style> 直接寫 var(--color-gray-600);
 *   2. 對應成 Tailwind class(bg-gray-50、text-sm、p-4、rounded-md、shadow-sm…);
 *   3. 填進 daisyUI 主題,讓 btn、modal、badge 等元件的底色也跟著 tokens 走。
 * 要改顏色只改這個檔案,不要在元件裡寫色碼。
 */

/* ---------- 顏色 ---------- */
export const color = {
  // 品牌主色:以政大藍(#19348f,校徽的藍)為最深的一階,往淺推出整組。
  // 大面積只用很淺的藍(50/100/200),政大藍留給標題、連結與 Logo;按鈕用稍亮的 600。
  // 目標:白色是主體,淺藍做出層次,深藍只在重點出現 —— 看起來輕、乾淨。
  "primary-50": "#f4f7fd", // 最淺:大區塊的底
  "primary-100": "#e4ebf9", // 淺:導覽列、使用者泡泡、課程色塊
  "primary-200": "#cdd8f3", // 淺藍底上的框線、分隔
  "primary-500": "#4f6fd0", // 焦點框、點綴
  "primary-600": "#2f4fb5", // 主要按鈕底色
  "primary-700": "#19348f", // 政大藍:標題、連結文字、按鈕 hover

  // 中性色(文字、背景、框線)
  "gray-0": "#ffffff",
  "gray-50": "#f8fafc", // 頁面背景
  "gray-100": "#f1f5f9", // 區塊背景
  "gray-200": "#e2e8f0", // 框線
  "gray-400": "#94a3b8", // 停用
  "gray-600": "#475569", // 次要文字
  "gray-900": "#0f172a", // 主要文字

  // 語意色(只用來表達狀態,不拿來裝飾)
  success: "#16a34a",
  warning: "#d97706",
  danger: "#dc2626",
  info: "#0284c7",
};

/** 深色模式只換中性色(DESIGN.md 原文)。 */
export const colorDark = {
  "gray-0": "#0b1120",
  "gray-50": "#0f172a",
  "gray-100": "#1e293b",
  "gray-200": "#334155",
  "gray-400": "#64748b",
  "gray-600": "#cbd5e1",
  "gray-900": "#f1f5f9",
};

/**
 * 衍生 token:DESIGN.md 沒寫、但需要的對應(參考 Material Design 3 的做法)。
 * - 政大藍在深底上當「文字」對比不夠,連結文字與焦點框在深色模式改用 primary-100;
 * - 淡藍底(surface / surface-strong / line)在淺色模式就是 50/100/200,深色模式改用主色的低透明度,不會刺眼;
 * - 主色按鈕上的字、藍色導覽列上的字、網站小圖示的底永遠是白色(gray-0 在深色模式會變深藍,不能拿來用);
 * - 遮罩用跟陰影同一個色(gray-900 的 RGB)。
 */
export const alias = {
  light: {
    "color-on-primary": "#ffffff",
    "color-favicon-plate": "#ffffff",
    "color-primary-text": "var(--color-primary-700)",
    "color-primary-surface": "var(--color-primary-50)",
    "color-primary-surface-strong": "var(--color-primary-100)",
    "color-primary-line": "var(--color-primary-200)",
    "color-focus": "var(--color-primary-500)",
    "color-danger-text": "var(--color-danger)",
    "color-overlay": "rgb(15 23 42 / 0.45)",
    "color-scrim": "rgb(15 23 42 / 0.75)", // 照片上墊在白字下的深色漸層
  },
  dark: {
    "color-on-primary": "#ffffff",
    "color-favicon-plate": "#ffffff",
    "color-primary-text": "var(--color-primary-100)",
    "color-primary-surface": "rgb(79 111 208 / 0.12)",
    "color-primary-surface-strong": "rgb(79 111 208 / 0.24)",
    "color-primary-line": "rgb(79 111 208 / 0.4)",
    "color-focus": "var(--color-primary-100)",
    "color-danger-text": "var(--color-gray-900)",
    "color-overlay": "rgb(2 6 23 / 0.65)",
    "color-scrim": "rgb(15 23 42 / 0.75)",
  },
};

/* ---------- 字體 ---------- */
export const font = {
  sans: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", system-ui, -apple-system, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};

/* 字級(只能用這幾級) */
export const text = {
  xs: "12px", // 輔助說明、標籤
  sm: "14px", // 次要內文、表格
  base: "16px", // 內文(最小閱讀字級)
  lg: "18px",
  xl: "20px", // 卡片標題
  "2xl": "24px", // 區塊標題 H2
  "3xl": "30px", // 頁面標題 H1
  "4xl": "36px", // Hero 標題
};

export const leading = { tight: "1.3", normal: "1.7" };
export const weight = { normal: "400", medium: "500", bold: "700" };

/* ---------- 間距(4px 基準,只能用這些值) ---------- */
export const space = {
  1: "4px",
  2: "8px",
  3: "12px",
  4: "16px",
  6: "24px",
  8: "32px",
  12: "48px",
  16: "64px",
};

/* ---------- 圓角 ---------- */
export const radius = {
  sm: "6px", // 輸入框、小按鈕
  md: "10px", // 按鈕、卡片
  lg: "16px", // 對話框、大卡片
  full: "9999px",
};

/* ---------- 陰影(表示層級,不拿來裝飾) ---------- */
export const shadow = {
  sm: "0 1px 2px rgb(15 23 42 / 0.06)",
  md: "0 4px 12px rgb(15 23 42 / 0.08)",
  lg: "0 12px 32px rgb(15 23 42 / 0.12)",
};

/* ---------- 動態 ---------- */
export const motion = {
  "duration-fast": "150ms", // hover、按下
  "duration-base": "250ms", // 展開、淡入
  "ease-out": "cubic-bezier(0.2, 0, 0, 1)",
};

/* ---------- 版面與元件尺寸 ---------- */
export const layout = {
  "container-max": "1200px",
  "reading-max": "68ch", // 長文寬度上限
  // DESIGN.md 第 5 節的按鈕高度:一般 40px、手機 44px(觸控目標下限);32px 只給桌機上的密集工具列
  "control-h": "40px",
  "control-h-touch": "44px",
  "control-h-sm": "32px",
};

/** 把上面的值攤平成 { "--color-primary-50": "#eef2fb", ... },給 Tailwind 的 addBase 用。 */
export function cssVariables() {
  const vars = {};
  const put = (prefix, obj) => {
    for (const [k, v] of Object.entries(obj)) vars[`--${prefix}${k}`] = v;
  };
  put("color-", color);
  put("font-", font);
  put("text-", text);
  put("leading-", leading);
  put("weight-", weight);
  put("space-", space);
  put("radius-", radius);
  put("shadow-", shadow);
  put("", motion);
  put("", layout);
  put("", alias.light);
  return vars;
}

export function cssVariablesDark() {
  const vars = {};
  for (const [k, v] of Object.entries(colorDark)) vars[`--color-${k}`] = v;
  for (const [k, v] of Object.entries(alias.dark)) vars[`--${k}`] = v;
  return vars;
}
