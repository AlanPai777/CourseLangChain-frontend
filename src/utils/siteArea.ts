/**
 * 同一份前端掛在三個網址上,依瀏覽器網址的主機名稱(location.hostname,不含埠號)決定這一頁是哪一區:
 *
 *   <base>          首頁(兩張入口卡片);/schedule、/assistant 照舊可用
 *   www.<base>      同 <base>;子網域連結不帶 www.
 *   course.<base>   根路徑 / 直接是選課助理
 *   docs.<base>     根路徑 / 直接是 AI 助手
 *
 * base 從目前的主機名稱推出來,不寫在原始碼或 build 設定裡:同一份 build 放到哪個網域都能用,
 * 部署端(CourseLangChain-all)也不必多傳 build 參數。代價是主網域看不出子網域到底有沒有設好,
 * 所以只有「像公開網域」的主機名稱(至少兩段、不是 localhost、不是 IP)才連到子網域;
 * localhost、IP、單段的內網名稱一律照舊用 /schedule、/assistant。
 *
 * 本機要測子網域可以開 http://course.localhost:3000(瀏覽器會把 *.localhost 指到本機),
 * 這時 base 是 localhost,連結保留 http 與連接埠。正式環境走 443,port 是空字串。
 */
export type SiteArea = "main" | "course" | "docs";

export interface SiteLinks {
  /** 首頁(兩張入口卡片) */
  home: string;
  /** 政大選課助理 */
  schedule: string;
  /** 政大 AI 助手 */
  assistant: string;
}

export interface Site {
  area: SiteArea;
  /** 主網域;沒有子網域可用(localhost、IP、內網名稱)時是 null */
  base: string | null;
  /** 站內路徑(以 / 開頭)用 router-link;完整網址(https://…)是跨子網域,用一般連結 */
  links: SiteLinks;
}

export interface SiteLocation {
  protocol: string;
  hostname: string;
  port: string;
}

const SUBDOMAINS = ["course", "docs"] as const;
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const LOCAL_LINKS: SiteLinks = { home: "/", schedule: "/schedule", assistant: "/assistant" };

function normalize(hostname: string): string {
  return hostname.trim().toLowerCase().replace(/\.$/, "");
}

/** 可以在前面加 course.、docs. 的網域:localhost,或至少兩段而且不是 IP。 */
function isDomain(h: string): boolean {
  if (h === "localhost") return true;
  if (h.includes(":") || h.startsWith("[") || IPV4.test(h)) return false;
  return h.split(".").filter(Boolean).length >= 2;
}

/** 主網域的 localhost 沒有子網域可連;course.localhost 才是有意在本機測子網域 */
function hasSubdomains(h: string): boolean {
  return h !== "localhost" && isDomain(h);
}

/** www.<base> 的 base 是 <base>;拿掉後剩下的不像網域(www.org)就保留原樣 */
function stripWww(h: string): string {
  const rest = h.startsWith("www.") ? h.slice("www.".length) : "";
  return rest && isDomain(rest) ? rest : h;
}

/** 判斷網址是哪一區、base 是什麼,並算出三個去處的連結。 */
export function resolveSite(loc: SiteLocation): Site {
  const h = normalize(loc.hostname);
  const origin = (host: string) => `${loc.protocol}//${host}${loc.port ? `:${loc.port}` : ""}/`;

  for (const area of SUBDOMAINS) {
    const prefix = `${area}.`;
    const base = h.startsWith(prefix) ? h.slice(prefix.length) : "";
    if (!base || !isDomain(base)) continue;
    return {
      area,
      base,
      links: {
        home: origin(base),
        schedule: area === "course" ? "/" : origin(`course.${base}`),
        assistant: area === "docs" ? "/" : origin(`docs.${base}`),
      },
    };
  }

  const main = stripWww(h);
  if (!hasSubdomains(main)) return { area: "main", base: null, links: LOCAL_LINKS };
  return {
    area: "main",
    base: main,
    links: { home: "/", schedule: origin(`course.${main}`), assistant: origin(`docs.${main}`) },
  };
}

/** 完整網址(跨子網域)用 <a href>;站內路徑用 router-link。 */
export function isExternal(href: string): boolean {
  return /^https?:\/\//.test(href);
}
