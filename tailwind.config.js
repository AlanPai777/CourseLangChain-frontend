import plugin from "tailwindcss/plugin";
import daisyui from "daisyui";
import {
  color,
  colorDark,
  cssVariables,
  cssVariablesDark,
  radius,
} from "./src/styles/tokens.js";

/**
 * 所有視覺數值都來自 src/styles/tokens.js(DESIGN.md 第 2 節)。
 * - theme 裡「覆寫」而不是 extend 的項目(顏色、字級、字重、圓角、陰影),
 *   就是刻意把 Tailwind 預設的其他值拿掉:寫了 text-[13px]、bg-red-500 會直接沒有樣式,很快就會被發現。
 * - 間距用 extend:Tailwind 預設的 1/2/3/4/6/8/12/16 剛好就是 4px 基準的 token,
 *   這裡改指向 CSS 變數;其他數字(w-96、h-5 之類)留著給元件尺寸用,padding/margin/gap 只用 token 那幾級。
 */
const v = (name) => `var(--${name})`;

/** daisyUI 主題吃色碼,不吃 CSS 變數,所以從同一份 tokens 組出來。 */
const daisyTheme = (c, scheme) => ({
  "color-scheme": scheme,
  primary: color["primary-600"],
  "primary-focus": color["primary-700"],
  "primary-content": "#ffffff",
  // 只有一個品牌色;secondary/accent 指回主色,避免 daisyUI 預設的紫、粉混進來
  secondary: color["primary-600"],
  "secondary-focus": color["primary-700"],
  "secondary-content": "#ffffff",
  accent: color["primary-500"],
  "accent-content": "#ffffff",
  neutral: c["gray-900"],
  "neutral-focus": c["gray-600"],
  "neutral-content": c["gray-0"],
  "base-100": c["gray-0"],
  "base-200": c["gray-50"],
  "base-300": c["gray-200"],
  "base-content": c["gray-900"],
  info: color.info,
  success: color.success,
  warning: color.warning,
  error: color.danger,
  "--rounded-box": radius.lg,
  "--rounded-btn": radius.md,
  "--rounded-badge": radius.full,
  "--animation-btn": "0.15s",
  "--animation-input": "0.15s",
  "--btn-text-case": "none",
  "--btn-focus-scale": "0.98",
  "--tab-radius": radius.sm,
});

const tokensPlugin = plugin(({ addBase }) => {
  const light = cssVariables();
  const dark = cssVariablesDark();
  // 沒選主題 = 跟隨系統;選了就用 data-theme 蓋過(順序要在 media query 之後)
  addBase({
    ":root": { ...light, "color-scheme": "light" },
    "@media (prefers-color-scheme: dark)": {
      ":root": { ...dark, "color-scheme": "dark" },
    },
  });
  addBase({
    '[data-theme="nccu"]': { ...light, "color-scheme": "light" },
    '[data-theme="nccu-dark"]': { ...dark, "color-scheme": "dark" },
  });
});

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{vue,js,ts,jsx,tsx}"],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      gray: {
        0: v("color-gray-0"),
        50: v("color-gray-50"),
        100: v("color-gray-100"),
        200: v("color-gray-200"),
        400: v("color-gray-400"),
        600: v("color-gray-600"),
        900: v("color-gray-900"),
      },
      success: v("color-success"),
      warning: v("color-warning"),
      danger: { DEFAULT: v("color-danger"), text: v("color-danger-text") },
      info: v("color-info"),
    },
    fontFamily: {
      sans: v("font-sans"),
      mono: v("font-mono"),
    },
    fontSize: {
      xs: v("text-xs"),
      sm: v("text-sm"),
      base: v("text-base"),
      lg: v("text-lg"),
      xl: v("text-xl"),
      "2xl": v("text-2xl"),
      "3xl": v("text-3xl"),
      "4xl": v("text-4xl"),
    },
    fontWeight: {
      normal: v("weight-normal"),
      medium: v("weight-medium"),
      bold: v("weight-bold"),
    },
    lineHeight: {
      none: "1",
      tight: v("leading-tight"),
      normal: v("leading-normal"),
    },
    borderRadius: {
      none: "0",
      sm: v("radius-sm"),
      md: v("radius-md"),
      lg: v("radius-lg"),
      full: v("radius-full"),
    },
    boxShadow: {
      none: "none",
      sm: v("shadow-sm"),
      md: v("shadow-md"),
      lg: v("shadow-lg"),
    },
    extend: {
      colors: {
        // 放在 extend:daisyUI 也會定義 primary(btn-primary 等用),寫在這裡才會跟 daisyUI 的合併而不是被蓋掉
        primary: {
          DEFAULT: "hsl(var(--p) / <alpha-value>)",
          focus: "hsl(var(--pf) / <alpha-value>)",
          content: "hsl(var(--pc) / <alpha-value>)",
          50: v("color-primary-50"),
          100: v("color-primary-100"),
          200: v("color-primary-200"),
          500: v("color-primary-500"),
          600: v("color-primary-600"),
          700: v("color-primary-700"),
          text: v("color-primary-text"),
          surface: v("color-primary-surface"),
          "surface-strong": v("color-primary-surface-strong"),
          line: v("color-primary-line"),
        },
      },
      spacing: {
        1: v("space-1"),
        2: v("space-2"),
        3: v("space-3"),
        4: v("space-4"),
        6: v("space-6"),
        8: v("space-8"),
        12: v("space-12"),
        16: v("space-16"),
      },
      maxWidth: {
        container: v("container-max"),
        reading: v("reading-max"),
      },
      transitionDuration: {
        fast: v("duration-fast"),
        base: v("duration-base"),
      },
      transitionTimingFunction: {
        out: v("ease-out"),
      },
    },
  },
  plugins: [tokensPlugin, daisyui],
  daisyui: {
    themes: [
      { nccu: daisyTheme({ ...color }, "light") },
      { "nccu-dark": daisyTheme({ ...color, ...colorDark }, "dark") },
    ],
    darkTheme: "nccu-dark",
    logs: false,
  },
};
