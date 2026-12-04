import type MarkdownIt from "markdown-it";

/**
 * 補上沒被認出的粗體。Markdown 規格規定:結尾的 ** 前面是標點、後面緊接文字時不算結尾,
 * 中文常寫成「**行政大樓(4 樓)**的櫃台」,兩個 ** 就原樣露在畫面上。
 *
 * 只處理解析完仍留在同一段純文字裡的成對 **,已經認出的粗體、行內程式碼與連結網址都不會經過這裡。
 */
const PAIR = /\*\*(?=\S)([^*\n]*?[^*\s])\*\*/g;

export const cjkBold = (md: MarkdownIt) => {
  md.core.ruler.after("inline", "cjk_bold", (state) => {
    for (const block of state.tokens) {
      if (block.type !== "inline" || !block.children) continue;
      const out: typeof block.children = [];
      for (const token of block.children) {
        if (token.type !== "text" || !token.content.includes("**")) {
          out.push(token);
          continue;
        }
        const add = (type: string, tag: string, nesting: 1 | 0 | -1, content = "") => {
          const t = new state.Token(type, tag, nesting);
          t.content = content;
          t.level = token.level;
          out.push(t);
        };
        let from = 0;
        for (const m of token.content.matchAll(PAIR)) {
          const at = m.index ?? 0;
          if (at > from) add("text", "", 0, token.content.slice(from, at));
          add("strong_open", "strong", 1);
          add("text", "", 0, m[1]);
          add("strong_close", "strong", -1);
          from = at + m[0].length;
        }
        if (from === 0) out.push(token);
        else if (from < token.content.length) add("text", "", 0, token.content.slice(from));
      }
      block.children = out;
    }
  });
};
