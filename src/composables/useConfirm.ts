import { ref } from "vue";

/**
 * 破壞性操作前的確認對話框(DESIGN.md 第 5 節「對話框」)。
 * const ok = await confirm({ title: "清空課表?", ... }) —— 使用者按確認才是 true,
 * 按取消、Esc、點遮罩、點 ✕ 都是 false。整頁共用一個,掛在 App.vue 的 ConfirmHost。
 */
export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmText: string;
  cancelText?: string;
  danger?: boolean;
}

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

const pending = ref<Pending | null>(null);

const confirm = (options: ConfirmOptions) =>
  new Promise<boolean>((resolve) => {
    pending.value?.resolve(false);
    pending.value = { ...options, resolve };
  });

const settle = (ok: boolean) => {
  pending.value?.resolve(ok);
  pending.value = null;
};

export function useConfirm() {
  return { confirm, pending, settle };
}
