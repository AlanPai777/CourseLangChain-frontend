import type MarkdownIt from "markdown-it";

/**
 * 公告與活動的一則是「日期　單位　[標題](網址)」。把連結前面的部分包成一個 span,
 * 窄螢幕就能讓它自成一行、標題另起一行。只認「以日期開頭、後面有連結」的清單項目,寬螢幕上沒有任何樣式。
 * 在解析時處理(不是畫完再改畫面),所以生成中也是同一個樣子。
 */
const STARTS_WITH_DATE = /^\s*(\d{4}[-/])?\d{1,2}[-/]\d{1,2}(?!\d)/;

export const datedItemMeta = (md: MarkdownIt) => {
  md.core.ruler.push("dated_item_meta", (state) => {
    const tokens = state.tokens;
    for (let i = 2; i < tokens.length; i++) {
      const block = tokens[i];
      if (block.type !== "inline" || !block.children || tokens[i - 2].type !== "list_item_open") continue;
      const children = block.children;
      const link = children.findIndex((t) => t.type === "link_open");
      if (link <= 0 || !STARTS_WITH_DATE.test(children[0].content)) continue;
      const open = new state.Token("item_meta_open", "span", 1);
      open.attrSet("class", "item-meta");
      const close = new state.Token("item_meta_close", "span", -1);
      block.children = [open, ...children.slice(0, link), close, ...children.slice(link)];
    }
  });
};
