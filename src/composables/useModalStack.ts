import { computed, ref } from "vue";

/**
 * 目前開著的對話框(由下到上)。
 *
 * 原生 <dialog> 用 showModal() 打開時,對話框以外的東西都會變成不能操作(inert)——
 * 包括 Toast。在志願序視窗裡移除一門課,跳出來的「復原」會按不到。
 * 所以 ToastHost 會把自己搬進最上層的對話框裡顯示;沒有對話框時回到 body。
 */
const stack = ref<HTMLElement[]>([]);

export function useModalStack() {
  const push = (el: HTMLElement) => {
    stack.value = [...stack.value.filter((e) => e !== el), el];
  };
  const remove = (el: HTMLElement | null) => {
    if (el) stack.value = stack.value.filter((e) => e !== el);
  };
  const top = computed<HTMLElement | null>(() => stack.value[stack.value.length - 1] ?? null);
  return { push, remove, top };
}
