import { ref, watch } from "vue";

/**
 * 深淺色模式:跟隨系統 / 淺色 / 深色。
 *
 * 跟隨系統時不設 data-theme,交給 CSS 的 prefers-color-scheme;選了淺色或深色才用 data-theme 蓋過。
 * 以前的主題選單有 29 種 daisyUI 主題,每一種都會蓋掉 Design Tokens 的顏色,所以收斂成這三種。
 * localStorage 換了新的 key:舊的 "theme"(theme-change 套件存的 cupcake 之類)不再讀。
 */
export type ThemeMode = "system" | "light" | "dark";

const KEY = "ui-theme";
const THEME_NAME: Record<Exclude<ThemeMode, "system">, string> = {
  light: "nccu",
  dark: "nccu-dark",
};

const read = (): ThemeMode => {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
};

const mode = ref<ThemeMode>(read());

watch(
  mode,
  (m) => {
    const root = document.documentElement;
    if (m === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", THEME_NAME[m]);
    try {
      if (m === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, m);
    } catch {
      // 無痕模式寫不進去:這個分頁照常切換,只是重整後回到跟隨系統
    }
  },
  { immediate: true }
);

export function useTheme() {
  return { mode };
}
