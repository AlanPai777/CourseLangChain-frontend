import { ref } from "vue";

/**
 * Toast:操作結果的短暫通知(DESIGN.md 第 5 節)。4 秒後自動消失;
 * 可以撤銷的操作(移除課程、清空志願序、套用方案)附上「復原」按鈕。
 * 滑鼠移上去或鍵盤焦點在上面時暫停倒數,來得及按「復原」。
 */
export interface ToastAction {
  label: string;
  run: () => void;
}

export interface Toast {
  id: number;
  text: string;
  tone: "success" | "info" | "danger";
  action?: ToastAction;
}

const DURATION = 4000;
const toasts = ref<Toast[]>([]);
const timers = new Map<number, number>();
let seq = 0;

const dismiss = (id: number) => {
  window.clearTimeout(timers.get(id));
  timers.delete(id);
  toasts.value = toasts.value.filter((t) => t.id !== id);
};

const schedule = (id: number) => {
  window.clearTimeout(timers.get(id));
  timers.set(id, window.setTimeout(() => dismiss(id), DURATION));
};

const pause = (id: number) => {
  window.clearTimeout(timers.get(id));
  timers.delete(id);
};

const show = (text: string, options: { tone?: Toast["tone"]; action?: ToastAction } = {}) => {
  const id = ++seq;
  // 同時最多留 3 則,舊的先走,不讓通知堆滿畫面
  toasts.value = [...toasts.value.slice(-2), { id, text, tone: options.tone ?? "success", action: options.action }];
  schedule(id);
  return id;
};

export function useToast() {
  return { toasts, show, dismiss, pause, resume: schedule };
}
