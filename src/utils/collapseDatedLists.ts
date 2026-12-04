/**
 * 公告與活動的清單先只顯示幾則,其餘收合。認法是「清單的每一項都以日期開頭」,
 * 所以辦理步驟、聯絡人這些一般清單不受影響,後端也不用另外告知哪一段是公告。
 *
 * 直接改畫好的 DOM,所以要在答案不再變動之後呼叫;同一份清單重複呼叫沒有作用。
 */
const SHOWN = 3;
const STARTS_WITH_DATE = /^\s*(\d{4}[-/])?\d{1,2}[-/]\d{1,2}(?!\d)/;

export function collapseDatedLists(root: HTMLElement) {
  for (const list of Array.from(root.querySelectorAll<HTMLUListElement>("ul"))) {
    if (list.dataset.collapsed) continue;
    const items = Array.from(list.children).filter((c): c is HTMLLIElement => c.tagName === "LI");
    if (items.length <= SHOWN || !items.every((li) => STARTS_WITH_DATE.test(li.textContent ?? ""))) continue;

    list.dataset.collapsed = "yes";
    const rest = items.slice(SHOWN);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-sm btn-ghost more-items";
    const show = (open: boolean) => {
      rest.forEach((li) => (li.hidden = !open));
      button.textContent = open ? "收合" : `展開其餘 ${rest.length} 則`;
      button.setAttribute("aria-expanded", String(open));
    };
    button.addEventListener("click", () => show(button.getAttribute("aria-expanded") !== "true"));
    show(false);
    list.after(button);
  }
}
