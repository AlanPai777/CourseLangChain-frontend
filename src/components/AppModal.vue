<template>
  <Teleport to="body">
    <!--
      全站共用的對話框外殼(DESIGN.md 第 5 節):用原生 <dialog> 的 showModal(),
      瀏覽器會把焦點移進來、把背景設成不能操作;Esc、點遮罩、點 ✕ 都能關閉,關閉後焦點回到原本的按鈕。
      Teleport 到 body:放在導覽列選單裡的對話框(例如 Moodle)不會因為選單收起來就跟著被藏住。
    -->
    <dialog
      ref="el"
      class="app-modal"
      :aria-labelledby="titleId"
      @cancel.prevent="emit('close')"
      @close="onNativeClose"
      @mousedown="downOnBackdrop = $event.target === el"
      @click="onClick"
    >
      <div class="app-modal-box" :class="`is-${size}`">
        <header class="app-modal-head">
          <div class="grow min-w-0">
            <slot name="title" :id="titleId">
              <h2 :id="titleId" class="app-modal-title">{{ title }}</h2>
            </slot>
          </div>
          <button
            type="button"
            class="btn btn-ghost btn-square btn-sm shrink-0"
            aria-label="關閉"
            @click="emit('close')"
          >
            <Icon icon="mingcute:close-line" class="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <div class="app-modal-body">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="app-modal-foot">
          <slot name="footer" />
        </footer>
      </div>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useModalStack } from "../composables/useModalStack";

const props = withDefaults(
  defineProps<{ open: boolean; title?: string; size?: "sm" | "md" | "lg" }>(),
  { title: "", size: "md" }
);
const emit = defineEmits<{ (e: "close"): void }>();

const titleId = `modal-title-${Math.random().toString(36).slice(2, 10)}`;
const el = ref<HTMLDialogElement | null>(null);
const downOnBackdrop = ref(false);
let lastFocus: HTMLElement | null = null;
const modals = useModalStack();

const sync = (open: boolean) => {
  const d = el.value;
  if (!d) return;
  if (open && !d.open) {
    lastFocus = document.activeElement as HTMLElement | null;
    d.showModal();
    modals.push(d);
  } else if (!open && d.open) {
    modals.remove(d);
    d.close();
  }
};

// 點的是對話框外圍(遮罩)才關;在內容裡按下、拖到外面放開(例如選取文字)不算
const onClick = (e: MouseEvent) => {
  if (e.target === el.value && downOnBackdrop.value) emit("close");
  downOnBackdrop.value = false;
};

// 不管是哪種方式關的,焦點都回到打開它的那顆按鈕;瀏覽器自己關掉時(連按兩次 Esc)也要通知外層
const onNativeClose = () => {
  modals.remove(el.value);
  lastFocus?.focus?.();
  lastFocus = null;
  if (props.open) emit("close");
};

watch(() => props.open, sync);
onMounted(() => sync(props.open));
// 外層用 v-if 直接拿掉對話框時,也要把焦點還回去
onBeforeUnmount(() => {
  modals.remove(el.value);
  if (el.value?.open) {
    const back = lastFocus;
    lastFocus = null;
    el.value.close();
    back?.focus?.();
  }
});
</script>

<style scoped>
.app-modal {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: var(--space-4);
  border: 0;
  background-color: var(--color-overlay);
  color: var(--color-gray-900);
}
.app-modal[open] {
  display: flex;
  align-items: center;
  justify-content: center;
}
.app-modal::backdrop {
  background: transparent;
}
.app-modal-box {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: 100%;
  overflow: hidden;
  /* 頂端一條淺一點的藍,跟導覽列呼應 */
  border-top: var(--space-1) solid var(--color-primary-500);
  border-radius: var(--radius-lg);
  background-color: var(--color-gray-0);
  box-shadow: var(--shadow-lg);
  animation: modal-in var(--duration-base) var(--ease-out);
}
.is-sm {
  max-width: 28rem;
}
.is-md {
  max-width: 36rem;
}
.is-lg {
  max-width: 44rem;
}
.app-modal-head {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  padding: var(--space-6) var(--space-6) var(--space-4);
}
.app-modal-title {
  font-size: var(--text-xl);
  font-weight: var(--weight-bold);
  line-height: var(--leading-tight);
}
.app-modal-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 0 var(--space-6) var(--space-6);
}
.app-modal-foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--space-2) var(--space-3);
  padding: var(--space-4) var(--space-6);
  border-top: 1px solid var(--color-gray-200);
}
@media (max-width: 639px) {
  .app-modal {
    padding: var(--space-2);
  }
  .app-modal-head {
    padding: var(--space-4) var(--space-4) var(--space-3);
  }
  .app-modal-body {
    padding: 0 var(--space-4) var(--space-4);
  }
  .app-modal-foot {
    padding: var(--space-3) var(--space-4);
  }
}
@keyframes modal-in {
  from {
    opacity: 0;
    transform: translateY(var(--space-2));
  }
}
</style>
