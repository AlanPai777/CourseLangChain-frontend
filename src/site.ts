import { resolveSite } from "./utils/siteArea";

/**
 * 這一頁是哪一區(主網域 / course. / docs.)與各區之間的連結,載入時算一次。
 * 只看 location.hostname(不含埠號);port 只用來組本機測試(course.localhost:3000)的連結。
 */
export const site = resolveSite(window.location);
