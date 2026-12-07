/**
 * 首頁的兩個入口(政大選課助理、政大 AI 助手),包含卡片上方的展示圖片。
 *
 * 換成自己的圖片:把檔案放進 public/landing/(例如 public/landing/schedule.png),
 * 再把下面的 image.src 改成 "/landing/schedule.png",順便改 alt(給看不到圖的人的說明)。
 * 建議比例 16:10(例如 1600×1000)、PNG / JPG / WebP;截圖或照片都可以,超出比例的部分會被裁掉。
 */
export interface LandingEntry {
  /**
   * 卡片連到哪一個助理。實際網址看部署:有子網域時是 https://course.<主網域>/ 之類,
   * 本機與沒有子網域時是 /schedule、/assistant(見 utils/siteArea 的 links)。
   */
  link: "schedule" | "assistant";
  icon: string;
  title: string;
  desc: string;
  cta: string;
  badge: string;
  image: { src: string; alt: string };
  /**
   * 需要另一個後端才能用的入口。"assistant":政大 AI 助手(nccu-agentic-rag)沒上線時,
   * 卡片標成即將推出、不能點(見 composables/useAssistantAvailability)。
   */
  requires?: "assistant";
}

export const landingEntries: LandingEntry[] = [
  {
    link: "schedule",
    icon: "mingcute:calendar-2-line",
    title: "政大選課助理",
    desc: "用說的找課、看課綱、排出不衝堂的課表,也能整理選課志願序。",
    cta: "開始排課",
    badge: "",
    image: {
      src: "/landing/schedule-preview.svg",
      alt: "選課助理的畫面示意:左邊是對話,右邊是週課表",
    },
  },
  {
    link: "assistant",
    icon: "mingcute:chat-3-line",
    title: "政大 AI 助手",
    desc: "校園生活與各處室規定的問答,不需要先建課表,直接問就好。",
    cta: "開始提問",
    badge: "",
    image: {
      src: "/landing/assistant-preview.svg",
      alt: "AI 助手的畫面示意:提問、查詢過程與附來源的回答",
    },
    requires: "assistant",
  },
];
